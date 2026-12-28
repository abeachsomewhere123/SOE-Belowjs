/**
 * VRPinch - Look-and-pinch movement for headsets without controllers
 *
 * Apple Vision Pro reports each pinch as a short-lived WebXR input
 * (targetRayMode 'transient-pointer') that exists only while the fingers are
 * together. three.js follows two inputs, and with hand tracking on the hands
 * take both, so this listens to the session itself.
 *
 *  - Pinch and hold, then move that hand: swim that way. The further the hand
 *    is from where the pinch began, the faster. Works in every direction.
 *  - Pinch with both hands and turn them, like a wheel laid flat: turn.
 *  - Quick pinch: onTap. Two in a row: onDoubleTap.
 *
 * Controllers and tracked hands are ignored here, so other headsets are
 * unaffected.
 */

import * as THREE from 'three';

const TAP_SECONDS = 0.4;       // a pinch shorter than this, held still, is a tap
const TAP_TRAVEL = 0.025;      // metres
const DOUBLE_TAP_SECONDS = 0.5; // from the end of one tap to the start of the next
const MIN_HAND_GAP = 0.05;     // metres apart, seen from above, to read a turn
const SMOOTHING = 0.12;        // seconds to ease towards a new speed
const STOP_SPEED = 0.01;       // m/s: below this, count as stopped

export const PINCH_DEFAULTS = {
  maxSpeed: 3,      // m/s with the hand at full reach
  reach: 0.18,      // metres of hand movement for full speed
  deadZone: 0.02,   // metres of hand movement that do nothing
  turnGain: 1.5     // how far you turn for each degree the hands turn
};

export class VRPinch {
  /**
   * @param {THREE.WebGLRenderer} renderer
   * @param {THREE.Camera} camera - its parent is the VR dolly
   * @param {Object} [settings] - see PINCH_DEFAULTS
   */
  constructor(renderer, camera, settings = {}) {
    this.renderer = renderer;
    this.camera = camera;
    this.settings = { ...PINCH_DEFAULTS };
    this.setSettings(settings);

    this.onTap = null;
    this.onDoubleTap = null;

    this.session = null;
    this.handsSelect = false;      // tracked hands that pinch for themselves (Quest)
    this.pinches = new Map();      // XRInputSource -> pinch, oldest first
    this.velocity = new THREE.Vector3();   // in the room, not the scene
    this.turning = false;
    this.lastHandAngle = null;
    this.lastTapEnd = -Infinity;

    this._now = () => performance.now() / 1000;
    this._target = new THREE.Vector3();
    this._offset = new THREE.Vector3();
    this._step = new THREE.Vector3();
    this._quaternion = new THREE.Quaternion();
    this._head = new THREE.Vector3();
    this._up = new THREE.Vector3(0, 1, 0);

    this._onSelectStart = (event) => this._pinchStart(event.inputSource);
    this._onSelectEnd = (event) => this._pinchEnd(event.inputSource, true);
    this._onSourcesChange = (event) => {
      for (const source of event.removed || []) this._pinchEnd(source, false);
    };
  }

  setSettings(settings = {}) {
    for (const key of Object.keys(PINCH_DEFAULTS)) {
      const value = settings[key];
      if (Number.isFinite(value) && value >= 0) this.settings[key] = value;
    }
    // Full speed has to be further out than the dead zone.
    this.settings.reach = Math.max(this.settings.reach, this.settings.deadZone + 0.01);
  }

  /** What the hands are doing, for hints and test pages. Lengths in metres. */
  getState() {
    return {
      pinches: [...this.pinches.values()].map((p) => ({
        hand: p.hand,
        tracked: p.tracked,
        offset: p.origin ? p.position.clone().sub(p.origin) : new THREE.Vector3()
      })),
      speed: this.velocity.length(),
      turning: this.turning
    };
  }

  /**
   * Move the dolly for this frame.
   * @param {number} deltaTime - seconds
   * @param {number} [speedScale=1] - for comfort settings
   * @returns {boolean} true while pinches are in charge of movement
   */
  update(deltaTime, speedScale = 1) {
    this._followSession();
    const session = this.session;
    if (!session) return false;
    if (session.visibilityState && session.visibilityState !== 'visible') {
      this._reset();
      return false;
    }

    this._readHands();

    const held = [...this.pinches.values()];
    this._target.set(0, 0, 0);
    if (held.length >= 2) {
      this._turn(held[0], held[1]);
    } else {
      this.turning = false;
      this.lastHandAngle = null;
      if (held.length === 1) this._swim(held[0], speedScale);
    }

    this.velocity.lerp(this._target, 1 - Math.exp(-deltaTime / SMOOTHING));
    if (held.length === 0 && this.velocity.length() < STOP_SPEED) this.velocity.set(0, 0, 0);

    const rig = this.camera.parent || this.camera;
    if (this.velocity.lengthSq() > 0) {
      this._step.copy(this.velocity).applyQuaternion(rig.getWorldQuaternion(this._quaternion));
      rig.position.addScaledVector(this._step, deltaTime);
    }
    return held.length > 0 || this.velocity.lengthSq() > 0;
  }

