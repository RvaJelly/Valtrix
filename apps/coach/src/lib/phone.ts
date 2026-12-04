// Phone numbers (design-worldwide 4.6), the same file in Voltrix and Voltrix Coach: read with a default country for
// numbers written without their country code, shown in the national format when the number is from the viewer's
// region and in the international format otherwise, and turned into the digits a wa.me link wants. The rules are
// libphonenumber-js's (its /min metadata); calling codes come from regions.json.
//
// The default country is the trainer's country in Voltrix Coach (`profile.country ?? 'ZA'`) and the format region in
// Voltrix. A phone number is always shown left to right: an `ltr` argument in a message, inside <LtrOnly> elsewhere.

import { isSupportedCountry, parsePhoneNumberFromString, type CountryCode, type PhoneNumber } from 'libphonenumber-js/min';

import { textOps, type TextTables } from '@/i18n/generated/core/index';
import regionData from '@/i18n/generated/data/regions.json';
import tables from '@/i18n/generated/data/text-tables.json';
import { formatPrefs } from '@/i18n/runtime';

export type Phone = {
  // '+27825550101'
  e164: string;
  // The digits for wa.me: '27825550101'.
  digits: string;
  // The number's region ('ZA'), or null when its calling code is shared and the number says no more.
  country: string | null;
  // '082 555 0101'
  national: string;
  // '+27 82 555 0101'
  international: string;
};

const FALLBACK: CountryCode = 'ZA';
const text = textOps(tables as unknown as TextTables);
const REGIONS = (regionData as unknown as { regions: Record<string, { calling?: string; macro?: boolean }> }).regions;

function countryCode(country: string | null | undefined): CountryCode {
  const c = (country ?? '').trim().toUpperCase();
  return isSupportedCountry(c) ? c : FALLBACK;
}

// Only digits and a leading "+", every script's digits read as ASCII ("٠٨٢" → "082"); "00" before a number is the
// international prefix, as it is in most of the world.
function cleaned(typed: string): string {
  const kept = text.plain(typed).trim().replace(/[^\d+]/g, '');
  const plus = kept.startsWith('+');
  const digits = kept.replace(/\+/g, '');
  if (plus) return `+${digits}`;
  return digits.startsWith('00') ? `+${digits.slice(2)}` : digits;
}

function valid(number: PhoneNumber | undefined): PhoneNumber | null {
  if (!number || !number.isValid()) return null;
  // A South African number has 9 digits after +27, as Voltrix has always required: libphonenumber also takes the
  // short service numbers from 8 ("082 1234"), which nobody can be called or sent a WhatsApp on.
  if (number.countryCallingCode === '27' && number.nationalNumber.length !== 9) return null;
  return number;
}

function parsed(typed: string | null | undefined, country: string | null | undefined): PhoneNumber | null {
  if (!typed) return null;
  const clean = cleaned(typed);
  if (!clean.replace('+', '')) return null;
  const number = valid(parsePhoneNumberFromString(clean, countryCode(country)));
  if (number || clean.startsWith('+') || clean.startsWith('0') || clean.length < 11) return number;
  // Eleven digits or more that are no number of the default country: an international number written without its
  // "+" ("447700900123"), as Voltrix has always read one.
  return valid(parsePhoneNumberFromString(`+${clean}`));
}

// The calling code of a region ('27' for ZA, '1' for US), or null for a region with none.
export function callingCode(country: string): string | null {
  return REGIONS[country.trim().toUpperCase()]?.calling ?? null;
}

// A typed number, or null when it cannot be a phone number: not a number its country gives out, or no country
// code where the default country cannot supply one.
export function readPhone(typed: string | null | undefined, country: string | null | undefined): Phone | null {
  const number = parsed(typed, country);
  if (!number) return null;
  return {
    e164: number.number,
    digits: number.number.replace('+', ''),
    country: number.country ?? null,
    national: number.formatNational(),
    international: number.formatInternational(),
  };
}

// Whether a typed number can be a phone number.
export function isPhone(typed: string | null | undefined, country: string | null | undefined): boolean {
  return parsed(typed, country) !== null;
}

// The number as the viewer reads it: '082 555 0101' for a South African number in region ZA, '+234 802 123 4567' for
// a Nigerian one; what was typed when it is not a phone number. `viewer` is the format region by default.
export function phoneDisplay(
  typed: string,
  country: string | null | undefined,
  viewer: string = formatPrefs().region,
): string {
  const phone = readPhone(typed, country);
  if (!phone) return typed;
  return phone.country && phone.country === viewer.toUpperCase() ? phone.national : phone.international;
}

// The digits for a wa.me link ('27825550101'), or null when the number can't be one. A number without its country
// code is taken to be from `country`.
export function whatsappNumber(typed: string | null | undefined, country: string | null | undefined): string | null {
  return readPhone(typed, country)?.digits ?? null;
}
