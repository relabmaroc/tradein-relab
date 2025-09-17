import { User } from "../shared/schema";

// Extend Express types for session and request
declare global {
  namespace Express {
    interface Request {
      user?: User;
    }
    
    interface Session {
      userId?: number;
      user?: User;
    }
  }
}

// Make this file a module to avoid global scope pollution
export {};