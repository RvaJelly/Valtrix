import Constants from 'expo-constants';

import { setStoreWords } from '@/lib/errors';

// A build for Google Play or the App Store: config/stores.js sets extra.storeBuild only when the build is made with
// VOLTRIX_STORE_BUILD=1 (the store workflows and the production profile in eas.json). Those stores allow a digital
// subscription only through their own in-app purchase, which Voltrix Coach doesn't have yet, so a store build names no
// price, card, payment, subscription, plan or trial anywhere: there, Voltrix Coach is free during early access. A
// trainer still starts their 14 free days on the same screen, and 14 more when they end (start_my_trial, as the Terms
// say), so nobody is ever stuck. With early access on in the Owner centre, a new trainer gets free access when they
// sign up and never sees that screen at all. The tester APK and the web app keep today's words.
export const STORE_BUILD = Constants.expoConfig?.extra?.storeBuild === true;

// The database's sentences about paying for Voltrix Coach follow the build (lib/errors.ts).
setStoreWords(STORE_BUILD);
