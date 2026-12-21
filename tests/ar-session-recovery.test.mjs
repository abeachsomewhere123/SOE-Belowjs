// AR session recovery: when a hidden or stalled session is ended.
// Run with: node --test tests/ar-session-recovery.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { ARCore } from '../src/ar/core/ARCore.js';

function fakeSession() {
  return {
    visibilityState: 'visible',
    inputSources: [],
    ended: 0,
    async end() { this.ended += 1; }
  };
}

function makeCore(settings) {
  const core = new ARCore({ xr: {} }, null, null, {});
  core.updateARButtonState = () => {};
  if (settings) core.configureRecovery(settings);
  const session = fakeSession();
  core.activeSession = session;
  core.sessionVisibilityState = 'visible';
  return { core, session };
}

function hide(core, session) {
  session.visibilityState = 'hidden';
  core.handleSessionVisibilityChange(session);
}

function show(core, session) {
  session.visibilityState = 'visible';
  core.handleSessionVisibilityChange(session);
}

function cleanUp(core) {
  core.clearFailedResumeRecoveryTimer();
  core.clearLongHiddenRecoveryTimer();
  core.stopSessionFrameHeartbeat();
}

test('defaults: a hidden session is ended after 12 s', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1_000_000 });
  const { core, session } = makeCore();
  hide(core, session);
  t.mock.timers.tick(11999);
  assert.equal(session.ended, 0);
  t.mock.timers.tick(1);
  assert.equal(session.ended, 1);
  cleanUp(core);
});

test('hiddenSessionTimeoutMs: 0 keeps a hidden session', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1_000_000 });
  const { core, session } = makeCore({ hiddenSessionTimeoutMs: 0 });
  hide(core, session);
  t.mock.timers.tick(10 * 60 * 1000);
  assert.equal(session.ended, 0);
  assert.equal(core.longHiddenRecoveryTimer, null);
  cleanUp(core);
});

test('a longer hidden timeout survives a hand-over and resets on wake', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1_000_000 });
  const { core, session } = makeCore({ hiddenSessionTimeoutMs: 180000 });
  hide(core, session);
  t.mock.timers.tick(170000);
  show(core, session);          // the next person wears it for a while
  t.mock.timers.tick(60000);
  hide(core, session);
  t.mock.timers.tick(170000);
  assert.equal(session.ended, 0);
  t.mock.timers.tick(10000);
  assert.equal(session.ended, 1);
  cleanUp(core);
});

test('endFailedResume: false keeps a session that wakes briefly', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1_000_000 });
  const { core, session } = makeCore({ hiddenSessionTimeoutMs: 0, endFailedResume: false });
  hide(core, session);
  t.mock.timers.tick(5000);
  show(core, session);
  t.mock.timers.tick(500);
  hide(core, session);
  t.mock.timers.tick(5000);
  assert.equal(session.ended, 0);
  cleanUp(core);
});

test('defaults: a session that wakes briefly with no inputs is ended', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1_000_000 });
  const { core, session } = makeCore({ hiddenSessionTimeoutMs: 0 });
  hide(core, session);
  t.mock.timers.tick(5000);
  show(core, session);
  t.mock.timers.tick(500);
  hide(core, session);
  t.mock.timers.tick(600);
  assert.equal(session.ended, 1);
  cleanUp(core);
});

test('no frames while hidden is not a stall; a visible stall still ends', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'], now: 1_000_000 });
  const { core, session } = makeCore({ hiddenSessionTimeoutMs: 0 });
  session.requestAnimationFrame = () => 1;   // never calls back: no frames
  session.cancelAnimationFrame = () => {};
  core.startSessionFrameHeartbeat(session);
  hide(core, session);
  t.mock.timers.tick(60000);
  assert.equal(session.ended, 0);
  show(core, session);
  t.mock.timers.tick(11000);
  assert.equal(session.ended, 0);
  // Mock timers only run a timer set during a tick on a later tick.
  t.mock.timers.tick(2000);
  t.mock.timers.tick(1000);
  assert.equal(session.ended, 1);
  cleanUp(core);
});

test('options that are not numbers keep the defaults', () => {
  const { core } = makeCore({ hiddenSessionTimeoutMs: 'soon', frameStallTimeoutMs: -1 });
  assert.equal(core.longHiddenRecoveryMs, 12000);
  assert.equal(core.frameStallRecoveryMs, 12000);
  assert.equal(core.endFailedResumes, true);
});
