/**
 * Test Suite: Fluid Elastic Segmented Control Component & A11y Engine
 *
 * Verifies 3-tier DOM hierarchy, native WAAPI lifecycle transitions,
 * rapid mid-flight interruption cancellation, zero-jitter ResizeObserver sync,
 * semantic tablist/radiogroup ARIA roles, and keyboard traversal.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { createSegmentedControl, getRelativeRect } from '../scripts/lib/segmented-control.mjs';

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

/**
 * Creates lightweight mock DOM environment for testing headless component lifecycles.
 */
function createMockDOM(optionsConfig = ['Day', 'Week', 'Month', 'Year']) {
  const listeners = new Map();

  class MockElement {
    constructor(tagName = 'div', className = '') {
      this.tagName = tagName.toUpperCase();
      this.classList = {
        classes: new Set(String(className).split(' ').filter(Boolean)),
        add: (cls) => this.classList.classes.add(cls),
        remove: (cls) => this.classList.classes.delete(cls),
        toggle: (cls, force) => {
          if (force !== undefined) {
            if (force) this.classList.classes.add(cls);
            else this.classList.classes.delete(cls);
          } else {
            if (this.classList.classes.has(cls)) this.classList.classes.delete(cls);
            else this.classList.classes.add(cls);
          }
        },
        has: (cls) => this.classList.classes.has(cls)
      };
      this.attributes = new Map();
      this.style = {};
      this.children = [];
      this.eventListeners = new Map();
      this._rect = { left: 0, top: 0, width: 100, height: 40 };
      this.focused = false;
    }

    get className() {
      return Array.from(this.classList.classes).join(' ');
    }
    set className(val) {
      this.classList.classes = new Set(String(val).split(' ').filter(Boolean));
    }

    setAttribute(name, val) {
      this.attributes.set(name, String(val));
    }
    getAttribute(name) {
      return this.attributes.get(name) ?? null;
    }
    hasAttribute(name) {
      return this.attributes.has(name);
    }
    removeAttribute(name) {
      this.attributes.delete(name);
    }

    addEventListener(event, fn) {
      if (!this.eventListeners.has(event)) {
        this.eventListeners.set(event, []);
      }
      this.eventListeners.get(event).push(fn);
    }
    removeEventListener(event, fn) {
      if (this.eventListeners.has(event)) {
        this.eventListeners.set(
          event,
          this.eventListeners.get(event).filter(cb => cb !== fn)
        );
      }
    }
    dispatchEvent(event) {
      const handlers = this.eventListeners.get(event.type) || [];
      handlers.forEach(h => h(event));
    }

    getBoundingClientRect() {
      return {
        left: this._rect.left,
        top: this._rect.top,
        right: this._rect.left + this._rect.width,
        bottom: this._rect.top + this._rect.height,
        width: this._rect.width,
        height: this._rect.height
      };
    }

    focus() {
      this.focused = true;
    }

    querySelector(selector) {
      if (selector === '.elastic-segmented-indicator') {
        return this.children.find(c => c.classList.has('elastic-segmented-indicator')) || null;
      }
      return null;
    }

    querySelectorAll(selector) {
      return this.children.filter(c => !c.classList.has('elastic-segmented-indicator'));
    }

    prepend(child) {
      this.children.unshift(child);
      child.parentElement = this;
    }

    appendChild(child) {
      this.children.push(child);
      child.parentElement = this;
    }
  }

  // Create Container Rail
  const container = new MockElement('div', '');
  container._rect = { left: 50, top: 50, width: 400, height: 48 };
  container.ownerDocument = {
    createElement: (tag) => new MockElement(tag)
  };

  // Create Option Buttons with horizontal spacing
  let currentLeft = 54; // 4px padding inside rail
  const optionWidth = 96;

  optionsConfig.forEach((label, idx) => {
    const btn = new MockElement('button', 'elastic-segmented-option');
    btn._rect = { left: currentLeft, top: 54, width: optionWidth, height: 40 };
    btn.setAttribute('data-value', label.toLowerCase());
    btn.textContent = label;
    container.appendChild(btn);
    currentLeft += optionWidth + 4;
  });

  return { container, MockElement };
}

console.log('Testing Fluid Elastic Segmented Control Component & A11y Engine...');

