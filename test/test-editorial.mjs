#!/usr/bin/env node
/**
 * Unit Test Suite: Human Editorial Architecture & Anti-Pill Invariants
 * Validates:
 *  1. `reference/editorial.md` existence, structural headings, and anti-pill invariants
 *  2. `scripts/lib/editorial.css` class definitions, typographic scale, and absence of pill tropes
 *  3. Absence of `border-radius: 9999px` capsules or generic pill kickers
 *  4. Component registry editorial snippets integrity
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

const EDITORIAL_PLAYBOOK = path.join(ROOT_DIR, 'reference', 'editorial.md');
const EDITORIAL_CSS = path.join(ROOT_DIR, 'scripts', 'lib', 'editorial.css');
const REGISTRY_DIR = path.join(ROOT_DIR, 'scripts', 'data', 'component-registry', 'editorial');

let totalTests = 0;
let passedTests = 0;

function assert(condition, description) {
  totalTests++;
  if (condition) {
    passedTests++;
    console.log(`  ✓ ${description}`);
  } else {
    console.error(`  ✗ FAIL: ${description}`);
  }
}

console.log('Testing Human Editorial Architecture & Anti-Pill Invariants...\n');

// 1. Playbook Validation
console.log('[Playbook Integrity]');
assert(fs.existsSync(EDITORIAL_PLAYBOOK), 'reference/editorial.md exists');
if (fs.existsSync(EDITORIAL_PLAYBOOK)) {
  const content = fs.readFileSync(EDITORIAL_PLAYBOOK, 'utf-8');
  assert(content.length > 500, 'reference/editorial.md is comprehensive (> 500 chars)');
  assert(content.includes('Anti-Pill'), 'Playbook contains Anti-Pill header or section');
  assert(content.includes('Asymmetric'), 'Playbook documents asymmetric hierarchy');
  assert(content.includes('Inline Meta Index') || content.includes('editorial-meta'), 'Playbook specifies Pattern A: Inline Meta');
  assert(content.includes('Architectural Hairline Divider') || content.includes('editorial-divided'), 'Playbook specifies Pattern C: Hairline Divider');
  assert(!content.includes('TODO:') && !content.includes('TBD:'), 'Playbook has zero unfinished placeholders');
}

// 2. CSS Utility & Token Validation
console.log('\n[CSS Utilities & Anti-Pill Invariants]');
assert(fs.existsSync(EDITORIAL_CSS), 'scripts/lib/editorial.css exists');
if (fs.existsSync(EDITORIAL_CSS)) {
  const css = fs.readFileSync(EDITORIAL_CSS, 'utf-8');
  assert(css.includes('.editorial-display'), 'Defines .editorial-display');
  assert(css.includes('.editorial-section-title'), 'Defines .editorial-section-title');
  assert(css.includes('.editorial-lead'), 'Defines .editorial-lead');
  assert(css.includes('.editorial-meta'), 'Defines .editorial-meta');
  assert(css.includes('.editorial-asymmetric'), 'Defines .editorial-asymmetric');
  assert(css.includes('.editorial-divided'), 'Defines .editorial-divided');
  assert(css.includes('.editorial-hairline'), 'Defines .editorial-hairline');

  // Anti-slop invariants: no pill capsules
  assert(!css.includes('border-radius: 9999px'), 'Strict Anti-Pill: CSS does not use 9999px capsules on editorial elements');
  assert(!css.includes('.pill'), 'Strict Anti-Pill: CSS does not contain .pill kicker classes');

  // Optical typographic ratios
  assert(css.includes('clamp('), 'Uses fluid clamp() scaling for display scale');
  assert(css.includes('-0.035em') || css.includes('-0.03em') || css.includes('--editorial-display-tracking'), 'Uses tight optical letter-spacing');
  assert(css.includes('tabular-nums') || css.includes('font-variant-numeric'), 'Applies tabular numerals to monospace metadata');
}

// 3. Component Registry Validation (if present)
if (fs.existsSync(REGISTRY_DIR)) {
  console.log('\n[Component Registry]');
  const files = fs.readdirSync(REGISTRY_DIR).filter((f) => f.endsWith('.json'));
  for (const file of files) {
    const fullPath = path.join(REGISTRY_DIR, file);
    const data = JSON.parse(fs.readFileSync(fullPath, 'utf-8'));
    assert(Boolean(data.id && data.name), `${file} has valid id and name schema`);
    assert(Boolean(data.html && data.css), `${file} provides valid html and css fields`);
    assert(!data.html.includes('rounded-full') && !data.html.includes('badge-pill'), `${file} contains zero generic pill classes`);
  }
}

console.log(`\nResults: ${passedTests}/${totalTests} tests passed.`);
process.exit(passedTests === totalTests ? 0 : 1);
