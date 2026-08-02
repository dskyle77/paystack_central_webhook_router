import { NextResponse } from "next/server";
import { createHmac } from "crypto";

/**
 * PaystackCentralWebhookRouter
 *
 * Receives Paystack webhooks, verifies the signature, optionally filters
 * events, resolves the target project from metadata, and forwards the
 * original payload to the matching internal webhook URL.
 */

const DEFAULT_FORWARD_EVENTS = [
  "charge.success",
  "subscription.create",
  "subscription.disable",
  "subscription.not_renew",
  "invoice.payment_failed",
];

type PaystackEvent = {
  event?: string;
  data?: {
    status?: string;
    metadata?: { project?: string; [key: string]: unknown };
    plan?: { metadata?: { project?: string; [key: string]: unknown } };
    customer?: { metadata?: { project?: string; [key: string]: unknown } };
    [key: string]: unknown;
  };
};

function getProjectWebhooks(): Record<string, string> {
  const raw = process.env.PROJECT_WEBHOOKS;
  if (!raw) {
    console.error("PROJECT_WEBHOOKS is not set");
    return {};
  }

  try {
    const parsed = JSON.parse(raw);
    if (
      typeof parsed !== "object" ||
      parsed === null ||
      Array.isArray(parsed)
    ) {
      throw new Error("Must be a plain JSON object");
    }
    return parsed as Record<string, string>;
  } catch (err) {
    console.error("Invalid PROJECT_WEBHOOKS JSON:", err);
    return {};
  }
}

function getForwardEvents(): Set<string> {
  const raw = process.env.FORWARD_EVENTS;
  if (!raw) {
    return new Set(DEFAULT_FORWARD_EVENTS);
  }

  return new Set(
    raw
      .split(",")
      .map((e) => e.trim())
      .filter(Boolean),
  );
}

function resolveProject(event: PaystackEvent): string | undefined {
  const data = event.data;

  const fromMeta =
    data?.metadata?.project ||
    data?.plan?.metadata?.project ||
    data?.customer?.metadata?.project;

  if (typeof fromMeta === "string" && fromMeta.trim()) {
    return fromMeta.trim();
  }

  // Optional fallback — disabled unless DEFAULT_PROJECT is set
  const fallback = process.env.DEFAULT_PROJECT;
  return fallback?.trim() || undefined;
}

export async function POST(req: Request) {
  const paystackSecret = process.env.PAYSTACK_SECRET_KEY;
  const internalSecret = process.env.INTERNAL_WEBHOOK_SECRET;

  if (!paystackSecret || !internalSecret) {
    console.error(
      "Missing required env: PAYSTACK_SECRET_KEY or INTERNAL_WEBHOOK_SECRET",
    );
    return NextResponse.json(
      { error: "Server misconfigured" },
      { status: 500 },
    );
  }

  try {
    const rawBody = await req.text();
    const signature = req.headers.get("x-paystack-signature");

    if (!signature) {
      return NextResponse.json({ error: "Missing signature" }, { status: 401 });
    }

    const expected = createHmac("sha512", paystackSecret)
      .update(rawBody)
      .digest("hex");

    if (signature !== expected) {
      console.warn("Invalid Paystack signature");
      return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
    }

    const event = JSON.parse(rawBody) as PaystackEvent;
    const eventName = String(event.event || "");
    const forwardEvents = getForwardEvents();

    // Ignore events that are not in the allow-list
    if (!forwardEvents.has(eventName)) {
      return NextResponse.json({ received: true });
    }

    // charge.success must actually be successful
    if (eventName === "charge.success" && event.data?.status !== "success") {
      return NextResponse.json({ received: true });
    }

    const project = resolveProject(event);

    if (!project) {
      console.error(
        "Could not resolve project. Set metadata.project when initializing the transaction/subscription, or set DEFAULT_PROJECT.",
      );
      return NextResponse.json(
        { error: "Missing project in metadata" },
        { status: 400 },
      );
    }

    const projectWebhooks = getProjectWebhooks();
    const targetUrl = projectWebhooks[project];

    if (!targetUrl) {
      console.warn(`No webhook configured for project: ${project}`);
      // Return 200 so Paystack does not keep retrying unknown projects
      return NextResponse.json({ received: true });
    }

    const response = await fetch(targetUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-internal-secret": internalSecret,
      },
      body: rawBody,
    });

    const data = await response.json().catch(() => ({}));
    return NextResponse.json(data, { status: response.status });
  } catch (err) {
    console.error("Webhook router error:", err);
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}
