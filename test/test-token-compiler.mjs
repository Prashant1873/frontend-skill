/**
 * Test Suite: Universal Design Token Compiler & Multi-Target Exporter
 *
 * Verifies token dictionary generation, OKLCH color ramps, curated font stacks,
 * harmonic oscillator springs, W3C DTCG JSON schema compliance, CSS variables,
 * Tailwind v3/v4 presets, SCSS export, and CLI execution.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

import {
  buildTokenDictionary,
  exportCssVariables,
  exportTailwindPreset,
  exportDtcgJson,
  exportScssVariables,
  compileTokens,
  resolveArchetypeKey,
  SPACING_TOKENS,
  RADIUS_TOKENS,
  SHADOW_TOKENS,
} from '../scripts/lib/token-compiler.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');
const cliPath = path.join(rootDir, 'scripts', 'token-compiler.mjs');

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

console.log('Testing Universal Design Token Compiler & Exporter...');

// 1. Token Dictionary Compilation
test('buildTokenDictionary generates complete normalized token tree', () => {
  const dict = buildTokenDictionary({ baseHue: 240, archetype: 'modern-saas' });

  assert.ok(dict.meta, 'Missing meta block');
  assert.equal(dict.meta.baseHue, 240);
  assert.equal(dict.meta.archetype, 'modern-saas');

  // Primary colors
  assert.ok(dict.color.primary[50], 'Missing primary 50');
  assert.ok(dict.color.primary[500], 'Missing primary 500');
  assert.ok(dict.color.primary[950], 'Missing primary 950');
  assert.match(dict.color.primary[500].oklch, /^oklch\(0\.56 0\.18 240\)$/);
  assert.match(dict.color.primary[500].hex, /^#[0-9a-f]{6}$/i);

  // Neutrals
  assert.ok(dict.color.canvas.light.oklch, 'Missing light canvas');
  assert.ok(dict.color.canvas.dark.oklch, 'Missing dark canvas');
  assert.ok(dict.color.surface.light.oklch, 'Missing light surface');
  assert.ok(dict.color.border.light.oklch, 'Missing light border');
  assert.ok(dict.color.textPrimary.light.oklch, 'Missing light textPrimary');
  assert.ok(dict.color.textMuted.light.oklch, 'Missing light textMuted');

  // Semantics
  assert.ok(dict.color.semantic.success.oklch, 'Missing semantic success');
  assert.ok(dict.color.semantic.warning.oklch, 'Missing semantic warning');
  assert.ok(dict.color.semantic.error.oklch, 'Missing semantic error');
  assert.ok(dict.color.semantic.info.oklch, 'Missing semantic info');

  // Typography
  assert.ok(dict.typography.fontFamily.heading.includes('Plus Jakarta Sans'));
  assert.ok(dict.typography.fontFamily.body.includes('Geist'));
  assert.ok(dict.typography.fontSize.base, 'Missing fontSize base');
  assert.equal(dict.typography.fontWeight.semibold, '600');

  // Springs
  assert.ok(dict.motion.springs.default, 'Missing default spring');
  assert.ok(dict.motion.springs.snappy, 'Missing snappy spring');
  assert.ok(dict.motion.springs.bouncy, 'Missing bouncy spring');
  assert.ok(dict.motion.springs.sheet, 'Missing sheet spring');
  assert.ok(dict.motion.springs.toggle, 'Missing toggle spring');
  assert.equal(dict.motion.springs.default.response, 0.35);
  assert.equal(dict.motion.springs.default.dampingRatio, 1.0);
  assert.ok(dict.motion.springs.default.stiffness > 0);
  assert.ok(dict.motion.springs.default.damping > 0);

  // Geometry
  assert.equal(dict.spacing['4'], '1rem');
  assert.equal(dict.radius.md, '8px');
  assert.ok(dict.shadow.md, 'Missing shadow md');
});

// 2. Archetype Alias Resolution
test('resolveArchetypeKey correctly resolves all archetype aliases', () => {
  assert.equal(resolveArchetypeKey('editorial'), 'editorial-luxury');
  assert.equal(resolveArchetypeKey('luxury'), 'editorial-luxury');
  assert.equal(resolveArchetypeKey('saas'), 'modern-saas');
  assert.equal(resolveArchetypeKey('technical'), 'modern-saas');
  assert.equal(resolveArchetypeKey('consumer'), 'consumer-lifestyle');
  assert.equal(resolveArchetypeKey('humanist'), 'consumer-lifestyle');
  assert.equal(resolveArchetypeKey('expressive'), 'expressive-display');
  assert.equal(resolveArchetypeKey('brutalist'), 'expressive-display');
  assert.equal(resolveArchetypeKey('swiss'), 'swiss-authority');
  assert.equal(resolveArchetypeKey('enterprise'), 'swiss-authority');

  const editorialDict = buildTokenDictionary({ archetype: 'editorial' });
  assert.ok(editorialDict.typography.fontFamily.heading.includes('PP Editorial New'));
  assert.ok(editorialDict.typography.fontFamily.body.includes('Charter'));
});

// 3. CSS Variables Exporter
test('exportCssVariables generates valid :root and dark mode tokens', () => {
  const dict = buildTokenDictionary({ baseHue: 220 });
  const css = exportCssVariables(dict);

  assert.ok(css.includes(':root {'), 'Missing :root');
  assert.ok(css.includes('--color-primary-500: oklch(0.56 0.18 220);'), 'Missing --color-primary-500');
  assert.ok(css.includes('--color-canvas:'), 'Missing --color-canvas');
  assert.ok(css.includes('--color-surface:'), 'Missing --color-surface');
  assert.ok(css.includes('--color-success:'), 'Missing --color-success');
  assert.ok(css.includes('--font-heading:'), 'Missing --font-heading');
  assert.ok(css.includes('--spring-default-response: 0.35s;'), 'Missing --spring-default-response');
  assert.ok(css.includes('--spring-default-timing: cubic-bezier('), 'Missing spring cubic-bezier');
  assert.ok(css.includes('--radius-md: 8px;'), 'Missing --radius-md');
  assert.ok(css.includes('[data-theme="dark"], .dark {'), 'Missing dark mode selector');
});

// 4. Tailwind Exporter (v3 & v4)
test('exportTailwindPreset handles both v3 JavaScript preset and v4 @theme CSS', () => {
  const dict = buildTokenDictionary({ baseHue: 240 });

  // v3
  const v3 = exportTailwindPreset(dict, { version: 'v3' });
  assert.ok(v3.includes('module.exports = {'), 'Missing module.exports in v3');
  assert.ok(v3.includes('"primary": {'), 'Missing primary colors in v3');
  assert.ok(v3.includes('"spring-default": "cubic-bezier('), 'Missing spring timing in v3');
  assert.ok(v3.includes('"borderRadius": {'), 'Missing borderRadius in v3');

  // v4
  const v4 = exportTailwindPreset(dict, { version: 'v4' });
  assert.ok(v4.includes('@theme {'), 'Missing @theme directive in v4');
  assert.ok(v4.includes('--color-primary-500: oklch('), 'Missing primary color in v4');
  assert.ok(v4.includes('--ease-spring-default: cubic-bezier('), 'Missing spring ease in v4');
  assert.ok(v4.includes('--font-heading:'), 'Missing font-heading in v4');
  assert.ok(v4.includes('--radius-md: 8px;'), 'Missing radius in v4');
});

// 5. DTCG W3C JSON Exporter
test('exportDtcgJson produces compliant W3C Design Tokens JSON format', () => {
  const dict = buildTokenDictionary({ baseHue: 200 });
  const rawJson = exportDtcgJson(dict);

  const parsed = JSON.parse(rawJson);
  assert.ok(parsed.$schema, 'Missing DTCG $schema');
  assert.ok(parsed.color.primary['500'], 'Missing color.primary.500');
  assert.equal(parsed.color.primary['500'].$type, 'color');
  assert.match(parsed.color.primary['500'].$value, /^oklch\(/);
  assert.equal(parsed.typography.fontFamily.heading.$type, 'fontFamily');
  assert.equal(parsed.typography.fontSize.base.$type, 'dimension');
  assert.equal(parsed.motion.spring.default.response.$type, 'duration');
  assert.equal(parsed.motion.spring.default.dampingRatio.$type, 'number');
  assert.equal(parsed.borderRadius.md.$type, 'dimension');
  assert.equal(parsed.shadow.md.$type, 'shadow');
});

// 6. SCSS Exporter
test('exportScssVariables generates valid SCSS variable declarations', () => {
  const dict = buildTokenDictionary({ baseHue: 240 });
  const scss = exportScssVariables(dict);

  assert.ok(scss.includes('$color-primary-500: oklch(0.56 0.18 240);'), 'Missing $color-primary-500');
  assert.ok(scss.includes('$color-canvas-light:'), 'Missing $color-canvas-light');
  assert.ok(scss.includes('$color-canvas-dark:'), 'Missing $color-canvas-dark');
  assert.ok(scss.includes('$font-heading:'), 'Missing $font-heading');
  assert.ok(scss.includes('$spring-default-response: 0.35s;'), 'Missing $spring-default-response');
  assert.ok(scss.includes('$radius-md: 8px;'), 'Missing $radius-md');
});

// 7. compileTokens Helper
test('compileTokens bundles all formats in a single invocation', () => {
  const bundle = compileTokens({ baseHue: 180, archetype: 'expressive' });

  assert.ok(bundle.dictionary, 'Missing bundle.dictionary');
  assert.ok(bundle.css.includes(':root'), 'Missing bundle.css');
  assert.ok(bundle.tailwind3.includes('module.exports'), 'Missing bundle.tailwind3');
  assert.ok(bundle.tailwind4.includes('@theme'), 'Missing bundle.tailwind4');
  assert.ok(JSON.parse(bundle.dtcg).color, 'Missing valid bundle.dtcg');
  assert.ok(bundle.scss.includes('$color-primary-'), 'Missing bundle.scss');
});

// 8. CLI Execution Tests
test('CLI --help exits cleanly with usage documentation', () => {
  const output = execFileSync('node', [cliPath, '--help'], { encoding: 'utf8' });
  assert.ok(output.includes('Universal Design Token Compiler & Exporter'), 'Missing help title');
  assert.ok(output.includes('--format <fmt>'), 'Missing format option documentation');
  assert.ok(output.includes('--archetype <name>'), 'Missing archetype documentation');
});

test('CLI --format css outputs CSS variables to stdout', () => {
  const output = execFileSync('node', [cliPath, '--format', 'css', '--hue', '200'], { encoding: 'utf8' });
  assert.ok(output.includes(':root {'), 'Missing :root');
  assert.ok(output.includes('--color-primary-500: oklch(0.56 0.18 200);'), 'Missing primary OKLCH');
});

test('CLI --format dtcg --json outputs valid parseable JSON', () => {
  const output = execFileSync('node', [cliPath, '--format', 'dtcg', '--json'], { encoding: 'utf8' });
  const parsed = JSON.parse(output);
  assert.ok(parsed.meta, 'Missing meta in JSON CLI output');
  assert.ok(parsed.dictionary, 'Missing dictionary in JSON CLI output');
  assert.ok(parsed.artifacts.dtcg.color, 'Missing dtcg artifact in JSON CLI output');
});

test('CLI --out writes all token formats to directory', () => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'token-test-'));

  try {
    const output = execFileSync('node', [
      cliPath,
      '--out', tempDir,
      '--format', 'all',
      '--archetype', 'editorial',
      '--hue', '215',
    ], { encoding: 'utf8' });

    assert.ok(output.includes('Design tokens compiled successfully'), 'Missing success banner');

    const expectedFiles = [
      'tokens.css',
      'tailwind.config.js',
      'tailwind-theme.css',
      'tokens.json',
      '_tokens.scss',
    ];

    for (const file of expectedFiles) {
      const filePath = path.join(tempDir, file);
      assert.ok(fs.existsSync(filePath), `Expected file missing: ${file}`);
      const content = fs.readFileSync(filePath, 'utf8');
      assert.ok(content.length > 50, `File ${file} was unexpectedly empty`);
    }

    // Verify DTCG file validity
    const dtcgContent = fs.readFileSync(path.join(tempDir, 'tokens.json'), 'utf8');
    const parsed = JSON.parse(dtcgContent);
    assert.ok(parsed.color, 'tokens.json missing color block');
    assert.ok(parsed.motion.spring, 'tokens.json missing spring motion block');
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

console.log(`\nResults: ${passedTests}/${totalTests} tests passed.`);
