# Third-party notices

大字屏 (BIGWORDS) is released under the MIT license (see `LICENSE`). It is a secondary development of [BIGWORDS.PAGE](https://github.com/SpeakingOfBrad/BIGWORDS.PAGE) by SpeakingOfBrad, used under the MIT license. It bundles the
following third-party components, each under its own license.

## Fonts

The font files in `public/fonts/` are the upstream fonts, unmodified, as
redistributed by the [Fontsource](https://fontsource.org) packages (Latin and
Latin Extended subsets, regular and bold, with italics where the family has
them). Each folder contains the font's full license text as `LICENSE.txt`, and
that file ships next to the fonts in the build output.

| Font | Upstream | License |
|---|---|---|
| Inter | https://github.com/rsms/inter | SIL Open Font License 1.1 |
| Montserrat | https://github.com/JulietaUla/Montserrat | SIL Open Font License 1.1 |
| Roboto Slab | https://github.com/googlefonts/robotoslab | Apache License 2.0 |
| Bebas Neue | https://github.com/dharmatype/Bebas-Neue | SIL Open Font License 1.1 |
| JetBrains Mono | https://github.com/JetBrains/JetBrainsMono | SIL Open Font License 1.1 |
| Caveat | https://github.com/googlefonts/caveat | SIL Open Font License 1.1 |

To update a font family, install its `@fontsource/*` package temporarily
(`npm install @fontsource/inter`, no package.json change needed) and run
`npm run fonts`.

## JavaScript

The libraries are vendored into the repository, so no package manager is
involved at build time.

| Library | Where | License |
|---|---|---|
| [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) by Kazuhiko Arase | `src/vendor/qrcode-generator.js` (upstream ESM build) | MIT |
| [jsQR](https://github.com/cozmo/jsQR) by Cosmo Wolfe | `src/vendor/jsqr.js` (UMD build wrapped for ESM import) | Apache License 2.0 |
| [marked](https://github.com/markedjs/marked) by Christopher Jeffrey | `scripts/vendor/marked.esm.js` (upstream ESM build; build-time only, not shipped) | MIT |

"QR Code" is a registered trademark of DENSO WAVE INCORPORATED.