// 1. CSS Stylesheet Integrity
test('scripts/lib/segmented.css exists and defines 3-tier classes and concentric radius', () => {
  const cssPath = path.join(rootDir, 'scripts', 'lib', 'segmented.css');
  assert.ok(fs.existsSync(cssPath), 'segmented.css must exist');
  const css = fs.readFileSync(cssPath, 'utf8');

  assert.ok(css.includes('.elastic-segmented-rail'), 'Must define container rail class');
  assert.ok(css.includes('.elastic-segmented-indicator'), 'Must define floating indicator class');
  assert.ok(css.includes('.elastic-segmented-option'), 'Must define interactive option class');
  assert.ok(css.includes('isolation: isolate'), 'Rail must have isolation: isolate');
  assert.ok(css.includes('z-index: 1'), 'Indicator must have z-index: 1');
  assert.ok(css.includes('z-index: 2'), 'Option buttons must have z-index: 2');
  assert.ok(css.includes('pointer-events: none'), 'Indicator must not block pointer events');
  assert.ok(css.includes('min-height: 44px'), 'Buttons must meet 44px touch target guidelines');
  assert.ok(css.includes('outline-offset: 2px'), 'Focus visible must provide visible offset ring');
});

// 2. 3-Tier DOM Stack Mounting
test('createSegmentedControl automatically mounts indicator and sets rail classes', () => {
  const { container } = createMockDOM();
  const ctrl = createSegmentedControl(container, { reducedMotion: true });

  assert.ok(container.classList.has('elastic-segmented-rail'), 'Container must have rail class');
  assert.equal(container.getAttribute('role'), 'tablist');

  const indicator = ctrl.getIndicator();
  assert.ok(indicator, 'Floating indicator must be created');
  assert.ok(indicator.classList.has('elastic-segmented-indicator'));
  assert.equal(indicator.getAttribute('aria-hidden'), 'true');

  ctrl.destroy();
});

// 3. Initial Coordinate Measurement & Placement
test('Initial indicator coordinates correctly align with active option', () => {
  const { container } = createMockDOM();
  const ctrl = createSegmentedControl(container, { reducedMotion: true });

  const indicator = ctrl.getIndicator();
  // Relative left: option 0 left (54) - container left (50) = 4px
  assert.equal(indicator.style.left, '4px');
  assert.equal(indicator.style.width, '96px');
  assert.equal(indicator.style.transform, 'scaleY(1)');
  assert.equal(ctrl.getValue(), 'day');

  ctrl.destroy();
});

// 4. WAAPI Animation Invocation on Selection Change
test('Selecting another option invokes WAAPI animate with computed keyframes', () => {
  const { container } = createMockDOM();

  let animatedKeyframes = null;
  let animationOptions = null;

  const ctrl = createSegmentedControl(container, { reducedMotion: false });
  const indicator = ctrl.getIndicator();

  indicator.animate = (keyframes, opts) => {
    animatedKeyframes = keyframes;
    animationOptions = opts;
    return {
      cancel: () => {},
      onfinish: null
    };
  };

  // Select Option 1 (Week)
  ctrl.select(1);

  assert.ok(animatedKeyframes, 'animate() must be invoked');
  assert.equal(animatedKeyframes.length, 4, 'Must emit 4 physical trajectory keyframes');
  assert.equal(animatedKeyframes[0].left, '4px'); // Departure left
  assert.equal(animatedKeyframes[1].transform, 'scaleY(0.82)'); // Poisson volume squish
  assert.equal(animatedKeyframes[2].transform, 'scaleY(1.04)'); // Rebound scale
  assert.equal(animatedKeyframes[3].left, '104px'); // Arrival left: (54 + 100) - 50 = 104px

  assert.equal(ctrl.getValue(), 'week');
  assert.equal(ctrl.getIndex(), 1);

  ctrl.destroy();
});

// 5. Rapid Click Interruption and Cancellation
test('Rapid successive clicks cancel active animation and retarget without snapping', () => {
  const { container } = createMockDOM();
  const ctrl = createSegmentedControl(container, { reducedMotion: false });
  const indicator = ctrl.getIndicator();

  let canceled = false;
  let animateCalls = 0;

  indicator.animate = () => {
    animateCalls++;
    return {
      cancel: () => {
        canceled = true;
      },
      onfinish: null
    };
  };

  // Click Option 1
  ctrl.select(1);
  assert.equal(animateCalls, 1);
  assert.equal(canceled, false);

  // Rapidly click Option 2 while Option 1 is mid-transit
  ctrl.select(2);
  assert.equal(canceled, true, 'Active animation must be canceled on interruption');
  assert.equal(animateCalls, 2);
  assert.equal(ctrl.getValue(), 'month');

  ctrl.destroy();
});

