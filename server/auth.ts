import { Request, Response, NextFunction } from "express";
import { RegisterUserInput, LoginUserInput, User } from "../shared/schema";
import { storage } from "./storage";
import bcrypt from "bcryptjs";
import "./types"; // Import types to extend Express interfaces

/**
 * Hache un mot de passe avec bcrypt (sécurisé)
 */
export function hashPassword(password: string): string {
  const saltRounds = 12; // Cost factor for security
  return bcrypt.hashSync(password, saltRounds);
}

/**
 * Vérifie un mot de passe par rapport à sa version hachée avec bcrypt
 */
export function verifyPassword(password: string, hashedPassword: string): boolean {
  return bcrypt.compareSync(password, hashedPassword);
}

/**
 * Inscrit un nouvel utilisateur
 */
export async function registerUser(userData: RegisterUserInput) {
  // Vérifier si l'utilisateur existe déjà
  const existingUser = await storage.getUserByUsername(userData.username);
  if (existingUser) {
    throw new Error("Ce nom d'utilisateur est déjà utilisé");
  }

  const existingEmail = await storage.getUserByEmail(userData.email);
  if (existingEmail) {
    throw new Error("Cette adresse email est déjà utilisée");
  }

  // Créer le nouvel utilisateur
  const newUser = {
    username: userData.username,
    email: userData.email,
    password: hashPassword(userData.password),
    phone: userData.phone || null,
    role: userData.role || "commercial", // Rôle par défaut
    credits: 0, // Crédits initiaux
  };

  return await storage.createUser(newUser);
}

/**
 * Authentifie un utilisateur
 */
export async function loginUser(credentials: LoginUserInput) {
  // Try by username first, then by email
  let user = await storage.getUserByUsername(credentials.username);
  if (!user) {
    user = await storage.getUserByEmail(credentials.username);
  }
  
  if (!user) {
    throw new Error("Nom d'utilisateur ou mot de passe incorrect");
  }
  
  if (!verifyPassword(credentials.password, user.password)) {
    throw new Error("Nom d'utilisateur ou mot de passe incorrect");
  }
  
  return user;
}

/**
 * Middleware d'authentification
 */
export function authenticate(req: Request, res: Response, next: NextFunction) {
  if (!req.session.userId) {
    return res.status(401).json({ message: "Authentication required" });
  }

  const sessionUser = req.session.user as User | undefined;

  // If session user is missing or stale (no id), refresh from DB
  if (!sessionUser || !sessionUser.id) {
    storage.getUser(req.session.userId).then(user => {
      if (!user) {
        return res.status(401).json({ message: "User not found" });
      }
      const { password, ...userWithoutPassword } = user as any;
      req.session.user = userWithoutPassword;
      req.user = userWithoutPassword as User;
      next();
    }).catch(() => res.status(500).json({ message: "Authentication error" }));
    return;
  }

  req.user = sessionUser;
  next();
}

/**
 * Middleware d'autorisation basé sur les rôles
 */
export function authorize(roles: string[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.session.userId) {
      return res.status(401).json({ message: "Authentication required" });
    }

    // S'assurer que l'utilisateur est défini sur req
    if (!req.user) {
      req.user = req.session.user as User;
    }

    const userRole = req.user?.role || req.session.user?.role;
    
    if (!userRole || !roles.includes(userRole)) {
      return res.status(403).json({ message: "Unauthorized access" });
    }
    
    next();
  };
}

/**
 * Middleware pour attacher l'utilisateur courant à la requête
 */
export async function currentUser(req: Request, res: Response, next: NextFunction) {
  if (req.session.userId) {
    try {
      const user = await storage.getUser(req.session.userId);
      if (user) {
        // Store only sanitized user in session (no password)
        const { password, ...userWithoutPassword } = user;
        req.session.user = userWithoutPassword;
      }
    } catch (error) {
      console.error("Error fetching current user:", error);
    }
  }
  next();
}

