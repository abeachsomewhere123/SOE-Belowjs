/**
 * VRControllers - VR controller input handling and button mapping
 */

import * as THREE from 'three';
import { XRControllerModelFactory } from 'three/examples/jsm/webxr/XRControllerModelFactory.js';
import { resolveAssetPaths } from '../../utils/AssetPathUtils.js';

export class VRControllers {
  constructor(renderer, camera, options = {}) {
    this.renderer = renderer;
    this.camera = camera;
    this.assetPaths = resolveAssetPaths(options);
    
    this.controller1 = null;
    this.controller2 = null;
    this.controllerGrip1 = null;
    this.controllerGrip2 = null;
    this.controllers = [];
    this.controllerGrips = [];
    
    this.buttonStates = new Map();
    
    this.inputDeadzone = 0.15;
    this.turnSmoothingFactor = 0.1;
    this.lastTurnInput = 0;
    
    this.onSelectStart = null;
    this.onSelectEnd = null;
    this.onSqueezeStart = null;
    this.onSqueezeEnd = null;
    this.onModeToggle = null;
    this.onMovementStart = null;
    this.onMovementStop = null;
    this.handsActive = false;
    this.handStates = {
      left: { pinch: false, pinchedSince: null, fist: false, direction: new THREE.Vector3() },
      right: { pinch: false, pinchedSince: null, fist: false, direction: new THREE.Vector3() }
    };

    this._fallbackHandedness = new Map();
  }
  
  init() {
    this.initControllers();
    this.initHands();
  }
  // Hands belong to a session, so this has to run each time one starts.
  initHands() {
    this.resetHands();
    const session = this.renderer.xr.getSession && this.renderer.xr.getSession();
    if (!session) return;
    session.addEventListener('inputsourceschange', () => {
      this.checkHandsActive();
    });
    this.checkHandsActive();
  }

  resetHands() {
    this.handsActive = false;
    for (const state of Object.values(this.handStates)) {
      state.pinch = false;
      state.pinchedSince = null;
      state.fist = false;
    }
  }

  checkHandsActive() {
    const session = this.renderer.xr.getSession && this.renderer.xr.getSession();
    if (!session) return;
    let handsFound = false;
    for (const inputSource of session.inputSources) {
      if (inputSource.hand) {
        handsFound = true;
      }
    }
    this.handsActive = handsFound;
  }

  /**
   * Where a hand joint is in the room, or null when the headset can't see it.
   * A joint is only a space: its position comes from the current frame.
   */
  getJointPosition(inputSource, jointName) {
    const joint = inputSource.hand.get(jointName);
    const frame = this.renderer.xr.getFrame && this.renderer.xr.getFrame();
    const referenceSpace = this.renderer.xr.getReferenceSpace && this.renderer.xr.getReferenceSpace();
    if (!joint || !frame || !frame.getJointPose || !referenceSpace) return null;
    const pose = frame.getJointPose(joint, referenceSpace);
    if (!pose) return null;
    const { x, y, z } = pose.transform.position;
    return new THREE.Vector3(x, y, z);
  }

  updateHandGestures() {
    const session = this.renderer.xr.getSession && this.renderer.xr.getSession();
    if (!session) return;
    // A hand that has gone must not be left pinching.
    for (const state of Object.values(this.handStates)) {
      state.pinch = false;
      state.fist = false;
    }
    for (const inputSource of session.inputSources) {
      const state = inputSource.hand && this.handStates[inputSource.handedness];
      if (!state) continue;

      const thumbTip = this.getJointPosition(inputSource, 'thumb-tip');
      const indexTip = this.getJointPosition(inputSource, 'index-finger-tip');
      const wrist = this.getJointPosition(inputSource, 'wrist');
      if (!thumbTip || !indexTip || !wrist) continue;

      state.pinch = thumbTip.distanceTo(indexTip) < 0.025;
      state.fist = ['index-finger-tip', 'middle-finger-tip', 'ring-finger-tip', 'pinky-finger-tip'].every(tipName => {
        const tip = this.getJointPosition(inputSource, tipName);
        return tip && tip.distanceTo(wrist) <= 0.045;
      });
      // The way the hand points, in the room.
      state.direction.subVectors(indexTip, wrist).normalize();
    }
    for (const state of Object.values(this.handStates)) {
      if (!state.pinch) state.pinchedSince = null;
      else state.pinchedSince ??= performance.now();
    }
  }
  
