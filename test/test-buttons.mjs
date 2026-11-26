#!/usr/bin/env node
/**
 * test-buttons.mjs: Unit and contract tests for Tactile Buttons Engine.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(SCRIPT_DIR, '..');
const BUTTONS_CSS = path.join(REPO_ROOT, 'scripts', 'lib', 'buttons.css');
const BUTTONS_PLAYBOOK = path.join(REPO_ROOT, 'reference', 'buttons.md');

console.log('Running Tactile Buttons Engine test suite...\n');

// 1. Verify CSS module exists
assert.ok(fs.existsSync(BUTTONS_CSS), `buttons.css must exist at ${BUTTONS_CSS}`);
const cssContent = fs.readFileSync(BUTTONS_CSS, 'utf-8');

// 2. Verify squish-and-stretch spring physics
assert.ok(
  cssContent.includes('scale(1.03, 0.94)'),
  'buttons.css must implement scale(1.03, 0.94) on :active state'
);
assert.ok(
  cssContent.includes('cubic-bezier(0.34, 1.56, 0.64, 1)'),
  'buttons.css must use spring overshoot curve cubic-bezier(0.34, 1.56, 0.64, 1)'
);
console.log('✓ Verified Poisson squish-and-stretch transform: scale(1.03, 0.94) with spring curve');

// 3. Verify zero layout reflow invariant (no transition on layout-triggering properties)
const transitionMatch = cssContent.match(/transition\s*:\s*([^;]+);/i);
assert.ok(transitionMatch, 'buttons.css must define transition property');
const transitionProps = transitionMatch[1].toLowerCase();

const layoutProperties = ['padding', 'width', 'height', 'margin', 'border-width', 'top', 'left', 'bottom', 'right'];
for (const prop of layoutProperties) {
  assert.ok(
    !transitionProps.includes(prop),
    `Transition must NOT animate layout-triggering property '${prop}'`
  );
}
console.log('✓ Verified composite-only GPU transitions (zero layout reflow)');

// 4. Verify accessible focus ring
assert.ok(
  cssContent.includes('.btn:focus-visible'),
  'buttons.css must define .btn:focus-visible'
);
assert.ok(
  cssContent.includes('outline-offset: 2px'),
  'buttons.css must define outline-offset: 2px for distinct focus indicator'
);
console.log('✓ Verified accessible :focus-visible ring with 2px offset');

// 5. Verify geometry and sizing classes
const expectedClasses = [
  '.btn',
  '.btn-sm',
  '.btn-md',
  '.btn-lg',
  '.btn-pill',
  '.btn-rounded',
  '.btn-compact',
  '.btn-primary',
  '.btn-secondary',
  '.btn-ghost',
  '.btn-destructive',
];

for (const cls of expectedClasses) {
  assert.ok(
    cssContent.includes(cls),
    `buttons.css must define required class '${cls}'`
  );
}
console.log(`✓ Verified all ${expectedClasses.length} button sizing, geometry, and variant classes`);

// 6. Verify Playbook integrity
assert.ok(fs.existsSync(BUTTONS_PLAYBOOK), `reference/buttons.md must exist at ${BUTTONS_PLAYBOOK}`);
const playbookContent = fs.readFileSync(BUTTONS_PLAYBOOK, 'utf-8');
assert.ok(playbookContent.includes('scale(1.03, 0.94)'), 'Playbook must document scale(1.03, 0.94)');
assert.ok(playbookContent.includes('Poisson'), 'Playbook must explain Poisson physical mechanics');
assert.ok(playbookContent.includes('.btn-pill'), 'Playbook must document .btn-pill geometry');
console.log('✓ Verified reference/buttons.md documentation contract');

console.log('\n✓ All Tactile Button Engine tests passed successfully!\n');
