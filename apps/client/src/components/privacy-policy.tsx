import { router } from 'expo-router';
import type { PropsWithChildren, ReactNode } from 'react';
import { ScrollView, View } from 'react-native';

import { BUSINESS, PRIVACY } from '@/components/legal/legal-content';
import { BusinessDetails, ContactLine, DocSection, Points, VersionLine } from '@/components/legal/legal-document';
import { Card, Group, IconTile, ListRow, Text, type IconName } from '@/components/ui';
import { Colors, Layout, Spacing, themed } from '@/constants/theme';

// How Voltrix uses people's information, in plain words: the Privacy Policy. The same file in Voltrix and
// Voltrix Coach, so trainers and clients read the same text, and the website runs this component too
// (site/lib/legal.mjs). The words are PRIVACY in legal-content.ts, built from scripts/legal/content/privacy.mjs
// with the attorney's copy (scripts/legal/out/privacy-policy.md): change them there and rebuild, never here.
//
// The Policy stays English in every app language (design-worldwide 8.1). The apps pass the words around it in the
// app language (`words`, legal-document's privacyWords) and the wrapper that marks it as English (`document`,
// legal-document's EnglishDocument). The website passes neither: it shows the English words written in this file
// (OTHER_DOCS and the heading "Our other documents", which site/tests/legal.test.mjs reads from here) and the Policy
// as is, and knows only the imports and members this file uses today (site/lib/legal.mjs), so a new one stops its
// build.

// "Who is responsible": the company's details from BUSINESS in one paragraph, leaving out a sentence whose
// detail is empty (and saying Voltrix while there is no name).
function whoIsResponsible() {
  const r = PRIVACY.responsible;
  // What fills each {blank} in the sentences.
  const details: Record<string, string> = {
    name: BUSINESS.name ?? 'Voltrix',
    registration: BUSINESS.registration ?? '',
    address: BUSINESS.address ?? '',
    informationOfficer: BUSINESS.informationOfficer ?? '',
  };
  const sentences = [
    BUSINESS.registration ? r.whoRegistered : r.who,
    BUSINESS.address ? r.address : null,
    BUSINESS.informationOfficer ? r.officer : null,
  ];
  return sentences
    .filter((sentence): sentence is string => sentence !== null)
    .map((sentence) => sentence.replace(/\{(\w+)\}/g, (blank, name: string) => details[name] ?? blank))
    .join(' ');
}

type OtherDoc = 'terms' | 'health' | 'community';

// The other documents. Each title is the website's English name (site/tests/legal.test.mjs reads them here); the
// apps pass the names in the app language (`words`).
const OTHER_DOCS: { id: OtherDoc; title: string; icon: IconName }[] = [
  // i18n-ignore: the website's English; the apps pass words
  { id: 'terms', title: 'Terms of Service', icon: 'document-text-outline' },
  // i18n-ignore: the website's English; the apps pass words
  { id: 'health', title: 'Health and Safety Notice', icon: 'fitness-outline' },
  // i18n-ignore: the website's English; the apps pass words
  { id: 'community', title: 'Community Rules', icon: 'people-outline' },
];

// The words around the Policy: the heading of the list of other documents, and each document's name and what a
// screen reader says for its row.
export type PrivacyWords = { otherDocs: string; docs: Record<OtherDoc, { title: string; read: string }> };

// The website's names and row labels: the English names above.
function englishDocs(): PrivacyWords['docs'] {
  // i18n-ignore: the website's English; the apps pass words
  const doc = (d: (typeof OTHER_DOCS)[number]) => ({ title: d.title, read: `Read the ${d.title}` });
  const [terms, health, community] = OTHER_DOCS.map(doc);
  return { terms, health, community };
}

// The Policy as it is, on the website.
function AsIs({ children }: PropsWithChildren): ReactNode {
  return children;
}

// In Settings, the other documents open as pages; the reader passes onOpenDoc to show them in place.
function openInSettings(doc: OtherDoc) {
  if (doc === 'community') router.push('/rules');
  else router.push({ pathname: '/settings/legal/[doc]', params: { doc } });
}

export function PrivacyPolicy({
  onOpenDoc = openInSettings,
  words,
  document: Document = AsIs,
}: {
  onOpenDoc?: (doc: OtherDoc) => void;
  words?: PrivacyWords;
  document?: (props: PropsWithChildren) => ReactNode;
}) {
  const docs = words?.docs ?? englishDocs();
  const others = (
    <Group>
      {OTHER_DOCS.map((d, i) => (
        <ListRow
          key={d.id}
          title={docs[d.id].title}
          titleLines={2}
          leading={<IconTile icon={d.icon} />}
          onPress={() => onOpenDoc(d.id)}
          accessibilityLabel={docs[d.id].read}
          testID={`privacy-doc-${d.id}`}
          compact
          last={i === OTHER_DOCS.length - 1}
        />
      ))}
    </Group>
  );
  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content} testID="privacy-policy">
        <Document>
          <Card style={{ gap: Spacing.two }}>
            {PRIVACY.intro.map((line) => (
              <Text key={line} variant="callout">
                {line}
              </Text>
            ))}
            <VersionLine />
          </Card>
          <BusinessDetails />
          {PRIVACY.sections.map((section) => (
            <DocSection key={section.title} title={section.title}>
              {section.intro ? <Text variant="callout">{section.intro}</Text> : null}
              <Points items={section.points} />
              {(section.after ?? []).map((line) => (
                <Text key={line} variant="callout">
                  {line}
                </Text>
              ))}
              {section.contact ? <ContactLine /> : null}
            </DocSection>
          ))}
          <DocSection title={PRIVACY.responsible.title} testID="privacy-responsible">
            <Text variant="callout">{whoIsResponsible()}</Text>
            <Text variant="callout">{PRIVACY.responsible.ask}</Text>
            <ContactLine />
            <Text variant="callout">{PRIVACY.responsible.trainers}</Text>
            <View style={{ gap: Spacing.one }} testID="privacy-regulator">
              <Text variant="callout">{PRIVACY.responsible.regulator}</Text>
              {/* Each detail on its own line, a size smaller, so the email address (no spaces) fits on one line
                on a 360-point phone with larger text instead of breaking in the middle. */}
              {PRIVACY.responsible.regulatorLines.map((line) => (
                <Text key={line} variant="footnote" selectable>
                  {line}
                </Text>
              ))}
            </View>
          </DocSection>
        </Document>
        {words ? (
          <DocSection title={words.otherDocs}>{others}</DocSection>
        ) : (
          // i18n-ignore: the website's English; the apps pass words
          <DocSection title="Our other documents">{others}</DocSection>
        )}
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
}));
