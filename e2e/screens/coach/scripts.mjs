// The script check page of Voltrix Coach (src/app/scripts-check.tsx, PLAN F7, design-worldwide 6.3): every script
// class in heading and body styles, in test builds. e2e/suites/scripts.mjs checks its fonts, case, spacing, line
// heights and ink in each locale; the sweeps look at it as at any screen.
import { languageSaved } from '../../fixtures/shared-language.mjs';

export default [{ name: 'scripts-check', route: 'scripts-check.tsx', path: '/scripts-check', as: null, storage: languageSaved('en') }];
