export default function Home() {
  return (
    <div className="flex flex-col flex-1 items-center justify-center bg-zinc-50 font-sans dark:bg-black">
      <main className="flex flex-1 w-full max-w-2xl flex-col items-center justify-center gap-10 px-6 py-24 text-center">
        <div className="flex flex-col items-center gap-4">
          <h1 className="text-3xl font-semibold tracking-tight text-black dark:text-zinc-50 sm:text-4xl">
            PaystackCentralWebhookRouter
          </h1>
          <p className="max-w-md text-lg leading-relaxed text-zinc-600 dark:text-zinc-400">
            One Paystack webhook URL. Many of your own projects.
            Self-hosted, open source, and focused only on Paystack.
          </p>
        </div>

        <div className="w-full rounded-2xl border border-zinc-200 bg-white p-6 text-left shadow-sm dark:border-zinc-800 dark:bg-zinc-950">
          <h2 className="mb-3 text-sm font-medium uppercase tracking-wider text-zinc-500">
            How it works
          </h2>
          <ol className="list-decimal space-y-2 pl-5 text-sm leading-relaxed text-zinc-700 dark:text-zinc-300">
            <li>
              Point your Paystack dashboard webhook to{" "}
              <code className="rounded bg-zinc-100 px-1.5 py-0.5 text-xs dark:bg-zinc-900">
                /api/paystack/webhook
              </code>
            </li>
            <li>
              When you initialize a transaction or subscription, set{" "}
              <code className="rounded bg-zinc-100 px-1.5 py-0.5 text-xs dark:bg-zinc-900">
                metadata.project
              </code>
            </li>
            <li>
              This router verifies the signature and forwards the event to the
              matching project URL you configured
            </li>
          </ol>
        </div>

        <p className="text-sm text-zinc-500 dark:text-zinc-500">
          See the README for environment variables and full setup instructions.
        </p>
      </main>
    </div>
  );
}
