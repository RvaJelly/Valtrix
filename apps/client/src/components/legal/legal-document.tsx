import { useRef, useState, type PropsWithChildren, type ReactNode } from 'react';
import { Linking, ScrollView, StyleSheet, useWindowDimensions, View, type LayoutChangeEvent } from 'react-native';

import { LtrOnly } from '@/components/dir';
import { BUSINESS, LEGAL_DOCS, TERMS_VERSION, type LegalBlock, type LegalDoc } from '@/components/legal/legal-content';
import { Card, Group, ListRow, Notice, Text } from '@/components/ui';
import { BRAND, Colors, fontOf, Layout, mix, Radius, Spacing, Tabular, themed, withAlpha } from '@/constants/theme';
import { langProps, locale, t } from '@/i18n';
import { Ionicons } from '@/lib/ionicons';
import { fillApp, shortDisplay, useTerms, versionArgs, type ShortDisplay } from '@/lib/terms';

// One legal document (Terms of Service, Health and Safety Notice, Community Rules) as a calm, readable
// page: the same component in Voltrix and Voltrix Coach, in Settings and in the reader the acceptance
// screen, sign-up and Subscribe open. The page or sheet around it shows the title.
//
// A long document stays easy to follow: the intro and version on top, Business details (Terms), the short
// version in a card, each part of the Terms one tap away, a clear heading with its number for every
// section, and the terms that must be drawn to attention (CPA s49) in a highlighted box.
//
// The documents are the agreement, and stay English in every app language (design-worldwide 8.1): their words
// come from legal-content.ts, left to right and marked as English (EnglishDocument). The words the app puts around
// them (Business details, Version, Part A, the contact line) are the app's own, in the app language
// (i18n/en/legal/chrome.json), each marked with the app language where it sits inside the English.

type LangProps = { lang?: string; accessibilityLanguage?: string };

// lang for the app's own words inside an English document: the app language, when it isn't English.
function appLang(): LangProps {
  const code = locale();
  return code === 'en' ? {} : langProps(code);
}

// A document's own words (design-worldwide 8.1): left to right in every language, read with an English voice
// (iOS) and marked as English on the web. In another app language, a note above says the English is the
// agreement. Its children are laid out as the page's own (the same gap), so a page looks the same in English.
export function EnglishDocument({
  children,
  onLayout,
}: PropsWithChildren<{ onLayout?: (e: LayoutChangeEvent) => void }>) {
  return (
    <>
      {locale() === 'en' ? null : <Notice>{t('legal.chrome.inEnglish')}</Notice>}
      <LtrOnly style={styles.document} onLayout={onLayout} {...langProps('en')}>
        {children}
      </LtrOnly>
    </>
  );
}

// The words around the Privacy Policy in the app language, for components/privacy-policy.tsx, which the website
// also runs, with its English defaults (site/lib/legal.mjs).
export function privacyWords() {
  return {
    otherDocs: t('legal.chrome.privacy.otherDocs'),
    docs: {
      terms: { title: t('legal.chrome.doc.terms'), read: t('legal.chrome.doc.read.terms') },
      health: { title: t('legal.chrome.doc.health'), read: t('legal.chrome.doc.read.health') },
      community: { title: t('legal.chrome.doc.community'), read: t('legal.chrome.doc.read.community') },
    },
  };
}

// The short legal texts of a screen (the acceptance screen, What's changed, the Community Rules' short version)
// as the app language shows them (design-worldwide 8.2, lib/terms.tsx shortDisplay): `pick(translated, english)`
// gives the text to show, `lang` marks each Text that shows one, `head` is the note or the marker above them, and
// `shown` says which the person sees ('english' or 'summary'), for the record of an acceptance.
export type ShortTexts = {
  display: ShortDisplay;
  english: boolean;
  shown: 'english' | 'summary';
  pick: (translated: string, english: string) => string;
  lang: LangProps;
  head: ReactNode;
};

