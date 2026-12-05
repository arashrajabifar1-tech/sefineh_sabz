# Agent guide — Green Escape

## Project facts
- Mobile-first HTML5 Canvas game; main entry: `index.html`.
- PWA shell: `manifest.json` and `sw.js`; Android wrapper: `android/`.
- Four interface languages: Persian, English, Arabic and Turkish.
- Current README declares source version 133.0.0; verify actual source before changing version metadata.
- Browser QA: `qa/green-escape-smoke.cjs`; workflows live in `.github/workflows/`.

## Required safeguards
- Preserve existing `greenSquare*` local-storage keys and player progress.
- Keep runtime version, metadata, Android versionName/versionCode, service-worker cache and release tag synchronized.
- Preserve touch input, stage progression, Aircraft and Air Brick Breaker modes, and Stage 15/Halloween boss behavior.
- Do not treat a successful APK build as proof of physical-device gameplay or Play Store readiness.

## Release gate
1. Run `node qa/green-escape-smoke.cjs` with Chromium available.
2. Validate PWA manifest/service-worker behavior on HTTPS or localhost.
3. Build Android only after browser checks pass.
4. Inspect the exact Actions run, artifact and source commit.
5. Test installation and touch behavior on a real Android device before calling the release fully verified.

Never clear user progress, commit signing keys, or claim unrun tests passed.
