// `@/i18n` (design-worldwide §1.6): the runtime (t, fmt(), peek(), onLanguageChange(), isRTL(), dirSign()), <T> for
// messages with rich text, useI18n for the language on screen and to change it, and the Key type.
//
//   t('coach.settings.title');                  a string
//   t('coach.clients.count', { count: 3 });     a plural
//   t.plain('shared.chat.shareText', { name }); no isolation marks: for text that leaves the app
//   <T k="client.home.welcome" args={{ name }} tags={{ b: (s) => <Text style={bold}>{s}</Text> }} />
//   const { locale, dir, formats, setLanguage, setFormats } = useI18n();
//   const zu = await peek('zu'); zu?.t('language.offer.question', { app: 'client' });
//
// Never call t at module top level: a module constant made with t would keep English. Keep keys there instead
// (`const TITLE: Key = '...'`). The same file in both apps.
import { Fragment, type ReactNode } from 'react';

import type { Args, Key, TagFns, Tags } from './generated/keys';
import { parts, type RichPart } from './runtime';

export * from './runtime';
export { LanguageNotice, LanguageProvider, languageActive, useI18n, type App, type How, type I18nState } from './provider';
export { align, DirectionRoot, langProps, useNavAfterReload } from './direction';

type ArgsProp<K extends Key> = K extends keyof Args ? { args: Args[K] } : { args?: undefined };
type TagsProp<K extends Key> = K extends keyof Tags ? { tags: TagFns<K> } : { tags?: undefined };

export type TProps<K extends Key> = { k: K } & ArgsProp<K> & TagsProp<K>;

function draw(list: RichPart[], tags: Record<string, (chunk: ReactNode) => ReactNode> | undefined): ReactNode[] {
  return list.map((part, i) => {
    if (typeof part === 'string') return <Fragment key={i}>{part}</Fragment>;
    const children = draw(part.children, tags);
    const fn = tags?.[part.tag];
    return <Fragment key={i}>{fn ? fn(children) : children}</Fragment>;
  });
}

// A message with tags (<b>, <link>) as React nodes: each tag is drawn by its function in `tags`. Place it inside a
// Text, like any string.
export function T<K extends Key>(props: TProps<K>) {
  const { k, args, tags } = props as { k: K; args?: Record<string, unknown>; tags?: Record<string, (chunk: ReactNode) => ReactNode> };
  return <>{draw(parts(k, args), tags)}</>;
}
