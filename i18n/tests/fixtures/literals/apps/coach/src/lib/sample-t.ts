// Sample 5 of the literal-guard tests: translations. Hand count (i18n/tests/literals-scanner.test.mjs):
// no-top-level-t 2 (T1, T2), no-concat-text 4 (C1-C4), no-plural-ternary 1 (P1), no-literal-text 0.
import { t } from '@/i18n';

export const TITLE = t('coach.sample.title'); // T1
export const LABEL_KEY = 'coach.sample.label';

export function summary(n: number, name: string) {
  const head = t('coach.sample.head');
  const line = head + ': ' + name; // C1
  const tail = `${t('coach.sample.tail')} ${name}`; // C2
  const parts = [t('coach.sample.one'), t('coach.sample.two')];
  const joined = parts.join(', '); // C3
  const nested = t('coach.sample.with', { what: t('coach.sample.what') }); // C4
  const plural = n === 1 ? t('coach.sample.single') : t('coach.sample.many'); // P1
  return [line, tail, joined, nested, plural];
}

export class Holder {
  static label = t('coach.sample.static'); // T2
  name = t('coach.sample.instance');
}

export const make = () => t(`coach.sample.${LABEL_KEY.length}`);
