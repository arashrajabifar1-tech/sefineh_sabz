# Lightweight Windows Teacher Demo (Tauri + WebView2)

This is a separate lightweight desktop wrapper for the teacher demo. It does not replace the existing Electron build or the stable game.

## Why it is smaller

Electron bundles Chromium and Node.js. This Tauri build uses the Windows WebView2 runtime already installed on many Windows 10/11 computers. The installer uses the WebView2 bootstrapper mode, so it can download the runtime if it is missing rather than bundling the full runtime in the game installer.

## Requirements

- Windows 10/11 x64.
- WebView2 Runtime. If absent, the NSIS installer can download the Microsoft bootstrapper; internet is required for that installation.
- The portable executable does not install WebView2. It requires the runtime to be present already.

## Build

The workflow copies the teacher-demo index.html into dist, builds the Tauri app and NSIS installer, then also publishes the raw application executable as a portable option. The portable EXE is expected to be much smaller than the Electron package, but its final size is measured by CI rather than assumed.

This wrapper is a beta. Browser-based gameplay/audio regression tests run before the Windows build. Actual speaker output still needs a physical-device check.