  initControllers() {
    const controllerModelFactory = new XRControllerModelFactory();
    controllerModelFactory.setPath(this.assetPaths.webxrInputProfilesPath);
    
    for (let i = 0; i < 2; i++) {
      const ctrl = this.renderer.xr.getController(i);
      const grip = this.renderer.xr.getControllerGrip(i);
      grip.add(controllerModelFactory.createControllerModel(grip));
      
      this.camera.parent.add(ctrl);
      this.camera.parent.add(grip);
      
      this.controllers.push(ctrl);
      this.controllerGrips.push(grip);
    }
    
    this.setupControllerEvents();
  }
  
  setupControllerEvents() {
    this.controllers.forEach((ctrl, index) => {
      ctrl.addEventListener('connected', evt => {
        const { handedness, targetRayMode, profiles } = evt.data;
        const isHand = Array.isArray(profiles) && profiles.some(p => p && p.toLowerCase().includes('hand'));
        if (targetRayMode !== 'tracked-pointer' || isHand) {
          return;
        }

        if (handedness === 'left') {
          this.controller1 = ctrl;
          this.controllerGrip1 = this.controllerGrips[index];
        } else if (handedness === 'right') {
          this.controller2 = ctrl;
          this.controllerGrip2 = this.controllerGrips[index];
        }

        ctrl.userData.handedness = handedness;
        ctrl.userData.initialised = true;
      });

      ctrl.addEventListener('disconnected', () => {
      });

      ctrl.addEventListener('selectstart', (event) => {
        if (ctrl.userData && ctrl.userData.initialised) {
          this.onControllerSelectStart(ctrl, event);
        }
      });

      ctrl.addEventListener('selectend', (event) => {
        if (ctrl.userData && ctrl.userData.initialised) {
          this.onControllerSelectEnd(ctrl, event);
        }
      });

      ctrl.addEventListener('squeezestart', (event) => {
        if (ctrl.userData && ctrl.userData.initialised) {
          this.onControllerSqueezeStart(ctrl, event);
        }
      });

      ctrl.addEventListener('squeezeend', (event) => {
        if (ctrl.userData && ctrl.userData.initialised) {
          this.onControllerSqueezeEnd(ctrl, event);
        }
      });
    });
  }
  
  onControllerSelectStart(controller, event) {
    const handedness = controller.userData.handedness;
    if (this.onSelectStart) {
      this.onSelectStart(handedness, controller, event);
    }
  }
  
  onControllerSelectEnd(controller, event) {
    const handedness = controller.userData.handedness;
    if (this.onSelectEnd) {
      this.onSelectEnd(handedness, controller, event);
    }
  }
  
  onControllerSqueezeStart(controller, event) {
    const handedness = controller.userData.handedness;
    if (this.onSqueezeStart) {
      this.onSqueezeStart(handedness, controller, event);
    }
  }
  
  onControllerSqueezeEnd(controller, event) {
    const handedness = controller.userData.handedness;
    if (this.onSqueezeEnd) {
      this.onSqueezeEnd(handedness, controller, event);
    }
  }
  
  checkControllerButtons() {
    const inputSources = this.getInputSources();
    if (!inputSources || inputSources.length === 0) return;
    
    for (const inputSource of inputSources) {
      if (inputSource.gamepad && inputSource.handedness) {
        const gamepad = inputSource.gamepad;
        const handedness = inputSource.handedness;
        
        const debugKey = `debug-${handedness}`;
        if (!this.buttonStates.get(debugKey)) {
          this.buttonStates.set(debugKey, true);
        }
        
        let modeToggleButtons = [];
        if (handedness === 'left') {
          modeToggleButtons = [4, 5];
        } else if (handedness === 'right') {
          modeToggleButtons = [4, 5];
        }
        
        modeToggleButtons.forEach(index => {
          if (gamepad.buttons[index]) {
            const button = gamepad.buttons[index];
            const buttonKey = `${handedness}-${index}`;
            const wasPressed = this.buttonStates.get(buttonKey) || false;
            const isPressed = button.pressed;
            
            if (isPressed && !wasPressed) {
              if (this.onModeToggle) {
                this.onModeToggle();
              }
            }
            
            this.buttonStates.set(buttonKey, isPressed);
          }
        });
      }
    }
  }
  
