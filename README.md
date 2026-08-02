# PaystackCentralWebhookRouter

One Paystack webhook. Multiple projects.

Paystack only lets you set **one** webhook URL per account. If you have a few apps or services sharing that same account, you're stuck — you can't just give each of them their own webhook.

This little router sits in the middle. You point Paystack at it once, tag your transactions with a project name, and it forwards each event to the right place.

---

## Why bother

You've got more than one project using the same Paystack account.  
You want clean, separate webhook handlers in each project.  
Paystack won't let you register multiple webhook URLs for one account.

So you run this router, set one webhook URL in the Paystack dashboard, and let it sort the events for you.

---

## What it does

- Checks the Paystack signature so you know the request is real
- Looks at `metadata.project` to figure out which of your apps should get the event
- Forwards the original payload (your existing handlers don't need to change much)
- Adds an `x-internal-secret` header so your apps can trust it came from the router
- Ignores events you don't care about
- Returns 200 for unknown projects so Paystack doesn't keep retrying them

---

## Quick start

1. Clone the repo
2. Copy the example env and fill it in:

```bash
cp .env.example .env.local
```

3. Install and run locally, or just deploy it:

```bash
npm install
npm run dev
```

The easiest way to host this is on **Vercel**. Push the repo, add your environment variables in the Vercel dashboard, and deploy. It takes a couple of minutes.

4. In your Paystack dashboard, set the webhook URL to:

```
https://your-domain.com/api/paystack/webhook
```

That's it.

---

## Environment variables

### Required

| Variable | What it's for |
|----------|---------------|
| `PAYSTACK_SECRET_KEY` | Your Paystack secret key. Used to verify the signature. |
| `INTERNAL_WEBHOOK_SECRET` | A long random string you make up. The router sends this as a header so your apps know the request is legit. |
| `PROJECT_WEBHOOKS` | A JSON object that maps project names to the webhook URLs of your apps. |

Example for `PROJECT_WEBHOOKS`:

```bash
PROJECT_WEBHOOKS='{
  "my-saas": "https://my-saas.com/api/webhooks/paystack",
  "billing": "https://billing.example.com/paystack",
  "side-project": "https://side-project.vercel.app/api/paystack"
}'
```

### Optional

| Variable | What it's for | Default |
|----------|---------------|---------|
| `FORWARD_EVENTS` | Comma-separated list of events you actually want forwarded | `charge.success,subscription.create,subscription.disable,subscription.not_renew,invoice.payment_failed` |
| `DEFAULT_PROJECT` | Project to use if `metadata.project` is missing | None (the request gets rejected) |

---

## How the routing works

1. Paystack hits `/api/paystack/webhook`
2. The router checks the signature
3. If the event isn't in your allowed list, it just returns 200 and moves on
4. It looks for a project name in this order:
   - `data.metadata.project`
   - `data.plan.metadata.project`
   - `data.customer.metadata.project`
   - `DEFAULT_PROJECT` (only if you set one)
5. It finds the matching URL in `PROJECT_WEBHOOKS` and forwards the original payload, plus the internal secret header

### Tagging your transactions

When you initialize a payment or subscription, just put the project name in the metadata:

```js
const response = await paystack.transaction.initialize({
  email: "customer@example.com",
  amount: 500000,
  metadata: {
    project: "my-saas",   // this is what the router looks for
    // anything else you need...
  },
});
```

Same idea when creating plans or subscriptions — stick `project` in the metadata and Paystack will send it back in the webhook.

---

## Securing your apps

Every request the router forwards includes this header:

```
x-internal-secret: <whatever you put in INTERNAL_WEBHOOK_SECRET>
```

In each of your apps, check it:

```ts
const secret = req.headers.get("x-internal-secret");
if (secret !== process.env.INTERNAL_WEBHOOK_SECRET) {
  return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
}
```

Use the same secret value in the router and in all the apps that receive events from it.

---

## Default events

If you don't set `FORWARD_EVENTS`, only these get through:

- `charge.success`
- `subscription.create`
- `subscription.disable`
- `subscription.not_renew`
- `invoice.payment_failed`

Want more (or fewer)? Just set the env var with a comma-separated list.

---

## License

MIT
