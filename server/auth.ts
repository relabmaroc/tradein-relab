import { Request, Response, NextFunction } from "express";
import { RegisterUserInput, LoginUserInput } from "../shared/schema";
import { storage } from "./storage";
import { createHash, randomBytes, timingSafeEqual } from "crypto";

/**
 * Hache un mot de passe avec un sel aléatoire
 */
export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const hash = createHash("sha256");
  hash.update(password + salt);
  return `${hash.digest("hex")}.${salt}`;
}

/**
 * Vérifie un mot de passe par rapport à sa version hachée
 */
export function verifyPassword(password: string, hashedPassword: string): boolean {
  const [hash, salt] = hashedPassword.split(".");
  const passwordHash = createHash("sha256");
  passwordHash.update(password + salt);
  const passwordHashed = passwordHash.digest("hex");
  
  const hashBuffer = Buffer.from(hash, "hex");
  const passwordHashBuffer = Buffer.from(passwordHashed, "hex");
  
  return timingSafeEqual(hashBuffer, passwordHashBuffer);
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

    const userRole = req.session.user?.role;
    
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
        req.session.user = user;
      }
    } catch (error) {
      console.error("Error fetching current user:", error);
    }
  }
  next();
}