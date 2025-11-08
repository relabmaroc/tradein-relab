import Stripe from "stripe";
import type { Shop } from "@shared/schema";
import { storage } from "../storage";

if (!process.env.STRIPE_SECRET_KEY) {
  console.warn("[Stripe] STRIPE_SECRET_KEY not configured - billing features will be disabled");
}

export const stripe = process.env.STRIPE_SECRET_KEY
  ? new Stripe(process.env.STRIPE_SECRET_KEY, {
      apiVersion: "2025-04-30.basil",
    })
  : null;

export async function ensureStripeCustomer(shop: Shop): Promise<Stripe.Customer> {
  if (!stripe) {
    throw new Error("Stripe not configured");
  }

  if (shop.stripeCustomerId) {
    try {
      const customer = await stripe.customers.retrieve(shop.stripeCustomerId);
      if (!customer.deleted) {
        return customer as Stripe.Customer;
      }
    } catch (error) {
      console.error(`[Stripe] Failed to retrieve customer ${shop.stripeCustomerId}:`, error);
    }
  }

  const customer = await stripe.customers.create({
    name: shop.name,
    email: shop.email || undefined,
    phone: shop.phone || undefined,
    metadata: {
      shopId: shop.id.toString(),
    },
  });

  await storage.updateShop(shop.id, {
    stripeCustomerId: customer.id,
  });

  console.log(`[Stripe] Created customer ${customer.id} for shop ${shop.id}`);

  return customer;
}

export function mapPlanToPriceId(plan: "starter" | "professional" | "enterprise"): string {
  const envVar = `STRIPE_PRICE_ID_${plan.toUpperCase()}`;
  const priceId = process.env[envVar];

  if (!priceId) {
    throw new Error(`Missing environment variable ${envVar}`);
  }

  return priceId;
}

export async function createCheckoutSession(
  shop: Shop,
  plan: "starter" | "professional" | "enterprise"
): Promise<Stripe.Checkout.Session> {
  if (!stripe) {
    throw new Error("Stripe not configured");
  }

  const customer = await ensureStripeCustomer(shop);
  const priceId = mapPlanToPriceId(plan);
  const baseUrl = process.env.APP_BASE_URL || `https://${process.env.REPL_SLUG}.${process.env.REPL_OWNER}.repl.co`;

  const session = await stripe.checkout.sessions.create({
    customer: customer.id,
    mode: "subscription",
    line_items: [
      {
        price: priceId,
        quantity: 1,
      },
    ],
    success_url: `${baseUrl}/billing/success?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${baseUrl}/billing/cancel`,
    metadata: {
      shopId: shop.id.toString(),
      plan,
    },
  });

  return session;
}

export async function createBillingPortalSession(
  shop: Shop
): Promise<Stripe.BillingPortal.Session> {
  if (!stripe) {
    throw new Error("Stripe not configured");
  }

  const customer = await ensureStripeCustomer(shop);
  const baseUrl = process.env.APP_BASE_URL || `https://${process.env.REPL_SLUG}.${process.env.REPL_OWNER}.repl.co`;

  const session = await stripe.billingPortal.sessions.create({
    customer: customer.id,
    return_url: `${baseUrl}/billing`,
  });

  return session;
}
