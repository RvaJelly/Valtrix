import { buildNumber, platformName } from '@/lib/device';
import { APP } from '@/lib/push-app';
import { supabase } from '@/lib/supabase';

// How an email confirms a sign-up, a new password or a new email address (design-reach §4.2), as the owner sets
// it in Owner centre, Controls, Email mode (service_status().email_mode):
//   'link'  the email carries a link, and the apps show today's "Check your email" screens;
//   'both'  the email carries an 8-digit code first and, for older builds, the link; the apps ask for the code;
//   'code'  the code only.
// Anything else, a database without the switch, or no answer at all: 'link', so nothing changes until the owner
// moves the switch. Identical in both apps.
export type EmailMode = 'link' | 'both' | 'code';

export function emailModeOf(service: unknown): EmailMode {
  const mode = service && typeof service === 'object' ? (service as { email_mode?: unknown }).email_mode : null;
  return mode === 'both' || mode === 'code' ? mode : 'link';
}

// Asked just before an email goes out, so the screen after it matches what the email carries. When Voltrix can't
// be reached, the mode the app heard last (`known`); a database without service_status() means 'link'.
export async function currentEmailMode(known: EmailMode = 'link'): Promise<EmailMode> {
  try {
    const { data, error } = await supabase.rpc('service_status', {
      p_app: APP,
      p_platform: platformName(),
      p_build: buildNumber(),
    });
    if (!error) return emailModeOf(data);
    if (['PGRST202', 'PGRST203', '42883'].includes(error.code ?? '')) return 'link';
    return known;
  } catch {
    return known;
  }
}

// The link in the email goes back to the app while older builds may still use it ('link' and 'both').
export const sendsLink = (mode: EmailMode) => mode !== 'code';
