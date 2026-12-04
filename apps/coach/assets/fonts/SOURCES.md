# Font sources

Every font file this app ships, where it came from and its SHA-256. The two apps carry the same files and this same
list (`apps/coach` and `apps/client`). `node i18n/tools/fonts.mjs --check` fails when a font file in
`assets/fonts` or `public/fonts` is missing here, when a hash differs, or when the apps differ
(design-worldwide §6.3).

All the fonts are under the SIL Open Font License 1.1; the licence files are listed at the end. The packages below
were only sources: each was fetched with `npm pack <name>@<version>` outside the repository, the files named here
were copied, and no package was added to the apps' dependencies.

To add or replace a font: `npm pack` the package at an exact version, copy the file into both apps under the names
`constants/fonts.ts` and `public/index.html` use, add its row here in both apps (`sha256sum`), and run
`node i18n/tools/fonts.mjs --check` and `--budget`.

## Packages

| Package | Version | npm integrity of the tarball |
|---|---|---|
| `@expo-google-fonts/noto-kufi-arabic` | 0.4.3 | `sha512-6rcatVgSElgvvDJWSuedvlIc2rfwj3PJIbtDJojRSXdXPWXJ3ANcRcpYJ+MQMNpQyH3YNC6jVDi8FlvUezl5gA==` |
| `@expo-google-fonts/noto-nastaliq-urdu` | 0.4.2 | `sha512-ciSPIxljdusLFb66Ov5uP8vXNuP2/CPAxwHqF2lIHqQwxZ8YtYf1B9VGiK0hcwp4XqmX6/hog8QNgViWoY9KGg==` |
| `@fontsource/noto-kufi-arabic` | 5.3.0 | `sha512-3iSq8i00+omfUXFXuCUrNDz1ghck3HDXul3p3iAfY0Vd9NZqI1NcUNoAVPiUW+BaEQGYQSi+r0R3d1eoNK3OBg==` |
| `@fontsource/noto-nastaliq-urdu` | 5.3.0 | `sha512-rhozTu22mlnDp5R8A4gGeNJvoLroHEV0TytCwly20w1LMA+VXs/MyhORGJu3i3SWZFdyeCFe5EF5xzraq6zd6A==` |
| `@fontsource/inter` | 5.3.0 | `sha512-RofMylZmjlJEfELXeNHFWBRcSs75rGU/6bV2S2jfnvv/3rPXPGe0LgUJTklcHZ9lM4OZmAVFhcJPnACfb91A3g==` |
| `@fontsource/chakra-petch` | 5.3.0 | `sha512-QZvbM/q2R6n1pg2x+TJPftZmBNS+ADU37L4Z4L/6UJIz+JZ/SRaEf8usPFRiP7Ht28sIideMu/Bm1SnGlSrwNw==` |

## Phones (`assets/fonts`, loaded by `constants/fonts.ts`)

