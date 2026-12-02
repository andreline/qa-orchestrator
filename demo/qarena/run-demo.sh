#!/usr/bin/env bash
# Reproduces the QARENA demo (round 2) with the QA Orchestrator CLI.
# Analysis and design come from the versioned files in plan/; execution is real (Playwright on the live site).
# Triage is a judgement made AFTER reading the evidence: the recorded decisions are in plan/*-04-triage.sh.
set -euo pipefail
cd "$(dirname "$0")"
QA="node ../../scripts/qa.mjs"
$QA env check https://qarenaqa.vercel.app/login

# ---------------------------------------------------------------- run 1: Login, session and identity
$QA run new --title "QARENA · Login, sessão e identidade (rodada 2)" --source file:requirements/login.md --env qarena \
  --profiles "sucesso,bloqueado,sem permissão,suspenso,primeiro acesso,pendente"
LOGIN=$($QA run status | node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>console.log(JSON.parse(s).id))")
$QA batch --run "$LOGIN" --file plan/login2-01-requirements.json
$QA run phase requirements done --notes "13 requisitos públicos + 1 implícito (login válido) + 4 de identidade (OWASP e Cadastro #5)"
$QA batch --run "$LOGIN" --file plan/login2-02-risks.json
$QA run phase risks done --notes "6 riscos; novo RSK-006 (enumeração de contas)"
$QA run phase strategy done --notes "STRATEGY.md: Chromium para todos; Firefox e WebKit para os requisitos de ausência (@matrix)"
$QA batch --run "$LOGIN" --file plan/login2-03-scenarios.json
$QA run phase design done --notes "23 cenários; matriz de sessão e verificações OWASP adicionadas pelas melhorias genéricas"
PLAYWRIGHT_JSON_OUTPUT_NAME=test-results/login.json npx playwright test tests/login.spec.ts tests/identidade-sessao.spec.ts || true
$QA import playwright --run "$LOGIN" --report test-results/login.json
$QA run phase execution done --notes "Chromium (todos) + Firefox e WebKit (matriz)"

# ---------------------------------------------------------------- run 2: Registration, purchase and admin
$QA run new --title "QARENA · Cadastro, compra e administração" --source file:requirements/compras-admin.md --env qarena \
  --profiles "novo usuário,sucesso,primeiro acesso,sem permissão,administrador"
COMPRAS=$($QA run status | node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>console.log(JSON.parse(s).id))")
$QA batch --run "$COMPRAS" --file plan/compras-01-requirements.json
$QA run phase requirements done --notes "31 requisitos públicos de 5 laboratórios"
$QA batch --run "$COMPRAS" --file plan/compras-02-risks.json
$QA run phase risks done --notes "6 riscos: validação de cadastro, dinheiro, dados entre contas, permissão admin, propagação admin → cliente, ações destrutivas"
$QA run phase strategy done --notes "Chromium; oráculo de cadastro = conta realmente criada; cenários entre contas e entre funcionalidades"
$QA batch --run "$COMPRAS" --file plan/compras-03-scenarios.json
$QA run phase design done --notes "32 cenários"
PLAYWRIGHT_JSON_OUTPUT_NAME=test-results/compras-admin.json npx playwright test tests/compras-admin.spec.ts --project=chromium || true
$QA import playwright --run "$COMPRAS" --report test-results/compras-admin.json
$QA run phase execution done --notes "Chromium"
echo "LOGIN=$LOGIN COMPRAS=$COMPRAS"