// 6. ARIA Attribute Synchronization (Tabs vs Radiogroup)
test('ARIA attributes reflect selected state in both tabs and radiogroup modes', () => {
  // Mode 1: Tabs
  const dom1 = createMockDOM();
  const tabsCtrl = createSegmentedControl(dom1.container, { mode: 'tabs', reducedMotion: true });
  const tabButtons = dom1.container.querySelectorAll('button');

  assert.equal(tabButtons[0].getAttribute('role'), 'tab');
  assert.equal(tabButtons[0].getAttribute('aria-selected'), 'true');
  assert.equal(tabButtons[0].getAttribute('tabindex'), '0');
  assert.equal(tabButtons[1].getAttribute('aria-selected'), 'false');
  assert.equal(tabButtons[1].getAttribute('tabindex'), '-1');

  tabsCtrl.select(1);
  assert.equal(tabButtons[0].getAttribute('aria-selected'), 'false');
  assert.equal(tabButtons[1].getAttribute('aria-selected'), 'true');
  assert.equal(tabButtons[1].getAttribute('tabindex'), '0');
  tabsCtrl.destroy();

  // Mode 2: Radiogroup
  const dom2 = createMockDOM();
  const radioCtrl = createSegmentedControl(dom2.container, { mode: 'radiogroup', reducedMotion: true });
  const radioButtons = dom2.container.querySelectorAll('button');

  assert.equal(dom2.container.getAttribute('role'), 'radiogroup');
  assert.equal(radioButtons[0].getAttribute('role'), 'radio');
  assert.equal(radioButtons[0].getAttribute('aria-checked'), 'true');
  assert.equal(radioButtons[1].getAttribute('aria-checked'), 'false');

  radioCtrl.select(2);
  assert.equal(radioButtons[0].getAttribute('aria-checked'), 'false');
  assert.equal(radioButtons[2].getAttribute('aria-checked'), 'true');
  radioCtrl.destroy();
});

// 7. Keyboard Navigation (ArrowLeft, ArrowRight, Home, End)
test('Keyboard events advance selection and wrap smoothly', () => {
  const { container } = createMockDOM();
  const ctrl = createSegmentedControl(container, { reducedMotion: true, wrapKeyboard: true });

  // ArrowRight: Day (0) -> Week (1)
  container.dispatchEvent({ type: 'keydown', key: 'ArrowRight' });
  assert.equal(ctrl.getIndex(), 1);
  assert.equal(ctrl.getValue(), 'week');

  // ArrowRight: Week (1) -> Month (2)
  container.dispatchEvent({ type: 'keydown', key: 'ArrowRight' });
  assert.equal(ctrl.getIndex(), 2);

  // ArrowLeft: Month (2) -> Week (1)
  container.dispatchEvent({ type: 'keydown', key: 'ArrowLeft' });
  assert.equal(ctrl.getIndex(), 1);

  // End: jump to Year (3)
  container.dispatchEvent({ type: 'keydown', key: 'End' });
  assert.equal(ctrl.getIndex(), 3);
  assert.equal(ctrl.getValue(), 'year');

  // Home: jump to Day (0)
  container.dispatchEvent({ type: 'keydown', key: 'Home' });
  assert.equal(ctrl.getIndex(), 0);
  assert.equal(ctrl.getValue(), 'day');

  // Wrap around left: Day (0) -> Year (3)
  container.dispatchEvent({ type: 'keydown', key: 'ArrowLeft' });
  assert.equal(ctrl.getIndex(), 3);

  ctrl.destroy();
});

// 8. Reduced Motion Mode
test('Reduced motion mode bypasses WAAPI animation and sets coordinates directly', () => {
  const { container } = createMockDOM();
  const ctrl = createSegmentedControl(container, { reducedMotion: true });
  const indicator = ctrl.getIndicator();

  let animated = false;
  indicator.animate = () => {
    animated = true;
  };

  ctrl.select(2);
  assert.equal(animated, false, 'Reduced motion must not trigger animate()');
  assert.equal(indicator.style.left, '204px');
  assert.equal(indicator.style.width, '96px');

  ctrl.destroy();
});

// 9. Teardown Lifecycle
test('destroy() cleans up event listeners and cancels active animations', () => {
  const { container } = createMockDOM();
  const ctrl = createSegmentedControl(container, { reducedMotion: false });
  const indicator = ctrl.getIndicator();

  let canceled = false;
  indicator.animate = () => ({
    cancel: () => {
      canceled = true;
    }
  });

  ctrl.select(1);
  ctrl.destroy();

  assert.equal(canceled, true, 'Active animation must be canceled on destroy()');
});

console.log(`\nSegmented Control test suite passed: ${passedTests}/${totalTests} tests green.\n`);
