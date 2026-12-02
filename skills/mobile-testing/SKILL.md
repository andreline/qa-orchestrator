---
name: mobile-testing
description: (Experimental) Run or import mobile test results from Appium/WebdriverIO or Maestro through JUnit XML and attach device screenshots as evidence. Use when the user asks to validate an Android/iOS app scenario.
---

# Mobile testing (experimental)

Rules: `${CLAUDE_PLUGIN_ROOT}/references/quality-standards.md`.

Status: **experimental**. The JUnit import path is implemented and unit-tested. Driving devices
end to end is not demonstrated in this repository. Say so to the user.

1. Confirm the device/emulator and app build the user wants tested. Emulator setup is machine-specific:
   do not change system settings (hypervisor, drivers, security features) without explicit approval.
2. Test titles carry `[SCN-xxx]`.
3. Produce JUnit XML:
   - WebdriverIO + Appium: `@wdio/junit-reporter` (`reporters: [['junit', { outputDir: './reports' }]]`).
   - Maestro: `maestro test flows/ --format junit --output reports/maestro.xml`.
4. Import: `node "$QA_ORCH_CLI" import junit --report reports/<file>.xml --runner appium|maestro`.
5. Attach device screenshots per scenario with `result record ... --evidence shot.png` only when the
   screenshot really belongs to that execution.
6. Without a working device or emulator, record the scenarios as `blocked` with the reason. Never
   simulate mobile results with a desktop browser and call them mobile.
