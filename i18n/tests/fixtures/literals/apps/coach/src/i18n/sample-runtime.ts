// src/i18n/** is the runtime and the generated bundles: out of scope.
import { I18nManager } from 'react-native';

export const fallback = 'Something went wrong';
export const rtl = () => I18nManager.isRTL;