  getControllerInput() {
    const inputSources = this.getInputSources();
    if (!inputSources || inputSources.length === 0) return { movement: null, teleport: null };

    let movementInput = null;
    let teleportInput = null;
    
    for (const inputSource of inputSources) {
      if (inputSource.gamepad && inputSource.handedness) {
        const gamepad = inputSource.gamepad;
        const handedness = inputSource.handedness;
        
        if (gamepad.axes.length >= 4) {
          const leftX = gamepad.axes[2] || 0;
          const leftY = gamepad.axes[3] || 0;
          const rightX = gamepad.axes[0] || 0;
          const rightY = gamepad.axes[1] || 0;
          
          const filteredLeftX = Math.abs(leftX) > this.inputDeadzone ? leftX : 0;
          const filteredLeftY = Math.abs(leftY) > this.inputDeadzone ? leftY : 0;
          const filteredRightX = Math.abs(rightX) > this.inputDeadzone ? rightX : 0;
          const filteredRightY = Math.abs(rightY) > this.inputDeadzone ? rightY : 0;
          
          if (handedness === 'left') {
            if (filteredLeftX !== 0 || filteredLeftY !== 0) {
              movementInput = {
                x: filteredLeftX,
                y: filteredLeftY,
                handedness: 'left'
              };
            }
          } else if (handedness === 'right') {
            if (filteredRightX !== 0 || filteredRightY !== 0) {
              teleportInput = {
                x: filteredRightX,
                y: filteredRightY,
                handedness: 'right'
              };
            }
          }
        }
      }
    }
    
    return { movement: movementInput, teleport: teleportInput };
  }

  getInputSources() {
    const session = this.renderer.xr.getSession && this.renderer.xr.getSession();
    if (session && session.inputSources) {
      return Array.from(session.inputSources);
    }
    return this._getFallbackInputSources();
  }

  _getFallbackInputSources() {
    if (typeof navigator === 'undefined' || !navigator.getGamepads) return [];
    const gamepads = navigator.getGamepads();
    if (!gamepads) return [];

    const sources = [];
    let fallbackIndex = 0;

    for (const gamepad of gamepads) {
      if (!gamepad || !gamepad.buttons || !gamepad.axes) continue;

      const handedness = this._resolveHandedness(gamepad, fallbackIndex);
      if (!handedness) {
        fallbackIndex += 1;
        continue;
      }

      sources.push({ gamepad, handedness });
      fallbackIndex += 1;
    }

    return sources;
  }

  _resolveHandedness(gamepad, fallbackIndex) {
    const hand = (gamepad.hand || '').toLowerCase();
    if (hand === 'left' || hand === 'right') return hand;

    const id = (gamepad.id || '').toLowerCase();
    if (id.includes('left')) return 'left';
    if (id.includes('right')) return 'right';

    if (this._fallbackHandedness.has(gamepad.index)) {
      return this._fallbackHandedness.get(gamepad.index);
    }

    if (fallbackIndex === 0) {
      this._fallbackHandedness.set(gamepad.index, 'left');
      return 'left';
    }
    if (fallbackIndex === 1) {
      this._fallbackHandedness.set(gamepad.index, 'right');
      return 'right';
    }

    return null;
  }
  
  getControllers() {
    return {
      controller1: this.controller1,
      controller2: this.controller2,
      controllerGrip1: this.controllerGrip1,
      controllerGrip2: this.controllerGrip2,
      controllers: this.controllers,
      controllerGrips: this.controllerGrips
    };
  }
  
  dispose() {
    this.controllers.forEach(controller => {
      if (controller.parent) {
        controller.parent.remove(controller);
      }
    });
    
    this.controllerGrips.forEach(grip => {
      if (grip.parent) {
        grip.parent.remove(grip);
      }
    });
    
    this.controller1 = null;
    this.controller2 = null;
    this.controllerGrip1 = null;
    this.controllerGrip2 = null;
    this.controllers = [];
    this.controllerGrips = [];
    this.buttonStates.clear();
  }
}
