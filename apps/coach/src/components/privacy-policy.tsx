import { router } from 'expo-router';
import { ScrollView, View } from 'react-native';

import { BUSINESS, PRIVACY } from '@/components/legal/legal-content';
import { BusinessDetails, ContactLine, DocSection, Points, VersionLine } from '@/components/legal/legal-document';
import { Card, Group, IconTile, ListRow, Text, type IconName } from '@/components/ui';
import { Colors, Layout, Spacing, themed } from '@/constants/theme';

// How Voltrix uses people's information, in plain words: the Privacy Policy. The same file in Voltrix and
// Voltrix Coach, so trainers and clients read the same text, and the website runs this component too
// (site/lib/legal.mjs). The words are PRIVACY in legal-content.ts, built from scripts/legal/content/privacy.mjs
// with the attorney's copy (scripts/legal/out/privacy-policy.md): change them there and rebuild, never here.

// "Who is responsible": the company's details from BUSINESS in one paragraph, leaving out a sentence whose
// detail is empty (and saying Voltrix while there is no name).
function whoIsResponsible() {
  const r = PRIVACY.responsible;
  const details: [string, string][] = [
    ['{name}', BUSINESS.name ?? 'Voltrix'],
    ['{registration}', BUSINESS.registration ?? ''],
    ['{address}', BUSINESS.address ?? ''],
    ['{informationOfficer}', BUSINESS.informationOfficer ?? ''],
  ];
  const sentences = [
    BUSINESS.registration ? r.whoRegistered : r.who,
    BUSINESS.address ? r.address : null,
    BUSINESS.informationOfficer ? r.officer : null,
  ];
  return sentences
    .filter((sentence): sentence is string => sentence !== null)
    .map((sentence) => details.reduce((text, [blank, value]) => text.split(blank).join(value), sentence))
    .join(' ');
}

type OtherDoc = 'terms' | 'health' | 'community';

const OTHER_DOCS: { id: OtherDoc; title: string; icon: IconName }[] = [
  { id: 'terms', title: 'Terms of Service', icon: 'document-text-outline' },
  { id: 'health', title: 'Health and Safety Notice', icon: 'fitness-outline' },
  { id: 'community', title: 'Community Rules', icon: 'people-outline' },
];

// In Settings, the other documents open as pages; the reader passes onOpenDoc to show them in place.
function openInSettings(doc: OtherDoc) {
  if (doc === 'community') router.push('/rules');
  else router.push({ pathname: '/settings/legal/[doc]', params: { doc } });
}

export function PrivacyPolicy({ onOpenDoc = openInSettings }: { onOpenDoc?: (doc: OtherDoc) => void }) {
  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content} testID="privacy-policy">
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
        <DocSection title="Our other documents">
          <Group>
            {OTHER_DOCS.map((d, i) => (
              <ListRow
                key={d.id}
                title={d.title}
                leading={<IconTile icon={d.icon} />}
                onPress={() => onOpenDoc(d.id)}
                accessibilityLabel={`Read the ${d.title}`}
                testID={`privacy-doc-${d.id}`}
                compact
                last={i === OTHER_DOCS.length - 1}
              />
            ))}
          </Group>
        </DocSection>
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
