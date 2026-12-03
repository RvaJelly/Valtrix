// Sample 2 of the literal-guard tests: JSX texts and props, plural ternaries, mixed children, and places that are not
// text. Hand count (i18n/tests/literals-scanner.test.mjs): no-literal-text 20 [1]-[20], no-plural-ternary 5 (P1-P5),
// no-concat-text 4 (C1-C4).
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Stack } from 'expo-router';
import { Ionicons } from '@/lib/ionicons';

export function SampleRow({ count, names, onPress }: { count: number; names: string[]; onPress: () => void }) {
  const label = count === 1 ? '1 client' : `${count} clients`; // P1 [1] [2]
  return (
    <View testID="sample-row" style={styles.row}>
      <Stack.Screen options={{ headerBackTitle: 'Back', title: label }} />
      <Ionicons name="chevron-forward" size={16} />
      <Text accessibilityLabel={`Open ${names[0]}`}>Clients</Text>
      <Text>
        {count} {count === 1 ? 'session' : 'sessions'} left
      </Text>
      <Text>{names.join(', ')}</Text>
      <Pressable onPress={onPress} accessibilityRole="button" hitSlop={{ left: 8, right: 8 }} />
      {count > 1 && <Text>Many clients</Text>}
      {count > 1 && 'Several'}
    </View>
  );
}
// [3] 'Back' (headerBackTitle). [4] the template of accessibilityLabel. [5] Clients. C1 and P2 the Text with
// {count} ... left, [6] 'session', [7] 'sessions', [8] left. [9] Many clients. P3 and [10] 'Several'.

export function SampleNote() {
  return <Text style={{ fontWeight: '600' }}>{'Nothing yet'}</Text>; // [11]
}

const styles = StyleSheet.create({ row: { flexDirection: 'row', paddingHorizontal: 16 } });

// Review fixes: a code and two texts under `as const` ([12] [13]); words with spaces around them ([14]); a constant
// holding a number test (P4, with [15] 'ends' and [16] 'end'); a Text run in a conditional (C2, with [17]).
export const TABS = ['overview', 'Plan and money', 'Notes'] as const; // [12] [13]

export function SampleMore({ names, optional, a, b }: { names: string[]; optional: boolean; a: number; b: number }) {
  const one = a + b === 1;
  return (
    <Text>
      {names.join(' and ')} {one ? 'ends' : 'end'}
      {optional ? <Text> (optional)</Text> : null}
    </Text>
  );
}

// Second review: a constant holding a negated .length (P5, with [18] 'No items' and [19] 'Items'); Text runs built with
// .map() (C3); a run in a conditional whose other branch is a text (C4, with [20] 'none'). Not findings: an ISO code
// standing in for a currency, an HTTP method, the type of a dispatched action.
export function SampleList({ parts, x, s, go }: { parts: string[]; x: boolean; s: { currency?: string }; go: (a: object) => void }) {
  const empty = !parts.length;
  const currency = s.currency ?? 'ZAR';
  const init = { method: 'POST' };
  go({ init });
  navigation.dispatch({ type: 'POP' });
  return (
    <View>
      <Text>{empty ? 'No items' : 'Items'}</Text>
      <Text>{parts.map((p) => <Text key={p}>{p}</Text>)}</Text>
      <Text>
        {currency}
        {x ? <Text>{init.method}</Text> : 'none'}
      </Text>
    </View>
  );
}
