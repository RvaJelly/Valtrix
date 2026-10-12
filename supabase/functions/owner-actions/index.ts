// Owner centre's actions that reach past the database: suspending an account at sign-in, ending its
// logins, removing files and rows, deleting an account. See handler.ts for who may call and how.
//
// Deployed WITH Supabase's login check (verify_jwt = true in supabase/config.toml): only a signed-in
// person reaches this code, and handler.ts then makes sure that person is the owner.
import 'jsr:@supabase/functions-js/edge-runtime.d.ts';
import { handle } from './handler.ts';

const env = {
  url: Deno.env.get('SUPABASE_URL')!,
  anonKey: Deno.env.get('SUPABASE_ANON_KEY')!,
  serviceKey: Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
};

Deno.serve((req) => handle(req, env));
