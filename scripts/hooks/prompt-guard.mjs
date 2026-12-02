#!/usr/bin/env node
// UserPromptSubmit hook: stops a prompt that contains a credential before it reaches the model/transcript.
import { readStdin } from '../lib/fsutil.mjs';
import { scanText } from '../lib/secrets.mjs';

try {
  const payload = JSON.parse((await readStdin()) || '{}');
  const hits = scanText(payload.prompt || '');
  if (hits.length) {
    process.stdout.write(
      JSON.stringify({
        decision: 'block',
        reason: `[QA Orchestrator] Your message looks like it contains a credential (${[...new Set(hits.map((h) => h.label))].join(', ')}). It was not sent. Store it in an environment variable and reference the variable name instead.`,
      }),
    );
  }
} catch {
  // never break the user's prompt on a hook error
}
process.exit(0);
