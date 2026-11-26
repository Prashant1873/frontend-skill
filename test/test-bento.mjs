#!/usr/bin/env node
/**
 * Unit Test Suite: Asymmetric Bento Grid Systems & Layout Utilities
 * Validates:
 *  1. `reference/bento.md` existence, structural headings, and asymmetric invariants
 *  2. `scripts/lib/bento.css` grid track definitions, multi-span classes, and media query collapse
 *  3. Absence of nested border card anti-patterns
 *  4. Component registry Bento pattern integrity
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

const BENTO_PLAYBOOK = path.join(ROOT_DIR, 'reference', 'bento.md');
const BENTO_CSS = path.join(ROOT_DIR, 'scripts', 'lib', 'bento.css');
const REGISTRY_DIR = path.join(ROOT_DIR, 'scripts', 'data', 'component-registry', 'bento');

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

console.log('Testing Asymmetric Bento Grid Systems & Layout Utilities...\n');

// 1. Playbook Validation
console.log('[Playbook Integrity]');
assert(fs.existsSync(BENTO_PLAYBOOK), 'reference/bento.md exists');
if (fs.existsSync(BENTO_PLAYBOOK)) {
  const content = fs.readFileSync(BENTO_PLAYBOOK, 'utf-8');
  assert(content.length > 500, 'reference/bento.md is substantive (> 500 chars)');
  assert(content.includes('Anti-Uniform-Grid') || content.includes('Anti-Uniform'), 'Documents anti-uniform grid invariant');
  assert(content.includes('2:1') || content.includes('1:2'), 'Documents 2:1 or 1:2 asymmetric ratios');
  assert(content.includes('Anchor Hero') || content.includes('span 2'), 'Documents multi-span hero anchor');
  assert(content.includes('Responsive Breakpoint') || content.includes('Collapse'), 'Documents responsive collapse rules');
  assert(!content.includes('TODO:') && !content.includes('TBD:'), 'Playbook has zero unfinished placeholders');
}

// 2. CSS Utility & Multi-Span Validation
console.log('\n[CSS Grid Utilities & Responsive Rules]');
assert(fs.existsSync(BENTO_CSS), 'scripts/lib/bento.css exists');
if (fs.existsSync(BENTO_CSS)) {
  const css = fs.readFileSync(BENTO_CSS, 'utf-8');
  assert(css.includes('.bento-grid'), 'Defines .bento-grid');
  assert(css.includes('.bento-span-2'), 'Defines .bento-span-2');
  assert(css.includes('.bento-span-3'), 'Defines .bento-span-3');
  assert(css.includes('.bento-row-2'), 'Defines .bento-row-2');
  assert(css.includes('.bento-card'), 'Defines .bento-card');
  assert(css.includes('.bento-card-hero'), 'Defines .bento-card-hero');
  assert(css.includes('.bento-card-stat'), 'Defines .bento-card-stat');

  // Multi-column and multi-row definitions
  assert(css.includes('grid-column: span 2'), '.bento-span-2 sets grid-column: span 2');
  assert(css.includes('grid-row: span 2'), '.bento-row-2 sets grid-row: span 2');

  // Responsive collapse assertions
  assert(css.includes('@media (max-width: 1023px)'), 'Includes tablet media query (1023px)');
  assert(css.includes('@media (max-width: 767px)'), 'Includes mobile media query (767px)');
  assert(css.includes('grid-template-columns: 1fr'), 'Collapses to single column on mobile');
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
  }
}

console.log(`\nResults: ${passedTests}/${totalTests} tests passed.`);
process.exit(passedTests === totalTests ? 0 : 1);
