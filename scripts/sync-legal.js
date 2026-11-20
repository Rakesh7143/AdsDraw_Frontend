#!/usr/bin/env node
/**
 * Copies the Privacy Policy / Terms text from the backend (single source of truth, also used
 * by the public web pages Google Play links to) into the app bundle.
 *
 *   npm run sync:legal          copy CODE/app/legal_content/*.json -> constants/legal/
 *   npm run sync:legal -- --check   exit 1 if the app copy is out of date (use before a release build)
 */
const fs = require('fs');
const path = require('path');

const SRC = path.resolve(__dirname, '../../CODE/app/legal_content');
const DEST = path.resolve(__dirname, '../constants/legal');
const FILES = ['privacy.json', 'terms.json'];
const check = process.argv.includes('--check');

let stale = 0;
fs.mkdirSync(DEST, { recursive: true });
for (const f of FILES) {
  const src = fs.readFileSync(path.join(SRC, f), 'utf8');
  JSON.parse(src); // refuse to ship broken JSON
  const destPath = path.join(DEST, f);
  const dest = fs.existsSync(destPath) ? fs.readFileSync(destPath, 'utf8') : '';
  if (src === dest) continue;
  stale++;
  if (check) console.error(`out of date: constants/legal/${f}`);
  else { fs.writeFileSync(destPath, src); console.log(`updated constants/legal/${f}`); }
}
if (check && stale) { console.error('Run: npm run sync:legal'); process.exit(1); }
if (!stale) console.log('legal text is up to date');