export function useShortTexts(): ShortTexts {
  const display = shortDisplay();
  // In a checked language, the person can choose to read the English instead of the summary.
  const [chose, setChose] = useState(false);
  const english = display === 'english' || (display === 'summary' && chose);
  let head: ReactNode = null;
  if (display === 'english') head = <Notice>{t('legal.chrome.short.shownInEnglish')}</Notice>;
  else if (display === 'summary') {
    head = (
      <Notice
        action={{
          label: chose ? t('legal.chrome.short.showSummary') : t('legal.chrome.short.showEnglish'),
          onPress: () => setChose(!chose),
          testID: 'legal-short-switch',
        }}>
        {chose ? t('legal.chrome.short.englishShown') : t('legal.chrome.short.summary')}
      </Notice>
    );
  }
  return {
    display,
    english,
    shown: display === 'summary' && !chose ? 'summary' : 'english',
    pick: (translated, text) => (english ? text : translated),
    lang: english ? langProps('en') : {},
    head,
  };
}

export function legalDoc(id: LegalDoc['id']): LegalDoc {
  return LEGAL_DOCS.find((d) => d.id === id) ?? { id, title: '', intro: [], blocks: [] };
}

// "Part A. For everyone" starts a part of the Terms.
const PART = /^Part ([A-Z])\.\s+(.+)$/;
// "11. Your content" is section 11.
const NUMBERED = /^(\d+)\.\s+(.+)$/;
// The summary at the top of a document, when it isn't an Important box.
const SUMMARY = /^(In short|The short version)$/;

// The number of a document's section from its title without the number ('The Voltrix Coach subscription' is
// 47 in the Terms), so a link opens the right section even if a new version numbers it differently.
export function sectionNumber(doc: LegalDoc['id'], name: string): number | undefined {
  for (const block of legalDoc(doc).blocks) {
    const numbered = block.title.match(NUMBERED);
    if (numbered && numbered[2] === name) return Number(numbered[1]);
  }
  return undefined;
}

// The amber of the warning tone on dark themes: the Important box is mixed from it on every theme, so it
// stays warm on navy, Iron, white and Stone alike (a tint of the page colour turned grey on navy).
const AMBER = '#F5B83D';

// The highlighted box for terms that must be drawn to a person's attention (CPA s49): a warm amber
// surface (solid, so nothing behind it shows through) with an amber hairline, an icon and a title, never
// orange (orange is only ever the main button).
export function ImportantBox({ title, children, testID }: PropsWithChildren<{ title: string; testID?: string }>) {
  const light = Colors.scheme === 'light';
  const ink = light ? mix(Colors.warning, BRAND.iron, 0.15) : Colors.warning;
  // A little less padding on a narrow phone, so the lines inside stay long enough to read easily.
  const narrow = useWindowDimensions().width < 380;
  return (
    <View
      style={[
        styles.important,
        narrow && { padding: Spacing.three },
        light
          ? { backgroundColor: mix(BRAND.white, AMBER, 0.18), borderColor: withAlpha(Colors.warning, 0.24) }
          : { backgroundColor: mix(BRAND.iron, AMBER, 0.16), borderColor: withAlpha(AMBER, 0.3) },
      ]}
      testID={testID}>
      <View style={styles.importantHead}>
        <Ionicons name="alert-circle-outline" size={20} color={ink} />
        <Text variant="label" style={{ color: ink, flex: 1 }} {...appLang()}>
          {t('legal.chrome.important')}
        </Text>
      </View>
      <SectionTitle title={title} />
      {children}
    </View>
  );
}

// A section's heading, its number quieter than its words, so the eye finds both.
function SectionTitle({ title }: { title: string }) {
  const numbered = title.match(NUMBERED);
  return (
    <Text variant="headline" accessibilityRole="header">
      {numbered ? (
        <>
          <Text tone="tertiary" style={Tabular}>
            {numbered[1]}
          </Text>
          {'  '}
          {numbered[2]}
        </>
      ) : (
        title
      )}
    </Text>
  );
}

// A section of a document: its heading and what it says.
export function DocSection({ title, children, testID }: PropsWithChildren<{ title: string; testID?: string }>) {
  return (
    <View style={styles.section} testID={testID}>
      <SectionTitle title={title} />
      {children}
    </View>
  );
}

