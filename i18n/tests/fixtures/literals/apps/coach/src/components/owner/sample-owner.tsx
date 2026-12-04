// The owner centre stays English (decision 19): the scanner and the rules about words leave it, sides do not.
import { Text } from 'react-native';

export function OwnerSample({ n }: { n: number }) {
  return <Text style={{ marginLeft: 4 }}>{n === 1 ? 'One report' : `${n} reports`} waiting</Text>;
}