| File | Source | SHA-256 |
|---|---|---|
| `assets/fonts/ChakraPetch-Bold.ttf` | in the apps before Release C, source not recorded (Chakra Petch Bold, "Version 1.000; ttfautohint (v1.6)") | `65fbf76d95651697275e19db4d717c0e95a789ddd3476478b05292104db278a0` |
| `assets/fonts/ChakraPetch-SemiBold.ttf` | in the apps before Release C, source not recorded (Chakra Petch SemiBold, "Version 1.000; ttfautohint (v1.6)") | `45264de3204ddbd5fb3e14a2402acd5c630d16650ae5fc221d2c52da46a6734b` |
| `assets/fonts/Inter-Medium.ttf` | in the apps before Release C, source not recorded (Inter Medium, "Version 4.001;git-9221beed3") | `97ad806f526e41546d46365bb3a393145f75b7b1568913db74549ad8b8dba872` |
| `assets/fonts/Inter-Regular.ttf` | in the apps before Release C, source not recorded (Inter Regular, "Version 4.001;git-9221beed3") | `40d692fce188e4471e2b3cba937be967878f631ad3ebbbdcd587687c7ebe0c82` |
| `assets/fonts/Inter-SemiBold.ttf` | in the apps before Release C, source not recorded (Inter SemiBold, "Version 4.001;git-9221beed3") | `78a843fade9d4612a5567302fb595b56976eb5fcebf4fea5a5912d638bafcde3` |
| `assets/fonts/NotoKufiArabic-Bold.ttf` | `@expo-google-fonts/noto-kufi-arabic@0.4.3` `700Bold/NotoKufiArabic_700Bold.ttf` | `8f3bc0809f22759c7e80e623fa4024d6bf2b7813b28c8a54593b85795a1f1b8f` |
| `assets/fonts/NotoKufiArabic-SemiBold.ttf` | `@expo-google-fonts/noto-kufi-arabic@0.4.3` `600SemiBold/NotoKufiArabic_600SemiBold.ttf` | `f757da69f046c2e8e12752ba877ede26737292a1cfe4a7f60b4803f9107048db` |
| `assets/fonts/NotoNastaliqUrdu-Bold.ttf` | `@expo-google-fonts/noto-nastaliq-urdu@0.4.2` `700Bold/NotoNastaliqUrdu_700Bold.ttf` | `0f76cabd37fb8a5458eae1cd143d2fff3101b4d19448d13373e30c0407ba56a7` |
| `assets/fonts/NotoNastaliqUrdu-Regular.ttf` | `@expo-google-fonts/noto-nastaliq-urdu@0.4.2` `400Regular/NotoNastaliqUrdu_400Regular.ttf` | `360220888c7519d127c143d0a830d187dd41e184036508a868dd89e6cbfc7521` |

## Web (`public/fonts`, declared in `public/index.html`)

The Latin files without a subset in their name are preloaded; the others are declared with the `unicode-range` of
their subset and download only when a page draws their letters.

