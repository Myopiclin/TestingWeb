
import Stripe from "stripe";

export const config = {
  api: {
    bodyParser: false
  }
};

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);

async function readRawBody(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  return Buffer.concat(chunks);
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).send("Method not allowed");
  }

  const signature = req.headers["stripe-signature"];

  if (!signature || !process.env.STRIPE_WEBHOOK_SECRET) {
    return res.status(400).send("Webhook configuration missing");
  }

  let event;

  try {
    const body = await readRawBody(req);
    event = stripe.webhooks.constructEvent(
      body,
      signature,
      process.env.STRIPE_WEBHOOK_SECRET
    );
  } catch (error) {
    return res.status(400).send("Invalid webhook signature");
  }

  try {
    switch (event.type) {
      case "setup_intent.succeeded":
        console.log("Card setup succeeded:", event.data.object.id);
        break;

      case "setup_intent.setup_failed":
        console.log("Card setup failed:", event.data.object.id);
        break;

      case "payment_intent.succeeded":
        console.log("Payment succeeded:", event.data.object.id);
        break;

      case "payment_intent.payment_failed":
        console.log("Payment failed:", event.data.object.id);
        break;

      case "payment_intent.requires_action":
        console.log("Payment requires authentication:", event.data.object.id);
        break;

      default:
        console.log("Unhandled Stripe event:", event.type);
    }

    return res.status(200).json({ received: true });
  } catch (error) {
    console.error("Webhook processing error:", error);
    return res.status(500).send("Webhook processing failed");
  }
}
