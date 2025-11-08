import { Request, Response, NextFunction } from 'express';
import { storage } from '../storage';
import { User } from '@shared/schema';

export interface SubscriptionLimitError {
  error: string;
  limit: number;
  current: number;
  upgradeRequired: boolean;
  suggestedPlan?: string;
}

async function getUserShopAndSubscription(req: Request) {
  if (!req.user) {
    throw new Error('User not authenticated');
  }

  const user = req.user as User;
  
  if (!user.shopId) {
    throw new Error('User not associated with a shop');
  }

  const subscription = await storage.getSubscriptionByShopId(user.shopId);
  if (!subscription) {
    throw new Error('Shop has no active subscription');
  }

  const planConfig = await storage.getPlanConfig(subscription.plan);
  if (!planConfig) {
    throw new Error('Invalid subscription plan');
  }

  return { user, shopId: user.shopId, subscription, planConfig };
}

export function requireUserLimit() {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { shopId, planConfig } = await getUserShopAndSubscription(req);
      
      const currentUserCount = await storage.getShopUserCount(shopId);
      
      if (currentUserCount >= planConfig.maxUsers) {
        return res.status(402).json({
          error: 'User limit reached',
          limit: planConfig.maxUsers,
          current: currentUserCount,
          upgradeRequired: true,
          suggestedPlan: planConfig.planId === 'starter' ? 'professional' : 'enterprise',
          message: `Votre plan ${planConfig.displayName} est limité à ${planConfig.maxUsers} utilisateurs. Vous en avez déjà ${currentUserCount}. Veuillez passer à un plan supérieur.`
        } as SubscriptionLimitError);
      }
      
      next();
    } catch (error) {
      console.error('[Subscription Enforcement] Error checking user limit:', error);
      next(error);
    }
  };
}

export function requireEvaluationLimit() {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { shopId, planConfig } = await getUserShopAndSubscription(req);
      
      const startOfMonth = new Date();
      startOfMonth.setDate(1);
      startOfMonth.setHours(0, 0, 0, 0);
      
      const currentEvaluationCount = await storage.getShopEvaluationCount(shopId, startOfMonth);
      
      if (currentEvaluationCount >= planConfig.maxEvaluationsPerMonth) {
        return res.status(402).json({
          error: 'Evaluation limit reached',
          limit: planConfig.maxEvaluationsPerMonth,
          current: currentEvaluationCount,
          upgradeRequired: true,
          suggestedPlan: planConfig.planId === 'starter' ? 'professional' : 'enterprise',
          message: `Votre plan ${planConfig.displayName} est limité à ${planConfig.maxEvaluationsPerMonth} évaluations par mois. Vous en avez déjà ${currentEvaluationCount}. Veuillez passer à un plan supérieur.`
        } as SubscriptionLimitError);
      }
      
      next();
    } catch (error) {
      console.error('[Subscription Enforcement] Error checking evaluation limit:', error);
      next(error);
    }
  };
}

export function requireFeature(featureName: keyof Pick<
  typeof import('@shared/schema').planConfigs.$inferSelect, 
  'allowAiAnalysis' | 'allowRepairWorkflow' | 'allowWarehouseManagement' | 
  'allowDataWipeProof' | 'allowAdvancedReporting' | 'allowPrioritySupport' | 
  'allowCustomBranding' | 'allowApiAccess'
>) {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { planConfig } = await getUserShopAndSubscription(req);
      
      if (!planConfig[featureName]) {
        const featureNames: Record<string, string> = {
          allowAiAnalysis: 'Analyse IA',
          allowRepairWorkflow: 'Workflow de réparation',
          allowWarehouseManagement: 'Gestion d\'entrepôt',
          allowDataWipeProof: 'Preuve d\'effacement des données',
          allowAdvancedReporting: 'Reporting avancé',
          allowPrioritySupport: 'Support prioritaire',
          allowCustomBranding: 'Marque personnalisée',
          allowApiAccess: 'Accès API'
        };
        
        return res.status(403).json({
          error: 'Feature not available',
          feature: featureName,
          upgradeRequired: true,
          suggestedPlan: planConfig.planId === 'starter' ? 'professional' : 'enterprise',
          message: `La fonctionnalité "${featureNames[featureName]}" n'est pas disponible dans votre plan ${planConfig.displayName}. Veuillez passer à un plan supérieur.`
        });
      }
      
      next();
    } catch (error) {
      console.error('[Subscription Enforcement] Error checking feature access:', error);
      next(error);
    }
  };
}

export function requireActiveSubscription() {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { subscription } = await getUserShopAndSubscription(req);
      
      const now = new Date();
      
      // Allow access if subscription is active
      if (subscription.status === 'active') {
        return next();
      }
      
      // Allow access during grace period (for trial, past_due, canceled, etc.)
      if (subscription.graceUntil && now <= subscription.graceUntil) {
        return next();
      }
      
      // Block access for expired trial
      if (subscription.status === 'trial') {
        return res.status(402).json({
          error: 'Trial period expired',
          expiredAt: subscription.graceUntil,
          message: 'Votre période d\'essai a expiré. Veuillez souscrire à un plan payant pour continuer.'
        });
      }
      
      // Block access for past_due subscriptions after grace period
      if (subscription.status === 'past_due') {
        return res.status(402).json({
          error: 'Payment past due',
          status: subscription.status,
          message: 'Votre paiement est en retard. Veuillez mettre à jour vos informations de paiement pour continuer.'
        });
      }
      
      // Block access for canceled, incomplete, or other invalid statuses
      return res.status(402).json({
        error: 'Subscription not active',
        status: subscription.status,
        message: 'Votre abonnement n\'est pas actif. Veuillez contacter le support ou renouveler votre abonnement.'
      });
    } catch (error) {
      console.error('[Subscription Enforcement] Error checking subscription status:', error);
      next(error);
    }
  };
}
