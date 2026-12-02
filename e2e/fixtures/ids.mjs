// Fixture ids (DESIGN 12.1, PLAN rule 9): every id is a UUID that starts with its fixture's prefix, so two
// fixtures never make the same id and a screenshot reviewer can tell where a row came from. The base fixture's
// prefix is `ba5e`; an area's fixture takes its own four hex digits (for example `c0a1` for coach area 1) and makes
// its ids with `fixtureId('c0a1', n)`.
export function fixtureId(prefix, n) {
  if (!/^[0-9a-f]{4}$/.test(prefix)) throw new Error(`A fixture prefix is four hex digits, not ${prefix}`);
  return `${prefix}0000-0000-4000-8000-${n.toString(16).padStart(12, '0')}`;
}
