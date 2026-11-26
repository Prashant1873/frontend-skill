/**
 * Test Suite: Multi-Variant Prototype Engine (PICKER.md)
 *
 * Verifies prototype picker CSS, HTML markup, client script wiring,
 * keyboard listener contracts, and CLI execution.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

import {
  getPickerCss,
  normalizeVariants,
  generatePickerHtml,
  generatePickerClientScript,
  scaffoldPrototypeHtml
} from '../scripts/lib/picker.mjs';
import { generatePrototype } from '../scripts/prototype.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

let passedTests = 0;
let totalTests = 0;

function test(description, fn) {
  totalTests++;
  try {
    fn();
    passedTests++;
    console.log(`  ✓ ${description}`);
  } catch (err) {
    console.error(`  ✗ ${description}`);
    console.error(`    ${err.message}`);
    throw err;
  }
}

console.log('Testing Multi-Variant Prototype Engine (PICKER.md)...');

// 1. CSS Spec Tests
test('picker.css contains all required selectors per PICKER.md', () => {
  const css = getPickerCss();
  assert.ok(css.includes('.proto-picker {'), 'Missing .proto-picker');
  assert.ok(css.includes('.proto-picker-highlight {'), 'Missing .proto-picker-highlight');
  assert.ok(css.includes('.proto-picker-item {'), 'Missing .proto-picker-item');
  assert.ok(css.includes('.proto-picker-item[data-active] {'), 'Missing [data-active]');
  assert.ok(css.includes('.proto-picker-divider {'), 'Missing .proto-picker-divider');
  assert.ok(css.includes('.proto-picker-replay {'), 'Missing .proto-picker-replay');
  assert.ok(css.includes('.proto-picker[data-position="top"] {'), 'Missing [data-position="top"]');
  assert.ok(css.includes('backdrop-filter: blur(12px) saturate(1.4);'), 'Missing backdrop-filter');
  assert.ok(css.includes('cubic-bezier(0.23, 1, 0.32, 1)'), 'Missing highlight easing');
  assert.ok(css.includes('@media (prefers-reduced-motion: reduce)'), 'Missing reduced motion query');
});

// 2. Normalization Tests
test('normalizeVariants standardizes empty, string, and object inputs', () => {
  const def = normalizeVariants();
  assert.equal(def.length, 3);
  assert.equal(def[0].name, 'quiet');

  const strings = normalizeVariants(['Persuade', 'Operate', 'Read', 'Experience']);
  assert.equal(strings.length, 4);
  assert.equal(strings[0].name, 'persuade');
  assert.equal(strings[0].label, 'Persuade');

  const custom = normalizeVariants([{ name: 'custom', label: 'Custom Label' }]);
  assert.equal(custom[0].name, 'custom');
  assert.equal(custom[0].label, 'Custom Label');
});

// 3. HTML Markup Generation Tests
test('generatePickerHtml creates proper structure with initial active attributes', () => {
  const variants = ['Option A', 'Option B', 'Option C'];
  const html = generatePickerHtml(variants);

  assert.ok(html.includes('<nav class="proto-picker"'), 'Missing nav element');
  assert.ok(html.includes('<span class="proto-picker-highlight" aria-hidden="true"></span>'), 'Missing highlight span');
  assert.ok(html.includes('data-active aria-current="true">Option A</button>'), 'Option A must be active');
  assert.ok(html.includes('Option B</button>'), 'Option B button missing');
  assert.ok(html.includes('Option C</button>'), 'Option C button missing');
  assert.ok(html.includes('proto-picker-replay'), 'Replay button missing by default');
});

test('generatePickerHtml supports top positioning and no-replay option', () => {
  const html = generatePickerHtml(['One', 'Two'], { position: 'top', replay: false });
  assert.ok(html.includes('data-position="top"'), 'Missing data-position="top"');
  assert.ok(!html.includes('proto-picker-replay'), 'Replay should be omitted');
  assert.ok(!html.includes('proto-picker-divider'), 'Divider should be omitted');
});

// 4. Client Script Wiring Tests
test('generatePickerClientScript implements full behavior contract', () => {
  const script = generatePickerClientScript(['V1', 'V2']);
  assert.ok(script.includes('const stage = document.getElementById(\'stage\');'), 'Missing stage reference');
  assert.ok(script.includes('function moveHighlight()'), 'Missing moveHighlight function');
  assert.ok(script.includes('function setActive(i)'), 'Missing setActive function');
  assert.ok(script.includes('function mount(i)'), 'Missing mount function');
  assert.ok(script.includes('url.searchParams.set(\'v\', i + 1);'), 'Missing URL param synchronization');
  assert.ok(script.includes('data-ready'), 'Missing data-ready attribute assignment');
  assert.ok(script.includes('ArrowRight'), 'Missing ArrowRight keybinding');
  assert.ok(script.includes('ArrowLeft'), 'Missing ArrowLeft keybinding');
  assert.ok(script.includes('(e.key === \'r\' || e.key === \'R\')'), 'Missing R key replay');
  assert.ok(script.includes('INPUT|TEXTAREA|SELECT'), 'Missing input element exclusion');
});

// 5. Full Document Scaffolding Tests
test('scaffoldPrototypeHtml produces standalone, self-contained HTML page', () => {
  const html = scaffoldPrototypeHtml('Dashboard V2', ['Persuade', 'Operate']);
  assert.ok(html.startsWith('<!DOCTYPE html>'), 'Missing doctype');
  assert.ok(html.includes('<title>Dashboard V2</title>'), 'Missing title');
  assert.ok(html.includes('<div id="stage"></div>'), 'Missing stage element');
  assert.ok(html.includes('.proto-picker {'), 'Missing embedded CSS');
  assert.ok(html.includes('function renderVariant1()'), 'Missing variant 1 render function');
  assert.ok(html.includes('function renderVariant2()'), 'Missing variant 2 render function');
});

// 6. Prototype CLI Execution Tests
test('generatePrototype creates output file and returns valid metadata', () => {
  const testOut = path.join(rootDir, 'test-proto-verify.html');
  try {
    const res = generatePrototype({
      title: 'Checkout Flow',
      variants: ['A', 'B', 'C'],
      out: 'test-proto-verify.html',
      position: 'bottom',
      replay: true
    });

    assert.equal(res.title, 'Checkout Flow');
    assert.equal(res.variants.length, 3);
    assert.ok(fs.existsSync(testOut), 'Generated file must exist');
    const content = fs.readFileSync(testOut, 'utf8');
    assert.ok(content.includes('Checkout Flow'));
  } finally {
    if (fs.existsSync(testOut)) {
      fs.unlinkSync(testOut);
    }
  }
});

test('scripts/prototype.mjs CLI execution via subprocess exits 0', () => {
  const scriptPath = path.join(rootDir, 'scripts', 'prototype.mjs');
  const output = execFileSync(process.execPath, [scriptPath, '--help'], { encoding: 'utf8' });
  assert.ok(output.includes('Prototype Harness Scaffolder (PICKER.md Engine)'));

  const jsonOut = execFileSync(process.execPath, [
    scriptPath,
    '--title', 'CLI Test',
    '--variants', 'Alpha,Beta',
    '--out', 'test-cli-temp.html',
    '--json'
  ], { encoding: 'utf8' });

  const parsed = JSON.parse(jsonOut);
  assert.equal(parsed.title, 'CLI Test');
  assert.deepEqual(parsed.variants, ['Alpha', 'Beta']);

  const tempFile = path.join(rootDir, 'test-cli-temp.html');
  if (fs.existsSync(tempFile)) {
    fs.unlinkSync(tempFile);
  }
});

console.log(`\nAll ${passedTests}/${totalTests} prototype engine tests passed successfully!\n`);
