import type { User } from "@shared/schema";

// Define role scopes
export const ROLE_SCOPES: Record<string, Scope[]> = {
  commercial: [
    "read:own", // Can read their own data (estimations, profile)
  ],
  manager: [
    "read:own",
    "read:shop", // Can read shop data
    "write:shop.users", // Can create/edit commercial users
    "read:shop.subscription", // Can read subscription status
  ],
  admin: [
    "read:own",
    "read:shop",
    "write:shop", // Full shop write access
    "write:shop.users", // Can manage all users
    "write:shop.subscription", // Can manage subscription
  ],
  // Global admin (internal - super user)
  global_admin: [
    "admin:*", // Full access across all shops
    "read:all",
    "write:all",
  ],
};

export type Scope = 
  | "read:own" 
  | "read:shop" 
  | "write:shop.users" 
  | "read:shop.subscription" 
  | "write:shop" 
  | "write:shop.subscription" 
  | "admin:*" 
  | "read:all" 
  | "write:all";

export type Role = "commercial" | "manager" | "admin" | "global_admin";

/**
 * Check if a user has a specific scope
 */
export function hasScope(user: User | null | undefined, scope: Scope): boolean {
  if (!user || !user.role) return false;
  
  const role = user.role as Role;
  const scopes = ROLE_SCOPES[role] || [];
  
  // Check for wildcard admin scope
  if (scopes.includes("admin:*")) return true;
  
  // Check for exact scope match
  return scopes.includes(scope);
}

/**
 * Check if a user has ANY of the specified scopes
 */
export function hasAnyScope(user: User | null | undefined, scopes: Scope[]): boolean {
  return scopes.some((scope) => hasScope(user, scope));
}

/**
 * Check if a user has ALL of the specified scopes
 */
export function hasAllScopes(user: User | null | undefined, scopes: Scope[]): boolean {
  return scopes.every((scope) => hasScope(user, scope));
}

/**
 * Check if a user belongs to a specific shop
 */
export function belongsToShop(user: User | null | undefined, shopId: number): boolean {
  if (!user) return false;
  
  // Global admin can access all shops
  if (hasScope(user, "admin:*" as Scope)) return true;
  
  // Check if user's shopId matches
  return user.shopId === shopId;
}

/**
 * Check if a user is a global admin
 */
export function isGlobalAdmin(user: User | null | undefined): boolean {
  if (!user) return false;
  return hasScope(user, "admin:*" as Scope);
}

/**
 * Get all scopes for a user's role
 */
export function getUserScopes(user: User | null | undefined): Scope[] {
  if (!user || !user.role) return [];
  
  const role = user.role as Role;
  return ROLE_SCOPES[role] || [];
}
