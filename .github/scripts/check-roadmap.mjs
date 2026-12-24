// Warns when a release note goes out while the to-do list (docs/roadmap.md) is the same as the live one.
// Only warns, never stops a deploy. Notes titled "Internal" need no change to the list.
import { readFileSync } from 'node:fs';

const LIVE = 'https://matkaa94.github.io/world-drive/about/roadmap.md';
const read = (f) => readFileSync(new URL(`../../docs/${f}`, import.meta.url), 'utf8');

const titles = [...read('release-notes.md').matchAll(/^## Next · (.+)$/gm)].map((m) => m[1].trim());
if (titles.some((t) => t !== 'Internal')) {
  try {
    const res = await fetch(`${LIVE}?t=${Date.now()}`, { signal: AbortSignal.timeout(10000) });
    if (res.ok && (await res.text()) === read('roadmap.md')) {
      console.error(`::warning file=docs/roadmap.md::"${titles[0]}" goes live, but the to-do list did not change. Add or tick its line and re-read "In progress" and "Planned".`);
    }
  } catch { /* offline: nothing to compare with */ }
}