| File | Source | SHA-256 |
|---|---|---|
| `public/fonts/ChakraPetch-Bold-latin-ext.woff2` | `@fontsource/chakra-petch@5.3.0` `files/chakra-petch-latin-ext-700-normal.woff2` | `3b237255d05e401601c1c566a5d65aeb1a65c65eea514e2ec0130cc9de0b5a96` |
| `public/fonts/ChakraPetch-Bold-vietnamese.woff2` | `@fontsource/chakra-petch@5.3.0` `files/chakra-petch-vietnamese-700-normal.woff2` | `156613c5046a53d54b6a7c45bf088f3f0d66ccaf486f24f3e45489bb9e7ceb84` |
| `public/fonts/ChakraPetch-Bold.woff2` | `@fontsource/chakra-petch@5.3.0` `files/chakra-petch-latin-700-normal.woff2` (in the apps before Release C; the same bytes) | `ce5095dc1cb200aaa939e38067a0677018d10e9f26ec38cdcf1557ac524fc775` |
| `public/fonts/ChakraPetch-SemiBold-latin-ext.woff2` | `@fontsource/chakra-petch@5.3.0` `files/chakra-petch-latin-ext-600-normal.woff2` | `eb128c93678bd6b08fc3f0a7b5a44e73a6a4e374d0f449f9d26cf8ad48964d40` |
| `public/fonts/ChakraPetch-SemiBold-vietnamese.woff2` | `@fontsource/chakra-petch@5.3.0` `files/chakra-petch-vietnamese-600-normal.woff2` | `0d405c8eaad8bf29383d68552d17ce01b2abc704f2c66753625bb38f5307a436` |
| `public/fonts/ChakraPetch-SemiBold.woff2` | `@fontsource/chakra-petch@5.3.0` `files/chakra-petch-latin-600-normal.woff2` (in the apps before Release C; the same bytes) | `a5888696e9eb1b4bbbecc8eb3922b8369f49d4bddb72263e033cbd17f399be76` |
| `public/fonts/Inter-Medium-cyrillic-ext.woff2` | `@fontsource/inter@5.3.0` `files/inter-cyrillic-ext-500-normal.woff2` | `1c2db92d3cd9b237ca7c9c07af556d542f28ded1db54cd4382cf776501c5291f` |
| `public/fonts/Inter-Medium-cyrillic.woff2` | `@fontsource/inter@5.3.0` `files/inter-cyrillic-500-normal.woff2` | `b77a86ec16aadc157f4a99e8898d71cd75ea264753d9bdf13f962f8c3988cbb0` |
| `public/fonts/Inter-Medium-greek.woff2` | `@fontsource/inter@5.3.0` `files/inter-greek-500-normal.woff2` | `cc197d79d33a3615a047baae85f4d1957f6f98b8898313658e160b1d519b1b6f` |
| `public/fonts/Inter-Medium-latin-ext.woff2` | `@fontsource/inter@5.3.0` `files/inter-latin-ext-500-normal.woff2` | `2c6fbc42d315528beb06c1096df45487bf4186c4b78b8111d12c9c951f8acca2` |
| `public/fonts/Inter-Medium-vietnamese.woff2` | `@fontsource/inter@5.3.0` `files/inter-vietnamese-500-normal.woff2` | `44e36aa5a8f12130029a29bb0e6695d0262b67446ce321e878b1fb56162b5de6` |
| `public/fonts/Inter-Medium.woff2` | `@fontsource/inter@5.3.0` `files/inter-latin-500-normal.woff2` (in the apps before Release C; the same bytes) | `f3779f1efccc4bdcdf9c0a02ab95bf6bd092ed09c48c08cedc725889edd1d19f` |
| `public/fonts/Inter-Regular-cyrillic-ext.woff2` | `@fontsource/inter@5.3.0` `files/inter-cyrillic-ext-400-normal.woff2` | `ef572f9187a8be018d9d9c2c6b77c1f6cb2af4199f02fc16c292ea10ab25a2cc` |
| `public/fonts/Inter-Regular-cyrillic.woff2` | `@fontsource/inter@5.3.0` `files/inter-cyrillic-400-normal.woff2` | `f0bb586459ce8f09b238285040f17e3e9e9538b2c5a7aae0775194e33c36c3c3` |
| `public/fonts/Inter-Regular-greek.woff2` | `@fontsource/inter@5.3.0` `files/inter-greek-400-normal.woff2` | `c15ddd00a9927b56f5c655a41f976f79bd848a20cce91fc14227751872a1cc27` |
| `public/fonts/Inter-Regular-latin-ext.woff2` | `@fontsource/inter@5.3.0` `files/inter-latin-ext-400-normal.woff2` | `6744a7f509ebc6ab220a6cd4ea77e898adf014f03d88dcda5d45d8a9feefb4e9` |
| `public/fonts/Inter-Regular-vietnamese.woff2` | `@fontsource/inter@5.3.0` `files/inter-vietnamese-400-normal.woff2` | `547ad9fdaeb0ae43487f4b8a02e47c36553c0c0cb73c8aa98f93b7b615f6b55d` |
| `public/fonts/Inter-Regular.woff2` | `@fontsource/inter@5.3.0` `files/inter-latin-400-normal.woff2` (in the apps before Release C; the same bytes) | `8909904ab6c872eb994093482a88a28eca2cd95912d7b6fecd72103b0dc07edc` |
| `public/fonts/Inter-SemiBold-cyrillic-ext.woff2` | `@fontsource/inter@5.3.0` `files/inter-cyrillic-ext-600-normal.woff2` | `509fca9c59564f9a846fa69bc647f9b050fc11abf1c9f6f3da71fb2d5ed425bd` |
| `public/fonts/Inter-SemiBold-cyrillic.woff2` | `@fontsource/inter@5.3.0` `files/inter-cyrillic-600-normal.woff2` | `6c2a37f82a676bcd441b735e4e2cda4edb8873a059ab9c362a84f0711f257041` |
| `public/fonts/Inter-SemiBold-greek.woff2` | `@fontsource/inter@5.3.0` `files/inter-greek-600-normal.woff2` | `9c5a897f9d9fcfe60d90631d766ae62b4bf1edd76633fa7a4b2f8c87e036789b` |
| `public/fonts/Inter-SemiBold-latin-ext.woff2` | `@fontsource/inter@5.3.0` `files/inter-latin-ext-600-normal.woff2` | `e4bdf67b0cd15ca9e184509275be95db942195d3cc2b17f6a0452f2adf75d0bf` |
| `public/fonts/Inter-SemiBold-vietnamese.woff2` | `@fontsource/inter@5.3.0` `files/inter-vietnamese-600-normal.woff2` | `1aeb94ae9db052a4a2fe6f3046f928cff1fdbd7abdf870a9a01c13cae6faeba5` |
| `public/fonts/Inter-SemiBold.woff2` | `@fontsource/inter@5.3.0` `files/inter-latin-600-normal.woff2` (in the apps before Release C; the same bytes) | `f9a06e79cd3a2a20951c0f0e28f66dd0e6d3fda73911d640a2125c8fcb78f21a` |
| `public/fonts/NotoKufiArabic-Bold.woff2` | `@fontsource/noto-kufi-arabic@5.3.0` `files/noto-kufi-arabic-arabic-700-normal.woff2` | `c964525ff0ef5e1005c41f68fcb8937da8bad92cffc51a6464c20cf470b532a5` |
| `public/fonts/NotoKufiArabic-SemiBold.woff2` | `@fontsource/noto-kufi-arabic@5.3.0` `files/noto-kufi-arabic-arabic-600-normal.woff2` | `2273ed03fcd74389f3527b2f64b4d131cca308be76b50b11a85858df47bcd226` |
| `public/fonts/NotoNastaliqUrdu-Bold.woff2` | `@fontsource/noto-nastaliq-urdu@5.3.0` `files/noto-nastaliq-urdu-arabic-700-normal.woff2` | `315f55145f2ce0c92aad3117f970153093486dd52db04c1b45ec26df26bb798f` |
| `public/fonts/NotoNastaliqUrdu-Regular.woff2` | `@fontsource/noto-nastaliq-urdu@5.3.0` `files/noto-nastaliq-urdu-arabic-400-normal.woff2` | `fecd45d69436d911d79ff10fc39ca7f7022cbe05214bc07f931820b7c7a7d15c` |