// Lines with a small dot each. `lang`: the language they are in, when it isn't the page's.
export function Points({ items, lang }: { items: string[]; lang?: LangProps }) {
  return (
    <View style={styles.points}>
      {items.map((point, i) => (
        <View key={`${i}-${point}`} style={styles.point}>
          <View style={styles.dot} />
          <Text variant="callout" style={{ flex: 1 }} {...lang}>
            {point}
          </Text>
        </View>
      ))}
    </View>
  );
}

function BlockBody({ block, appName }: { block: LegalBlock; appName: string }) {
  return (
    <>
      {(block.paragraphs ?? []).map((p, i) => (
        <Text key={`p${i}`} variant="callout">
          {fillApp(p, appName)}
        </Text>
      ))}
      {block.points?.length ? <Points items={block.points.map((p) => fillApp(p, appName))} /> : null}
      {block.contact ? <ContactLine /> : null}
    </>
  );
}

// How to reach Voltrix, under every section that sends people to us, from BUSINESS: the email address as
// a link, then the phone number and website once they are set. While Voltrix is in private testing and
// they are empty, it says so plainly instead of pointing anywhere. Nothing else changes when they are
// filled in.
export function ContactLine() {
  const ways: { icon: 'mail-outline' | 'call-outline' | 'globe-outline'; label: string; url: string }[] = [];
  if (BUSINESS.email) ways.push({ icon: 'mail-outline', label: BUSINESS.email, url: `mailto:${BUSINESS.email}` });
  if (BUSINESS.email && BUSINESS.phone) {
    ways.push({ icon: 'call-outline', label: BUSINESS.phone, url: `tel:${BUSINESS.phone.replace(/[^+0-9]/g, '')}` });
  }
  if (BUSINESS.email && BUSINESS.website) {
    const site = BUSINESS.website;
    ways.push({ icon: 'globe-outline', label: site, url: /^https?:/.test(site) ? site : `https://${site}` });
  }
  if (!ways.length) {
    return (
      <View style={styles.contact} testID="contact-line">
        <Ionicons name="mail-outline" size={16} color={Colors.textSecondary} style={{ marginTop: 2 }} />
        <Text variant="footnote" tone="secondary" style={{ flex: 1 }} {...appLang()}>
          {t('legal.chrome.contactSoon')}
        </Text>
      </View>
    );
  }
  return (
    <View style={{ gap: Spacing.one }} testID="contact-line">
      {ways.map((w) => (
        <View key={w.icon} style={styles.contact}>
          <Ionicons name={w.icon} size={16} color={Colors.textSecondary} style={{ marginTop: 2 }} />
          <Text
            variant="footnote"
            tone="primary"
            accessibilityRole="link"
            onPress={() => Linking.openURL(w.url).catch(() => {})}
            selectable
            style={{ flex: 1, ...fontOf('textMedium'), textDecorationLine: 'underline' }}>
            {w.label}
          </Text>
        </View>
      ))}
    </View>
  );
}

// A detail breaks only between its comma-separated parts, so a short part ("Northern Cape", "Voltrix (Pty)
// Ltd") or a part in brackets stays on one line on any phone and at any text size.
const keep = (text: string) => text.replace(/ /g, ' ');
const wrapsWell = (value: string) =>
  value
    .split(', ')
    .map((part) => (part.length <= 20 ? keep(part) : part.replace(/\([^)]*\)/g, keep)))
    .join(', ');

type BusinessLabel =
  | 'legal.chrome.business.name'
  | 'legal.chrome.business.registration'
  | 'legal.chrome.business.address'
  | 'legal.chrome.business.email'
  | 'legal.chrome.business.phone'
  | 'legal.chrome.business.website'
  | 'legal.chrome.business.officer';

