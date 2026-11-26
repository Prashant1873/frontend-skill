#!/usr/bin/env node

/**
 * Automated Test Suite for Sandbox Development Server & Visual Test Bench.
 * Validates CLI execution, HTTP endpoints, static asset serving, and payload integrity.
 */

import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { createSandboxServer } from '../scripts/sandbox.mjs';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(SCRIPT_DIR, '..');

let totalTests = 0;
let passedTests = 0;

function assert(condition, message) {
  totalTests++;
  if (!condition) {
    console.error(`  ✗ FAIL: ${message}`);
    throw new Error(message);
  }
  passedTests++;
  console.log(`  ✓ ${message}`);
}

function fetchUrl(url) {
  return new Promise((resolve, reject) => {
    http.get(url, (res) => {
      let data = '';
      res.on('data', (chunk) => { data += chunk; });
      res.on('end', () => resolve({
        statusCode: res.statusCode,
        headers: res.headers,
        body: data,
      }));
    }).on('error', reject);
  });
}

async function runTests() {
  console.log('Testing Visual Sandbox Server & HTTP Endpoints...\n');

  // Test 1: CLI smoke check execution
  console.log('[CLI --check Mode]');
  try {
    const stdout = execFileSync(process.execPath, ['scripts/sandbox.mjs', '--check'], {
      cwd: REPO_ROOT,
      encoding: 'utf-8',
    });
    assert(stdout.includes('Sandbox smoke test passed'), 'scripts/sandbox.mjs --check runs and outputs confirmation');
    assert(stdout.includes('HTTP 200 OK'), 'CLI verifies HTTP 200 OK');
  } catch (err) {
    assert(false, `CLI --check failed: ${err.message}`);
  }

  // Test 2: Programmatic HTTP server routes
  console.log('\n[HTTP Server Routes & Payloads]');
  const server = createSandboxServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    // Root SPA
    const rootRes = await fetchUrl(`${baseUrl}/`);
    assert(rootRes.statusCode === 200, 'GET / returns 200 OK');
    assert(rootRes.headers['content-type'].includes('text/html'), 'GET / returns text/html');
    assert(rootRes.body.includes('Human-Craft UI Sandbox & Test Bench'), 'Payload contains sandbox title');
    assert(rootRes.body.includes('Tactile & Micro-Interactive Buttons'), 'Payload contains buttons section');
    assert(rootRes.body.includes('Curated Typography & Archetype Pairings'), 'Payload contains typography section');
    assert(rootRes.body.includes('Perceptual OKLCH Color Engine'), 'Payload contains colors section');
    assert(rootRes.body.includes('Asymmetric Bento Grid System'), 'Payload contains bento section');
    assert(rootRes.body.includes('Anti-Pill Human Editorial Architecture'), 'Payload contains editorial section');
    assert(rootRes.body.includes('Human Component Registry Catalog'), 'Payload contains registry section');
    assert(rootRes.body.includes('Multi-Variant Prototype Switcher'), 'Payload contains prototype switcher section');
    assert(rootRes.body.includes('Apple Fluid Gestures & Spring Physics'), 'Payload contains gestures section');
    assert(rootRes.body.includes('Universal Design Token Compiler'), 'Payload contains token compiler section');
    assert(rootRes.body.includes('Elastic Segmented Controls & Craft Perfection Bench'), 'Payload contains segmented controls bench section');
    assert(rootRes.body.includes('/lib/segmented.css'), 'Payload links /lib/segmented.css');

    // CSS Lib assets
    const buttonsCss = await fetchUrl(`${baseUrl}/lib/buttons.css`);
    assert(buttonsCss.statusCode === 200, 'GET /lib/buttons.css returns 200 OK');
    assert(buttonsCss.body.includes('.btn') && buttonsCss.body.includes('scale(1.03, 0.94)'), 'Buttons CSS contains button classes and squish transform');

    const editorialCss = await fetchUrl(`${baseUrl}/lib/editorial.css`);
    assert(editorialCss.statusCode === 200, 'GET /lib/editorial.css returns 200 OK');
    assert(editorialCss.body.includes('editorial-'), 'Editorial CSS contains editorial classes');

    const bentoCss = await fetchUrl(`${baseUrl}/lib/bento.css`);
    assert(bentoCss.statusCode === 200, 'GET /lib/bento.css returns 200 OK');
    assert(bentoCss.body.includes('bento-grid'), 'Bento CSS contains bento-grid classes');

    const pickerCss = await fetchUrl(`${baseUrl}/lib/picker.css`);
    assert(pickerCss.statusCode === 200, 'GET /lib/picker.css returns 200 OK');
    assert(pickerCss.body.includes('.proto-picker'), 'Picker CSS contains .proto-picker classes');

    const gesturesCss = await fetchUrl(`${baseUrl}/lib/gestures.css`);
    assert(gesturesCss.statusCode === 200, 'GET /lib/gestures.css returns 200 OK');
    assert(gesturesCss.body.includes('touch-action: pan-y'), 'Gestures CSS contains touch-action: pan-y');

    const segmentedCss = await fetchUrl(`${baseUrl}/lib/segmented.css`);
    assert(segmentedCss.statusCode === 200, 'GET /lib/segmented.css returns 200 OK');
    assert(segmentedCss.body.includes('.elastic-segmented-rail'), 'Segmented CSS contains .elastic-segmented-rail class');

    const springPhysicsMjs = await fetchUrl(`${baseUrl}/lib/spring-physics.mjs`);
    assert(springPhysicsMjs.statusCode === 200, 'GET /lib/spring-physics.mjs returns 200 OK');
    assert(springPhysicsMjs.body.includes('SPRING_PRESETS'), 'Spring physics module serves SPRING_PRESETS');


    // JSON API Endpoints
    const healthRes = await fetchUrl(`${baseUrl}/api/health`);
    assert(healthRes.statusCode === 200, 'GET /api/health returns 200 OK');
    const healthJson = JSON.parse(healthRes.body);
    assert(healthJson.status === 'ok', 'Health status is ok');

    const registryRes = await fetchUrl(`${baseUrl}/api/registry`);
    assert(registryRes.statusCode === 200, 'GET /api/registry returns 200 OK');
    const registryJson = JSON.parse(registryRes.body);
    assert(Array.isArray(registryJson.components), 'Registry endpoint returns components array');
    assert(registryJson.components.length > 0, 'Registry contains cataloged components');

    const fontsRes = await fetchUrl(`${baseUrl}/api/fonts`);
    assert(fontsRes.statusCode === 200, 'GET /api/fonts returns 200 OK');
    const fontsJson = JSON.parse(fontsRes.body);
    assert(Boolean(fontsJson.archetypes || fontsJson.fonts), 'Fonts endpoint returns archetypes or fonts catalog');

    // v3.0 API Endpoints: Prototypes, Tokens, Gestures
    const protoRes = await fetchUrl(`${baseUrl}/api/prototypes`);
    assert(protoRes.statusCode === 200, 'GET /api/prototypes returns 200 OK');
    const protoJson = JSON.parse(protoRes.body);
    assert(protoJson.status === 'ok' && Array.isArray(protoJson.variants), 'Prototypes endpoint returns variants array');
    assert(protoJson.variants.includes('Persuade'), 'Prototypes include Persuade direction');

    const tokensRes = await fetchUrl(`${baseUrl}/api/tokens?hue=240`);
    assert(tokensRes.statusCode === 200, 'GET /api/tokens returns 200 OK');
    const tokensJson = JSON.parse(tokensRes.body);
    assert(tokensJson.dictionary && tokensJson.dictionary.color, 'Tokens endpoint returns dictionary with color');

    const tokensCssRes = await fetchUrl(`${baseUrl}/api/tokens?format=css&hue=220`);
    assert(tokensCssRes.statusCode === 200, 'GET /api/tokens?format=css returns 200 OK');
    assert(tokensCssRes.headers['content-type'].includes('text/css'), 'Tokens CSS endpoint returns text/css');
    assert(tokensCssRes.body.includes('--color-primary-500:'), 'Tokens CSS contains primary OKLCH variables');

    const tokensDtcgRes = await fetchUrl(`${baseUrl}/api/tokens?format=dtcg`);
    assert(tokensDtcgRes.statusCode === 200, 'GET /api/tokens?format=dtcg returns 200 OK');
    const dtcgJson = JSON.parse(tokensDtcgRes.body);
    assert(dtcgJson.color && dtcgJson.motion, 'Tokens DTCG endpoint returns color and motion tokens');

    const gesturesRes = await fetchUrl(`${baseUrl}/api/gestures`);
    assert(gesturesRes.statusCode === 200, 'GET /api/gestures returns 200 OK');
    const gesturesJson = JSON.parse(gesturesRes.body);
    assert(gesturesJson.status === 'ok' && gesturesJson.presets.default, 'Gestures endpoint returns spring presets');
    assert(gesturesJson.standards.minTouchTargetPx === 44, 'Gestures endpoint specifies 44px minimum touch target');

    // v4.0 API Endpoints: Segmented & Optical Alignment
    const segmentedRes = await fetchUrl(`${baseUrl}/api/segmented`);
    assert(segmentedRes.statusCode === 200, 'GET /api/segmented returns 200 OK');
    const segmentedJson = JSON.parse(segmentedRes.body);
    assert(segmentedJson.status === 'ok' && segmentedJson.poissonConstants, 'Segmented endpoint returns Poisson constants');
    assert(segmentedJson.poissonConstants.peakSquish === 0.82, 'Segmented endpoint returns peakSquish 0.82');
    assert(segmentedJson.poissonConstants.reboundScale === 1.04, 'Segmented endpoint returns reboundScale 1.04');

    const opticalRes = await fetchUrl(`${baseUrl}/api/optical-align?outer=14&padding=4`);
    assert(opticalRes.statusCode === 200, 'GET /api/optical-align returns 200 OK');
    const opticalJson = JSON.parse(opticalRes.body);
    assert(opticalJson.status === 'ok' && opticalJson.formula, 'Optical align endpoint returns formula');
    assert(opticalJson.geometry.innerRadius === 10, 'Optical align returns concentric inner radius 10');
    assert(opticalJson.opticalIconOffset && typeof opticalJson.opticalIconOffset.offsetPx === 'number', 'Optical align returns optical icon offset');


    // 404 Route
    const notFoundRes = await fetchUrl(`${baseUrl}/non-existent-route`);
    assert(notFoundRes.statusCode === 404, 'GET /non-existent-route returns 404');

  } finally {
    await new Promise((resolve) => server.close(resolve));
  }

  console.log(`\nResults: ${passedTests}/${totalTests} tests passed.\n`);
  if (passedTests !== totalTests) {
    process.exit(1);
  }
}

runTests().catch((err) => {
  console.error('Test suite failed:', err);
  process.exit(1);
});
