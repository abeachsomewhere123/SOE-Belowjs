// Bare-hand movement with tracked hands. Run with: node --test tests/vr-hands.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { VRManager } from '../src/core/VRManager.js';
import { VRControllers } from '../src/vr/core/VRControllers.js';
import { VRLocomotion } from '../src/vr/locomotion/VRLocomotion.js';
import { VRPinch } from '../src/vr/input/VRPinch.js';

const DT = 1 / 90;

// A VRManager without the page around it, set up before the session starts,
// as on a real page. Joints are bare XRJointSpaces: their positions only come
// from frame.getJointPose().
function setup({ pinchMovement = false } = {}) {
  let session = null;
  const joints = new Map();   // joint space -> position
  const dolly = new THREE.Group();
  const camera = new THREE.PerspectiveCamera(); dolly.add(camera);
  const renderer = { xr: {
    getSession: () => session,
    getReferenceSpace: () => ({}),
    getCamera: () => new THREE.PerspectiveCamera(),
    getFrame: () => ({
      getPose: (s) => (s.at ? { transform: { position: s.at } } : null),
      getJointPose: (j) => {
        const p = joints.get(j);
        return p ? { radius: 0.008, transform: { position: p, matrix: new THREE.Matrix4().makeTranslation(p.x, p.y, p.z).elements } } : null;
      }
    })
  } };
  const m = Object.create(VRManager.prototype);
  Object.assign(m, {
    renderer, camera, vrCore: { getVRStatus: () => ({}) }, vrAudio: null,
    vrControllers: new VRControllers(renderer, camera),
    vrLocomotion: new VRLocomotion(camera, renderer), vrTeleport: {},
    vrPinch: pinchMovement ? new VRPinch(renderer, camera) : null,
    _pinchWasMoving: false,
    _saveCameraState() {}, _restoreCameraState() {}, ensureComfortSettingsApplied() {}
  });
  m.vrControllers.initHands();          // what init() does on page load
  m.setupModuleConnections();
  const events = [];
  m.onMovementStart = () => events.push('start');
  m.onMovementStop = () => events.push('stop');

  const fire = (type, props) => session.dispatchEvent(Object.assign(new Event(type), props));
  const hand = (handedness) => {
    const names = ['wrist', 'thumb-tip', 'index-finger-tip', 'middle-finger-tip', 'ring-finger-tip', 'pinky-finger-tip'];
    const source = { handedness, targetRayMode: 'tracked-pointer', profiles: ['generic-hand'], hand: new Map(names.map((n) => [n, { name: n }])) };
    // Hand pointing along -z, 17 cm long, thumb this far from the index tip.
    source.pose = (gap, dir = { x: 0, y: 0, z: -1 }) => {
      const tip = { x: dir.x * 0.17, y: 1 + dir.y * 0.17, z: dir.z * 0.17 };
      for (const [n, j] of source.hand) joints.set(j, n === 'wrist' ? { x: 0, y: 1, z: 0 } : { ...tip });
      joints.set(source.hand.get('thumb-tip'), { ...tip, y: tip.y - gap });
    };
    source.lose = () => { for (const j of source.hand.values()) joints.delete(j); };
    source.pose(0.08);
    return source;
  };
  return {
    m, dolly, events, fire, hand,
    start: async (...sources) => {
      session = Object.assign(new EventTarget(), { visibilityState: 'visible', inputSources: sources });
      await m.vrCore.onSessionStart();
    },
    end: () => { session = null; m.vrCore.onSessionEnd(); },
    setSources: (added, removed) => {
      session.inputSources = session.inputSources.filter((s) => !removed.includes(s)).concat(added);
      fire('inputsourceschange', { added, removed });
    },
    get session() { return session; },
    run: (seconds) => { for (let i = 0; i < Math.round(seconds / DT); i++) m.update(DT); }
  };
}
const near = (v, x, y, z, e = 0.03) => assert.ok(v.distanceTo(new THREE.Vector3(x, y, z)) < e, `at ${v.toArray().map((n) => n.toFixed(3))}, wanted ${[x, y, z]}`);

test('pinching swims the way the hand points, and letting go stops', async () => {
  const s = setup(), right = s.hand('right');
  await s.start(right);
  s.run(0.5); near(s.dolly.position, 0, 0, 0);
  right.pose(0.01); s.run(1); near(s.dolly.position, 0, 0, -2);
  right.pose(0.01, { x: 0, y: 1, z: 0 }); s.run(0.5); near(s.dolly.position, 0, 1, -2);
  right.pose(0.08); s.run(0.5); near(s.dolly.position, 0, 1, -2);
  assert.deepEqual(s.events, ['start', 'stop']);
});

