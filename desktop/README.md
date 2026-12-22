# Green Escape Desktop (Windows)

This folder contains the Electron wrapper for the existing single-file HTML5 game. It does not rewrite gameplay or replace the web/PWA/Android builds.

## Build locally on Windows

1. Install Node.js 22 LTS.
2. Open PowerShell in `desktop/electron`.
3. Run `npm install`.
4. Run `npm run check`.
5. Run `npm run start` to launch the desktop game.
6. Run `npm run dist:win` to create the NSIS installer and portable x64 EXE in `desktop/electron/release`.

## Audio behavior

The wrapper keeps Chromium's user-gesture autoplay policy. Start the game or use its in-game sound controls to unlock audio as designed by the browser game. The build pipeline can validate packaging and source integrity, but CI cannot prove that speakers on a physical PC produce audible sound. Perform a short real-device check of music, effects, mute/unmute and pause/resume before calling the Windows release fully audio-verified.

## Security and scope

Node integration is disabled, context isolation and Chromium sandboxing are enabled, and external links are opened in the system browser. The game is loaded from the packaged local `index.html`; no local web server, Termux or internet connection is required at runtime. The first build requires internet access to install the pinned build dependencies.

The workflow is manually runnable and also runs on changes to this desktop wrapper or the game entry file on the dedicated desktop branch. It uploads EXE outputs as a GitHub Actions artifact; it does not publish a public release or modify the main branch.
