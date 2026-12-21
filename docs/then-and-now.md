# Then and now: how the reconstructions are made

The then-and-now view on [3dwrecks.southernoceanexploration.com](https://3dwrecks.southernoceanexploration.com/) shows a wreck as we scanned it beside a reconstruction of the ship as she was in service, fitted to the scan. In the browser a divider splits the screen between the two; in VR and AR you fade from one to the other.

The reconstruction code is not part of BelowJS. It sits on top of the viewer in our site.

## What it is, and what it isn't

- **Parametric, not modelled.** Nothing is built in a 3D package. The browser generates the ship at load time from a data file of a few hundred lines: dimensions, placement on the scan and the layout of the upperworks. Change a number, reload, look.
- **No image textures.** Plating, planking, paint and weathering are drawn on canvases in the browser.
- **Indicative.** The hull comes from registered dimensions and, where they exist, builder's plans. The upperworks come from photographs and from what vessels of the same type and period share. Positions read off photographs are approximate, and the view says so.

## 1. Prepare the scan

The reconstruction is fitted in the scan's own coordinates, so the scan has to be trustworthy first.

- **Real scale.** Scale from a dimension you can defend: a measured length on site, a scale bar, or a registered dimension matched to a feature that survives. Record which one you used.
- **Level.** Photogrammetry exports come out at whatever tilt the software chose. Fit a plane to the seabed and rotate it flat. The edge of the scan is usually sand, so grid the model from above, take the lowest point in each cell along the outline, fit a least-squares plane, then refit without the outliers (a hanging plate, a scour hole).
- **Tell sand from wreck.** Once the seabed plane is known, a mesh is sand if nearly all of its vertices lie close to the plane. You need this split later, because the sand stays put while the wreck is swapped or dimmed.

## 2. Find the ship in the wreck

This is the step that decides whether the result is any good.

- **Datums.** Pick features that survive wrecking and that you can also place on the ship as built: the boiler, engine bed, propeller shaft line, sternpost and rudder, stem. A boiler's position relative to the registered length is a strong constraint, and often the best one you will get.
- **The ship frame.** Define the ship in her own frame: x forward along the keel, y up from the keel, z to starboard, in metres. Its origin is a point on the keel at a chosen station. Then measure, in the scan's coordinates, that keel point and the three unit vectors of the frame. Those four values place the whole reconstruction, and because the vectors carry the wreck's list and trim, the hull lies as the wreck lies.
- **Wrecks aren't rigid.** Hulls twist and settle, and the list often changes along the length (one of ours lies about 36 degrees to port aft and about 30 degrees at the bow). Describe the departure as a piecewise-linear function of x: at a few stations, a change in roll plus a small shift up and to starboard. Bend every vertex by it in the ship frame before the frame transform. Markers and labels placed in the ship frame must go through the same bend.
- **Iterate by eye.** Fit at partial opacity and from several angles: square along the keel, from above, and in section at each datum. Check the stem, the sternpost, the funnel over the boiler and the deck edge against the surviving shell. Expect many small passes.

## 3. Build the hull from numbers

The hull is a single surface generated from functions of the distance along the keel, x, and a girth parameter running from the keel to the deck edge.

- **Plan (half-breadth).** A round stern (part of a circle about the half beam), a parallel middle body, and a bow defined by its length as a fraction of the hull and a fullness exponent. A higher exponent keeps the beam further forward, which suits tugs and small steamers.
- **Profile.** The deck at side plus a sheer that rises towards each end, usually more forward than aft. Raised decks (quarterdeck, forecastle) are steps over given ranges of x, and the shell plating runs up to them.
- **Bottom line.** A flat keel; a forefoot that rounds up into a near plumb stem; aft, the counter overhanging a round stern, with the open aperture for the propeller between the propeller post and the sternpost, and the keel running on beneath as the sole piece.
- **Section.** A rounded bilge low down and wall sided above. A superellipse over the lower part of the depth does it with one parameter. Fine the lower hull away over a run towards the propeller post.
- **Stations.** Evenly spaced stations, plus pairs either side of every discontinuity (aperture edges, deck breaks). Without them the edges smear.

Length, beam and depth come from the register. Sheer, counter, bow shape and raised decks come from plans if you can find them, otherwise from broadside photographs.

## 4. Upperworks and fittings

Everything above the deck is a list in the data file, each item built from a handful of primitives (boxes, cylinders, tubes) placed in the ship frame:

engine and boiler casing, deckhouses, wheelhouse (ours has an interior you can step into), funnel with rake, guys and steam pipe, masts with rake, standing rigging and ratlines, derricks, cowl ventilators, hatches, windlass, bitts, boats in chocks with davits, anchors in their hawse pipes, sidelights, name boards, and for tugs the towing hook, towing bows and quarter bitts.

- **Positions from photographs.** Use broadside views, scale them by a known length, and measure features against others at the same distance from the camera. Note each one as measured, inferred or assumed.
- **Fill gaps with type knowledge.** Vessels of a type and period share layouts for practical reasons (a tug's tow hook near amidships so she pivots under tow, for example). Use that where the record is silent, and record that you did.

## 5. Surfaces without image files

- **Procedural canvases.** Draw each material on a canvas at load time: plate seams and rivet lines, plank seams, timber grain, paint with weathering. Use a seeded random generator so the textures come out the same on every load.
- **UVs in metres.** Project each vertex's position along its face's dominant axis (box projection), so texture density is the same everywhere and nothing needs unwrapping.
- **Colours.** Take tones from photographs where they show them, and period practice where they don't. If a vessel's colours are not recorded, say so.

## 6. Showing both

**Browser: the divider.** Draw the scene twice each frame with scissor rectangles. The left of the divider shows the reconstruction with the scanned wreck hidden; the right shows the wreck with the reconstruction hidden. The sand is drawn in both, so the seabed runs straight across the divider. Both passes use the same camera, so the two halves line up exactly as you orbit. Wrapping the renderer's render call keeps the viewer's own loop unchanged.

**VR and AR: a crossfade.** Stereo can't be split down the middle, so a thumbstick press fades between the two over a second or two: the wreck's material colours dim towards dark while the reconstruction's opacity rises.

- **Watch transparency.** Fading needs transparent materials, but transparent materials sort badly. Switch the reconstruction back to opaque once it is fully in, and only use transparency while it is fading. Glass keeps its own low opacity.
- **Leave the sand alone** when dimming, so the seabed doesn't flicker.

## 7. Honesty

Label the reconstruction as indicative wherever it is shown, cite the sources in the view, and keep a written account of which parts are measured, which are read off photographs and which are assumed. A reconstruction that looks convincing is more persuasive than the evidence behind it, so the labelling matters more as the model gets better.

## The data file, in outline

One JSON file per wreck. Keys, without values:

| Key | What it holds |
| --- | --- |
| `name`, `built` | Display name and build year |
| `seabedDepth` | Depth of the sand, for the dive gauge and the sea surface |
| `pois` | Points of interest: position (scan or ship frame), title, text, sources |
| `ghost.keel`, `ghost.forward`, `ghost.up`, `ghost.starboard` | The ship frame in scan coordinates |
| `ghost.stern`, `ghost.bow`, `ghost.beam`, `ghost.depth` | Extent along x, and the registered dimensions |
| `ghost.twist` | Stations along x with roll, up and starboard departures |
| `ghost.hull` | Deck at side, bulwark, sheer, counter, aperture, bow length and fullness, raised decks, waterline |
| `ghost.casing`, `ghost.deckhouses`, `ghost.wheelhouse` | Upperworks layout |
| `ghost.funnel`, `ghost.masts`, `ghost.rigging`, `ghost.vents`, `ghost.hatches` | Funnel, masts and their gear |
| `ghost.windlass`, `ghost.bitts`, `ghost.anchors`, `ghost.boats` | Deck fittings |
| `ghost.colours`, `ghost.name` | Paint scheme and name boards |
| `ghost.label`, `ghost.note`, `ghost.photoSource` | The indicative label and the sources shown in the view |
