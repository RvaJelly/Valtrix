// Supabase Auth in the fake: the people of the fixtures' `auth.users` rows, sessions with tokens the fake reads
// back, and the endpoints auth-js 2.117.3 calls (DESIGN 12.1): token (password, refresh_token), user (GET, PUT),
// logout, signup, verify, resend, recover, otp, settings.
//
// An `auth.users` row: { id, email, password?, phone?, raw_user_meta_data?, email_confirmed_at?, created_at? }. Every
// person's password is `password` unless the row says otherwise; a sign-up or sign-in code is `123456`.
//
// The harness signs a person in by writing the login supabase-js keeps (apps/*/src/lib/supabase.ts:15-17) into the
// page's storage before the app loads: `fake.auth.savedLogin(id)` is that entry's value.

export const TEST_PASSWORD = 'password';
export const TEST_CODE = '123456';
const LIFETIME = 365 * 24 * 3600;

const b64 = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');

export function createAuth(fake) {
  const tokens = new Map(); // access or refresh token -> user id

  const users = () => fake.db.rows('auth.users');
  const byId = (id) => users().find((u) => u.id === id) ?? null;
  const byEmail = (email) =>
    users().find((u) => (u.email ?? '').toLowerCase() === String(email ?? '').toLowerCase()) ?? null;

  function publicUser(u) {
    const at = u.created_at ?? fake.now.toISOString();
    return {
      id: u.id,
      aud: 'authenticated',
      role: 'authenticated',
      email: u.email ?? '',
      email_confirmed_at: u.email_confirmed_at === undefined ? at : u.email_confirmed_at,
      phone: u.phone ?? '',
      confirmed_at: u.email_confirmed_at === undefined ? at : u.email_confirmed_at,
      last_sign_in_at: fake.now.toISOString(),
      app_metadata: { provider: 'email', providers: ['email'], ...(u.raw_app_meta_data ?? {}) },
      user_metadata: { ...(u.raw_user_meta_data ?? {}), email: u.email, email_verified: true, sub: u.id },
      identities: [
        {
          identity_id: u.id,
          id: u.id,
          user_id: u.id,
          identity_data: { email: u.email, email_verified: true, sub: u.id },
          provider: 'email',
          last_sign_in_at: at,
          created_at: at,
          updated_at: at,
          email: u.email,
        },
      ],
      created_at: at,
      updated_at: at,
      is_anonymous: false,
    };
  }

  let serial = 0;
  function session(u) {
    serial += 1;
    const iat = Math.floor(fake.now.getTime() / 1000);
    const exp = iat + LIFETIME;
    const access = [
      b64({ alg: 'HS256', typ: 'JWT', kid: 'e2e' }),
      b64({
        iss: 'http://127.0.0.1:54321/auth/v1',
        sub: u.id,
        aud: 'authenticated',
        exp,
        iat,
        email: u.email,
        phone: u.phone ?? '',
        app_metadata: { provider: 'email', providers: ['email'] },
        user_metadata: u.raw_user_meta_data ?? {},
        role: 'authenticated',
        aal: 'aal1',
        amr: [{ method: 'password', timestamp: iat }],
        session_id: `e2e-session-${u.id}-${serial}`,
        is_anonymous: false,
      }),
      // Not a real signature (nothing checks it), but base64url as auth-js requires.
      Buffer.from('e2e-signature').toString('base64url'),
    ].join('.');
    const refresh = `e2e-refresh-${u.id}-${serial}`;
    tokens.set(access, u.id);
    tokens.set(refresh, u.id);
    return {
      access_token: access,
      token_type: 'bearer',
      expires_in: LIFETIME,
      expires_at: exp,
      refresh_token: refresh,
      user: publicUser(u),
    };
  }

  // The person a token stands for: a token this fake made, or any well-formed one naming a fixture person (a saved
  // login written before this fake started).
  function userForToken(token) {
    if (!token) return null;
    const known = tokens.get(token);
    if (known) return byId(known);
    const parts = String(token).split('.');
    if (parts.length !== 3) return null;
    try {
      const claims = JSON.parse(Buffer.from(parts[1], 'base64url').toString());
      return claims.role === 'authenticated' ? byId(claims.sub) : null;
    } catch {
      return null;
    }
  }

  const fail = (status, code, msg) => ({ status, body: { code: status, error_code: code, msg } });

  // Answers /auth/v1/<path>.
  function handle({ method, path, params, body, token }) {
    const b = body && typeof body === 'object' ? body : {};
    if (path === 'settings' && method === 'GET') {
      return {
        status: 200,
        body: {
          external: { email: true, phone: false },
          disable_signup: false,
          mailer_autoconfirm: false,
          phone_autoconfirm: false,
          sms_provider: '',
          saml_enabled: false,
        },
      };
    }
    if (path === 'token' && method === 'POST') {
      const grant = params.get('grant_type');
      if (grant === 'password') {
        const u = byEmail(b.email);
        if (!u || (u.password ?? TEST_PASSWORD) !== b.password) {
          return fail(400, 'invalid_credentials', 'Invalid login credentials');
        }
        if (u.email_confirmed_at === null) return fail(400, 'email_not_confirmed', 'Email not confirmed');
        return { status: 200, body: session(u) };
      }
      if (grant === 'refresh_token') {
        const u = userForToken(b.refresh_token);
        if (!u) return fail(400, 'refresh_token_not_found', 'Invalid Refresh Token: Refresh Token Not Found');
        return { status: 200, body: session(u) };
      }
      return fail(400, 'validation_failed', 'unsupported_grant_type');
    }
    if (path === 'user') {
      const u = userForToken(token);
      if (!u) return fail(403, 'bad_jwt', 'invalid JWT: unable to parse or verify signature, token is malformed');
      if (method === 'GET') return { status: 200, body: publicUser(u) };
      if (method === 'PUT') {
        if (b.password) u.password = b.password;
        if (b.data) u.raw_user_meta_data = { ...(u.raw_user_meta_data ?? {}), ...b.data };
        if (b.email) u.new_email = b.email;
        return { status: 200, body: { ...publicUser(u), ...(b.email ? { new_email: b.email } : {}) } };
      }
    }
    if (path === 'logout' && method === 'POST') {
      if (token) tokens.delete(token);
      return { status: 204 };
    }
    if (path === 'signup' && method === 'POST') {
      if (byEmail(b.email)) {
        // Supabase answers a sign-up for an address it knows with a user and no identities, saying nothing.
        const u = byEmail(b.email);
        return { status: 200, body: { ...publicUser(u), identities: [] } };
      }
      const u = {
        id: fake.db.newId(),
        email: b.email,
        password: b.password,
        raw_user_meta_data: b.data ?? {},
        email_confirmed_at: null,
        created_at: fake.now.toISOString(),
      };
      fake.db.insert('auth.users', u);
      fake.onSignUp(u);
      return { status: 200, body: publicUser(u) };
    }
    if (path === 'verify' && method === 'POST') {
      // A link's token_hash: `e2e:<id or email>` stands for a link Supabase sent that person.
      const linked = typeof b.token_hash === 'string' && b.token_hash.startsWith('e2e:') ? b.token_hash.slice(4) : null;
      const u = linked ? (byId(linked) ?? byEmail(linked)) : byEmail(b.email);
      if (!u || (b.token !== undefined && b.token !== TEST_CODE)) {
        return fail(403, 'otp_expired', 'Token has expired or is invalid');
      }
      u.email_confirmed_at ??= fake.now.toISOString();
      if (b.type === 'email_change' && u.new_email) {
        u.email = u.new_email;
        delete u.new_email;
      }
      return { status: 200, body: session(u) };
    }
    if ((path === 'resend' || path === 'recover' || path === 'otp') && method === 'POST') {
      return { status: 200, body: {} };
    }
    return null;
  }

  // The value supabase-js keeps for a signed-in person, for the harness to put in the page's storage.
  function savedLogin(id) {
    const u = byId(id) ?? byEmail(id);
    if (!u) throw new Error(`No auth.users row for ${id}`);
    return session(u);
  }

  return { handle, savedLogin, userForToken, publicUser, byId, byEmail };
}
