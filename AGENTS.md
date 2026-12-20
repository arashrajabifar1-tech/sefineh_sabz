# Agent guide — Green Escape

## Project facts
- Mobile-first HTML5 Canvas game; main entry: `index.html`.
- PWA shell: `manifest.json` and `sw.js`; Android wrapper: `android/`.
- Four interface languages: Persian, English, Arabic and Turkish.
- Current release candidate: v137.0.0 on `release/green-escape-v137`; verify all runtime, Android and PWA version stamps against that source.
- Browser QA: `qa/green-escape-smoke.cjs`; Project Forge orchestrator: `tools/project-forge-orchestrator.cjs`; workflows live in `.github/workflows/`.
- Stage music: 15 offline procedural profiles are generated with Web Audio in `index.html`; do not add remote audio dependencies or delete `greenSquareMusic*` settings.

## Required safeguards
- Preserve existing `greenSquare*` local-storage keys and player progress.
- Keep runtime version, metadata, Android versionName/versionCode, service-worker cache and release tag synchronized.
- Preserve touch input, stage progression, Aircraft and Air Brick Breaker modes, and Stage 15/Halloween boss behavior.
- Do not treat a successful APK build as proof of physical-device gameplay or Play Store readiness.

## Release gate
1. Run `node tools/project-forge-orchestrator.cjs --self-test`.
2. Run the Project Forge orchestrator with Chromium available; it validates source contracts and all browser QA evidence, including all 15 musical profiles, stage switching and mute recovery.
3. Validate PWA manifest/service-worker behavior on HTTPS or localhost.
4. Build Android only after browser checks pass.
5. Inspect the exact Actions run, artifact and source commit.
6. Test installation and touch behavior on a real Android device before calling the release fully verified.

Never clear user progress, commit signing keys, or claim unrun tests passed.
