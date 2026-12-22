# Lightweight Windows Teacher Demo (Tauri + WebView2)

This is a separate aircraft-only desktop package. It does not replace the full mobile/web game.

## Desktop contents

- Main aircraft mode with all 15 aircraft stages, including the Halloween Stage 15 and Pumpkin King.
- The Breaker mode, Breaker launch button, overlay and module are stripped from the Windows payload only. The original source game remains unchanged.
- The plane and standard enemy sprites scale with the desktop viewport, up to 1.5× the 390 CSS-pixel phone baseline.

## Requirements

- Windows 10/11 x64.
- WebView2 Runtime.
- The portable executable does not install WebView2. Use the Setup executable on a computer that may not have WebView2; its bootstrapper can download the runtime, so internet is needed when the runtime is missing.

## Build and verification

The build pipeline first transforms the single-file game into an aircraft-only payload, then checks the result in Microsoft Edge at 1180×820. It verifies all 15 stage buttons, launches Stage 15, checks the Halloween theme, character and Pumpkin King sizes, and confirms the 15 audio profiles before compiling the Tauri app and NSIS installer.

The Edge smoke test is a desktop-browser regression check, not a physical speaker test or a full interaction test on every Windows computer. WebView2 and real-device startup should still be verified on the destination PC.
