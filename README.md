# BelowJS

[![npm version](https://badge.fury.io/js/belowjs.svg)](https://www.npmjs.com/package/belowjs)
[![npm downloads](https://img.shields.io/npm/dm/belowjs.svg)](https://www.npmjs.com/package/belowjs)
[![License: GPL v3](https://img.shields.io/badge/License-GPLv3-blue.svg)](https://www.gnu.org/licenses/gpl-3.0)

📖 **[Full Documentation & Examples](https://patrick-morrison.github.io/belowjs/)**

> **This is the Southern Ocean Exploration fork of BelowJS.** It is BelowJS [1.9.1](https://github.com/patrick-morrison/belowjs) by Patrick Morrison, plus the features we use on [3dwrecks.southernoceanexploration.com](https://3dwrecks.southernoceanexploration.com):
>
> - **[Standing on the seabed in passthrough](#standing-on-the-seabed-in-passthrough-experimental)**: on headsets with passthrough, landing on the sand shows your real room with the wreck around you at full scale.
> - **[The sea surface and a dive boat](#the-sea-surface-and-a-dive-boat-vr)**: swim all the way up in VR and you break the surface beside a dive boat on its shot line.
> - **[Passing an AR headset around](#passing-an-ar-headset-around)**: tunable session recovery, so a headset handed from person to person at a dive shop or museum keeps its AR session, plus [how our site puts a wreck on a table](#putting-the-wreck-on-a-table-in-ar) with the controllers and [how to clear the headset's boundary](#walking-round-a-table-in-ar-quest) so people can walk right round a wreck on a table.
>
> The VR features are off by default and the AR recovery defaults match upstream, so the fork behaves exactly like BelowJS 1.9.1 until you change them.
>
> **[How the then-and-now reconstructions work](docs/then-and-now.md)**: the method behind our view of a wreck beside the ship as she was. That code lives on our site rather than in BelowJS; the note describes the approach. See [Using this fork](#using-this-fork) to load it. Everything else in this README and the linked documentation is upstream BelowJS.

> **Current Version:** `1.9.1` - Quest AR session recovery plus the v1.9 measurement calibration, VR endpoint deletion, and integration events.

**Dive Shipwrecks in Virtual Reality**

Setup virtual dives in minutes. Full control over your underwater photogrammetry models. Web and virtual reality as first class technologies.

## About

BelowJS is a 3D model viewer built on Three.js that allows communities to share their underwater photogrammetry models on the web and in VR. 

Virtual reality and desktop modes are tightly integrated with a measurement system, so archaeologists can research sites with confidence. An optional dive mode lets audiences feel the wrecks as they are - optimised for the Meta Quest 3 headset.

BelowJS can be deployed statically or as part of a system. A simple GitHub page can share optimised models for free, and will last forever with little maintenance. Conversely, it can power dynamic systems like BelowVR, which lets teams virtually dive together.

Sensible defaults make your work look beautiful. The drag-and-drop viewer helps you inspect, measure and correct model scale before building your own viewer.

The code is yours, as long as you share what you do with it.

## Using this fork

The fork isn't on npm (the `belowjs` package there is upstream). Load it from GitHub instead, pinned to a release tag:

```html
<script type="importmap">
{
    "imports": {
        "three": "https://cdn.jsdelivr.net/npm/three@0.179.1/+esm",
        "belowjs": "https://cdn.jsdelivr.net/gh/abeachsomewhere123/SOE-Belowjs@v1.9.1-soe.2/dist/belowjs.js"
    }
}
</script>
<link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/abeachsomewhere123/SOE-Belowjs@v1.9.1-soe.2/dist/belowjs.css">
```

or with npm:

```bash
npm install github:abeachsomewhere123/SOE-Belowjs#v1.9.1-soe.2 three
```

The package name is still `belowjs`, so `import { ModelViewer } from 'belowjs'` works unchanged, and you can switch back to upstream by changing the URL or version.

Fork releases are named after the upstream version they're based on (`1.9.1-soe.1` is the first fork release on 1.9.1) and are listed in [CHANGELOG.md](CHANGELOG.md).

## Quick Start

### With npm

```bash
npm install belowjs three
```

```javascript
import { ModelViewer } from 'belowjs';
import 'belowjs/dist/belowjs.css';

const config = {
    models: {
        'kxi': {
            url: 'shipwreck.glb',
            measurable: true // optional, defaults to true
        }
    }
};

const viewer = new ModelViewer('body', config);
```

### With CDN

This gives you a complete VR-ready 3D viewer with dive lighting, measurement tools, and mode switching enabled by default.

```html
<!DOCTYPE html>
<html>
<head>
    <script type="importmap">
    {
        "imports": {
            "three": "https://cdn.jsdelivr.net/npm/three@0.179.1/+esm",
            "belowjs": "https://cdn.jsdelivr.net/npm/belowjs@1.9.1/dist/belowjs.js"
        }
    }
    </script>
  <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/belowjs@1.9.1/dist/belowjs.css">
    <style>
        body, html { margin: 0; padding: 0; overflow: hidden; }
    </style>
</head>
<body>
    <script type="module">
        import { ModelViewer } from 'belowjs';
        
        const config = {
            models: {
                'kxi': {
                    url: 'shipwreck.glb',
                    measurable: true // optional, defaults to true
                }
            }
        };
        
        const viewer = new ModelViewer('body', config);
    </script>
</body>
</html>
```

## What it does

- Loads and displays GLB 3D models in a web browser
- Works with VR headsets through WebXR, optimised for Quest 3
- Provides measurement tools for both desktop and VR environments
- Includes underwater lighting simulation and particle effects
- Supports multiple models with dropdown switching
- Can be embedded in iframes with URL parameter configuration 

## Examples

Examples are included:

```bash
git clone https://github.com/patrick-morrison/belowjs
cd belowjs
npm install && npm run build
```

- `npm run dev` — Full-featured viewer with model selection and all systems enabled
- `npm run dev:dragdrop` — Load a GLB, check measurements and correct its scale
- `npm run dev:embed` — Lightweight viewer designed for iframe embedding
- `npm run dev:tileset` — 3D Tiles streaming example for large datasets

### Live Examples

- [Basic Viewer](https://patrick-morrison.github.io/belowjs/examples/basic/) — Full-featured multi-model viewer
- [Drag & Drop](https://patrick-morrison.github.io/belowjs/examples/dragdrop/) — Load a GLB, check measurements and correct its scale
- [Embed Viewer](https://patrick-morrison.github.io/belowjs/examples/embed/) — Lightweight iframe-ready viewer
- [Tileset Viewer](https://patrick-morrison.github.io/belowjs/examples/tileset/) — 3D Tiles streaming example

## Installation

### npm
```bash
npm install belowjs three
```

### Manual Installation
If you prefer to install manually, clone the repository and build the distribution files:
```bash
git clone https://github.com/patrick-morrison/belowjs
cd belowjs
npm install
npm run build
```

This builds the necessary files into the `/dist` directory:
- `belowjs.js` (~419 KB) — ES modules version  
- `belowjs.css` (~20 KB) — Complete stylesheet

## Deployment

Deploy statically on your server, integrate with JS/ES modules in an app, or simplest of all - GitHub Pages:

```
shipwrecks-vr/
├── index.html          # Main HTML with BelowJS
├── belowjs.js          # Download from releases
├── belowjs.css         # Download from releases
└── models/
    ├── kxi.glb
    └── kozvii.glb
```

Push to GitHub, enable Pages in Settings → live in minutes.


## Usage

### Basic Setup
```javascript
import { ModelViewer } from 'belowjs';
import 'belowjs/dist/belowjs.css';

new ModelViewer('#container', {
  models: {
    'ship': { url: 'model.glb', name: 'Historic Ship', measurable: true }
  }
});
```

### Per-Model Measurement Availability
```javascript
new ModelViewer('#container', {
  models: {
    'draftSite': {
      url: 'draft-site.glb',
      name: 'Draft Site',
      measurable: false // disable measurements for uncertain scale
    }
  }
});
```

### Correcting Model Scale

In the [drag-and-drop viewer](https://patrick-morrison.github.io/belowjs/examples/dragdrop/), make a measurement across a known distance, then right-click its measurement box on desktop or long press it on mobile. Enter the correct distance and BelowJS will rescale the model around its original origin. The applied scale is shown so you can use the same factor when preparing the final model.

Scale correction is enabled by default. Disable it for a viewer with:

```javascript
new ModelViewer('#container', {
  enableMeasurementScaleCalibration: false
});
```

### With Camera Positioning and All Features
```javascript
new ModelViewer(document.body, {
  models: {
    'wreck': {
      url: 'shipwreck.glb',
      name: 'Historic Shipwreck',
      initialPositions: {
        desktop: {
          camera: { x: 10, y: 5, z: 15 },
          target: { x: 0, y: 0, z: 0 }
        },
        vr: {
          dolly: { x: 0, y: 2, z: 10 },
          rotation: { x: 0, y: 0, z: 0 }
        }
      }
    }
  },
  enableVR: true,
  enableMeasurement: true,
  enableDiveSystem: true,
  enableScreenshot: true
});
```

Enable `enableScreenshot` to add a button that captures the scene without UI overlays.

### Standing on the Seabed in Passthrough (Experimental)
On headsets with passthrough (such as Quest 3), VR can show the real room while you stand on the sand, with the wreck around you at full scale. Rise off the sand and the water comes back:

```javascript
new ModelViewer('#container', {
  models: { /* ... */ },
  enableVR: true,
  viewerConfig: {
    vr: {
      passthroughOnSeabed: true,
      passthroughLandHeight: 0.15, // within this of the sand (m) counts as landed
      passthroughLiftHeight: 0.4,  // rise this far (m) to go back to VR
      passthroughEyeHeight: null,  // eyes this far above the sand (m) when landed; null = your own height
      seabedHeight: null           // or a fixed height; default fits it from the scan
    }
  }
});
```

The Enter VR button then starts an `immersive-ar` session where the headset supports one, and plain VR elsewhere. Until you land it looks the same as VR: BelowJS draws an opaque water backdrop that follows `scene.background`. The sand is found from the lowest points round the edge of the scan, so models should be at real scale with the sand roughly level. The viewer fires `vr-passthrough-change` with `{ passthrough }`, and `belowViewer.isVRPassthrough()` reports the current state, so pages can hide their own water effects while the room shows.

By default your real floor becomes the sand, so you see the wreck from your own eye height. Set `passthroughEyeHeight` (for example `2`) to see from a fixed height above the sand instead, whatever your height or whether you are seated. The room's floor then sits that much higher or lower than the sand.

### The Sea Surface and a Dive Boat (VR)
A small Easter egg for VR. Give the depth of the seabed in metres, and a viewer who swims all the way up breaks the surface: open water to the horizon, sky, and a dive boat flying the blue and white dive flag on its shot line above the wreck. From below, the surface is a bright rippled ceiling with Snell's window overhead.

```javascript
new ModelViewer('#container', {
  models: { /* ... */ },
  enableVR: true,
  viewerConfig: {
    vr: {
      surfaceDepth: 47,   // seabed depth (m); null (the default) leaves it off
      surfaceBoat: true,  // show the boat and its shot line
      seabedHeight: null  // or a fixed sand height; default fits it from the scan
    }
  }
});
```

The surface sits `surfaceDepth` above the sand round the edge of the scan, so the model should be at real scale with the sand roughly level. It can also be turned on later with `belowViewer.setSurfaceDepth(47)`. The viewer fires `vr-surface-change` with `{ above }` as you cross it, and `belowViewer.isAboveSurface()` reports the current state. It only appears in VR: desktop, mobile and tabletop AR are unchanged, and a page's own fog and backdrop are left as they are.

### Look-and-Pinch Movement (experimental)
For headsets with no controllers, such as Apple Vision Pro. Off by default. With it on, controllers and tracked hands still work as before.

```javascript
const viewer = new ModelViewer('#container', {
  models: { /* ... */ },
  enableVR: true,
  viewerConfig: {
    vr: {
      pinchMovement: true,
      pinchMaxSpeed: 3,    // m/s with your hand at full reach
      pinchReach: 0.18,    // metres of hand movement for full speed
      pinchTurnGain: 1.5   // how far you turn for each degree your hands turn
    }
  }
});
viewer.belowViewer.on('vr-double-pinch', ({ hand }) => { /* your action */ });
```

- **Swim:** pinch and hold, then move that hand the way you want to go, up and down included. Further is faster; let go to stop.
- **Turn:** pinch with both hands and turn them like a wheel laid flat.
- **Quick pinches:** `vr-pinch` fires for each one and `vr-double-pinch` for two in a row, for the page to use.

It has been tested with simulated input, not yet on a headset.

### Passing an AR Headset Around
By default an AR session that stays hidden for 12 seconds (the headset taken off, or the system menu open) is ended, so a stuck session can't leave the page unusable. When one headset is shared, that ends the session at every hand-over. These `ar.settings` keep it:

```javascript
new ModelViewer('#container', {
  models: { /* ... */ },
  enableAR: true,
  viewerConfig: {
    ar: {
      settings: {
        hiddenSessionTimeoutMs: 180000, // keep a hidden session 3 minutes (0 = always)
        endFailedResume: false,         // don't end a session that wakes only for a moment
        frameStallTimeoutMs: 12000      // a visible session with no frames is still ended
      }
    }
  }
});
```

No frames while the headset is off is normal and never counts as a stall. VR sessions are not ended by BelowJS at all; the headset itself may end either kind when it goes to sleep.

### Putting the Wreck on a Table in AR
On [our site](https://3dwrecks.southernoceanexploration.com) the AR view stands the wreck on a real table as a scale model you can walk round. This is site code built on top of BelowJS, not part of the library: BelowJS starts AR without asking for surfaces and has no controller placement.

**Controls (Quest controllers):**

| Control | What it does |
| --- | --- |
| Point a controller at a table | A ray and a ring show where it lands; detected tables are outlined |
| Trigger | Put the wreck on that table, or move it to another one |
| Thumbstick left / right | Turn the wreck |
| Thumbstick forward / back | Make it bigger / smaller, still standing on the table |
| Thumbstick click | Fade between the wreck and the then-and-now reconstruction, where a wreck has one |
| Look at the button on your right wrist for 2 seconds | Leave AR (the headset's menu button works too) |

A label above the controller says what to do next, and after a hand-over a **Back into AR** button takes the next person straight back in.

**How it works, in outline:**

- **Finding tables.** AR is started with `plane-detection` and `hit-test` as optional features. Horizontal planes the headset labels `table`, or that sit well above the floor, count as tables. Without a room scan (Space Setup on a Quest), the trigger falls back to a hit test and puts the wreck on whatever flat surface the ray meets, at a fixed size.
- **Fitting.** On a known table the wreck is turned to line its length up with the table's and scaled to fill most of the tabletop. Its lowest point sits on the surface, so the scan should be levelled first (we fit a plane to the seabed; see [then-and-now](docs/then-and-now.md)).
- **Staying put.** Each placement gets a WebXR anchor (the `anchors` optional feature), and every frame the wreck follows the anchor's position and any turn of the space. Without anchors, the reference space's `reset` event is used instead. This is what keeps the wreck on the table after the headset is taken off and put back on.
- **No accidental moves.** BelowJS's hand gestures are turned off on the AR page, so only the controllers move the wreck, and the exit is gaze only because people passing a headset around often hold both controllers together.

### Walking Round a Table in AR (Quest)
If AR pauses or a circle appears when you step a metre or so from where you started, that is the headset's boundary, not BelowJS. A web page has no control over it: native apps can declare themselves boundaryless, but Quest Browser gives WebXR pages no such option. It has to be changed on the headset, in one of three ways.

1. **Roomscale boundary (best for a shared headset).** In **Settings > Boundary** (under **Physical space** on newer software), switch from stationary to roomscale and draw the boundary round the table with room to walk all the way round it. Meta suggests at least 2 × 2 m of clear floor. The boundary then only shows near its edge, and people still get a warning before they walk into a wall.
2. **Turn the boundary off in the developer settings.** Enable developer mode for the headset in the Meta Horizon phone app, then look in the headset's developer settings for a boundary switch. Meta moves and renames these menus between software versions, so search Settings for "boundary" if it isn't where you expect.
3. **From a computer over USB**, with developer mode on and the headset plugged in:

   ```bash
   npx -y metavr device boundary status    # what the headset actually reports
   npx -y metavr device boundary disable   # pause the boundary
   ```

   `metavr` is Meta's own CLI. Meta describes this as pausing the boundary for testing, so expect it to come back after a restart and run it again. An Android phone with an ADB app can send the same commands over a USB-C cable if there's no computer at the venue.

After any of these, close Quest Browser fully and reopen it before starting AR; a session that was already open can keep the old boundary. If the circle still appears with the boundary switched off, `boundary status` shows whether the setting has quietly reverted.

With no boundary, nothing warns the wearer about furniture, walls or people, so keep a clear area round the table and have someone stand by. Stepping outside a roomscale boundary pauses the session the same way taking the headset off does, so pair this with the [hand-over settings](#passing-an-ar-headset-around) above to keep the session through it. On our site a WebXR anchor also keeps the wreck on the table while the wearer walks round, takes the headset off or re-centres (see [Putting the Wreck on a Table in AR](#putting-the-wreck-on-a-table-in-ar)).

### 3D Tiles (Experimental)
BelowJS can stream 3D Tiles datasets for large environments. Tilesets still require a `tileset.json` root plus streamed tile content hosted alongside it. Point a model at the `tileset.json` and set `type: 'tileset'`:

```javascript
new ModelViewer('#container', {
  models: {
    'site': {
      url: 'https://example.com/tiles/site/tileset.json',
      type: 'tileset',
      name: 'Survey Site',
      autoCenter: true,
      maxTriangles: 1000000, // adaptive LOD target for VR
      errorTarget: 16,
      loadAncestors: true
    }
  }
});
```

Ancestor fallback keeps a coarse tile visible until its detailed children are ready, avoiding distracting holes during movement. BelowJS automatically uses a smaller texture-transcoding worker pool on standalone headsets and a larger pool on PCVR; set `ktxWorkerLimit` only when profiling a specific deployment.

### URL Parameter Integration
The embed example supports URL parameters for dynamic configuration:

```html
<iframe 
  src="viewer.html?model=wreck.glb&name=Historic%20Wreck&cx=10&cy=5&cz=15"
  width="800" height="600">
</iframe>
```

## Development

```bash
npm run build    # Build distribution files
npm run dev      # Start development server
```

The examples load from `/dist/`. Run `npm run build` once before first testing to generate `/dist/`. During `npm run dev`, source edits will auto-rebuild the library.

## License

GPL-3.0-or-later — See [LICENSE](LICENSE) file.

---

Created by [Patrick Morrison](https://padmorrison.com).

This fork is maintained by [Southern Ocean Exploration](https://www.southernoceanexploration.com). Our changes (listed in [CHANGELOG.md](CHANGELOG.md)) are under the same GPL-3.0-or-later licence.

Built for underwater archaeology. Models courtesy of [WreckSploration](https://wrecksploration.au).
