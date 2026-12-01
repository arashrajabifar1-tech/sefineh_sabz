# Security Policy — Green Escape

## Reporting
Do not post exploit details, credentials, personal data or private player saves in public Issues. If private vulnerability reporting is enabled in the repository's Security tab, use that channel. Otherwise, start with a high-level, non-sensitive report.

## Local data
Player progress and preferences may be stored in browser-local storage. Treat exported save data and browser storage contents as user data; do not attach real user saves to public reports.

## Android and web boundary
The Android wrapper includes a JavaScript bridge. Changes to WebView settings, bridge methods, URL routing or file access should be reviewed carefully and tested on a device. External links should not be granted access to privileged native bridge methods.

## Scope
This project has automated browser and build checks, but those checks are not a formal security audit or a guarantee of vulnerability-free operation.
