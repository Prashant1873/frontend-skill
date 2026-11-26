/**
 * Test Suite: Viscoelastic Physics Engine & Mathematical Trajectory Solver
 *
 * Verifies closed-form stretch-and-squish trajectory calculations,
 * Poisson perpendicular volume preservation, asymmetric bridging,
 * mid-flight interruption retargeting, and WAAPI payload structures.
 */

import assert from 'node:assert/strict';
import {
  VISCOELASTIC_PRESETS,
  normalizeRect,
  calculateViscoelasticTrajectory,
  computeMidflightRetarget,
  generateWaapiPayload
} from '../scripts/lib/viscoelastic.mjs';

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

console.log('Testing Viscoelastic Physics & Poisson Deformation Engine...');

// 1. Rect Normalization
test('normalizeRect computes right coordinate and standardizes numbers', () => {
  const rect = normalizeRect({ left: 12.3456, width: 80.6789 });
  assert.equal(rect.left, 12.35);
  assert.equal(rect.width, 80.68);
  assert.equal(rect.right, 93.02);
});

// 2. Forward Travel Viscoelastic Trajectory
test('calculateViscoelasticTrajectory forward travel computes peak bridge and Poisson squish', () => {
  // Option 0: left: 0, width: 100, right: 100
  // Option 1: left: 100, width: 100, right: 200
  const fromRect = { left: 0, width: 100, right: 100, height: 40 };
  const toRect = { left: 100, width: 100, right: 200, height: 40 };

  const traj = calculateViscoelasticTrajectory({ fromRect, toRect });

  assert.equal(traj.direction, 'forward');
  assert.equal(traj.keyframes.length, 4);

  const [k0, k38, k78, k100] = traj.keyframes;

  // 0% Departure
  assert.equal(k0.offset, 0);
  assert.equal(k0.left, '0px');
  assert.equal(k0.width, '100px');
  assert.equal(k0.transform, 'scaleY(1)');

  // 38% Peak Bridge (Anchorage to L0, Width expands to R1 - L0 = 200 - 0 = 200px)
  assert.equal(k38.offset, 0.38);
  assert.equal(k38.left, '0px');
  assert.equal(k38.width, '200px');
  assert.equal(k38.transform, 'scaleY(0.82)');

  // 78% Rebound (Trailing edge released, arrives at target with slight rebound 1.04)
  assert.equal(k78.offset, 0.78);
  assert.equal(k78.left, '100px');
  assert.equal(k78.width, '100px');
  assert.equal(k78.transform, 'scaleY(1.04)');

  // 100% Settled
  assert.equal(k100.offset, 1);
  assert.equal(k100.left, '100px');
  assert.equal(k100.width, '100px');
  assert.equal(k100.transform, 'scaleY(1)');

  assert.equal(traj.peakWidth, 200);
});

// 3. Backward Travel Viscoelastic Trajectory
test('calculateViscoelasticTrajectory backward travel computes leading-edge extension and squish', () => {
  // Option 2: left: 200, width: 100, right: 300
  // Option 0: left: 0, width: 100, right: 100
  const fromRect = { left: 200, width: 100, right: 300, height: 40 };
  const toRect = { left: 0, width: 100, right: 100, height: 40 };

  const traj = calculateViscoelasticTrajectory({ fromRect, toRect });

  assert.equal(traj.direction, 'backward');
  assert.equal(traj.keyframes.length, 4);

  const [k0, k38, k78, k100] = traj.keyframes;

  // 0% Departure
  assert.equal(k0.offset, 0);
  assert.equal(k0.left, '200px');
  assert.equal(k0.width, '100px');

  // 38% Peak Bridge: leading edge at L1 (0px), width expands to R0 - L1 = 300 - 0 = 300px
  assert.equal(k38.offset, 0.38);
  assert.equal(k38.left, '0px');
  assert.equal(k38.width, '300px');
  assert.equal(k38.transform, 'scaleY(0.82)');

  // 78% Rebound
  assert.equal(k78.offset, 0.78);
  assert.equal(k78.left, '0px');
  assert.equal(k78.width, '100px');
  assert.equal(k78.transform, 'scaleY(1.04)');

  // 100% Settled
  assert.equal(k100.offset, 1);
  assert.equal(k100.left, '0px');
  assert.equal(k100.width, '100px');
  assert.equal(k100.transform, 'scaleY(1)');

  assert.equal(traj.peakWidth, 300);
});

// 4. Asymmetric Variable-Width Segments
test('Variable-width options calculate correct bridging bounds in both directions', () => {
  // Tab 1: width 80 (left: 0, right: 80)
  // Tab 2: width 150 (left: 80, right: 230)
  const tab1 = { left: 0, width: 80 };
  const tab2 = { left: 80, width: 150 };

  // Forward: Tab 1 -> Tab 2 (peak width = 230 - 0 = 230px)
  const forwardTraj = calculateViscoelasticTrajectory({ fromRect: tab1, toRect: tab2 });
  assert.equal(forwardTraj.peakWidth, 230);
  assert.equal(forwardTraj.keyframes[1].left, '0px');
  assert.equal(forwardTraj.keyframes[1].width, '230px');
  assert.equal(forwardTraj.keyframes[2].left, '80px');
  assert.equal(forwardTraj.keyframes[2].width, '150px');

  // Backward: Tab 2 -> Tab 1 (peak width = 230 - 0 = 230px)
  const backwardTraj = calculateViscoelasticTrajectory({ fromRect: tab2, toRect: tab1 });
  assert.equal(backwardTraj.peakWidth, 230);
  assert.equal(backwardTraj.keyframes[1].left, '0px');
  assert.equal(backwardTraj.keyframes[1].width, '230px');
  assert.equal(backwardTraj.keyframes[2].left, '0px');
  assert.equal(backwardTraj.keyframes[2].width, '80px');
});