// Who runs Voltrix, from BUSINESS: each detail once it is filled in. Until the details the law asks for are
// there (test builds only), one calm line says what is still to come: the business and contact details, or,
// once the name and address are in, only the contact details. The Terms and the Privacy Policy show the same
// card at the top.
export function BusinessDetails() {
  const rows: [BusinessLabel, string | null][] = [
    ['legal.chrome.business.name', BUSINESS.name],
    ['legal.chrome.business.registration', BUSINESS.registration],
    ['legal.chrome.business.address', BUSINESS.address],
    ['legal.chrome.business.email', BUSINESS.email],
    ['legal.chrome.business.phone', BUSINESS.phone],
    ['legal.chrome.business.website', BUSINESS.website],
    ['legal.chrome.business.officer', BUSINESS.informationOfficer],
  ];
  const filled = rows.filter((r): r is [BusinessLabel, string] => !!r[1]);
  const complete = !!BUSINESS.name && !!BUSINESS.address && !!BUSINESS.email;
  const contactOnly = !!BUSINESS.name && !!BUSINESS.address;
  const lang = appLang();
  return (
    <Card style={{ gap: Spacing.tight }} testID="business-details">
      <Text variant="label" tone="secondary" accessibilityRole="header" {...lang}>
        {t('legal.chrome.business.title')}
      </Text>
      {filled.map(([label, value]) => (
        <View key={label} style={{ gap: 2 }}>
          <Text variant="footnote" tone="secondary" {...lang}>
            {t(label)}
          </Text>
          <Text variant="callout" selectable>
            {wrapsWell(value)}
          </Text>
        </View>
      ))}
      {complete ? null : (
        <Text variant="callout" tone={filled.length ? 'secondary' : 'primary'} {...lang}>
          {contactOnly ? t('legal.chrome.business.contactSoon') : t('legal.chrome.business.allSoon')}
        </Text>
      )}
    </Card>
  );
}

// Under a document's intro: the same words as the acceptance screen's header.
export function VersionLine() {
  return (
    <Text variant="footnote" tone="secondary" testID="legal-version" {...appLang()}>
      {t('legal.chrome.version', versionArgs(TERMS_VERSION))}
    </Text>
  );
}

// A part's letter, in the square a row's icon would have.
function PartTile({ letter }: { letter: string }) {
  return (
    <View style={styles.partTile}>
      <Text variant="headline" tone="secondary">
        {letter}
      </Text>
    </View>
  );
}

