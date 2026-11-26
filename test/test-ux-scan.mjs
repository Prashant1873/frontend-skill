/**
 * Test Suite: Cognitive UX Laws Audit & Friction Scanner
 *
 * Verifies Hick's law, Fitts's law, Miller's law heuristics,
 * Cognitive Friction Index (CFI) score bounds, remediation diffs,
 * and CLI execution workflows.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

import {
  auditHicksLaw,
  auditFittssLaw,
  auditMillersLaw,
  calculateFrictionIndex,
  generateRemediationDiff,
  scanMarkup,
  UX_THRESHOLDS,
} from '../scripts/lib/ux-engine.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');
const cliPath = path.join(rootDir, 'scripts', 'ux-scan.mjs');

const highFixturePath = path.join(__dirname, 'fixtures', 'ux-friction-high.html');
const cleanFixturePath = path.join(__dirname, 'fixtures', 'ux-friction-clean.html');

const highHtml = fs.readFileSync(highFixturePath, 'utf8');
const cleanHtml = fs.readFileSync(cleanFixturePath, 'utf8');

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

console.log('Testing Cognitive UX Laws Audit & Friction Scanner...');

// 1. Hick's Law Audit
test("auditHicksLaw flags competing primary CTAs and flat navigation overload", () => {
  const findings = auditHicksLaw(highHtml);
  assert.ok(findings.length >= 2, 'Expected at least 2 Hick\'s law findings on high-friction fixture');

  const ruleIds = findings.map((f) => f.ruleId);
  assert.ok(ruleIds.includes('HICK-01'), 'Expected HICK-01 (Multiple Competing Primary Actions)');
  assert.ok(ruleIds.includes('HICK-02'), 'Expected HICK-02 (Flat Navigation Choice Overload)');

  const cleanFindings = auditHicksLaw(cleanHtml);
  assert.equal(cleanFindings.length, 0, 'Clean fixture should have 0 Hick\'s law violations');
});

// 2. Fitts's Law Audit
test("auditFittssLaw flags sub-44px touch targets and undersized icons", () => {
  const findings = auditFittssLaw(highHtml);
  assert.ok(findings.length >= 2, 'Expected at least 2 Fitts\'s law findings on high-friction fixture');

  const ruleIds = findings.map((f) => f.ruleId);
  assert.ok(ruleIds.includes('FITTS-01'), 'Expected FITTS-01 (Sub-44px Touch Target Size)');
  assert.ok(ruleIds.includes('FITTS-02'), 'Expected FITTS-02 (Undersized Icon Hitbox)');

  const cleanFindings = auditFittssLaw(cleanHtml);
  assert.equal(cleanFindings.length, 0, 'Clean fixture should have 0 Fitts\'s law violations');
});

// 3. Miller's Law Audit
test("auditMillersLaw flags unchunked forms with excessive input fields", () => {
  const findings = auditMillersLaw(highHtml);
  assert.ok(findings.length >= 1, 'Expected Miller\'s law finding on high-friction fixture');

  const ruleIds = findings.map((f) => f.ruleId);
  assert.ok(ruleIds.includes('MILLER-01'), 'Expected MILLER-01 (Unchunked Form Cognitive Fatigue)');

  const cleanFindings = auditMillersLaw(cleanHtml);
  assert.equal(cleanFindings.length, 0, 'Clean fixture with fieldsets should have 0 Miller\'s law violations');
});

// 4. Cognitive Friction Index (CFI) Bounds
test('calculateFrictionIndex accurately scores high and low friction markup', () => {
  const highReport = scanMarkup(highHtml);
  assert.ok(highReport.score >= 50, `Expected high CFI score >= 50, got ${highReport.score}`);
  assert.match(highReport.rating, /friction/i);
  assert.ok(highReport.summary.totalFindings >= 5);

  const cleanReport = scanMarkup(cleanHtml);
  assert.equal(cleanReport.score, 0, `Expected clean CFI score 0, got ${cleanReport.score}`);
  assert.equal(cleanReport.summary.totalFindings, 0);
});

// 5. Remediation Diff Generation
test('generateRemediationDiff generates structured actionable advice', () => {
  const findings = auditHicksLaw(highHtml);
  const diff = generateRemediationDiff(findings[0]);

  assert.ok(diff.includes('Rule: [HICK-'), 'Missing rule tag in remediation');
  assert.ok(diff.includes('Remediation:'), 'Missing remediation section');
  assert.ok(diff.includes('Target:'), 'Missing target code snippet');
});

// 6. CLI Execution: --help
test('CLI --help exits cleanly with documentation', () => {
  const output = execFileSync('node', [cliPath, '--help'], { encoding: 'utf8' });
  assert.ok(output.includes('Cognitive UX Laws Audit & Friction Scanner'), 'Missing CLI title');
  assert.ok(output.includes('--max-friction <score>'), 'Missing max-friction documentation');
});

// 7. CLI Execution: --target and --json
test('CLI --target with --json outputs machine-readable report', () => {
  const output = execFileSync('node', [cliPath, '--target', highFixturePath, '--json'], { encoding: 'utf8' });
  const parsed = JSON.parse(output);

  assert.ok(parsed.meta, 'Missing meta block');
  assert.equal(parsed.results.length, 1);
  assert.ok(parsed.results[0].score >= 50);
  assert.ok(parsed.results[0].findings.length >= 4);
});

// 8. CLI Execution: Threshold enforcement
test('CLI --max-friction passes clean fixture and fails high-friction fixture', () => {
  // Clean fixture should pass with --max-friction 10 (exit code 0)
  const cleanResult = execFileSync('node', [
    cliPath,
    '--target', cleanFixturePath,
    '--max-friction', '10',
  ], { encoding: 'utf8' });
  assert.ok(cleanResult.includes('Scan passed'));

  // High fixture should fail with --max-friction 30 (exit code 1)
  let failedAsExpected = false;
  try {
    execFileSync('node', [
      cliPath,
      '--target', highFixturePath,
      '--max-friction', '30',
    ], { encoding: 'utf8' });
  } catch (err) {
    failedAsExpected = err.status === 1;
  }
  assert.ok(failedAsExpected, 'Expected CLI to exit with code 1 when CFI exceeds threshold');
});

// 9. CLI Execution: --format diff
test('CLI --format diff outputs remediation advice', () => {
  const output = execFileSync('node', [cliPath, '--target', highFixturePath, '--format', 'diff'], { encoding: 'utf8' });
  assert.ok(output.includes('Rule: ['), 'Missing rule tags in diff output');
  assert.ok(output.includes('Remediation:'), 'Missing remediation sections in diff output');
});

console.log(`\nResults: ${passedTests}/${totalTests} tests passed.`);
