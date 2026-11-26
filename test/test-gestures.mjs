/**
 * Test Suite: Fluid Gestures & Apple Spring Physics Engine
 *
 * Verifies closed-form analytical harmonic oscillator equations,
 * rubber-band resistance curve, pointer tracking logic, and CSS styling.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  createAppleSpring,
  createSpring,
  solveSpringStep,
  rubberBand,
  SPRING_PRESETS
} from '../scripts/lib/spring-physics.mjs';
import { createPointerTracker } from '../scripts/lib/gesture-engine.mjs';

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

console.log('Testing Fluid Gestures & Apple Spring Physics...');

// 1. Critical Damping Tests
test('createAppleSpring with dampingRatio=1.0 settles without overshoot', () => {
  const spring = createAppleSpring({ response: 0.35, dampingRatio: 1.0 });
  const start = 0;
  const target = 100;

  // Evaluate along the curve
  let maxPos = 0;
  for (let t = 0; t <= 1.0; t += 0.02) {
    const { position } = spring.at(start, target, 0, t);
    if (position > maxPos) maxPos = position;
  }

  // Critical damping must approach target monotonically (no overshoot beyond target)
  assert.ok(maxPos <= target + 0.01, `Critically damped spring overshot: ${maxPos} > ${target}`);
  const finalSample = spring.at(start, target, 0, 0.8);
  assert.ok(Math.abs(finalSample.position - target) < 1.0, 'Spring should be settled at 0.8s');
});

// 2. Underdamped Oscillation Tests
test('createAppleSpring with dampingRatio=0.7 underdamped produces controlled bounce', () => {
  const spring = createAppleSpring({ response: 0.4, dampingRatio: 0.7 });
  const start = 0;
  const target = 100;

  let overshot = false;
  for (let t = 0; t <= 1.0; t += 0.01) {
    const { position } = spring.at(start, target, 0, t);
    if (position > target + 0.5) {
      overshot = true;
      break;
    }
  }

  assert.ok(overshot, 'Underdamped spring must oscillate past target before settling');
});

// 3. Initial Momentum Velocity Handoff Tests
test('Initial velocity alters trajectory and projects momentum', () => {
  const spring = createAppleSpring({ response: 0.35, dampingRatio: 1.0 });
  const start = 100;
  const target = 0;

  // Release with forward velocity (moving faster toward 0)
  const sampleWithVel = spring.at(start, target, -500, 0.05);
  // Release with 0 velocity
  const sampleStatic = spring.at(start, target, 0, 0.05);

  assert.ok(
    sampleWithVel.position < sampleStatic.position,
    'Negative release velocity must project distance faster toward target'
  );
});

// 4. Settle Duration Calculation Tests
test('settleDuration calculates realistic positive settle duration', () => {
  const spring = createAppleSpring(SPRING_PRESETS.default);
  const duration = spring.settleDuration(0, 100);
  assert.ok(duration > 0.1 && duration < 1.5, `Unexpected settle duration: ${duration}s`);

  // Zero displacement settles immediately
  assert.equal(spring.settleDuration(100, 100, 0), 0);
});

// 5. Variable Timestep Stepper Tests
test('solveSpringStep updates state and reports settled condition', () => {
  let pos = 0;
  let vel = 0;
  const target = 50;
  const dt = 0.016;

  let steps = 0;
  let settled = false;
  while (!settled && steps < 200) {
    const res = solveSpringStep(pos, vel, target, dt);
    pos = res.position;
    vel = res.velocity;
    settled = res.settled;
    steps++;
  }

  assert.ok(settled, 'Spring step must settle within 200 frames');
  assert.equal(pos, target);
  assert.equal(vel, 0);
});

// 6. Apple Rubber-Band Resistance Curve Tests
test('rubberBand follows logarithmic resistance and maintains sign symmetry', () => {
  const dimension = 800; // Screen height
  assert.equal(rubberBand(0, dimension), 0, 'Zero delta must produce zero resistance');

  const delta1 = 100;
  const resisted1 = rubberBand(delta1, dimension);
  assert.ok(resisted1 < delta1, `Resisted displacement (${resisted1}) must be less than delta (${delta1})`);
  assert.ok(resisted1 > 0, 'Resisted displacement must be positive for positive delta');

  // Sub-linear diminishing returns: doubling pull does NOT double displacement
  const delta2 = 200;
  const resisted2 = rubberBand(delta2, dimension);
  assert.ok(
    resisted2 < resisted1 * 2,
    `Rubber-band must be concave/sub-linear: ${resisted2} should be < ${resisted1 * 2}`
  );

  // Sign symmetry: pulling in opposite direction preserves exact magnitude
  const negResisted = rubberBand(-delta1, dimension);
  assert.ok(
    Math.abs(negResisted + resisted1) < 1e-6,
    'Rubber-band must be strictly symmetric for negative deltas'
  );
});

// 7. Pointer Tracker Lifecycle Tests
test('createPointerTracker exposes lifecycle and computeVelocity', () => {
  const mockEl = {
    addEventListener: () => {},
    removeEventListener: () => {},
    setPointerCapture: () => {},
    releasePointerCapture: () => {}
  };

  const tracker = createPointerTracker(mockEl);
  assert.equal(typeof tracker.destroy, 'function');
  assert.equal(typeof tracker.isTracking, 'function');
  assert.equal(typeof tracker.computeVelocity, 'function');
  assert.equal(tracker.isTracking(), false);

  const vel = tracker.computeVelocity();
  assert.deepEqual(vel, { vx: 0, vy: 0 });

  tracker.destroy();
});

// 8. Gesture CSS Verification Tests
test('gestures.css provides hardware-accelerated classes and reduced motion query', () => {
  const cssPath = path.join(rootDir, 'scripts', 'lib', 'gestures.css');
  assert.ok(fs.existsSync(cssPath), 'scripts/lib/gestures.css must exist');
  const css = fs.readFileSync(cssPath, 'utf8');

  assert.ok(css.includes('.gesture-sheet {'), 'Missing .gesture-sheet');
  assert.ok(css.includes('.gesture-sheet-handle {'), 'Missing .gesture-sheet-handle');
  assert.ok(css.includes('.gesture-toggle {'), 'Missing .gesture-toggle');
  assert.ok(css.includes('.gesture-toggle-thumb {'), 'Missing .gesture-toggle-thumb');
  assert.ok(css.includes('.gesture-rubber-container {'), 'Missing .gesture-rubber-container');
  assert.ok(css.includes('will-change: transform;'), 'Missing will-change hint');
  assert.ok(css.includes('touch-action: pan-y;'), 'Missing touch-action pan-y');
  assert.ok(css.includes('@media (prefers-reduced-motion: reduce)'), 'Missing reduced motion query');
});

// 9. Component Registry Verification Tests
test('Component registry contains sheet-drawer and physics-toggle components', () => {
  const sheetPath = path.join(rootDir, 'scripts', 'data', 'component-registry', 'gestures', 'sheet-drawer.json');
  const togglePath = path.join(rootDir, 'scripts', 'data', 'component-registry', 'gestures', 'physics-toggle.json');
  assert.ok(fs.existsSync(sheetPath), 'sheet-drawer.json must exist');
  assert.ok(fs.existsSync(togglePath), 'physics-toggle.json must exist');

  const sheetJson = JSON.parse(fs.readFileSync(sheetPath, 'utf8'));
  assert.equal(sheetJson.id, 'sheet-drawer');
  assert.equal(sheetJson.category, 'gestures');

  const toggleJson = JSON.parse(fs.readFileSync(togglePath, 'utf8'));
  assert.equal(toggleJson.id, 'physics-toggle');
  assert.equal(toggleJson.category, 'gestures');
});

console.log(`\nAll ${passedTests}/${totalTests} fluid gesture tests passed successfully!\n`);
