// Prints docs/release-notes.md for the website, with the number and date of this deploy in place of "## Next".
// Usage: node stamp-notes.mjs <version> <YYYY-MM-DD>
// If the live website already lists the same "Next" section under a number, that number stays: the section
// was forgotten there by the previous push and is not news. Problems only warn, they never stop a deploy.
import { readFileSync } from 'node:fs';

const [version, date] = process.argv.slice(2);
const LIVE = 'https://matkaa94.github.io/world-drive/about/release-notes.md';
const warn = (text) => console.error(`::warning file=docs/release-notes.md::${text}`);

const notes = readFileSync(new URL('../../docs/release-notes.md', import.meta.url), 'utf8');
const NEXT = /^## Next · (.+)\n+((?:- .+\n?)+)/gm;
const found = [...notes.matchAll(NEXT)];
if (!found.length) warn(`No "## Next" section: version ${version} has no release note.`);
if (found.length > 1) warn('More than one "## Next" section: give the older ones their real number.');

let live = '';
if (found.length) {
  try {
    const res = await fetch(`${LIVE}?v=${version}`, { signal: AbortSignal.timeout(10000) });
    if (res.ok) live = await res.text();
  } catch { /* offline: every "Next" counts as new */ }
}

process.stdout.write(notes.replace(NEXT, (section, title, lines) => {
  const body = `${title}\n${lines.trim()}\n`;
  const old = live.split(/^## /m).find((s) => s.replace(/^[\d.]+ · [\d-]+ · /, '').trim() === body.trim());
  if (!old) return `## ${version} · ${date} · ${title}\n${lines}`;
  const heading = old.split('\n')[0];
  warn(`"Next" was already released as "${heading}": version ${version} has no release note of its own.`);
  return `## ${heading}\n${lines}`;
}));
