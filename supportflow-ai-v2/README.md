# SupportFlow AI

Full-stack AI customer support SaaS foundation with Next.js, Supabase and an OpenAI-compatible LLM.

Run `npm install`, copy `.env.example` to `.env.local`, add credentials, run `supabase/schema.sql` in Supabase SQL Editor, create a workspace membership for your Auth user, then run `npm run dev`.

Supabase browser/server imports are standardized to `@/lib/supabase/client` and `@/lib/supabase/server`. The service-role client is server-only.
