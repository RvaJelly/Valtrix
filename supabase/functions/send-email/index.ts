// Voltrix's own sender for Supabase's sign-in emails (the Send Email Hook). See handler.ts for what it sends,
// when, and in which language. It needs the functions' language packs: node i18n/tools/build.mjs --functions
// writes them into supabase/functions/_shared/i18n/ before a deploy.
//
// Deployed WITHOUT Supabase's login check (verify_jwt = false in supabase/config.toml): Supabase Auth calls it
// with no login, and it checks the hook's signature instead. OFF until Ryan adds the secrets
// SEND_EMAIL_HOOK_SECRET, RESEND_API_KEY and SEND_EMAIL_FROM and then turns on Authentication, Hooks, Send
// Email (supabase/EMAIL-CODES.md). Until then Supabase's templates write the emails, and without the secrets
// this function sends nothing.
import 'jsr:@supabase/functions-js/edge-runtime.d.ts';
import { handle, publicKey } from './handler.ts';

const env = {
  url: Deno.env.get('SUPABASE_URL')!,
  anonKey: publicKey(Deno.env.get('SUPABASE_PUBLISHABLE_KEYS'), Deno.env.get('SUPABASE_ANON_KEY')),
  // For the person's language (profiles.locale), which only the service role may read for anyone.
  serviceKey: Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? null,
  hookSecret: Deno.env.get('SEND_EMAIL_HOOK_SECRET') ?? null,
  resendKey: Deno.env.get('RESEND_API_KEY') ?? null,
  from: Deno.env.get('SEND_EMAIL_FROM') ?? null,
};

Deno.serve((req) => handle(req, env));
