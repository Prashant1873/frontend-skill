#!/usr/bin/env node
/**
 * test-color-engine.mjs
 *
 * Unit test suite verifying OKLCH color conversions, WCAG 2.2 / APCA contrast
 * calculations, dynamic contrast guarantee, and hue-tinted neutral derivation.
 */
import assert from 'node:assert/strict';
import {
  oklchToRgb,
  rgbToOklch,
  hexToRgb,
  rgbToHex,
  parseColor,
  relativeLuminance,
  calculateContrast,
  guaranteeContrast,
  generateLuminanceRamp,
  generateHueNeutrals,
  generateHarmonicPalette,
  CHARACTERFUL_BRAND_PALETTES,
  getCharacterfulPalette,
  isWhitelistedBrandColor,
} from '../scripts/lib/color-engine.mjs';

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

console.log('Testing Perceptual Color Engine & Contrast Math...');

// Test 1: Absolute reference contrast (Black vs White)
test('Black vs White yields exact 21:1 contrast ratio and passes all standards', () => {
  const result = calculateContrast('#000000', '#ffffff');
  assert.equal(result.ratio, 21);
  assert.equal(result.wcagAA, true);
  assert.equal(result.wcagAAA, true);
  assert.ok(result.apcaScore >= 100);
});

// Test 2: Color parser formats
test('parseColor handles hex, rgb, and oklch formats correctly', () => {
  const c1 = parseColor('#ffffff');
  assert.deepEqual(c1, [255, 255, 255]);

  const c2 = parseColor('rgb(255, 255, 255)');
  assert.deepEqual(c2, [255, 255, 255]);

  const c3 = parseColor('oklch(1 0 0)');
  assert.deepEqual(c3, [255, 255, 255]);
});

// Test 3: Bidirectional OKLCH <-> sRGB roundtrip
test('OKLCH to sRGB and back round-trips with minimal delta', () => {
  const testColors = [
    { l: 0.6, c: 0.15, h: 250 },
    { l: 0.8, c: 0.08, h: 140 },
    { l: 0.4, c: 0.20, h: 30 },
  ];

  for (const c of testColors) {
    const rgb = oklchToRgb(c.l, c.c, c.h);
    const roundtrip = rgbToOklch(...rgb);
    assert.ok(Math.abs(roundtrip.l - c.l) < 0.05, `Lightness drifted: ${roundtrip.l} vs ${c.l}`);
    assert.ok(Math.abs(roundtrip.c - c.c) < 0.05, `Chroma drifted: ${roundtrip.c} vs ${c.c}`);
    assert.ok(Math.abs(roundtrip.h - c.h) < 5, `Hue drifted: ${roundtrip.h} vs ${c.h}`);
  }
});

// Test 4: Identifying classic AI contrast failures
test('calculateContrast flags low-contrast AI gray combinations', () => {
  // Common failure: #71717a text on #18181b dark background
  const darkFail = calculateContrast('#71717a', '#18181b');
  assert.equal(darkFail.wcagAA, false, 'Expected #71717a on #18181b to fail WCAG AA body text');
  assert.ok(darkFail.ratio < 4.5, `Ratio was ${darkFail.ratio}, should be < 4.5`);

  // Common failure: white text on cyan button #38bdf8
  const cyanFail = calculateContrast('#ffffff', '#38bdf8');
  assert.equal(cyanFail.wcagAA, false, 'Expected white on cyan to fail WCAG AA body text');
});

// Test 5: Dynamic contrast guarantee
test('guaranteeContrast elevates failing text to achieve target ratio', () => {
  // Start with failing dark gray on dark background
  const fixed = guaranteeContrast('#71717a', '#18181b', 4.5);
  assert.ok(fixed.ratio >= 4.5, `Guaranteed ratio was ${fixed.ratio}, expected >= 4.5`);
  const contrastCheck = calculateContrast(fixed.hex, '#18181b');
  assert.equal(contrastCheck.wcagAA, true);
});

// Test 6: Hue-tinted neutrals derivation
test('generateHueNeutrals creates non-dead neutrals with brand chroma and passing contrast', () => {
  const neutrals = generateHueNeutrals(240); // Blue hue
  assert.equal(neutrals.hue, 240);

  // Check dark mode
  assert.ok(neutrals.dark.canvas.c > 0, 'Canvas should carry subtle chroma');
  assert.ok(neutrals.dark.textMuted.ratio >= 4.5, 'Dark muted text must pass WCAG AA >= 4.5');
  assert.ok(neutrals.dark.textPrimary.ratio >= 7.0, 'Dark primary text must pass WCAG AAA >= 7.0');

  // Check light mode
  assert.ok(neutrals.light.canvas.c > 0, 'Canvas should carry subtle chroma');
  assert.ok(neutrals.light.textMuted.ratio >= 4.5, 'Light muted text must pass WCAG AA >= 4.5');
  assert.ok(neutrals.light.textPrimary.ratio >= 7.0, 'Light primary text must pass WCAG AAA >= 7.0');
});

