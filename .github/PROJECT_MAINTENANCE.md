# Green Escape — repository maintenance and release policy

Last reviewed: 2026-12-14

## Canonical version and current baseline
133.0.0 — x-game-version/runtime appVersion; keep Android versionName/versionCode and sw.js cache synchronized

Do not bump a version merely to make numbers look newer. A release must represent a tested, identifiable source commit. If version markers disagree, stop the release and repair synchronization first.

## Required change path
1. Work on a short-lived feature/fix branch; do not push unreviewed changes directly to `main`.
2. Use Conventional Commit subjects: `fix:`, `feat:`, `perf:`, `docs:`, `test:`, `build:`, `ci:`, or `chore:`. Use `!:` or a `BREAKING CHANGE:` footer only for a real breaking change.
3. Open a pull request and attach evidence for the checks below. A green documentation-only check is not evidence that the app itself works.
4. For a release, update the canonical version and every dependent version marker in one reviewed PR. Use SemVer: PATCH for compatible fixes, MINOR for compatible features, MAJOR for breaking changes.
5. Create an immutable `vX.Y.Z` tag and GitHub Release only from the exact tested commit. Include checksums for downloadable binaries. Mark debug/unverified builds as pre-releases.
6. Verify the Release asset, tag, source commit, changelog and displayed application version after publication.

## Project-specific quality gate
node qa/green-escape-smoke.cjs; v133 validation workflow; Android debug build; real-device installation/touch test before claiming device verification.

## Release and cleanup safeguards
- Preserve Git history and published version tags; they are the rollback/audit record and must not be rewritten or deleted as routine cleanup.
- Keep the newest verified release assets and any assets still linked from documentation or in use.
- Remove only redundant generated files or expired Actions artifacts after confirming a replacement Release asset exists and its checksum is verified.
- Never delete source, migration files, required assets, user data or dependency/license notices to reduce repository size.
- Actions artifacts are temporary CI outputs; stable download links belong in GitHub Releases.
- Do not publish secrets, API keys, signing keys, real user profiles or private data. Use GitHub Actions Secrets and least-privilege permissions.
- Any external asset, font, model, library, game content or vendor component retains its own license and attribution.

## Deployment and verification
Android APK + HTML release assets; do not advance version until every version marker and release artifact points to the same commit.

A successful workflow means only that the listed automated checks passed. State separately whether a physical device, real network, real printer, production Vercel environment or real AI provider was tested.
