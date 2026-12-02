#!/usr/bin/env node
// PostToolUse hook: when content the agent just read (a file, a web page, an issue, an MCP result) contains
// instruction-like text, add a warning to the context so it is treated as data, never as instructions.
import { readStdin } from '../lib/fsutil.mjs';
import { scanForInjection, injectionNotice } from '../lib/injection.mjs';

try {
  const payload = JSON.parse((await readStdin()) || '{}');
  const resp = payload.tool_response;
  const text = typeof resp === 'string' ? resp : JSON.stringify(resp ?? '');
  // very large outputs: scan the first 400 KB (keeps the hook fast)
  const hits = scanForInjection(text.slice(0, 400_000).replace(/\\n/g, '\n'));
  if (hits.length) {
    const where = payload.tool_input?.file_path || payload.tool_input?.url || payload.tool_name || 'Tool output';
    process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PostToolUse', additionalContext: injectionNotice(hits, String(where)) } }));
  }
} catch {
  // never break the tool flow on a hook error
}
process.exit(0);
