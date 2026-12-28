// Bare hands: a quick pinch measures, a held one swims, never both.
// Run with: node --test tests/vr-hand-measure.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { MeasurementSystem } from '../src/measurement/MeasurementSystem.js';
import { VRControllers } from '../src/vr/core/VRControllers.js';
import { VRLocomotion } from '../src/vr/locomotion/VRLocomotion.js';

const DT = 1 / 90;

function setup(t, { enabled = true } = {}) {
  let now = 10000;
  t.mock.method(performance, 'now', () => now);

  const session = Object.assign(new EventTarget(), { visibilityState: 'visible', inputSources: [] });
  const gaps = { left: 0.08, right: 0.08 };
  const renderer = { xr: {
    getSession: () => session, getReferenceSpace: () => ({}),
    getFrame: () => ({ getJointPose: (j) => ({ transform: { position:
      j.name === 'wrist' ? { x: 0, y: 1, z: 0 } : { x: 0, y: j.name === 'thumb-tip' ? 1 - gaps[j.side] : 1, z: -0.17 } } }) })
  } };
  const dolly = new THREE.Group(), camera = new THREE.PerspectiveCamera(); dolly.add(camera);
  const controllers = new VRControllers(renderer, camera);
  const locomotion = new VRLocomotion(camera, renderer);

  // Measuring without the page around it; points are really placed and removed.
  const ms = Object.create(MeasurementSystem.prototype);
  const points = [];
  Object.assign(ms, {
    scene: new THREE.Scene(), sphereGeometry: new THREE.SphereGeometry(0.02, 8, 6), ghostSpheres: { left: null, right: null },
    unifiedMeasurementPoints: points, _vrDeleteStates: new Map(), _vrDeleteHoverStates: new Map(),
    measurementAvailable: true, measurementSystemEnabled: enabled,
    VR_DELETE_RADIUS: 0.025, VR_DELETE_CANCEL_RADIUS: 0.04, VR_DELETE_HOLD_MS: 700, VR_DELETE_INTENT_DELAY_MS: 120,
    refreshMeasurementDisplayForVR() {}, _pulseVRController() {},
    _createVRDeleteVisual: () => null, _disposeVRDeleteVisual() {}, _drawVRDeleteProgress() {},
    _placeVRMeasurementPoint(p) { points.push({ position: p.clone() }); },
    removeUnifiedMeasurementPoint(p) { points.splice(points.indexOf(p), 1); }
  });
  const slots = [new THREE.Group(), new THREE.Group()];
  dolly.add(...slots);
  ms.attachVR({ controller1: slots[0], controller2: slots[1] });

  const names = ['wrist', 'thumb-tip', 'index-finger-tip', 'middle-finger-tip', 'ring-finger-tip', 'pinky-finger-tip'];
  const hands = ['left', 'right'].map((side) => ({ handedness: side, targetRayMode: 'tracked-pointer',
    hand: new Map(names.map((name) => [name, { name, side }])) }));
  session.inputSources = [...hands];
  controllers.initHands();
  const frame = () => {
    now += DT * 1000;
    dolly.updateMatrixWorld(true);
    locomotion.updateMovement(DT, { controller1: slots[0], controller2: slots[1], inputSources: session.inputSources,
      handsActive: true, handStates: controllers.handStates, canHandMove: (hand, since) => ms.allowsHandMovement(hand, since),
      updateHandGestures: () => controllers.updateHandGestures() });
    ms._updateVRDeletionHolds(now);
  };
  const run = (seconds) => { for (let i = 0; i < Math.round(seconds / DT); i++) frame(); };
  // three hands the input source on as event.data; hands fire select a moment
  // after the fingers meet and stop it a moment before they part.
  const select = (type, slot, data) => slots[slot].dispatchEvent({ type, data });
  const pinch = (side, seconds) => {
    const slot = side === 'left' ? 0 : 1;
    gaps[side] = 0.01; run(0.03); select('selectstart', slot, hands[slot]);
    run(seconds); select('selectend', slot, hands[slot]); run(0.05); gaps[side] = 0.08; run(0.3);
  };
  return { ms, points, dolly, slots, gaps, hands, run, select, pinch, moved: () => dolly.position.length() };
}

test('a quick pinch measures and does not move you', (t) => {
  const s = setup(t);
  s.pinch('right', 0.15);
  assert.equal(s.points.length, 1);
  assert.equal(s.moved(), 0);
});

test('a quick pinch right up against the limit still does only one thing', (t) => {
  for (let ms = 200; ms <= 400; ms += 10) {
    t.mock.restoreAll();
    const s = setup(t);
    s.pinch('right', ms / 1000);
    assert.equal(s.points.length === 1, s.moved() === 0, `${ms} ms: ${s.points.length} points, moved ${s.moved()}`);
  }
});

test('a held pinch swims and leaves no point', (t) => {
  const s = setup(t);
  s.pinch('left', 1.5);
  assert.ok(s.moved() > 2, `moved ${s.moved()}`);
  assert.equal(s.points.length, 0);
  s.pinch('left', 0.15);
  assert.equal(s.points.length, 1, 'the next quick pinch measures again');
});

test('one hand can measure while the other swims', (t) => {
  const s = setup(t);
  s.gaps.left = 0.01; s.run(0.02); s.select('selectstart', 0, s.hands[0]); s.run(0.6);
  s.pinch('right', 0.15);
  assert.equal(s.points.length, 1);
  s.pinch('right', 1);
  assert.equal(s.points.length, 1, 'holding the second hand adds nothing');
  s.select('selectend', 0, s.hands[0]);
  assert.equal(s.points.length, 1);
});

test('holding on a point deletes it without swimming off', (t) => {
  const s = setup(t);
  s.pinch('right', 0.15);
  assert.equal(s.points.length, 1);
  s.pinch('right', 1.5);
  assert.equal(s.points.length, 0);
  assert.equal(s.moved(), 0);
  s.pinch('right', 1);
  assert.ok(s.moved() > 1, 'swims again afterwards');
});

test('with measuring off, a pinch swims at once', (t) => {
  const s = setup(t, { enabled: false });
  s.pinch('right', 0.15);
  assert.ok(s.moved() > 0.2);
  assert.equal(s.points.length, 0);
});

test('hands that never send select (Vision Pro) still swim', (t) => {
  const s = setup(t);
  s.gaps.right = 0.01; s.run(1);
  assert.ok(s.moved() > 1);
});

test('controllers measure exactly as before, however long the trigger is held', (t) => {
  const s = setup(t);
  const touch = { handedness: 'right', targetRayMode: 'tracked-pointer', gamepad: {} };
  s.select('selectstart', 1, touch); s.run(1); s.select('selectend', 1, touch);
  assert.equal(s.points.length, 1);
});

test('Vision Pro pinches place no points at your eyes, nor show the marker there', (t) => {
  const s = setup(t);
  const eyes = { handedness: 'right', targetRayMode: 'transient-pointer' };
  const camera = new THREE.PerspectiveCamera();
  s.select('connected', 1, eyes);
  assert.equal(s.ms.ghostSpheres.right.layers.test(camera.layers), false);
  s.select('selectstart', 1, eyes); s.run(0.1); s.select('selectend', 1, eyes);
  assert.equal(s.points.length, 0);
  s.select('connected', 1, s.hands[1]);
  assert.equal(s.ms.ghostSpheres.right.layers.test(camera.layers), true);
});
