# Green Escape  سفینه سبز

<p align="center">
  <strong>A mobile-first HTML5 space-action game</strong><br/>
  <em>بازی اکشن فضایی با اولویت موبایل، مراحل متنوع و رابط چندزبانه</em>
</p>

<p align="center">
  <a href="https://sefinehsabz.vercel.app"><strong>▶ Open the web game</strong></a>
  ·
  <a href="https://github.com/arashrajabifar1-tech/sefineh_sabz/actions"><strong>Builds & test evidence</strong></a>
  ·
  <a href="https://github.com/arashrajabifar1-tech/sefineh_sabz/releases"><strong>Releases</strong></a>
  ·
  <a href="privacy-policy.html"><strong>Privacy policy</strong></a>
</p>

<p align="center">
  <img alt="Mobile browser tests" src="https://github.com/arashrajabifar1-tech/sefineh_sabz/actions/workflows/green-escape-smoke.yml/badge.svg?branch=main"/>
  <img alt="Android build" src="https://github.com/arashrajabifar1-tech/sefineh_sabz/actions/workflows/android-apk.yml/badge.svg?branch=main"/>
  <img alt="HTML5 Canvas" src="https://img.shields.io/badge/HTML5-Canvas-orange?logo=html5&logoColor=white"/>
  <img alt="Platforms" src="https://img.shields.io/badge/platform-Web%20%7C%20Android-blue"/>
</p>

## Overview

Green Escape (سفینه سبز) is a mobile-first arcade game built with HTML5 Canvas. The web application is designed for touch screens and supports Persian, English, Arabic and Turkish (Türkiye) interface text.

**Source version declared by the current game:** `133.0.0`  
**Main entry point:** `index.html`  
**Web app shell:** `manifest.json` + `sw.js`  
**Android project:** `android/`

## Gameplay and capabilities

- Main game flow with start, stage selection, settings, pause and game-over states.
- Touch-oriented controls and responsive layout.
- Aircraft and Air Brick Breaker gameplay modes.
- A 14-stage Air Brick Breaker progression and a separately validated Halloween-themed Stage 15 in the main game.
- Stage-specific ambience and effects, including the Halloween boss encounter.
- Local browser storage for player progress, preferences and game data.
- Installable PWA shell with offline caching of core assets.

## Run locally

1. Clone or download the repository.
2. Open `index.html` in a modern browser.
3. Use HTTPS or localhost when testing PWA installation and service-worker behavior.
4. To build Android, use the GitHub Actions workflow **Build Green Escape v133.0.0 Android APK**.

The Android workflow produces a debug-signed APK for testing. A successful CI build does not replace installation and gameplay checks on a physical Android device.

## Quality gates

The repository includes:
- mobile Chromium smoke tests for the aircraft and brick-breaker modes;
- checks for Stage 15, Halloween boss mapping and stage ambience;
- version and source validation;
- an Android debug APK build after the browser test gate.

See the [Actions page](https://github.com/arashrajabifar1-tech/sefineh_sabz/actions) for the exact commit and result of each run.

## Compatibility and data safety

The game stores player data locally in the browser. Preserve existing `greenSquare*` storage keys when changing persistence code; silently changing or clearing these keys can reset player progress.

Keep the following values synchronized when preparing a release:
- the `x-game-version` metadata;
- the runtime `appVersion`;
- the Android `versionName` and `versionCode`;
- the PWA cache version in `sw.js`;
- the release tag and downloadable file names.

## Repository map

| Path | Responsibility |
|---|---|
| `index.html` | Main game and UI |
| `qa/green-escape-smoke.cjs` | Browser and gameplay smoke tests |
| `android/` | Native Android WebView wrapper |
| `.github/workflows/` | Browser validation and APK build |
| `manifest.json`, `sw.js` | PWA metadata and offline shell |
| `privacy-policy.html` | Privacy information |

## License and attribution

Original source code and documentation covered by this repository's license are released under **Apache License 2.0**. Commercial use, modification and redistribution are permitted under its terms. Preserve the copyright and attribution notices in `NOTICE` as required by the license.

This license does **not** automatically cover third-party libraries, fonts, artwork, icons, music, sound effects, binaries, or trademarks. Their respective rights and licenses remain in force. See [LICENSE-SCOPE.md](LICENSE-SCOPE.md) and [NOTICE](NOTICE). The Tizandish name and logo are not licensed for unrestricted use.
## Contributing

Keep pull requests focused and include the affected stage, game mode, viewport/device, browser version and reproduction steps. Do not commit credentials, private player data or assets without redistribution permission.

## فارسی

**سفینه سبز** یک بازی اکشن فضایی HTML5 و Canvas است که برای موبایل بهینه شده و رابط فارسی، انگلیسی، عربی و ترکی استانبولی دارد.

امکانات اصلی شامل مراحل متعدد، حالت آجرشکن هوایی، ذخیره پیشرفت محلی، PWA آفلاین، افکت‌های صوتی مرحله‌ای و مرحله پانزدهم با تم هالووین است. نسخه ثبت‌شده فعلی سورس **133.0.0** است.

برای دریافت آخرین نتیجه ساخت APK و تست مرورگر، صفحه [GitHub Actions](https://github.com/arashrajabifar1-tech/sefineh_sabz/actions) را ببینید. ساخت موفق به‌تنهایی به معنی آزمایش کامل روی گوشی واقعی نیست.
