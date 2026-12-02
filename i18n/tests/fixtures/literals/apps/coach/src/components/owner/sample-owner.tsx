// The owner centre stays English (decision 19): out of scope, so neither ESLint nor the scanner reports this file.
import { Text } from 'react-native';

export function OwnerSample({ n }: { n: number }) {
  return <Text style={{ marginLeft: 4 }}>{n === 1 ? 'One report' : `${n} reports`} waiting</Text>;
}
