import { compareSync, hashSync } from 'bcrypt';
import { Request, Response, NextFunction } from 'express';
import { storage } from './storage';
import { InsertUser, LoginUserInput, RegisterUserInput } from '@shared/schema';

const SALT_ROUNDS = 10;

// Hash password before storing
export function hashPassword(password: string): string {
  return hashSync(password, SALT_ROUNDS);
}

// Verify password
export function verifyPassword(password: string, hashedPassword: string): boolean {
  return compareSync(password, hashedPassword);
}

// Register a new user
export async function registerUser(userData: RegisterUserInput) {
  // Check if user exists
  const existingUser = await storage.getUserByUsername(userData.username);
  const existingEmail = await storage.getUserByEmail(userData.email);
  
  if (existingUser) {
    throw new Error('Username already exists');
  }
  
  if (existingEmail) {
    throw new Error('Email already exists');
  }

  // Hash password and create user
  const hashedPassword = hashPassword(userData.password);
  
  const newUser: InsertUser = {
    username: userData.username,
    password: hashedPassword,
    email: userData.email,
    phone: userData.phone,
    role: 'user', // Default role for new registrations
  };

  return storage.createUser(newUser);
}

// Login a user
export async function loginUser(credentials: LoginUserInput) {
  const user = await storage.getUserByUsername(credentials.username);
  
  if (!user) {
    throw new Error('Invalid username or password');
  }
  
  const isPasswordValid = verifyPassword(credentials.password, user.password);
  
  if (!isPasswordValid) {
    throw new Error('Invalid username or password');
  }
  
  // Don't return the password in the response
  const { password, ...userWithoutPassword } = user;
  return userWithoutPassword;
}

// Authentication middleware
export function authenticate(req: Request, res: Response, next: NextFunction) {
  const user = req.session.user;
  
  if (!user) {
    return res.status(401).json({ message: 'Authentication required' });
  }
  
  next();
}

// Authorization middleware
export function authorize(roles: string[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    const user = req.session.user;
    
    if (!user) {
      return res.status(401).json({ message: 'Authentication required' });
    }
    
    if (!roles.includes(user.role)) {
      return res.status(403).json({ message: 'Insufficient permissions' });
    }
    
    next();
  };
}

// Current user middleware - attaches user to request if authenticated
export async function currentUser(req: Request, res: Response, next: NextFunction) {
  const userId = req.session.userId;
  
  if (userId) {
    try {
      const user = await storage.getUser(userId);
      if (user) {
        const { password, ...userWithoutPassword } = user;
        req.user = userWithoutPassword;
      }
    } catch (error) {
      console.error('Error retrieving current user:', error);
    }
  }
  
  next();
}
