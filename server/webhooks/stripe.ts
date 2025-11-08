import { Router, type Request, type Response } from "express";
import express from "express";
import Stripe from "stripe";
import { stripe } from "../services/stripe";
import { storage } from "../storage";
import type { Subscription as DBSubscription } from "@shared/schema";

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

async function handleSubscriptionUpsert(stripeSubscription: Stripe.Subscription) {
  const customerId = stripeSubscription.customer as string;

  const shop = await storage.getShopByStripeCustomerId(customerId);
  if (!shop) {
    console.error(`[Stripe Webhook] Shop not found for customer ${customerId}`);
    return;
  }

  const priceId: string = stripeSubscription.items.data[0]?.price.id || "";
  const plan = mapStripePriceToPlan(priceId);
  const internalStatus = mapStripeStatusToInternal(stripeSubscription.status);
  const periodEnd: number = (stripeSubscription as any).current_period_end;
  const currentPeriodEnd = new Date(periodEnd * 1000);

  const existingSubscription = await storage.getSubscriptionByShopId(shop.id);

  const subscriptionData: any = {
    shopId: shop.id,
    plan,
    status: internalStatus,
    stripeSubscriptionId: stripeSubscription.id,
    currentPeriodEnd,
    renewalDate: currentPeriodEnd,
    updatedAt: new Date(),
  };

  if (internalStatus === "trial" || stripeSubscription.status === "trialing") {
    subscriptionData.graceUntil = currentPeriodEnd;
  }

  if (internalStatus === "canceled") {
    subscriptionData.endDate = currentPeriodEnd;
    subscriptionData.graceUntil = currentPeriodEnd;
  }

  if (internalStatus === "past_due") {
    const graceDays = 7;
    const graceUntil = new Date();
    graceUntil.setDate(graceUntil.getDate() + graceDays);
    subscriptionData.graceUntil = graceUntil;
  }

  if (existingSubscription) {
    await storage.updateSubscription(existingSubscription.id, subscriptionData);
    console.log(`[Stripe Webhook] Updated subscription ${stripeSubscription.id} for shop ${shop.id}`);
  } else {
    await storage.createSubscription({
      ...subscriptionData,
      startDate: new Date(stripeSubscription.created * 1000),
    });
    console.log(`[Stripe Webhook] Created subscription ${stripeSubscription.id} for shop ${shop.id}`);
  }
}

async function handleSubscriptionDeleted(stripeSubscription: Stripe.Subscription) {
  const customerId = stripeSubscription.customer as string;

  const shop = await storage.getShopByStripeCustomerId(customerId);
  if (!shop) {
    console.error(`[Stripe Webhook] Shop not found for customer ${customerId}`);
    return;
  }

  const existingSubscription = await storage.getSubscriptionByShopId(shop.id);
  if (existingSubscription) {
    const periodEnd: number = (stripeSubscription as any).current_period_end;
    const paidThroughDate = periodEnd ? new Date(periodEnd * 1000) : new Date();
    
    await storage.updateSubscription(existingSubscription.id, {
      status: "canceled",
      endDate: paidThroughDate,
      graceUntil: paidThroughDate,
      updatedAt: new Date(),
    });
    console.log(`[Stripe Webhook] Canceled subscription for shop ${shop.id}, access until ${paidThroughDate.toISOString()}`);
  }
}

function mapStripePriceToPlan(priceId: string): string {
  if (priceId === process.env.STRIPE_PRICE_ID_STARTER) return "starter";
  if (priceId === process.env.STRIPE_PRICE_ID_PROFESSIONAL) return "professional";
  if (priceId === process.env.STRIPE_PRICE_ID_ENTERPRISE) return "enterprise";
  
  console.warn(`[Stripe Webhook] Unknown price ID: ${priceId}, defaulting to starter`);
  return "starter";
}

function mapStripeStatusToInternal(stripeStatus: string): string {
  switch (stripeStatus) {
    case "trialing":
      return "trial";
    case "active":
      return "active";
    case "past_due":
      return "past_due";
    case "canceled":
    case "unpaid":
    case "incomplete":
    case "incomplete_expired":
      return "canceled";
    default:
      console.warn(`[Stripe Webhook] Unknown Stripe status: ${stripeStatus}, defaulting to canceled`);
      return "canceled";
  }
}

export { router as stripeWebhookRouter };