// 5. Stationary and Zero-Delta Guarding
test('Stationary transition handles identical rects without divide-by-zero or stretch', () => {
  const rect = { left: 50, width: 100 };
  const traj = calculateViscoelasticTrajectory({ fromRect: rect, toRect: rect });

  assert.equal(traj.direction, 'stationary');
  assert.equal(traj.keyframes[0].left, '50px');
  assert.equal(traj.keyframes[0].width, '100px');
  assert.equal(traj.keyframes[0].transform, 'scaleY(1)');
});

// 6. Reduced Motion Accessibility Mode
test('Reduced motion mode bypasses stretch squish and places destination coordinates', () => {
  const fromRect = { left: 0, width: 80 };
  const toRect = { left: 240, width: 110 };

  const traj = calculateViscoelasticTrajectory({
    fromRect,
    toRect,
    options: { reducedMotion: true }
  });

  assert.equal(traj.reducedMotion, true);
  assert.equal(traj.duration, 0);
  assert.equal(traj.keyframes.length, 2);
  assert.equal(traj.keyframes[0].left, '240px');
  assert.equal(traj.keyframes[1].left, '240px');
  assert.equal(traj.keyframes[0].transform, 'scaleY(1)');
  assert.equal(traj.keyframes[1].transform, 'scaleY(1)');
});

// 7. Preset Profiles Verification
test('Preset configurations appleStandard, snappy, and elastic are respected', () => {
  const fromRect = { left: 0, width: 100 };
  const toRect = { left: 100, width: 100 };

  const apple = calculateViscoelasticTrajectory({ fromRect, toRect, options: { preset: 'appleStandard' } });
  assert.equal(apple.duration, VISCOELASTIC_PRESETS.appleStandard.duration);
  assert.equal(apple.easing, VISCOELASTIC_PRESETS.appleStandard.easing);

  const snappy = calculateViscoelasticTrajectory({ fromRect, toRect, options: { preset: 'snappy' } });
  assert.equal(snappy.duration, VISCOELASTIC_PRESETS.snappy.duration);
  assert.equal(snappy.keyframes[1].transform, `scaleY(${VISCOELASTIC_PRESETS.snappy.peakSquish})`);

  const elastic = calculateViscoelasticTrajectory({ fromRect, toRect, options: { preset: 'elastic' } });
  assert.equal(elastic.duration, VISCOELASTIC_PRESETS.elastic.duration);
  assert.equal(elastic.keyframes[1].transform, `scaleY(${VISCOELASTIC_PRESETS.elastic.peakSquish})`);
});

// 8. Mid-Flight Interruption Retargeting
test('computeMidflightRetarget handles rapid clicks mid-animation smoothly', () => {
  // Active animation is mid-flight: currently at left 40, width 180, scaleY 0.85
  const currentBounds = { left: 40, width: 180, scaleY: 0.85 };
  // User rapidly clicks Tab 3 at left 300, width 90
  const targetRect = { left: 300, width: 90 };

  const retarget = computeMidflightRetarget({ currentBounds, targetRect });

  assert.equal(retarget.direction, 'forward');
  // First keyframe must match current mid-flight state, not original departure
  assert.equal(retarget.keyframes[0].left, '40px');
  assert.equal(retarget.keyframes[0].width, '180px');
  assert.equal(retarget.keyframes[0].transform, 'scaleY(0.85)');

  // Final keyframe reaches target cleanly
  const finalKeyframe = retarget.keyframes[retarget.keyframes.length - 1];
  assert.equal(finalKeyframe.left, '300px');
  assert.equal(finalKeyframe.width, '90px');
  assert.equal(finalKeyframe.transform, 'scaleY(1)');
});

// 9. Native Web Animations API (WAAPI) Payload
test('generateWaapiPayload produces valid element.animate payload', () => {
  const fromRect = { left: 10, width: 70 };
  const toRect = { left: 150, width: 95 };

  const payload = generateWaapiPayload({ fromRect, toRect });

  assert.ok(Array.isArray(payload.keyframes), 'keyframes must be an array');
  assert.equal(payload.keyframes.length, 4);
  assert.ok(payload.options, 'options must be defined');
  assert.equal(payload.options.fill, 'both');
  assert.equal(payload.options.easing, 'cubic-bezier(0.16, 1, 0.3, 1)');
  assert.equal(payload.restingStyles.left, '150px');
  assert.equal(payload.restingStyles.width, '95px');
});

console.log(`\nViscoelastic test suite passed: ${passedTests}/${totalTests} tests green.\n`);
