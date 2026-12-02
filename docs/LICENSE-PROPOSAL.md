# License decision

**Decided on 2026-12-02:** MIT for code and docs (`LICENSE`), with a separate notice reserving the QARENA brand and screenshots (`NOTICE.md`). The analysis that led to it is kept below.

## Recommendation: MIT for the plugin, with a separate notice for the demo content

| Option | Effect | Fit |
|---|---|---|
| **MIT** (recommended) | Anyone may use, modify and redistribute, including commercially, keeping the copyright notice | Maximizes adoption by QA professionals and teams; common for Claude Code plugins and dev tools |
| Apache-2.0 | Like MIT, plus an explicit patent grant and a NOTICE file | Good if contributions from companies are expected |
| GPL-3.0 | Derivatives must be open source under the GPL | Limits use inside companies; less adoption |

### Points to decide

1. **Plugin code and docs:** MIT or Apache-2.0.
2. **Demo evidence** (`demo/qarena/.../evidence/*.png`, traces): they show QARENA's interface and brand.
   Suggested notice: "QARENA screenshots and the QARENA name are © Andreline Lira, included for demonstration
   only and not covered by the code license", or a Creative Commons license for them.
3. **QARENA brand:** the code license should not grant rights to the QARENA name and visual identity.

After the decision, add `LICENSE` (and `NOTICE` if needed), set `"license"` in `package.json` and
`.claude-plugin/plugin.json`, and update the README.
