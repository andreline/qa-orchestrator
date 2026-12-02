---
name: risk-analysis
description: Identify product and quality risks and analyze the impact of a change on related features - score impact and probability, link risks to requirements, and list regression areas. Use in the risks phase of a validation, or when the user asks for a risk analysis, impact analysis or "what else can this change break".
---

# Risk and impact analysis

Rules: `${CLAUDE_PLUGIN_ROOT}/references/quality-standards.md`. CLI: `node "$QA_ORCH_CLI"`.

## Risk identification checklist
Consider, for each requirement: access control and profiles; data integrity (calculations, totals,
persistence); state transitions (first access, pending, suspended, logged out, session expiry);
input validation; error handling and messages; concurrency and repeated actions; navigation (back
button, deep links, direct URL access); integrations and third parties; accessibility; performance;
security (exposure of data, authorization bypass); compatibility (browsers, devices).

## Scoring
- `impact`: high (money, data, security, access, main flow), medium (secondary flow or workaround),
  low (cosmetic).
- `probability`: high (complex rule, recent change, history of bugs, many states), medium, low.
- The CLI computes the level (impact × probability).

Record each risk: `risk add --description "..." --impact high --probability medium --reqs REQ-001,REQ-004 --mitigation "<test approach>"`.

## Impact analysis
List the related features that share data, components, routes or rules with the change, and
recommend regression scenarios for them. Record the list in the phase note:
`run phase risks done --notes "Impacted: <feature list>"`.

## Output
Risks persisted; a ranked summary (high first) with the suggested test focus for each one.
