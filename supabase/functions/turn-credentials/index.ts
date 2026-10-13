// Short-lived passes for the calls relay (Cloudflare TURN). See handler.ts for who may ask and what
// comes back.
//
// Deployed WITH Supabase's login check (verify_jwt = true in supabase/config.toml): only a signed-in
// person reaches this code. Off until Ryan adds the two secrets TURN_KEY_ID and TURN_KEY_API_TOKEN
// (Supabase -> Edge Functions -> Secrets); until then it answers {iceServers: []} and calls connect
// directly, as before.
import 'jsr:@supabase/functions-js/edge-runtime.d.ts';
import { handle, publicKey } from './handler.ts';

const env = {
  url: Deno.env.get('SUPABASE_URL')!,
  anonKey: publicKey(Deno.env.get('SUPABASE_PUBLISHABLE_KEYS'), Deno.env.get('SUPABASE_ANON_KEY')),
  turnKeyId: Deno.env.get('TURN_KEY_ID') ?? null,
  turnToken: Deno.env.get('TURN_KEY_API_TOKEN') ?? null,
};

Deno.serve((req) => handle(req, env));
