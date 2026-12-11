This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## WhatsApp notifications for catalog orders

Apply the migrations in `supabase/migrations` in filename order. Set the receiving number under **Admin → Settings → WhatsApp**. Use a separate registered WhatsApp Cloud API sender number.

Create a WhatsApp template with positional body parameters and sample values for Meta approval. Use the following body:

```text
New catalog order
Name: {{1}}
WhatsApp: {{2}}
Fulfilment: {{3}}
Requested date: {{4}}
Items: {{5}}
Total: {{6}}
Order reference: {{7}}
Open Catalog Orders in the admin dashboard for details.
```

For local Next.js or Vinext development, use the variable names in `.env.example` in your project-root `.env.local`. Keep the existing `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` values for regular app requests. Restart the dev server after changing the file.

For deployed Vinext on Cloudflare, add the variables under **Workers & Pages → kembang-petali → Settings → Variables and Secrets**. Set `SUPABASE_SECRET_KEY` and `WHATSAPP_ACCESS_TOKEN` as Worker secrets. The existing Worker Node.js compatibility configuration exposes runtime secrets via `process.env`. If you use `.dev.vars` with the Cloudflare Vite plugin locally, include the required values there because it takes precedence over dotenv files for Worker bindings.

Configure these additional server variables to enable WhatsApp notifications:

| Variable | Value |
| --- | --- |
| `WHATSAPP_ACCESS_TOKEN` | Meta token with WhatsApp messaging access |
| `WHATSAPP_PHONE_NUMBER_ID` | Cloud API sender’s Phone Number ID |
| `WHATSAPP_GRAPH_VERSION` | Graph API version from the Meta API setup, including the leading `v` |
| `WHATSAPP_ORDER_TEMPLATE` | Approved template name |
| `WHATSAPP_ORDER_TEMPLATE_LANGUAGE` | Approved template language code, defaults to `en_US` |
| `SUPABASE_SECRET_KEY` | `sb_secret_…` key from **Supabase → Project Settings → API Keys** for the same project as the app |

Keep the Supabase secret key and Meta token server-side and out of source control. Replace the old server key binding with `SUPABASE_SECRET_KEY` wherever you configure the app. The existing WhatsApp migration still grants the RPC to the Postgres `service_role` role, which the new secret key uses. Checkout saves the order before attempting the notification. Each order is claimed once so repeat checkout submissions do not resend it. Failed sends are logged by order reference and require manual follow-up from Catalog Orders.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
