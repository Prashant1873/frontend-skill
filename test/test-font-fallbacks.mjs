#!/usr/bin/env node
/**
 * test-font-fallbacks.mjs
 *
 * Unit test suite verifying curated font catalog schema, fallback math,
 * zero-CLS CSS generation, and archetype pairing heuristics.
 */
import assert from 'node:assert/strict';
import {
  loadCuratedCatalog,
  getFontsByArchetype,
  findFont,
  generateFallbackCss,
  generateFontStackCss,
  generateEmbedSnippet,
  recommendPairing
} from '../scripts/lib/font-fallbacks.mjs';

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    console.log(`  ✓ ${name}`);
    passed++;
  } catch (err) {
    console.error(`  ✗ ${name}:`, err.message);
    failed++;
  }
}

console.log('Testing Curated Font Catalog & Fallback Engine...');

// Test 1: Catalog loading and counts
test('Curated catalog loads and contains > 50 fonts across 5 archetypes', () => {
  const catalog = loadCuratedCatalog();
  assert.ok(catalog.fonts.length >= 50, `Expected at least 50 fonts, got ${catalog.fonts.length}`);
  const archetypes = Object.keys(catalog.archetypes);
  assert.equal(archetypes.length, 5, `Expected 5 archetypes, got ${archetypes.length}`);
  assert.ok(archetypes.includes('modern-saas'));
  assert.ok(archetypes.includes('editorial-luxury'));
  assert.ok(archetypes.includes('consumer-lifestyle'));
  assert.ok(archetypes.includes('expressive-display'));
  assert.ok(archetypes.includes('swiss-authority'));
});

// Test 2: Font schema integrity
test('Every font entry adheres to required schema properties', () => {
  const catalog = loadCuratedCatalog();
  for (const font of catalog.fonts) {
    assert.ok(font.family, `Font missing family name: ${JSON.stringify(font)}`);
    assert.ok(font.slug, `Font missing slug: ${font.family}`);
    assert.ok(catalog.archetypes[font.archetype], `Font has invalid archetype ${font.archetype}: ${font.family}`);
    assert.ok(Array.isArray(font.roles) && font.roles.length > 0, `Font missing roles: ${font.family}`);
    assert.ok(Array.isArray(font.weights) && font.weights.length > 0, `Font missing weights: ${font.family}`);
    assert.ok(font.fallback && font.fallback.base, `Font missing fallback base: ${font.family}`);
    assert.ok(font.fallback.sizeAdjust, `Font missing sizeAdjust: ${font.family}`);
    assert.ok(font.fallback.ascentOverride, `Font missing ascentOverride: ${font.family}`);
  }
});

// Test 3: Archetype filtering
test('getFontsByArchetype filters correctly for all 5 archetypes', () => {
  const saasFonts = getFontsByArchetype('modern-saas');
  assert.ok(saasFonts.length >= 10, 'Expected at least 10 modern-saas fonts');
  assert.ok(saasFonts.some((f) => f.family === 'Plus Jakarta Sans'));
  assert.ok(saasFonts.some((f) => f.family === 'Geist'));

  const editorialFonts = getFontsByArchetype('editorial-luxury');
  assert.ok(editorialFonts.length >= 6, 'Expected at least 6 editorial-luxury fonts');
  assert.ok(editorialFonts.some((f) => f.family === 'PP Editorial New'));
  assert.ok(editorialFonts.some((f) => f.family === 'Fraunces'));

  const consumerFonts = getFontsByArchetype('consumer-lifestyle');
  assert.ok(consumerFonts.length >= 8, 'Expected at least 8 consumer-lifestyle fonts');

  const expressiveFonts = getFontsByArchetype('expressive-display');
  assert.ok(expressiveFonts.length >= 6, 'Expected at least 6 expressive-display fonts');

  const swissFonts = getFontsByArchetype('swiss-authority');
  assert.ok(swissFonts.length >= 8, 'Expected at least 8 swiss-authority fonts');
});

// Test 4: Fuzzy and exact findFont lookup
test('findFont matches exact names, case-insensitive, and slugs', () => {
  const f1 = findFont('Plus Jakarta Sans');
  assert.ok(f1 && f1.slug === 'plus-jakarta-sans');

  const f2 = findFont('plus jakarta');
  assert.ok(f2 && f2.slug === 'plus-jakarta-sans');

  const f3 = findFont('soehne');
  assert.ok(f3 && f3.family === 'Söhne');

  const f4 = findFont('pp-editorial-new');
  assert.ok(f4 && f4.family === 'PP Editorial New');

  const f5 = findFont('space-grotesk');
  assert.ok(f5 && f5.family === 'Space Grotesk');
});

// Test 5: Fallback CSS generation
test('generateFallbackCss emits valid @font-face with metric overrides', () => {
  const font = findFont('Plus Jakarta Sans');
  const css = generateFallbackCss(font);
  assert.ok(css.includes('@font-face'), 'CSS should include @font-face');
  assert.ok(css.includes("font-family: 'Plus Jakarta Sans Fallback'"), 'CSS should name fallback family');
  assert.ok(css.includes("src: local('Arial')"), 'CSS should reference local Arial base');
  assert.ok(css.includes('size-adjust: 102%'), 'CSS should specify size-adjust');
  assert.ok(css.includes('ascent-override: 98%'), 'CSS should specify ascent-override');
});

// Test 6: Font stack CSS declaration
test('generateFontStackCss produces ordered font stack with metric fallback', () => {
  const font = findFont('Geist');
  const stack = generateFontStackCss(font);
  assert.ok(stack.includes("'Geist'"), 'Stack includes primary family');
  assert.ok(stack.includes("'Geist Fallback'"), 'Stack includes metric fallback family');
  assert.ok(stack.includes('system-ui'), 'Stack includes system generic');
});

// Test 7: Embedding snippets
test('generateEmbedSnippet generates valid CDN link or open alternative import', () => {
  const googleFont = findFont('Fraunces');
  const cssEmbed = generateEmbedSnippet(googleFont, { mode: 'css' });
  assert.ok(cssEmbed.includes('@import url('), 'CSS embed should use @import');
  assert.ok(cssEmbed.includes('fonts.googleapis.com'), 'Should link to Google Fonts');

  const htmlEmbed = generateEmbedSnippet(googleFont, { mode: 'html' });
  assert.ok(htmlEmbed.includes('<link rel="stylesheet"'), 'HTML embed should use link tag');

  const foundryFont = findFont('Söhne');
  const altEmbed = generateEmbedSnippet(foundryFont);
  assert.ok(altEmbed.includes('Geist'), 'Foundry font should reference open CDN alternative');
});

// Test 8: Pairing recommendations
test('recommendPairing returns harmonious heading and body pairs', () => {
  const pair1 = recommendPairing('PP Editorial New');
  assert.equal(pair1.heading.family, 'PP Editorial New');
  assert.ok(pair1.body && pair1.body.archetype === 'modern-saas');
  assert.ok(pair1.reason.length > 10);

  const pair2 = recommendPairing('Space Grotesk');
  assert.equal(pair2.heading.family, 'Space Grotesk');
  assert.ok(pair2.body);

  const pair3 = recommendPairing('Neue Haas Grotesk');
  assert.equal(pair3.heading.family, 'Neue Haas Grotesk');
  assert.ok(pair3.body);
});

console.log(`\nResults: ${passed} passed, ${failed} failed`);
if (failed > 0) {
  process.exit(1);
}
console.log('✓ All font catalog and fallback tests passed!\n');
