#!/usr/bin/env node
/** One-shot: restore full ai-engine.ts and inject court SYSTEM_PROMPT import. */
import fs from 'node:fs';
import { execSync } from 'node:child_process';

const OUT = 'src/lib/ai-engine.ts';
const GOOD =
  'https://raw.githubusercontent.com/officialbonesceo/Nigerian-blog/aa6431ae60f9d14c22f07ec2a487a6fade82925e/src/lib/ai-engine.ts';

async function main() {
  const res = await fetch(GOOD);
  if (!res.ok) throw new Error('fetch failed ' + res.status);
  let t = await res.text();
  // Prefer shared prompt module if present
  if (fs.existsSync('src/lib/editorial-system-prompt.ts')) {
    t = t.replace(/const SYSTEM_PROMPT = `[\s\S]*?`;\n/, "import { SYSTEM_PROMPT } from './editorial-system-prompt';\n");
    if (!t.includes("from './editorial-system-prompt'")) {
      t = t.replace(
        "} from './dynamic-model-discovery';\n",
        "} from './dynamic-model-discovery';\nimport { SYSTEM_PROMPT } from './editorial-system-prompt';\n",
      );
    } else {
      // move import to top if it landed mid-file
      const imp = "import { SYSTEM_PROMPT } from './editorial-system-prompt';\n";
      t = t.replace(imp, '');
      t = t.replace(
        "} from './dynamic-model-discovery';\n",
        "} from './dynamic-model-discovery';\n" + imp,
      );
    }
  }
  fs.writeFileSync(OUT, t);
  console.log('restored', OUT, t.length, 'has cascade', t.includes('CLOUDFLARE_MODELS_CASCADE'));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
