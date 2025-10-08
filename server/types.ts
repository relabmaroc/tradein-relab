import { User } from "../shared/schema";
import { Request } from "express";
import 'express-session';

// Safe session user type without sensitive data
export type SessionUser = Omit<User, 'password'>;

// Augment express-session module to add custom session data
declare module 'express-session' {
  interface SessionData {
    userId?: number;
    user?: SessionUser; // Use sanitized user without password
  }
}

// Extend Express Request for user property
declare global {
  namespace Express {
    interface Request {
      user?: User;
      dryRun?: boolean;
    }
  }
}

// Authenticated request type for routes that require authentication
export type AuthenticatedRequest = Request & {
  user: User;
  session: Request['session'] & {
    userId: number;
    user: User;
  };
};

// Error handling utility
export function getErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }
  if (typeof error === 'string') {
    return error;
  }
  return 'Unknown error occurred';
}