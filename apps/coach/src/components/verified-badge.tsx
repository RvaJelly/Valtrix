import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';

import { Sheet } from '@/components/sheet';
import { Button, Text } from '@/components/ui';
import { Colors, Fonts, Spacing, themed } from '@/constants/theme';
import { haptic } from '@/lib/haptics';
import { supabase } from '@/lib/supabase';

// Verified trainers (design 8.15): a small shield after the name in the Trainers list, on a trainer's
// profile, on reels and stories. The owner verifies a trainer after seeing their ID and a current
// qualification or registration; a suspended trainer loses the badge while the suspension lasts. Under
// the Trainers list and on every profile, a footnote says what Voltrix has and hasn't checked. Identical
// in both apps.

const LABEL = 'Verified trainer';
const FRESH_MS = 5 * 60 * 1000;

let known: { ids: ReadonlySet<string>; at: number } | null = null;
let loading: Promise<ReadonlySet<string>> | null = null;

function loadVerified(): Promise<ReadonlySet<string>> {
  if (known && Date.now() - known.at < FRESH_MS) return Promise.resolve(known.ids);
  if (loading) return loading;
  loading = Promise.resolve(supabase.rpc('verified_trainers'))
    .then(({ data, error }) => {
      // An older database has no badges; offline keeps what was known.
      if (error) return error.code === 'PGRST202' ? new Set<string>() : (known?.ids ?? new Set<string>());
      const ids = new Set(((data ?? []) as { id: string }[]).map((row) => row.id));
      known = { ids, at: Date.now() };
      return ids;
    })
    .catch(() => known?.ids ?? new Set<string>())
    .finally(() => {
      loading = null;
    });
  return loading;
}

// The verified trainers' ids, loaded once and shared by every badge on screen.
export function useVerified(): ReadonlySet<string> {
  const [ids, setIds] = useState<ReadonlySet<string>>(() => known?.ids ?? new Set());
  useEffect(() => {
    let live = true;
    loadVerified().then((next) => {
      if (live) setIds((was) => (sameIds(was, next) ? was : next));
    });
    return () => {
      live = false;
    };
  }, []);
  return ids;
}

function sameIds(a: ReadonlySet<string>, b: ReadonlySet<string>) {
  if (a.size !== b.size) return false;
  for (const id of a) if (!b.has(id)) return false;
  return true;
}

export function useIsVerified(id: string | null | undefined): boolean {
  const ids = useVerified();
  return !!id && ids.has(id);
}

// The shield after a name, where the line itself already opens something (a card, a reel's author).
// Inside a line of text it brings its own space; `standalone` sits beside the name in a row instead, so a
// long name that gets cut short never takes the shield with it.
export function VerifiedMark({
  id,
  size = 14,
  color,
  standalone,
}: {
  id: string | null | undefined;
  size?: number;
  color?: string;
  standalone?: boolean;
}) {
  const verified = useIsVerified(id);
  if (!verified) return null;
  const icon = <Ionicons name="shield-checkmark" size={size} color={color ?? Colors.textSecondary} />;
  if (standalone)
    return (
      <View accessible accessibilityLabel={LABEL} testID="verified-mark">
        {icon}
      </View>
    );
  return (
    <Text accessibilityLabel={LABEL} testID="verified-mark">
      {' '}
      {icon}
    </Text>
  );
}

// The shield and the word, for a trainer's profile (the footnote's "Verified"): tapping it says what it
// means.
export function VerifiedBadge({ id }: { id: string | null | undefined }) {
  const verified = useIsVerified(id);
  const [open, setOpen] = useState(false);
  if (!verified) return null;
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={LABEL}
        accessibilityHint="Says what Voltrix checked"
        hitSlop={8}
        onPress={() => {
          haptic.select();
          setOpen(true);
        }}
        style={({ pressed }) => [styles.badge, pressed && { opacity: 0.6 }]}
        testID="verified-badge">
        <Ionicons name="shield-checkmark" size={16} color={Colors.textSecondary} />
        <Text variant="footnote" tone="secondary" style={{ fontFamily: Fonts.textMedium }}>
          Verified
        </Text>
      </Pressable>
      <Sheet visible={open} onClose={() => setOpen(false)} title="Verified by Voltrix">
        <Text variant="body">
          Voltrix saw this trainer’s ID and a current fitness qualification or registration. It doesn’t mean Voltrix
          checked anything else or recommends them.
        </Text>
        <Button title="Done" variant="secondary" onPress={() => setOpen(false)} />
      </Sheet>
    </>
  );
}

// Under the Trainers list and on every trainer's profile.
export function TrainerFootnote() {
  return (
    <Text variant="footnote" tone="secondary" style={{ marginTop: Spacing.two }} testID="trainer-footnote">
      Trainers write their own profiles. Unless you see Verified, Voltrix hasn’t checked their qualifications or
      insurance. Ask to see them before you train.
    </Text>
  );
}

const styles = themed(() => ({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: Spacing.one,
    minHeight: 28,
  },
}));
