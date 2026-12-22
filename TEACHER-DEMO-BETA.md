# Green Escape — Teacher Demo Beta

This branch builds a separate classroom demonstration package from the existing Green Escape 137.0.1 source. It is not a new stable game release and does not change the main branch.

## Demo-specific presentation

- The Store and Guide buttons are hidden from the start menu.
- Core gameplay, level selection, the aircraft mode, Air Brick Breaker, settings, and audio remain part of the demo.
- The underlying game source version remains 137.0.1; the beta label is for packaging and presentation only.

## Downloads

The workflow creates a GitHub prerelease after browser tests and both platform builds succeed:

- Windows x64 installer (.exe)
- Windows x64 portable (.exe)
- Android debug APK (installable for testing; not a Play Store production-signed package)

## Validation

The workflow runs the existing mobile Chromium gameplay/audio tests and adds an explicit assertion that the Store and Guide entry buttons are hidden. The Android APK and Windows EXEs are then built from this same branch.

A successful CI audio signal test does not replace checking audible playback on the actual teacher's PC or Android device.
