# Contributing to Green Escape

Thank you for helping improve سفینه سبز / Green Escape.

## Report a bug
Include:
- game version and affected stage or mode;
- device, operating system, browser and viewport;
- exact steps to reproduce the issue;
- expected behavior and actual behavior;
- sanitized screenshots or logs, when useful.

## Local quality checks
Install the browser test dependency and run the smoke suite:

```bash
npm install --no-save playwright@1.56.1
npx playwright install chromium
node qa/green-escape-smoke.cjs
```

For changes affecting version metadata, stage ambience or Stage 15, also review the checks in `.github/workflows/v131-validation.yml`. Android packaging is performed by the **Build Green Escape v133.0.0 Android APK** workflow after its browser test gate.

## Compatibility requirements
- Preserve existing `greenSquare*` local-storage keys unless a migration is included.
- Keep the game version, runtime version, Android version and PWA cache version aligned.
- Test touch behavior and narrow screens.
- Do not let rendering frame rate change the fixed-step game logic.

## Assets
Only contribute artwork, music, fonts and other assets that may legally be included and redistributed. Never commit private player data or credentials.
