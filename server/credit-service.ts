import { db } from "./db";
import { users, shops, creditTransactions, creditPackages, CreditPackage, CreditTransaction } from "@shared/schema";
import { eq, desc, and, sql } from "drizzle-orm";
import Stripe from "stripe";

// Initialiser Stripe
const stripe = process.env.STRIPE_SECRET_KEY 
  ? new Stripe(process.env.STRIPE_SECRET_KEY, { apiVersion: '2025-04-30.basil' })
  : null;

// Coût en crédits pour une évaluation
const EVALUATION_CREDIT_COST = 1;

class CreditService {
  /**
   * Récupère le shopId d'un utilisateur
   */
  private async getUserShopId(userId: number): Promise<number | null> {
    const [user] = await db.select({ shopId: users.shopId })
      .from(users)
      .where(eq(users.id, userId));
    
    return user?.shopId || null;
  }

  /**
   * Vérifie si un utilisateur (via sa boutique) a suffisamment de crédits
   */
  async hasEnoughCredits(userId: number, amount: number = EVALUATION_CREDIT_COST): Promise<boolean> {
    const shopId = await this.getUserShopId(userId);
    if (!shopId) {
      console.warn(`User ${userId} does not have an associated shop`);
      return false;
    }

    const [shop] = await db.select({ credits: shops.credits })
      .from(shops)
      .where(eq(shops.id, shopId));
    
    return shop ? (shop.credits || 0) >= amount : false;
  }

  /**
   * Consomme des crédits pour une évaluation (au niveau boutique)
   */
  async useCreditsForEvaluation(userId: number, tradeInId: number): Promise<boolean> {
    const shopId = await this.getUserShopId(userId);
    if (!shopId) {
      console.error(`User ${userId} does not have an associated shop`);
      return false;
    }

    return this.updateShopCredits(shopId, -EVALUATION_CREDIT_COST, {
      type: 'usage',
      description: `Évaluation d'un appareil par utilisateur ${userId} (Trade-In ID: ${tradeInId})`,
      tradeInId,
      userId
    });
  }

  /**
   * Met à jour le solde de crédits d'une boutique (nouvelle méthode principale)
   */
  async updateShopCredits(
    shopId: number,
    amount: number,
    transactionInfo: {
      type: 'purchase' | 'usage' | 'refund' | 'admin_adjustment',
      description?: string,
      stripePaymentIntentId?: string,
      tradeInId?: number,
      userId?: number
    }
  ): Promise<boolean> {
    const [shop] = await db.select({ credits: shops.credits })
      .from(shops)
      .where(eq(shops.id, shopId));

    if (!shop) return false;

    const currentCredits = shop.credits || 0;

    // Empêcher le solde de devenir négatif
    if (currentCredits + amount < 0) return false;

    const newBalance = currentCredits + amount;

    try {
      // Mettre à jour les crédits de la boutique
      await db.update(shops)
        .set({ credits: newBalance, updatedAt: new Date() })
        .where(eq(shops.id, shopId));

      // Enregistrer la transaction (toujours associée à un utilisateur pour l'historique)
      if (transactionInfo.userId) {
        await db.insert(creditTransactions).values({
          userId: transactionInfo.userId,
          amount,
          balanceAfter: newBalance,
          type: transactionInfo.type,
          sourceType: transactionInfo.type === 'purchase' ? 'package_purchase' : transactionInfo.type === 'usage' ? 'trade_in' : 'admin_bonus',
          description: transactionInfo.description,
          tradeInId: transactionInfo.tradeInId
        });
      }

      return true;
    } catch (error) {
      console.error('Error updating shop credits:', error);
      return false;
    }
  }

  /**
   * Met à jour le solde de crédits d'un utilisateur (DEPRECATED - utiliser updateShopCredits)
   * Conservé pour rétrocompatibilité
   */
  async updateUserCredits(
    userId: number,
    amount: number,
    transactionInfo: {
      type: 'purchase' | 'usage' | 'refund' | 'admin_adjustment',
      description?: string,
      stripePaymentIntentId?: string,
      tradeInId?: number
    }
  ): Promise<boolean> {
    const [user] = await db.select({ credits: users.credits })
      .from(users)
      .where(eq(users.id, userId));

    if (!user) return false;

    // Empêcher le solde de devenir négatif
    if (user.credits + amount < 0) return false;

    const newBalance = user.credits + amount;

    try {
      // Mettre à jour les crédits de l'utilisateur
      await db.update(users)
        .set({ credits: newBalance })
        .where(eq(users.id, userId));

      // Enregistrer la transaction
      await db.insert(creditTransactions).values({
        userId,
        amount,
        balanceAfter: newBalance,
        type: transactionInfo.type,
        sourceType: transactionInfo.type === 'purchase' ? 'package_purchase' : transactionInfo.type === 'usage' ? 'trade_in' : 'admin_bonus',
        description: transactionInfo.description,
        tradeInId: transactionInfo.tradeInId
      });

      return true;
    } catch (error) {
      console.error('Error updating credits:', error);
      return false;
    }
  }

