import { Router, type Request, type Response } from "express";
import express from "express";
import Stripe from "stripe";
import { stripe } from "../services/stripe";
import { storage } from "../storage";

const router = Router();

router.post(
  "/stripe",
  express.raw({ type: "application/json" }),
  async (req: Request, res: Response) => {
    if (!stripe) {
      console.warn("[Stripe Webhook] Stripe not configured");
      return res.status(400).send("Stripe not configured");
    }

    const sig = req.headers["stripe-signature"];

    if (!sig) {
      console.error("[Stripe Webhook] No signature found");
      return res.status(400).send("No signature");
    }

    if (!process.env.STRIPE_WEBHOOK_SECRET) {
      console.error("[Stripe Webhook] STRIPE_WEBHOOK_SECRET not configured");
      return res.status(500).send("Webhook secret not configured");
    }

    let event: Stripe.Event;

    try {
      event = stripe.webhooks.constructEvent(
        req.body,
        sig,
        process.env.STRIPE_WEBHOOK_SECRET
      );
    } catch (err) {
      console.error("[Stripe Webhook] Signature verification failed:", err);
      return res.status(400).send(`Webhook Error: ${(err as Error).message}`);
    }

    console.log(`[Stripe Webhook] Received event: ${event.type}`);

    try {
      switch (event.type) {
        case "customer.subscription.created":
        case "customer.subscription.updated":
          await handleSubscriptionUpsert(event.data.object as Stripe.Subscription);
          break;

        case "customer.subscription.deleted":
          await handleSubscriptionDeleted(event.data.object as Stripe.Subscription);
          break;

        case "checkout.session.completed":
          console.log("[Stripe Webhook] Checkout session completed:", event.data.object.id);
          break;

        default:
          console.log(`[Stripe Webhook] Unhandled event type: ${event.type}`);
      }

      res.status(200).json({ received: true });
    } catch (error) {
      console.error("[Stripe Webhook] Error processing event:", error);
      res.status(500).send("Webhook processing error");
    }
  }
);

async function handleSubscriptionUpsert(subscription: Stripe.Subscription) {
  const customerId = subscription.customer as string;

  const shop = await storage.getShopByStripeCustomerId(customerId);
  if (!shop) {
    console.error(`[Stripe Webhook] Shop not found for customer ${customerId}`);
    return;
  }

  const plan = mapStripePriceToPlan(subscription.items.data[0]?.price.id);
  const status = subscription.status;
  const currentPeriodEnd = new Date(subscription.current_period_end * 1000);

  const existingSubscription = await storage.getSubscriptionByShopId(shop.id);

  const subscriptionData = {
    shopId: shop.id,
    plan,
    status,
    stripeSubscriptionId: subscription.id,
    currentPeriodEnd,
    renewalDate: currentPeriodEnd,
    updatedAt: new Date(),
  };

  if (existingSubscription) {
    await storage.updateSubscription(existingSubscription.id, subscriptionData);
    console.log(`[Stripe Webhook] Updated subscription ${subscription.id} for shop ${shop.id}`);
  } else {
    await storage.createSubscription({
      ...subscriptionData,
      startDate: new Date(subscription.created * 1000),
    });
    console.log(`[Stripe Webhook] Created subscription ${subscription.id} for shop ${shop.id}`);
  }
}

async function handleSubscriptionDeleted(subscription: Stripe.Subscription) {
  const customerId = subscription.customer as string;

  const shop = await storage.getShopByStripeCustomerId(customerId);
  if (!shop) {
    console.error(`[Stripe Webhook] Shop not found for customer ${customerId}`);
    return;
  }

  const existingSubscription = await storage.getSubscriptionByShopId(shop.id);
  if (existingSubscription) {
    await storage.updateSubscription(existingSubscription.id, {
      status: "canceled",
      endDate: new Date(),
      graceUntil: undefined,
      updatedAt: new Date(),
    });
    console.log(`[Stripe Webhook] Canceled subscription for shop ${shop.id}`);
  }
}

function mapStripePriceToPlan(priceId: string): string {
  if (priceId === process.env.STRIPE_PRICE_ID_STARTER) return "starter";
  if (priceId === process.env.STRIPE_PRICE_ID_PROFESSIONAL) return "professional";
  if (priceId === process.env.STRIPE_PRICE_ID_ENTERPRISE) return "enterprise";
  
  console.warn(`[Stripe Webhook] Unknown price ID: ${priceId}, defaulting to starter`);
  return "starter";
}

export { router as stripeWebhookRouter };
