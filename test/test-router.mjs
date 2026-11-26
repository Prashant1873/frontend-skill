#!/usr/bin/env node
/**
 * Unit Test Suite: Natural Language Query Router & Consent Classifier (Router 2.0)
 * Validates:
 *  1. `reference/router.md` existence and required routing invariants
 *  2. `scripts/lib/query-router.mjs` surgical sub-playbook routing accuracy
 *  3. Explicit `frontend <subcommand>` syntax parsing across all 18 primary commands
 *  4. Domain cluster routing and prefix-free natural language triggers
 *  5. Interactive help command routing and `getSubskillCatalog()` API
 *  6. Green-field consent detection triggers
 *  7. Universal agent directives consistency (ROUTER-01, ROUTER-02)
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  classifyQuery,
  getSubskillCatalog,
  EXPLICIT_COMMAND_MAP,
} from '../scripts/lib/query-router.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

const ROUTER_PLAYBOOK = path.join(ROOT_DIR, 'reference', 'router.md');

let totalTests = 0;
let passedTests = 0;

function assert(condition, description) {
  totalTests++;
  if (condition) {
    passedTests++;
    console.log(`  ✓ ${description}`);
  } else {
    console.error(`  ✗ FAIL: ${description}`);
  }
}

console.log('Testing Natural Language Query Router & Consent Classifier (Router 2.0)...\n');

// 1. Playbook Validation
console.log('[Playbook Integrity]');
assert(fs.existsSync(ROUTER_PLAYBOOK), 'reference/router.md exists');
if (fs.existsSync(ROUTER_PLAYBOOK)) {
  const content = fs.readFileSync(ROUTER_PLAYBOOK, 'utf-8');
  assert(content.length > 500, 'reference/router.md is substantive (> 500 chars)');
  assert(content.includes('Surgical Routing'), 'Documents surgical routing principle');
  assert(content.includes('Green-Field Consent'), 'Documents green-field consent protocol');
  assert(content.includes('Primary Command Matrix'), 'Documents Primary Command Matrix');
  assert(content.includes('Domain Clusters'), 'Documents Domain Clusters');
}

// 2. Explicit Subcommand Invocation Syntax (`frontend <cmd>`)
console.log('\n[Explicit Subcommand Invocation Syntax]');
{
  const primaryCommands = [
    { cmd: 'frontend design hero', expectedIntent: 'design', expectedPlaybook: 'reference/new-work.md' },
    { cmd: 'frontend polish navbar', expectedIntent: 'polish', expectedPlaybook: 'reference/polish.md' },
    { cmd: 'frontend critique card', expectedIntent: 'critique', expectedPlaybook: 'reference/critique.md' },
    { cmd: 'frontend audit ./src', expectedIntent: 'audit', expectedPlaybook: 'reference/audit.md' },
    { cmd: 'frontend clarify empty-state', expectedIntent: 'clarify', expectedPlaybook: 'reference/clarify.md' },
    { cmd: 'frontend distill sidebar', expectedIntent: 'distill', expectedPlaybook: 'reference/distill.md' },
    { cmd: 'frontend bolder heading', expectedIntent: 'bolder', expectedPlaybook: 'reference/bolder.md' },
    { cmd: 'frontend quieter banner', expectedIntent: 'quieter', expectedPlaybook: 'reference/quieter.md' },
    { cmd: 'frontend harden form', expectedIntent: 'harden', expectedPlaybook: 'reference/harden.md' },
    { cmd: 'frontend engineer modal', expectedIntent: 'engineer', expectedPlaybook: 'reference/craft-floor.md' },
    { cmd: 'frontend apple drawer', expectedIntent: 'apple', expectedPlaybook: 'reference/animate.md' },
    { cmd: 'frontend ux checkout', expectedIntent: 'ux', expectedPlaybook: 'reference/craft-floor.md' },
    { cmd: 'frontend adapt layout', expectedIntent: 'adapt', expectedPlaybook: 'reference/adapt.md' },
    { cmd: 'frontend delight badge', expectedIntent: 'delight', expectedPlaybook: 'reference/delight.md' },
    { cmd: 'frontend visualize metrics', expectedIntent: 'visualize', expectedPlaybook: 'reference/visualize.md' },
    { cmd: 'frontend tokens ./src', expectedIntent: 'tokens', expectedPlaybook: 'reference/craft-floor.md' },
    { cmd: 'frontend prototype pricing', expectedIntent: 'prototype', expectedPlaybook: 'PICKER.md' },
    { cmd: 'frontend doctor', expectedIntent: 'doctor', expectedPlaybook: 'reference/doctor.md' },
    { cmd: 'frontend report ./src', expectedIntent: 'report', expectedPlaybook: 'reference/report.md' },
  ];

  for (const item of primaryCommands) {
    const res = classifyQuery(item.cmd);
    assert(
      res.isExplicit && res.intent === item.expectedIntent && res.playbook === item.expectedPlaybook,
      `Explicit "${item.cmd}" -> intent: ${item.expectedIntent}, playbook: ${item.expectedPlaybook}`
    );
  }

  // Help command
  const helpCmd = classifyQuery('frontend help');
  assert(helpCmd.isExplicit && helpCmd.intent === 'help' && helpCmd.playbook === 'reference/router.md', 'Explicit "frontend help" routes to reference/router.md');
}

// 3. Surgical Sub-Playbook Intent Routing (Prefix-Free Natural Language)
console.log('\n[Surgical Sub-Playbook Intent Routing (Prefix-Free)]');
{
  const btn = classifyQuery('Can you fix the buttons in my navbar to squish on click?');
  assert(btn.intent === 'buttons' && btn.playbook === 'reference/buttons.md', 'Routes button queries to reference/buttons.md');
  assert(!btn.requiresConsent, 'Button queries do not require green-field consent');

  const edit = classifyQuery('Remove the generic pill badge above the hero headline');
  assert(edit.intent === 'editorial' && edit.playbook === 'reference/editorial.md', 'Routes editorial/pill queries to reference/editorial.md');

  const bento = classifyQuery('Convert this boring 3-card layout into a bento grid');
  assert(bento.intent === 'bento' && bento.playbook === 'reference/bento.md', 'Routes bento/grid queries to reference/bento.md');

  const col = classifyQuery('Adjust color contrast to pass WCAG in dark mode');
  assert(col.intent === 'colors' && col.playbook === 'reference/colorize.md', 'Routes color/contrast queries to reference/colorize.md');

  const type = classifyQuery('Help me choose a better font pairing and typeset this page');
  assert(type.intent === 'typography' && type.playbook === 'reference/typeset.md', 'Routes typography queries to reference/typeset.md');

  const mot = classifyQuery('Add smooth spring animations to modal transitions');
  assert(mot.intent === 'motion' && mot.playbook === 'reference/animate.md', 'Routes motion/animation queries to reference/animate.md');

  const seg = classifyQuery('Build elastic tabs with fluid spring transitions and viscoelastic kinetics');
  assert(seg.intent === 'motion' && seg.playbook === 'reference/animate.md', 'Routes segmented/elastic tabs to reference/animate.md');

  const align = classifyQuery('Fix optical icon centering and concentric border radius on button group');
  assert(align.intent === 'buttons' && align.playbook === 'reference/buttons.md', 'Routes optical centering and concentric radii to reference/buttons.md');

  const dist = classifyQuery('Simplify this dashboard and strip unnecessary card borders');
  assert(dist.intent === 'distill' && dist.playbook === 'reference/distill.md', 'Routes distill/simplify queries to reference/distill.md');

  const adapt = classifyQuery('Make this card container responsive across small screens and breakpoints');
  assert(adapt.intent === 'adapt' && adapt.playbook === 'reference/adapt.md', 'Routes responsive queries to reference/adapt.md');

  const delight = classifyQuery('Add micro-interactions and celebration confetti on checkout success');
  assert(delight.intent === 'delight' && delight.playbook === 'reference/delight.md', 'Routes celebration/delight queries to reference/delight.md');

  const viz = classifyQuery('Create a data visualization dashboard with sparklines and metric charts');
  assert(viz.intent === 'visualize' && viz.playbook === 'reference/visualize.md', 'Routes data visualization queries to reference/visualize.md');

  const harden = classifyQuery('Harden this input against edge cases, long strings, and keyboard traps');
  assert(harden.intent === 'harden' && harden.playbook === 'reference/harden.md', 'Routes hardening queries to reference/harden.md');

  const clarify = classifyQuery('Sharpen UX copy and empty state error messages for clarity');
  assert(clarify.intent === 'clarify' && clarify.playbook === 'reference/clarify.md', 'Routes UX copy queries to reference/clarify.md');

  const bold = classifyQuery('Give this landing page more visual punch and make it bolder');
  assert(bold.intent === 'bolder' && bold.playbook === 'reference/bolder.md', 'Routes bolder queries to reference/bolder.md');

  const quiet = classifyQuery('Tone down the neon background and make the theme quieter');
  assert(quiet.intent === 'quieter' && quiet.playbook === 'reference/quieter.md', 'Routes quieter queries to reference/quieter.md');

  const doc = classifyQuery('Document tokens and generate design.md style guide');
  assert(doc.intent === 'document' && doc.playbook === 'reference/document.md', 'Routes documentation queries to reference/document.md');

  const ios = classifyQuery('Tune this navigation bar for iOS safe area and Apple HIG');
  assert(ios.intent === 'ios' && ios.playbook === 'reference/ios.md', 'Routes iOS platform queries to reference/ios.md');

  const android = classifyQuery('Apply Material You system bars and Android design guidelines');
  assert(android.intent === 'android' && android.playbook === 'reference/android.md', 'Routes Android platform queries to reference/android.md');

  const shape = classifyQuery('Apply geometric masks and tailored container silhouette shapes');
  assert(shape.intent === 'shape' && shape.playbook === 'reference/shape.md', 'Routes shape queries to reference/shape.md');

  const help = classifyQuery('What commands are available in frontend skill?');
  assert(help.intent === 'help' && help.playbook === 'reference/router.md', 'Routes general help/command queries to reference/router.md');

  const repUser = classifyQuery('run all tests possible that are there on this skill and then generate a report based on that, including all audits and critiques and antipatterns');
  assert(repUser.intent === 'report' && repUser.playbook === 'reference/report.md', 'Routes conversational full test & audit report query to reference/report.md');

  const repGen = classifyQuery('Generate comprehensive test report with audits and antipatterns');
  assert(repGen.intent === 'report' && repGen.playbook === 'reference/report.md', 'Routes test report queries to reference/report.md');
}

// 4. Subskill Catalog Discovery API
console.log('\n[Subskill Catalog API]');
{
  const catalog = getSubskillCatalog();
  assert(Array.isArray(catalog.primary) && catalog.primary.length === 18, 'Catalog defines exactly 18 primary commands');
  assert(typeof catalog.clusters === 'object' && Object.keys(catalog.clusters).length >= 4, 'Catalog defines at least 4 domain clusters');
  assert(catalog.clusters['Aesthetic & Editorial'].includes('bento'), 'Aesthetic cluster includes bento');
  assert(catalog.clusters['Platform & Adaptation'].includes('ios'), 'Platform cluster includes ios');
  assert(catalog.clusters['System & Tooling'].includes('report'), 'System cluster includes report');
}

// 5. Green-Field Full-Craft Auto-Activation Detection
console.log('\n[Green-Field Full-Craft Auto-Activation Detection]');
{
  const gf1 = classifyQuery('Build a modern CRM dashboard app from scratch');
  assert(gf1.isGreenField && gf1.autoEngageFullCraft && gf1.playbook === 'reference/new-work.md', 'Routes "from scratch" queries directly to full craft reference/new-work.md');

  const gf2 = classifyQuery('Create an app for tracking workouts');
  assert(gf2.isGreenField && gf2.autoEngageFullCraft && gf2.playbook === 'reference/new-work.md', 'Routes "create an app" queries directly to full craft reference/new-work.md');

  const gf3 = classifyQuery('Scaffold a new e-commerce storefront');
  assert(gf3.isGreenField && gf3.autoEngageFullCraft && gf3.playbook === 'reference/new-work.md', 'Routes "scaffold" queries directly to full craft reference/new-work.md');

  const gf4 = classifyQuery('Make a new platform for analytics');
  assert(gf4.isGreenField && gf4.autoEngageFullCraft && gf4.playbook === 'reference/new-work.md', 'Routes "new platform" queries directly to full craft reference/new-work.md');
}

// 6. General Fallback
console.log('\n[General Fallback]');
{
  const gen = classifyQuery('Inspect this website and general layout');
  assert(gen.intent === 'general' && gen.playbook === 'SKILL.md', 'Falls back to general SKILL.md for broad prompts');
}

// 7. Universal Agent Directives Consistency (ROUTER-01, ROUTER-02)
console.log('\n[Universal Agent Directives Verification]');
{
  const agentsMd = fs.readFileSync(path.join(ROOT_DIR, 'AGENTS.md'), 'utf-8');
  assert(agentsMd.includes('Surgical Intent Sub-Skill Routing'), 'AGENTS.md mandates surgical routing (ROUTER-01)');
  assert(agentsMd.includes('Green-Field Full-Craft Auto-Activation'), 'AGENTS.md mandates green-field auto-activation (ROUTER-02)');

  const claudeMd = fs.readFileSync(path.join(ROOT_DIR, 'CLAUDE.md'), 'utf-8');
  assert(claudeMd.includes('reference/router.md'), 'CLAUDE.md references surgical router (ROUTER-01)');
  assert(claudeMd.includes('engage the full Human-Craft UI Engine'), 'CLAUDE.md requires green-field auto-activation (ROUTER-02)');

  const cursorRules = fs.readFileSync(path.join(ROOT_DIR, '.cursorrules'), 'utf-8');
  assert(cursorRules.includes('reference/router.md'), '.cursorrules references surgical router (ROUTER-01)');
  assert(cursorRules.includes('engage the full Human-Craft UI Engine'), '.cursorrules requires green-field auto-activation (ROUTER-02)');

  const skillMd = fs.readFileSync(path.join(ROOT_DIR, 'SKILL.md'), 'utf-8');
  assert(skillMd.includes('ROUTER-01'), 'SKILL.md documents ROUTER-01');
  assert(skillMd.includes('ROUTER-02'), 'SKILL.md documents ROUTER-02');
}

console.log(`\nResults: ${passedTests}/${totalTests} tests passed.`);
process.exit(passedTests === totalTests ? 0 : 1);
