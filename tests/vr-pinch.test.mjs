// Look-and-pinch movement. Run with: node --test tests/vr-pinch.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { VRPinch } from '../src/vr/input/VRPinch.js';

const DT = 1 / 90;

function setup(settings) {
  const session = new EventTarget();
  session.visibilityState = 'visible';
  const fire = (type, props) => session.dispatchEvent(Object.assign(new Event(type), props));
  const scene = new THREE.Scene();
  const dolly = new THREE.Group(); scene.add(dolly);
  const camera = new THREE.PerspectiveCamera(); dolly.add(camera);
  const head = new THREE.PerspectiveCamera(); head.position.set(0.4, 1.6, 0.3);
  let current = session;
  const renderer = { xr: {
    getSession: () => current,
    getReferenceSpace: () => ({}),
    getFrame: () => ({ getPose: (s) => (s.at ? { transform: { position: s.at } } : null) }),
    getCamera: () => head
  } };
  const pinch = new VRPinch(renderer, camera, settings);
  const t = { now: 10 };
  pinch._now = () => t.now;
  const run = (seconds) => { for (let i = 0; i < Math.round(seconds / DT); i++) { t.now += DT; pinch.update(DT); } };
  const hand = (handedness, x, y, z, targetRayMode = 'transient-pointer') =>
    ({ handedness, targetRayMode, gripSpace: { at: { x, y, z } } });
  const down = (s) => fire('selectstart', { inputSource: s });
  const up = (s) => { fire('selectend', { inputSource: s }); fire('inputsourceschange', { added: [], removed: [s] }); };
  const taps = [], doubles = [];
  pinch.onTap = (p) => taps.push(p.hand);
  pinch.onDoubleTap = (p) => doubles.push(p.hand);
  run(DT);
  return { session, dolly, head, pinch, run, hand, down, up, taps, doubles, end: () => { current = null; } };
}
const headInScene = ({ dolly, head }) => head.position.clone().applyQuaternion(dolly.quaternion).add(dolly.position);

test('a held pinch swims the way the hand moves, up to top speed', () => {
  for (const [axis, sign] of [['x', 1], ['x', -1], ['y', 1], ['y', -1], ['z', 1], ['z', -1]]) {
    const s = setup({ maxSpeed: 3 });
    const h = s.hand('right', 0.2, 1.1, -0.3);
    s.down(h); s.run(0.1);
    assert.equal(s.dolly.position.length(), 0, 'still hand does nothing');
    h.gripSpace.at[axis] += sign * 0.18;
    s.run(2);
    assert.ok(Math.abs(s.pinch.velocity[axis] - sign * 3) < 0.01, `${axis} ${s.pinch.velocity[axis]}`);
    for (const other of ['x', 'y', 'z']) {
      if (other !== axis) assert.ok(Math.abs(s.dolly.position[other]) < 1e-9);
    }
    s.up(h); s.run(1.5);
    assert.equal(s.pinch.velocity.length(), 0, 'glides to a stop');
  }
});

test('the direction follows the dolly when you have turned', () => {
  const s = setup();
  s.dolly.rotation.y = Math.PI / 2;   // facing -x
  const h = s.hand('right', 0, 1, -0.3);
  s.down(h); s.run(DT); h.gripSpace.at.z -= 0.18; s.run(1);
  assert.ok(s.dolly.position.x < -1);
  assert.ok(Math.abs(s.dolly.position.z) < 1e-6);
});

test('a hand past full reach slows as soon as it eases back', () => {
  const s = setup();
  const h = s.hand('right', 0, 1, 0);
  s.down(h); s.run(DT); h.gripSpace.at.z = -0.6; s.run(1);
  h.gripSpace.at.z = -0.5; s.run(1);
  assert.ok(s.pinch.velocity.length() < 1, `speed ${s.pinch.velocity.length()}`);
});