## Licences

| File | Covers | SHA-256 |
|---|---|---|
| `assets/fonts/OFL-ChakraPetch.txt` | Chakra Petch; in the apps before Release C | `13831d02389d917d22fcfa6c79f98f8acbf61d230add0e73a4d4dc5f3bfb9e56` |
| `assets/fonts/OFL-Inter.txt` | Inter; in the apps before Release C | `262481e844521b326f5ecd053e59b98c8b2da78c8ee1bdbb6e8174305e54935a` |
| `assets/fonts/OFL-NotoKufiArabic.txt` | Noto Kufi Arabic; `@expo-google-fonts/noto-kufi-arabic@0.4.3` `LICENSE_FONT` | `07fc70bfeb985cc1a87a8587d0a0c80bab11c86c9dc3fd95b6f0cb332f983e96` |
| `assets/fonts/OFL-NotoNastaliqUrdu.txt` | Noto Nastaliq Urdu; `@expo-google-fonts/noto-nastaliq-urdu@0.4.2` `LICENSE_FONT` | `e90279e3fb2003c4d54f8685e25274bd7838b1b21c891520d71dbdb1d4a98907` |
| `public/fonts/OFL-ChakraPetch.txt` | Chakra Petch; in the apps before Release C | `13831d02389d917d22fcfa6c79f98f8acbf61d230add0e73a4d4dc5f3bfb9e56` |
| `public/fonts/OFL-Inter.txt` | Inter; in the apps before Release C | `262481e844521b326f5ecd053e59b98c8b2da78c8ee1bdbb6e8174305e54935a` |
| `public/fonts/OFL-NotoKufiArabic.txt` | Noto Kufi Arabic; `@fontsource/noto-kufi-arabic@5.3.0` `LICENSE` | `631533375088e28d798f82977538c4f7219740de80569f24007efda3632945c6` |
| `public/fonts/OFL-NotoNastaliqUrdu.txt` | Noto Nastaliq Urdu; `@fontsource/noto-nastaliq-urdu@5.3.0` `LICENSE` | `7bf7d1817212a17ca88f90072afe1253b54bb02b1730f09da4247625eb04f745` |
