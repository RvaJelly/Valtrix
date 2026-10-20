import * as Clipboard from 'expo-clipboard';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { AppState, Platform, View } from 'react-native';

import { useToast, type ToastBand } from '@/components/toast';
import { Text, TextLink } from '@/components/ui';
import { Colors, Spacing, themed } from '@/constants/theme';
import { haptic } from '@/lib/haptics';
import { findCode } from '@/lib/invite-code';

// "Have an invite? Paste", on Welcome and on Home before a trainer is connected: for the times the invite link
// can't carry the code into the app (an iPhone, a phone without Google Play, the web), the invite page copied it,
// and this takes it from the clipboard. It reads the clipboard only when it is tapped.
//   * iPhone: Apple's own Paste button (UIPasteControl), which pastes without asking; shown while there is text
//     to paste. Where it isn't available (before iOS 16) an ordinary Paste link, which iOS asks about.
//   * Android: an ordinary Paste link; Android shows its own note that the app pasted.
//   * The web: the same link, where the browser lets a page read the clipboard (it may ask first).
// findCode takes the code out of whatever was copied: the code, the link or the whole message.
// When the clipboard holds no code, a toast says so without covering this line (or `keepClear`: on Welcome the
// buttons with it, on Home the connect card's ways in), and a paste that then finds a code, or leaving the screen,
// takes that toast away.
const NATIVE_BUTTON = Platform.OS === 'ios' && Clipboard.isPasteButtonAvailable;
const CAN_READ =
  Platform.OS !== 'web' || (typeof navigator !== 'undefined' && typeof navigator.clipboard?.readText === 'function');

export const NOTHING_TO_PASTE =
  'No invite code on your clipboard. Copy it from your trainer’s message, then tap Paste.';

export function InvitePaste({
  onCode,
  keepClear,
  testID,
}: {
  onCode: (code: string) => void;
  keepClear?: RefObject<View | null>;
  testID?: string;
}) {
  const toast = useToast();
  const hasText = useClipboardHasText(NATIVE_BUTTON);
  const line = useRef<View>(null);
  const hideNote = useRef<(() => void) | null>(null);
  // Leaving the screen takes the note away, even when the screen stays underneath (Create your account opens over
  // Welcome, and Home stays put behind another tab), so it never sits over the next screen.
  useFocusEffect(
    useCallback(() => {
      const note = hideNote;
      return () => {
        note.current?.();
        note.current = null;
      };
    }, []),
  );

  function nothingToPaste() {
    const show = (avoid?: ToastBand) => {
      hideNote.current = toast(NOTHING_TO_PASTE, { avoid });
    };
    const area = keepClear?.current ?? line.current;
    if (!area) return show();
    area.measureInWindow((x, y, width, height) => show(height > 0 ? { top: y, bottom: y + height } : undefined));
  }

  function pasted(text: string) {
    const code = findCode(text);
    if (code) {
      hideNote.current?.();
      hideNote.current = null;
      haptic.success();
      onCode(code);
    } else {
      haptic.warning();
      nothingToPaste();
    }
  }

  async function paste() {
    pasted((await Clipboard.getStringAsync().catch(() => '')) ?? '');
  }

  if (NATIVE_BUTTON) {
    if (!hasText) return null;
    return (
      <View style={styles.row} testID={testID} ref={line}>
        <Text variant="callout" tone="secondary">
          Have an invite?
        </Text>
        <Clipboard.ClipboardPasteButton
          onPress={(data) => pasted(data.type === 'text' ? data.text : '')}
          acceptedContentTypes={['plain-text']}
          displayMode="labelOnly"
          cornerStyle="capsule"
          backgroundColor={Colors.tint}
          foregroundColor={Colors.text}
          style={styles.native}
        />
      </View>
    );
  }
  if (!CAN_READ) return null;
  return (
    <View testID={testID} ref={line}>
      <TextLink lead="Have an invite?" label="Paste" onPress={paste} />
    </View>
  );
}

// Whether the clipboard holds text, asked again whenever the app comes back to the front (after the person
// copied the code on the invite page). Asking doesn't show iOS's paste question.
function useClipboardHasText(active: boolean) {
  const [has, setHas] = useState(false);
  useEffect(() => {
    if (!active) return;
    let alive = true;
    const ask = () =>
      Clipboard.hasStringAsync().then(
        (yes) => alive && setHas(yes),
        () => alive && setHas(false),
      );
    ask();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') ask();
    });
    return () => {
      alive = false;
      sub.remove();
    };
  }, [active]);
  return has;
}

const styles = themed(() => ({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    flexWrap: 'wrap',
    gap: Spacing.two,
    minHeight: 44,
  },
  // Apple's control needs a size of its own.
  native: {
    width: 96,
    height: 36,
  },
}));