  isMoving() {
    return this.velocity.length() >= STOP_SPEED;
  }

  dispose() {
    this._detach();
    this.onTap = null;
    this.onDoubleTap = null;
  }

  _followSession() {
    const session = this.renderer.xr.getSession?.() || null;
    if (session === this.session) return;
    this._detach();
    if (!session) return;
    this.session = session;
    session.addEventListener('selectstart', this._onSelectStart);
    session.addEventListener('selectend', this._onSelectEnd);
    session.addEventListener('inputsourceschange', this._onSourcesChange);
  }

  _detach() {
    if (this.session) {
      this.session.removeEventListener('selectstart', this._onSelectStart);
      this.session.removeEventListener('selectend', this._onSelectEnd);
      this.session.removeEventListener('inputsourceschange', this._onSourcesChange);
    }
    this.session = null;
    this.handsSelect = false;
    this._reset();
  }

  _reset() {
    this.pinches.clear();
    this.velocity.set(0, 0, 0);
    this.turning = false;
    this.lastHandAngle = null;
    this.lastTapEnd = -Infinity;
  }

  _pinchStart(source) {
    if (source?.hand) this.handsSelect = true;
    if (source?.targetRayMode !== 'transient-pointer') return;
    const both = this.pinches.size > 0;
    this.pinches.set(source, {
      hand: source.handedness || 'none',
      start: this._now(),
      first: null,       // where the pinch began
      origin: null,      // the centre of the "stick": follows a hand that overreaches
      position: new THREE.Vector3(),
      travel: 0,
      tracked: false,
      canTap: !both
    });
    // Two hands together are a turn, never a tap.
    if (both) for (const pinch of this.pinches.values()) pinch.canTap = false;
  }

  _pinchEnd(source, completed) {
    const pinch = this.pinches.get(source);
    if (!pinch) return;
    this.pinches.delete(source);
    // After a turn, the hand still pinching starts afresh from where it is.
    for (const other of this.pinches.values()) other.origin = null;

    const now = this._now();
    if (!completed || !pinch.canTap || now - pinch.start > TAP_SECONDS || pinch.travel > TAP_TRAVEL) return;
    this.onTap?.({ hand: pinch.hand });
    if (pinch.start - this.lastTapEnd <= DOUBLE_TAP_SECONDS) {
      this.lastTapEnd = -Infinity;
      this.onDoubleTap?.({ hand: pinch.hand });
    } else {
      this.lastTapEnd = now;
    }
  }

  _readHands() {
    const frame = this.renderer.xr.getFrame?.();
    const space = this.renderer.xr.getReferenceSpace?.();
    for (const [source, pinch] of this.pinches) {
      // gripSpace is the pinching fingers. The target ray starts between the
      // eyes on Vision Pro, so it can't stand in for the hand.
      const pose = frame && space && source.gripSpace ? frame.getPose(source.gripSpace, space) : null;
      if (!pose) {
        // Lost sight of the hand: stop, and start afresh when it is back.
        pinch.tracked = false;
        pinch.origin = null;
        continue;
      }
      const { x, y, z } = pose.transform.position;
      pinch.position.set(x, y, z);
      pinch.tracked = true;
      pinch.first ??= pinch.position.clone();
      pinch.origin ??= pinch.position.clone();
      pinch.travel = Math.max(pinch.travel, pinch.position.distanceTo(pinch.first));
    }
  }

  _swim(pinch, speedScale) {
    if (!pinch.tracked) return;
    const { maxSpeed, reach, deadZone } = this.settings;
    const offset = this._offset.subVectors(pinch.position, pinch.origin);
    const length = offset.length();
    if (length <= deadZone) return;
    offset.divideScalar(length);
    // Past full reach the centre is towed along, so easing back slows at once.
    if (length > reach) pinch.origin.copy(pinch.position).addScaledVector(offset, -reach);
    const pull = Math.min(1, (length - deadZone) / (reach - deadZone));
    this._target.copy(offset).multiplyScalar(maxSpeed * speedScale * pull * pull);
  }

  _turn(a, b) {
    const dx = b.position.x - a.position.x;
    const dz = b.position.z - a.position.z;
    if (!a.tracked || !b.tracked || Math.hypot(dx, dz) < MIN_HAND_GAP) {
      this.turning = false;
      this.lastHandAngle = null;
      return;
    }
    const angle = Math.atan2(-dz, dx);   // anticlockwise from above, like rotation.y
    const last = this.lastHandAngle;
    this.lastHandAngle = angle;
    if (last === null) return;
    let change = angle - last;
    if (change > Math.PI) change -= 2 * Math.PI;
    if (change < -Math.PI) change += 2 * Math.PI;
    this.turning = true;

    // The hands hold the wreck, so you turn the other way, about your own
    // head: turning about the dolly would swing you sideways.
    const turn = -change * this.settings.turnGain;
    const rig = this.camera.parent || this.camera;
    this._head.copy(this.renderer.xr.getCamera().position);
    this._head.applyQuaternion(rig.quaternion).add(rig.position);
    rig.position.sub(this._head).applyAxisAngle(this._up, turn).add(this._head);
    rig.rotation.y += turn;
  }
}