test('two hands turn you about your head, against the hands', () => {
  const s = setup({ turnGain: 1 });
  s.dolly.position.set(5, 2, -3); s.dolly.rotation.y = 0.3;
  const before = headInScene(s);
  const l = s.hand('left', -0.2, 1, -0.4), r = s.hand('right', 0.2, 1, -0.4);
  s.down(l); s.down(r); s.run(0.1);
  const steps = 60, angle = Math.PI / 4;   // anticlockwise from above
  for (let i = 1; i <= steps; i++) {
    const a = angle * i / steps;
    r.gripSpace.at = { x: 0.2 * Math.cos(a), y: 1, z: -0.4 - 0.2 * Math.sin(a) };
    l.gripSpace.at = { x: -0.2 * Math.cos(a), y: 1, z: -0.4 + 0.2 * Math.sin(a) };
    s.run(DT);
  }
  assert.ok(Math.abs(s.dolly.rotation.y - (0.3 - angle)) < 1e-6, `yaw ${s.dolly.rotation.y}`);
  assert.ok(headInScene(s).distanceTo(before) < 1e-6, 'head stays put');
  // Letting go with one hand must not send you off.
  s.up(l); s.run(0.5);
  assert.ok(headInScene(s).distanceTo(before) < 1e-6);
  assert.deepEqual(s.taps, []);
});

test('quick pinches: one is a tap, two are a double tap, three are not two doubles', () => {
  const s = setup();
  const tap = () => { const h = s.hand('right', 0, 1, 0); s.down(h); s.run(0.1); s.up(h); s.run(0.15); };
  tap(); assert.deepEqual([s.taps.length, s.doubles.length], [1, 0]);
  tap(); assert.deepEqual([s.taps.length, s.doubles.length], [2, 1]);
  tap(); assert.deepEqual([s.taps.length, s.doubles.length], [3, 1]);
  s.run(1);
  tap(); assert.equal(s.doubles.length, 1, 'too slow to be a double');
  assert.equal(s.dolly.position.length(), 0);
});

test('a long hold, a drag and a cancelled pinch are not taps', () => {
  const s = setup();
  const a = s.hand('left', 0, 1, 0); s.down(a); s.run(0.6); s.up(a);
  const b = s.hand('left', 0, 1, 0); s.down(b); s.run(0.05); b.gripSpace.at.x = 0.1; s.run(0.05); s.up(b);
  const c = s.hand('left', 0, 1, 0); s.down(c); s.run(0.05);
  s.session.dispatchEvent(Object.assign(new Event('inputsourceschange'), { added: [], removed: [c] }));
  assert.deepEqual(s.taps, []);
  assert.equal(s.pinch.getState().pinches.length, 0);
});

test('controllers and tracked hands are ignored', () => {
  const s = setup();
  const h = s.hand('right', 0, 1, 0, 'tracked-pointer');
  s.down(h); s.run(DT); h.gripSpace.at.z = -0.3;
  s.run(0.5);
  assert.equal(s.pinch.update(DT), false);
  assert.equal(s.dolly.position.length(), 0);
});

test('losing sight of the hand stops you, and it coming back elsewhere does not lurch', () => {
  const s = setup();
  const h = s.hand('right', 0, 1, 0);
  s.down(h); s.run(DT); h.gripSpace.at.z = -0.18; s.run(1);
  h.gripSpace.at = null; s.run(2);
  const stopped = s.dolly.position.clone();
  h.gripSpace.at = { x: 0.5, y: 1.5, z: 0.5 }; s.run(0.5);
  assert.ok(s.dolly.position.distanceTo(stopped) < 0.01);
});

test('pausing or ending the session drops held pinches', () => {
  const s = setup();
  const h = s.hand('right', 0, 1, 0);
  s.down(h); s.run(DT); h.gripSpace.at.z = -0.18; s.run(1);
  s.session.visibilityState = 'hidden';
  assert.equal(s.pinch.update(DT), false);
  s.session.visibilityState = 'visible';
  const at = s.dolly.position.clone();
  s.run(0.5);
  assert.ok(s.dolly.position.equals(at));
  s.end(); assert.equal(s.pinch.update(DT), false);
  assert.equal(s.pinch.session, null);
});