/**
 * Alias de authorize() pour plus de clarté dans le code
 * Protège les routes selon le niveau d'accès requis
 * 
 * @param role - Rôle minimum requis ('commercial', 'manager', 'admin', 'global_admin')
 * @returns Middleware d'autorisation
 * 
 * @example
 * // Route accessible uniquement aux managers et admins
 * router.get('/manager/dashboard', authenticate, requireRole('manager'), handler);
 * 
 * // Route accessible uniquement aux admins
 * router.post('/admin/config', authenticate, requireRole('admin'), handler);
 */
export function requireRole(role: 'commercial' | 'manager' | 'brand_manager' | 'admin' | 'global_admin') {
  const roleHierarchy: Record<string, string[]> = {
    'commercial': ['commercial', 'manager', 'brand_manager', 'admin', 'global_admin'],
    'manager': ['manager', 'brand_manager', 'admin', 'global_admin'],
    'brand_manager': ['brand_manager', 'admin', 'global_admin'],
    'admin': ['admin', 'global_admin'],
    'global_admin': ['global_admin']
  };
  
  return authorize(roleHierarchy[role]);
}

// ============================================================================
// RBAC & Multi-tenant Middlewares
// ============================================================================

/**
 * Middleware requiring authentication (alias for authenticate)
 */
export const requireAuth = authenticate;

/**
 * Middleware requiring active subscription
 * Checks if the user's shop has an active subscription or is within grace period
 */
export function requireActiveSubscription(req: Request, res: Response, next: NextFunction) {
  // If not authenticated, fail
  if (!req.session.userId || !req.user) {
    return res.status(401).json({ 
      ok: false, 
      code: "AUTHENTICATION_REQUIRED",
      message: "Authentication required" 
    });
  }

  // If user has no shop, they can't have a subscription (global admin exception)
  if (!req.user.shopId) {
    // Allow global admins without shop
    if (req.user.role === "global_admin") {
      return next();
    }
    return res.status(402).json({ 
      ok: false, 
      code: "SUBSCRIPTION_REQUIRED",
      message: "No shop associated with this account" 
    });
  }

  // Get shop's subscription
  storage.getSubscriptionByShopId(req.user.shopId)
    .then((subscription) => {
      if (!subscription) {
        return res.status(402).json({ 
          ok: false, 
          code: "SUBSCRIPTION_REQUIRED",
          message: "No active subscription found" 
        });
      }

      // Check if subscription is active
      if (subscription.status === "active") {
        return next();
      }

      // Check if within grace period
      if (subscription.graceUntil) {
        const now = new Date();
        const graceUntil = new Date(subscription.graceUntil);
        if (now <= graceUntil) {
          return next();
        }
      }

      // Subscription expired or invalid
      return res.status(402).json({ 
        ok: false, 
        code: "SUBSCRIPTION_EXPIRED",
        message: "Subscription has expired",
        data: {
          status: subscription.status,
          endDate: subscription.endDate,
          graceUntil: subscription.graceUntil
        }
      });
    })
    .catch((error: Error) => {
      console.error("Error checking subscription:", error);
      return res.status(500).json({ 
        ok: false, 
        message: "Error checking subscription status" 
      });
    });
}

/**
 * Middleware to check if user belongs to the specified shop
 * Use after requireAuth and when route contains :shopId parameter
 */
export function requireShopAccess(req: Request, res: Response, next: NextFunction) {
  const shopId = parseInt(req.params.shopId);
  
  if (!req.user) {
    return res.status(401).json({ 
      ok: false, 
      message: "Authentication required" 
    });
  }

  // Global admin can access all shops
  if (req.user.role === "global_admin") {
    return next();
  }

  // Check if user belongs to the shop
  if (req.user.shopId !== shopId) {
    return res.status(403).json({ 
      ok: false, 
      code: "SHOP_ACCESS_DENIED",
      message: "You don't have access to this shop" 
    });
  }

  next();
}