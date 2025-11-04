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
    role: userData.role || "client", // Rôle par défaut
    credits: 0, // Crédits initiaux
  };

  return await storage.createUser(newUser);
}

/**
 * Authentifie un utilisateur
 */
export async function loginUser(credentials: LoginUserInput) {
  const user = await storage.getUserByUsername(credentials.username);
  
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
  
  // Ajouter l'utilisateur à l'objet req pour faciliter l'accès dans les routes
  req.user = req.session.user as User;
  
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
 * @param role - Rôle minimum requis ('client', 'manager', 'admin')
 * @returns Middleware d'autorisation
 * 
 * @example
 * // Route accessible uniquement aux managers et admins
 * router.get('/manager/dashboard', authenticate, requireRole('manager'), handler);
 * 
 * // Route accessible uniquement aux admins
 * router.post('/admin/config', authenticate, requireRole('admin'), handler);
 */
export function requireRole(role: 'client' | 'manager' | 'admin') {
  const roleHierarchy: Record<string, string[]> = {
    'client': ['client', 'manager', 'admin'],
    'manager': ['manager', 'admin'],
    'admin': ['admin']
  };
  
  return authorize(roleHierarchy[role]);
}