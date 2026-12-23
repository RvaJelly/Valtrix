import { useEffect, useState } from 'react';

import { Text } from '@/components/ui';
import { fontOf, Spacing, Tabular } from '@/constants/theme';
import { fmt, t } from '@/i18n';

// '05:42' under an hour, '1:05:42' from an hour, in the format locale's digits and time separator (fmt().timer's,
// which writes the minutes unpadded under an hour: '5:42').
function elapsed(ms: number) {
  const total = Math.max(0, Math.floor(ms / 1000));
  const f = fmt();
  if (total >= 3600) return f.timer(total);
  const zero = f.digits('0');
  const mark = f.timer(0).slice(zero.length, -2 * zero.length);
  const two = (n: number) => f.digits(String(n).padStart(2, '0'));
  return `${two(Math.floor(total / 60))}${mark}${two(total % 60)}`;
}

// How long the workout has been going, in the header: 'mm:ss', or 'h:mm:ss' from an hour.
// It ticks on its own, so the workout screen itself doesn't redraw every second. It sits at the header's end, kept
// off the screen's edge.
export function ElapsedClock({ startedAt }: { startedAt: number }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  return (
    <Text
      variant="callout"
      tone="secondary"
      style={[Tabular, { ...fontOf('textMedium'), marginEnd: Spacing.two }]}
      accessibilityLabel={t('client.workouts.clock.spoken')}>
      {elapsed(now - startedAt)}
    </Text>
  );
}