// Test 7: 9-step luminance ramp
test('generateLuminanceRamp produces 11 calibrated steps (50 to 950)', () => {
  const ramp = generateLuminanceRamp(250, 0.18);
  assert.equal(ramp.length, 11);
  assert.equal(ramp[0].step, 50);
  assert.equal(ramp[ramp.length - 1].step, 950);
  // Ensure monotonically decreasing lightness
  for (let i = 1; i < ramp.length; i++) {
    assert.ok(ramp[i].l < ramp[i - 1].l, `Step ${ramp[i].step} should be darker than ${ramp[i - 1].step}`);
  }
});

// Test 8: Harmonic palette schemes
test('generateHarmonicPalette outputs correct hues and semantic tokens', () => {
  const pal = generateHarmonicPalette(200, 'analogous');
  assert.equal(pal.schemeType, 'analogous');
  assert.equal(pal.hues.length, 3);
  assert.ok(pal.semantics.success);
  assert.ok(pal.semantics.warning);
  assert.ok(pal.semantics.error);
  assert.ok(pal.semantics.info);
});

// Test 9: Distinctive, characterful brand palettes
test('CHARACTERFUL_BRAND_PALETTES provides curated distinctive palettes', () => {
  const requiredKeys = [
    'amber', 'teal', 'turquoise', 'coral', 'pitchBlack', 'navyBlue',
    'velvetRed', 'royalBlue', 'royalPurple', 'royalEmerald',
    'chartreuse', 'ochre', 'espresso', 'mauve', 'slateCopper'
  ];
  for (const key of requiredKeys) {
    const palette = CHARACTERFUL_BRAND_PALETTES[key];
    assert.ok(palette, `Missing brand palette: ${key}`);
    assert.ok(palette.hue !== undefined, `${key} must define hue`);
    assert.ok(palette.hex, `${key} must define hex`);

    const gen = getCharacterfulPalette(key);
    assert.equal(gen.ramp.length, 11);
    assert.ok(gen.neutrals.dark.textPrimary.ratio >= 7.0);
  }
});

// Test 10: Whitelisting characterful brand colors and rejecting generic AI tropes
test('isWhitelistedBrandColor correctly whitelists distinctive colors and rejects generic AI slop', () => {
  // Whitelisted distinctive colors
  const whitelisted = [
    '#f59e0b', // Amber
    '#0d9488', // Teal
    '#14b8a6', // Turquoise
    '#f97316', // Coral
    '#050505', // Pitch Black / Obsidian
    '#0f172a', // Midnight Navy
    '#172554', // Deep Navy
    '#881337', // Velvet Red / Burgundy
    '#4a0404', // Crimson Wine
    '#1d4ed8', // Royal Blue
    '#1e40af', // Royal Blue
    '#581c87', // Imperial Plum
    '#064e3b', // Royal Emerald
    '#84cc16', // Chartreuse
    '#ca8a04', // Ochre
    '#2d1f18', // Espresso Umber
    '#9d7589', // Dusty Mauve
    '#b45309', // Slate Copper
  ];

  for (const hex of whitelisted) {
    assert.ok(isWhitelistedBrandColor(hex), `Expected ${hex} to be whitelisted`);
  }

  // Generic AI slop colors (must NOT be whitelisted)
  const slopColors = [
    '#7c3aed', // Generic violet-600
    '#8b5cf6', // Generic violet-500
    '#a855f7', // Generic purple-500
    '#6366f1', // Generic indigo-500
    '#3b82f6', // Generic Tailwind blue-500
    '#0ea5e9', // Generic sky-500
    '#06b6d4', // Generic cyan-500
    '#00f0ff', // Generic neon cyan
  ];

  for (const hex of slopColors) {
    assert.equal(isWhitelistedBrandColor(hex), false, `Expected generic AI slop ${hex} to NOT be whitelisted`);
  }
});

console.log(`\nResults: ${passed} passed, ${failed} failed`);
if (failed > 0) {
  process.exit(1);
}
console.log('✓ All color engine tests passed successfully!\n');
