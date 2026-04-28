#!/usr/bin/env node
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const API_DIR = path.join(ROOT, 'src', 'app', 'api');

const ALLOWLIST = [
  // relative to repo root
  'src/app/api/menu/route.ts',
  'src/app/api/auth/[...all]/route.ts',
];

function walk(dir) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  let results = [];
  for (const e of entries) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) results = results.concat(walk(full));
    else results.push(full);
  }
  return results;
}

function run() {
  if (!fs.existsSync(API_DIR)) return 0;
  const files = walk(API_DIR).filter((f) => f.endsWith('.ts') || f.endsWith('.tsx'));
  const violations = [];
  for (const f of files) {
    const rel = path.relative(ROOT, f).split(path.sep).join('/');
    const content = fs.readFileSync(f, 'utf8');
    if (content.includes('eslint-disable-next-line canteen/require-auth-wrapper')) {
      if (!ALLOWLIST.includes(rel)) violations.push(rel);
    }
  }

  if (violations.length) {
    console.error('Found disallowed eslint-disable-next-line canteen/require-auth-wrapper in:');
    for (const v of violations) console.error(' -', v);
    console.error('\nIf this is intentional, add the path to scripts/check-auth-disable.js ALLOWLIST. Otherwise remove the disable.');
    process.exitCode = 2;
    return 2;
  }

  console.log('Auth-disable scan passed.');
  return 0;
}

if (require.main === module) process.exitCode = run();