// `section`: open the document at that numbered section (47, the subscription, from Subscribe).
export function LegalDocument({ doc, section: startAt }: { doc: LegalDoc['id']; section?: number }) {
  const { appName } = useTerms();
  const d = legalDoc(doc);
  const scroller = useRef<ScrollView>(null);
  // Where each part starts on the page, for the part links.
  const partTops = useRef<Record<string, number>>({});
  const started = useRef(false);
  // Where the document starts on the page (under the note in another language), and the section asked for in it.
  const docTop = useRef<number | null>(null);
  const sectionTop = useRef<number | null>(null);
  // The section asked for, once laid out: the page opens with it at the top, once.
  const start = () => {
    if (started.current || docTop.current === null || sectionTop.current === null) return;
    started.current = true;
    scroller.current?.scrollTo({
      y: Math.max(0, docTop.current + sectionTop.current - Spacing.three),
      animated: false,
    });
  };
  const startHere = (e: LayoutChangeEvent) => {
    sectionTop.current = e.nativeEvent.layout.y;
    start();
  };
  const placed = (e: LayoutChangeEvent) => {
    docTop.current = e.nativeEvent.layout.y;
    start();
  };
  // The parts (Terms only) and the sections in each.
  const parts: { letter: string; name: string; first?: number; last?: number }[] = [];
  for (const b of d.blocks) {
    const part = b.title.match(PART);
    if (part) parts.push({ letter: part[1], name: part[2] });
    const n = b.title.match(NUMBERED);
    const now = parts[parts.length - 1];
    if (now && n) {
      now.first ??= Number(n[1]);
      now.last = Number(n[1]);
    }
  }
  const goTo = (letter: string) =>
    scroller.current?.scrollTo({
      y: Math.max(0, (docTop.current ?? 0) + (partTops.current[letter] ?? 0) - Spacing.three),
      animated: true,
    });
  const lang = appLang();

  return (
    <View style={styles.screen}>
      <ScrollView ref={scroller} contentContainerStyle={styles.content} testID={`legal-${doc}`}>
        <EnglishDocument onLayout={placed}>
          <Card style={{ gap: Spacing.two }}>
            {d.intro.map((p, i) => (
              <Text key={i} variant="callout">
                {fillApp(p, appName)}
              </Text>
            ))}
            <VersionLine />
          </Card>
          {doc === 'terms' ? <BusinessDetails /> : null}
          {d.blocks.map((block, i) => {
            const key = `${i}-${block.title}`;
            const title = fillApp(block.title, appName);
            const part = block.title.match(PART);
            if (part) {
              return (
                <View
                  key={key}
                  style={styles.part}
                  onLayout={(e) => {
                    partTops.current[part[1]] = e.nativeEvent.layout.y;
                  }}
                  testID={`legal-part-${part[1]}`}>
                  <Text variant="label" tone="tertiary" {...lang}>
                    {t('legal.chrome.part.label', { letter: part[1] })}
                  </Text>
                  <Text variant="title" accessibilityRole="header">
                    {part[2]}
                  </Text>
                  <BlockBody block={block} appName={appName} />
                </View>
              );
            }
            const numbered = block.title.match(NUMBERED);
            if (numbered && Number(numbered[1]) === startAt) {
              // The section the page opens at.
              return (
                <View key={key} onLayout={startHere} testID={`legal-section-${numbered[1]}`}>
                  {block.important ? (
                    <ImportantBox title={title}>
                      <BlockBody block={block} appName={appName} />
                    </ImportantBox>
                  ) : (
                    <DocSection title={title}>
                      <BlockBody block={block} appName={appName} />
                    </DocSection>
                  )}
                </View>
              );
            }
            if (block.important) {
              return (
                <ImportantBox key={key} title={title}>
                  <BlockBody block={block} appName={appName} />
                </ImportantBox>
              );
            }
            if (SUMMARY.test(block.title)) {
              return (
                <View key={key} style={{ gap: Spacing.three }}>
                  <Card style={{ gap: Spacing.tight }}>
                    <SectionTitle title={title} />
                    <BlockBody block={block} appName={appName} />
                  </Card>
                  {parts.length > 1 ? (
                    // Each part one tap away, so trainers and clients go straight to theirs.
                    <Group>
                      {parts.map((p, n) => (
                        <ListRow
                          key={p.letter}
                          title={p.name}
                          subtitleLines={2}
                          subtitle={
                            p.first != null
                              ? t('legal.chrome.part.sections', {
                                  letter: p.letter,
                                  first: String(p.first),
                                  last: String(p.last),
                                })
                              : t('legal.chrome.part.label', { letter: p.letter })
                          }
                          leading={<PartTile letter={p.letter} />}
                          onPress={() => goTo(p.letter)}
                          accessibilityLabel={t('legal.chrome.part.go', { letter: p.letter, name: p.name })}
                          testID={`legal-go-part-${p.letter}`}
                          compact
                          last={n === parts.length - 1}
                        />
                      ))}
                    </Group>
                  ) : null}
                </View>
              );
            }
            return (
              <DocSection key={key} title={title}>
                <BlockBody block={block} appName={appName} />
              </DocSection>
            );
          })}
        </EnglishDocument>
      </ScrollView>
    </View>
  );
}

const styles = themed(() => ({
  screen: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  content: {
    width: '100%',
    maxWidth: Layout.maxForm,
    alignSelf: 'center',
    paddingHorizontal: Spacing.gutter,
    paddingTop: Spacing.three,
    paddingBottom: Spacing.hero,
    gap: Spacing.section,
  },
  // The document's own words, with the page's gap between them.
  document: {
    gap: Spacing.section,
  },
  section: {
    gap: Spacing.tight,
  },
  // A new part: a hairline above, a little more room, the letter over the name.
  part: {
    gap: Spacing.two,
    paddingTop: Spacing.four,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.border,
  },
  partTile: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.tint,
  },
  important: {
    borderRadius: Radius.large,
    borderCurve: 'continuous',
    borderWidth: 1,
    padding: Spacing.gutter,
    gap: Spacing.tight,
  },
  contact: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.two,
  },
  importantHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  points: {
    gap: Spacing.tight,
  },
  point: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.tight,
  },
  // Sits on the first line of its text.
  dot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    marginTop: 8,
    backgroundColor: Colors.textSecondary,
  },
}));
