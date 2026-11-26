#!/usr/bin/env node
/**
 * test-craft-perfection.mjs
 *
 * Unit and contract tests for Buttons & Toggles Centering, Bordering & Craft Perfection.
 * Validates concentric border radius mathematics, optical icon/text centering,
 * hairline border depth tokens, and toggle squish physics.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  computeConcentricRadius,
  computeConcentricPadding,
  computeOpticalIconOffset,
  computeOpticalTextAdjustment,
  getConcentricCssTokens
} from '../scripts/lib/optical-align.mjs';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(SCRIPT_DIR, '..');
const BUTTONS_CSS = path.join(REPO_ROOT, 'scripts', 'lib', 'buttons.css');
const GESTURES_CSS = path.join(REPO_ROOT, 'scripts', 'lib', 'gestures.css');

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

console.log('Testing Buttons & Toggles Craft Perfection Suite...\n');

// 1. Concentric Radius Math
test('computeConcentricRadius enforces r_inner = max(0, r_outer - padding) and clamps negative values', () => {
  assert.equal(computeConcentricRadius(16, 4), 12);
  assert.equal(computeConcentricRadius(16, 2), 14);
  assert.equal(computeConcentricRadius(14, 4), 10);
  assert.equal(computeConcentricRadius(8, 12), 0, 'Excessive padding must clamp inner radius to 0');
  assert.equal(computeConcentricRadius(0, 4), 0);
  assert.equal(computeConcentricRadius(14.5, 3.25), 11.25);
});

// 2. Concentric Padding Math
test('computeConcentricPadding calculates required padding between radii', () => {
  assert.equal(computeConcentricPadding(16, 12), 4);
  assert.equal(computeConcentricPadding(14, 10), 4);
  assert.equal(computeConcentricPadding(10, 10), 0);
  assert.equal(computeConcentricPadding(8, 12), 0, 'Inner greater than outer clamps padding to 0');
});

// 3. Optical Icon Vertical Centering
test('computeOpticalIconOffset computes sub-pixel vertical balancing for standard icon sizes', () => {
  const iconSizes = [16, 20, 24];
  for (const size of iconSizes) {
    const res = computeOpticalIconOffset({ iconSize: size, fontSize: 14, capHeightRatio: 0.70 });
    assert.ok(typeof res.offsetPx === 'number', `offsetPx should be number for size ${size}`);
    assert.ok(Number.isFinite(res.offsetPx), `offsetPx should be finite for size ${size}`);
    assert.equal(res.transform, `translateY(${res.offsetPx}px)`);
  }

  // Cap-height adjustment shift should be non-zero when em-box and cap-height centers diverge
  const offset = computeOpticalIconOffset({ iconSize: 18, fontSize: 16, capHeightRatio: 0.70, visualWeight: 0.5 });
  assert.ok(Math.abs(offset.offsetPx) > 0, 'Optical icon offset should compensate cap-height disparity');
});

// 4. Optical Text Baseline Adjustment
test('computeOpticalTextAdjustment calculates baseline compensation for font leading', () => {
  const delta = computeOpticalTextAdjustment({ fontSize: 16, lineHeight: 1.25, capHeightRatio: 0.70 });
  assert.ok(typeof delta === 'number');
  assert.ok(Number.isFinite(delta));
});

// 5. Concentric CSS Token Generation
test('getConcentricCssTokens produces valid CSS custom properties object and formatted string', () => {
  const result = getConcentricCssTokens({ outerRadius: 16, padding: 4, prefix: 'btn' });
  assert.equal(result.outerRadius, 16);
  assert.equal(result.padding, 4);
  assert.equal(result.innerRadius, 12);
  assert.equal(result.tokens['--btn-radius-outer'], '16px');
  assert.equal(result.tokens['--btn-padding'], '4px');
  assert.equal(result.tokens['--btn-radius-inner'], '12px');
  assert.ok(result.cssText.includes('--btn-radius-outer: 16px;'));
  assert.ok(result.cssText.includes('--btn-radius-inner: 12px;'));
});

// 6. buttons.css Craft Invariants
test('buttons.css implements concentric tokens, hairline depth, and non-clipping focus rings', () => {
  assert.ok(fs.existsSync(BUTTONS_CSS), `buttons.css must exist at ${BUTTONS_CSS}`);
  const css = fs.readFileSync(BUTTONS_CSS, 'utf-8');

  // Concentric tokens
  assert.ok(css.includes('--btn-radius-outer'), 'buttons.css must define --btn-radius-outer');
  assert.ok(css.includes('--btn-pad'), 'buttons.css must define --btn-pad');
  assert.ok(css.includes('--btn-radius-inner'), 'buttons.css must define --btn-radius-inner');

  // Hairline depth
  assert.ok(css.includes('--border-hairline') || css.includes('oklch(from var(--border'), 'buttons.css must use hairline border depth');
  assert.ok(css.includes('inset 0 1px 0 rgba(255, 255, 255'), 'buttons.css must include specular top highlight');

  // Non-clipping focus
  assert.ok(css.includes('outline-offset: 2px'), 'buttons.css must define outline-offset: 2px');
  assert.ok(css.includes('var(--accent'), 'buttons.css focus ring must support --accent');

  // Utilities
  assert.ok(css.includes('.concentric-box'), 'buttons.css must define .concentric-box');
  assert.ok(css.includes('.btn-concentric'), 'buttons.css must define .btn-concentric');
  assert.ok(css.includes('.optical-align-row'), 'buttons.css must define .optical-align-row');
  assert.ok(css.includes('.optical-icon'), 'buttons.css must define .optical-icon');
});

// 7. gestures.css Concentric Toggle Craft Invariants
test('gestures.css implements concentric toggle geometry, squish :active response, and synchronized transitions', () => {
  assert.ok(fs.existsSync(GESTURES_CSS), `gestures.css must exist at ${GESTURES_CSS}`);
  const css = fs.readFileSync(GESTURES_CSS, 'utf-8');

  // Concentric toggle geometry (16px track radius, 2px padding, 14px thumb radius)
  assert.ok(css.includes('--toggle-track-radius: 16px'), 'gestures.css must define 16px track radius');
  assert.ok(css.includes('--toggle-thumb-radius'), 'gestures.css must define concentric thumb radius');
  assert.ok(css.includes('width: 28px'), 'gestures.css must define 28px thumb width');
  assert.ok(css.includes('height: 28px'), 'gestures.css must define 28px thumb height');

  // Hairline depth
  assert.ok(css.includes('oklch(1 0 0 / 0.12)'), 'gestures.css must define track hairline border');
  assert.ok(css.includes('oklch(1 0 0 / 0.18)'), 'gestures.css must define thumb hairline border');

  // Physical squish deformation
  assert.ok(
    css.includes('scaleX(1.18) scaleY(0.88)'),
    'gestures.css must implement scaleX(1.18) scaleY(0.88) squish response'
  );

  // Synchronized spring transition
  assert.ok(
    css.includes('cubic-bezier(0.16, 1, 0.3, 1)'),
    'gestures.css must use synchronized cubic-bezier(0.16, 1, 0.3, 1) curve'
  );

  // Non-clipping focus ring
  assert.ok(css.includes('.gesture-toggle:focus-visible'), 'gestures.css must define .gesture-toggle:focus-visible');
  assert.ok(css.includes('outline-offset: 2px'), 'gestures.css must define outline-offset: 2px');
});

console.log(`\nAll ${passedTests}/${totalTests} craft perfection tests passed successfully!\n`);
