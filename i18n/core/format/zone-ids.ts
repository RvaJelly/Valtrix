// IANA names a phone or browser may report for a time zone, to the CLDR id the packs key their city names by (DESIGN
// 4.7): iOS, Android, Safari and Firefox report "Asia/Kolkata" and "Europe/Kyiv" where CLDR 48 says "Asia/Calcutta"
// and "Europe/Kiev". The same table as the aliases of data/zones.json (tools/cldr.mjs writes that file);
// tests/format-core.test.mjs fails when the two differ, so a CLDR or tz upgrade updates both.
export const ZONE_ALIASES: Readonly<Record<string, string>> = {
  'Africa/Asmara': 'Africa/Asmera', 'Africa/Timbuktu': 'Africa/Bamako',
  'America/Argentina/Buenos_Aires': 'America/Buenos_Aires', 'America/Argentina/Catamarca': 'America/Catamarca',
  'America/Argentina/Cordoba': 'America/Cordoba', 'America/Argentina/Jujuy': 'America/Jujuy',
  'America/Argentina/Mendoza': 'America/Mendoza', 'America/Atikokan': 'America/Coral_Harbour',
  'America/Indiana/Indianapolis': 'America/Indianapolis', 'America/Kentucky/Louisville': 'America/Louisville',
  'America/Montreal': 'America/Toronto', 'America/Nipigon': 'America/Toronto', 'America/Nuuk': 'America/Godthab',
  'America/Pangnirtung': 'America/Iqaluit', 'America/Rainy_River': 'America/Winnipeg',
  'America/Santa_Isabel': 'America/Tijuana', 'America/Shiprock': 'America/Denver',
  'America/Thunder_Bay': 'America/Toronto', 'America/Yellowknife': 'America/Edmonton',
  'Antarctica/South_Pole': 'Pacific/Auckland', 'Asia/Choibalsan': 'Asia/Ulaanbaatar',
  'Asia/Chongqing': 'Asia/Shanghai', 'Asia/Harbin': 'Asia/Shanghai', 'Asia/Ho_Chi_Minh': 'Asia/Saigon',
  'Asia/Kashgar': 'Asia/Urumqi', 'Asia/Kathmandu': 'Asia/Katmandu', 'Asia/Kolkata': 'Asia/Calcutta',
  'Asia/Yangon': 'Asia/Rangoon', 'Atlantic/Faroe': 'Atlantic/Faeroe', 'Atlantic/Jan_Mayen': 'Europe/Oslo',
  'Australia/ACT': 'Australia/Sydney', 'Australia/Canberra': 'Australia/Sydney',
  'Australia/Currie': 'Australia/Hobart', 'Australia/NSW': 'Australia/Sydney', CST6CDT: 'America/Chicago',
  EST: 'America/Panama', EST5EDT: 'America/New_York', 'Etc/GMT+0': 'Etc/GMT', 'Etc/GMT-0': 'Etc/GMT',
  'Etc/GMT0': 'Etc/GMT', 'Etc/Greenwich': 'Etc/GMT', 'Etc/UCT': 'Etc/UTC', 'Etc/Universal': 'Etc/UTC',
  'Etc/Zulu': 'Etc/UTC', 'Europe/Belfast': 'Europe/London', 'Europe/Kyiv': 'Europe/Kiev',
  'Europe/Uzhgorod': 'Europe/Kiev', 'Europe/Zaporozhye': 'Europe/Kiev', GMT: 'Etc/GMT', GMT0: 'Etc/GMT',
  Greenwich: 'Etc/GMT', HST: 'Pacific/Honolulu', MST: 'America/Phoenix', MST7MDT: 'America/Denver',
  PST8PDT: 'America/Los_Angeles', 'Pacific/Chuuk': 'Pacific/Truk', 'Pacific/Johnston': 'Pacific/Honolulu',
  'Pacific/Kanton': 'Pacific/Enderbury', 'Pacific/Pohnpei': 'Pacific/Ponape', 'Pacific/Yap': 'Pacific/Truk',
  'SystemV/AST4': 'America/Puerto_Rico', 'SystemV/AST4ADT': 'America/Halifax', 'SystemV/CST6': 'America/Regina',
  'SystemV/CST6CDT': 'America/Chicago', 'SystemV/EST5': 'America/Indianapolis', 'SystemV/EST5EDT': 'America/New_York',
  'SystemV/HST10': 'Pacific/Honolulu', 'SystemV/MST7': 'America/Phoenix', 'SystemV/MST7MDT': 'America/Denver',
  'SystemV/PST8': 'Pacific/Pitcairn', 'SystemV/PST8PDT': 'America/Los_Angeles', 'SystemV/YST9': 'Pacific/Gambier',
  'SystemV/YST9YDT': 'America/Anchorage', UCT: 'Etc/UTC', UTC: 'Etc/UTC', Universal: 'Etc/UTC', Zulu: 'Etc/UTC',
};

// The CLDR id of a zone id: the id itself, or the CLDR id an alias stands for.
export function cldrZone(zone: string): string {
  return Object.prototype.hasOwnProperty.call(ZONE_ALIASES, zone) ? ZONE_ALIASES[zone] : zone;
}