  /**
   * Récupère l'historique des transactions d'un utilisateur
   */
  async getUserTransactions(userId: number): Promise<CreditTransaction[]> {
    return db.select()
      .from(creditTransactions)
      .where(eq(creditTransactions.userId, userId))
      .orderBy(desc(creditTransactions.id));
  }

  /**
   * Récupère les forfaits de crédits disponibles
   */
  async getAvailablePackages(): Promise<CreditPackage[]> {
    return db.select()
      .from(creditPackages)
      .where(eq(creditPackages.active, true));
  }

  /**
   * Crée une intention de paiement Stripe pour l'achat de crédits
   */
  async createPaymentIntent(userId: number, packageId: number): Promise<{ clientSecret: string } | null> {
    if (!stripe) {
      console.error('Stripe is not configured');
      return null;
    }

    try {
      // Récupérer les informations de l'utilisateur
      const [user] = await db.select()
        .from(users)
        .where(eq(users.id, userId));
      
      if (!user) return null;

      // Récupérer le forfait
      const [creditPackage] = await db.select()
        .from(creditPackages)
        .where(and(eq(creditPackages.id, packageId), eq(creditPackages.active, true)));
      
      if (!creditPackage) return null;

      // Créer ou récupérer le client Stripe
      let customerId = user.stripeCustomerId;
      if (!customerId) {
        const customer = await stripe.customers.create({
          email: user.email,
          name: user.username
        });
        
        customerId = customer.id;
        
        // Sauvegarder l'ID client Stripe
        await db.update(users)
          .set({ stripeCustomerId: customerId })
          .where(eq(users.id, userId));
      }

      // Créer l'intention de paiement
      const paymentIntent = await stripe.paymentIntents.create({
        amount: creditPackage.price, // Le prix est déjà en centimes
        currency: 'eur',
        customer: customerId,
        metadata: {
          userId: userId.toString(),
          packageId: packageId.toString(),
          credits: creditPackage.credits.toString(),
          packageName: creditPackage.name
        }
      });

      return { clientSecret: paymentIntent.client_secret || '' };
    } catch (error) {
      console.error('Error creating payment intent:', error);
      return null;
    }
  }

  /**
   * Traite un paiement réussi (webhook Stripe) - Utilise les crédits boutique
   */
  async handleSuccessfulPayment(paymentIntent: any): Promise<boolean> {
    if (!paymentIntent?.metadata?.userId || !paymentIntent?.metadata?.credits) {
      return false;
    }

    const userId = parseInt(paymentIntent.metadata.userId);
    const credits = parseInt(paymentIntent.metadata.credits);
    const packageName = paymentIntent.metadata.packageName || 'Forfait de crédits';

    const shopId = await this.getUserShopId(userId);
    if (!shopId) {
      console.error(`User ${userId} does not have an associated shop for payment processing`);
      return false;
    }

    return this.updateShopCredits(shopId, credits, {
      type: 'purchase',
      description: `Achat de ${credits} crédits (${packageName}) par utilisateur ${userId}`,
      stripePaymentIntentId: paymentIntent.id,
      userId
    });
  }

  /**
   * Génère un rapport sur l'utilisation des crédits
   */
  async generateCreditUsageReport() {
    // Obtenir le nombre de transactions par utilisateur
    const userStats = await db.execute(sql`
      SELECT 
        u.id,
        u.username,
        u.email,
        u.credits,
        COUNT(DISTINCT ct.id) as totalTransactions,
        COUNT(DISTINCT CASE WHEN ct.type = 'usage' THEN ct.id END) as usageTransactions,
        COUNT(DISTINCT CASE WHEN ct.type = 'purchase' THEN ct.id END) as purchaseTransactions,
        SUM(CASE WHEN ct.type = 'usage' THEN -ct.amount ELSE 0 END) as totalCreditsUsed,
        SUM(CASE WHEN ct.type = 'purchase' THEN ct.amount ELSE 0 END) as totalCreditsPurchased
      FROM users u
      LEFT JOIN credit_transactions ct ON u.id = ct.user_id
      GROUP BY u.id, u.username, u.email, u.credits
      ORDER BY totalCreditsUsed DESC
    `);

    return userStats.rows;
  }

  /**
   * Obtient les statistiques d'utilisation par évaluation
   */
  async getTradeInCreditStats() {
    const tradeInStats = await db.execute(sql`
      SELECT 
        t.id,
        t.device_type,
        t.device_model,
        t.status,
        u.username,
        u.email,
        ct.amount as credits_used,
        t.created_at
      FROM trade_ins t
      JOIN users u ON t.user_id = u.id
      JOIN credit_transactions ct ON t.id = ct.trade_in_id
      WHERE ct.type = 'usage'
      ORDER BY t.created_at DESC
    `);

    return tradeInStats.rows;
  }
}

export const creditService = new CreditService();