test('hands that turn up after the session starts work too', async () => {
  const s = setup(), left = s.hand('left');
  await s.start();
  s.run(0.1); s.setSources([left], []);
  left.pose(0.01); s.run(1); near(s.dolly.position, 0, 0, -2);
});

test('the direction follows the way you have turned', async () => {
  const s = setup(), right = s.hand('right');
  await s.start(right);
  s.dolly.rotation.y = Math.PI / 2;   // facing -x
  right.pose(0.01); s.run(1); near(s.dolly.position, -2, 0, 0);
});

test('losing sight of a pinching hand stops you', async () => {
  const s = setup(), right = s.hand('right'), left = s.hand('left');
  await s.start(left, right);
  right.pose(0.01); s.run(0.5); right.lose();
  s.run(0.5); near(s.dolly.position, 0, 0, -1);
  right.pose(0.01); s.run(0.5); s.setSources([], [right]);   // dropped, the other hand stays
  s.run(0.5); near(s.dolly.position, 0, 0, -2);
  assert.deepEqual(s.events, ['start', 'stop', 'start', 'stop']);
});

test('losing both hands, or pausing, ends the movement once', async () => {
  const s = setup(), right = s.hand('right');
  await s.start(right);
  right.pose(0.01); s.run(0.2); s.setSources([], [right]); s.run(0.2);
  assert.deepEqual(s.events, ['start', 'stop']);
  s.setSources([right], []); s.run(0.2);
  s.session.visibilityState = 'hidden'; s.run(0.2);
  assert.deepEqual(s.events, ['start', 'stop', 'start', 'stop']);
  assert.equal(s.m.vrLocomotion.getMovementState().isMoving, false);
});

test('a second session starts clean', async () => {
  const s = setup(), right = s.hand('right');
  await s.start(right);
  right.pose(0.01); s.run(0.1); s.end();
  assert.equal(s.m.vrControllers.handsActive, false);
  s.dolly.position.set(0, 0, 0); right.pose(0.08);
  await s.start(right); s.run(0.3); near(s.dolly.position, 0, 0, 0);
  right.pose(0.01); s.run(0.5); near(s.dolly.position, 0, 0, -1);
});

test('reduced motion slows it down', async () => {
  const s = setup(), right = s.hand('right');
  s.m.vrLocomotion.setComfortSettings({ reducedMotion: true, comfortSpeed: 0.5 });
  await s.start(right);
  right.pose(0.01); s.run(1); near(s.dolly.position, 0, 0, -1);
});

test('an idle hand beside a moving controller does not restart the movement every frame', async () => {
  const s = setup(), right = s.hand('right');
  const stick = { handedness: 'left', targetRayMode: 'tracked-pointer', gamepad: { axes: [0, 0, 0, -1], buttons: [{}, {}] } };
  s.m.vrControllers.controller1 = new THREE.Group();
  await s.start(stick, right);
  s.run(0.5);
  assert.ok(s.dolly.position.length() > 0.1);
  assert.deepEqual(s.events, ['start']);
});

test('with vr.pinchMovement, Vision Pro hands leave movement to the pinch', async () => {
  const s = setup({ pinchMovement: true }), right = s.hand('right');
  await s.start(right);
  // Fingers together, seen by hand tracking as well as sent as a pinch.
  right.pose(0.01); s.run(0.1); near(s.dolly.position, 0, 0, 0, 1e-9);
  const pinch = { handedness: 'right', targetRayMode: 'transient-pointer', gripSpace: { at: { x: 0, y: 1, z: 0 } } };
  s.fire('selectstart', { inputSource: pinch }); s.run(0.2);
  s.fire('selectend', { inputSource: pinch }); s.run(0.5);
  near(s.dolly.position, 0, 0, 0, 1e-9);
});

test('with vr.pinchMovement, hands that send their own select (Quest) still move you', async () => {
  const s = setup({ pinchMovement: true }), right = s.hand('right');
  await s.start(right);
  s.run(0.1); right.pose(0.01); s.fire('selectstart', { inputSource: right }); s.run(1);
  near(s.dolly.position, 0, 0, -2);
});
