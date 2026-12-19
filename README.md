# Rocket Rickshaw — Desi Delivery

Real-time 3D chase-cam rickshaw food-delivery game. Drive through traffic,
dodge cows, honk everything out of the way, rocket-boost, deliver the food
while it's hot, earn rupees, upgrade the rickshaw.

## Asset rebuild (2026-12-19)
Dawud's verdict on the coded-geometry version: runs smooth, looks a little
cheap. He picked assets from a shortlist: rickshaws R1 (Chennai Auto) + R5
(Auto Rickshaw 1980's), all five building packs B1–B5, no people yet.

Downloaded and integrated:
- **B2 Retro Town Buildings Low Poly 3D** by Kayque Rotondo — CC0 1.0
  (public domain). Street shops, low-rise buildings, office/seafront blocks,
  parked car, street light. Source: https://kkyqr.itch.io/retro-town-buildings-low-poly-3d
  (fetched via the author's GitHub mirror).
- **B3 Low Poly City Kit** by Kayque Rotondo — CC0 1.0 (public domain).
  Corner shop, mixed-use/apartment/economy buildings, gallery, hotel, cars,
  taxi, palm/yellow-ipe trees, kiosk. Source: https://github.com/kayquer/kit-cidade-lowpoly

Buildings/cars/trees from both packs are recoloured into one pastel palette
and dressed with sign boards (CHAI/SWEETS/BIRYANI…), striped awnings and
bougainvillea so they read as one Indian street. Coded buildings remain as
an offline fallback if the GLBs fail to load.

Not yet fetched (need a browser download flow / login — pending):
- R1 Chennai Auto + R5 Auto Rickshaw 1980's (Sketchfab, download needs a
  free Sketchfab account). Hero/traffic rickshaws are upgraded coded models
  meanwhile (chrome bumpers/trim, plate, white-walls, scalloped canopy).
- B1 Low Poly City Builder (itch.io), B4 Pocket Diorama sampler (itch.io),
  B5 lowpoly.download free pack — direct download not available without
  the sites' JS download flow.

People: street pedestrians, wedding procession, stall vendors, scooter
riders and the delivery customer are removed until the people-assets round
(Dawud's order). The simple coded driver stays in the hero rickshaw.

## How it was built
Real-time 3D (Three.js r160 bundled locally, MIT; GLTFLoader from three.js
examples, MIT, adapted to the global build in `gltf-loader.js`). No CDN, no
build step. Road/stalls/cow/monkey/archway/sky/signs are procedural code +
canvas textures. Warm sun + soft shadows, ACES tone mapping, fog depth.
Static geometry is merged per street segment (asset geometry included) to
keep draw calls low on phones.

Gameplay/HUD follow Dawud's inspo image (behind-the-rickshaw chase view,
steering wheel, horn + rocket buttons, order card with FOOD HOT bars,
minimap). Home screen is Dawud's exact image, unmodified, with invisible
buttons over the drawn ones. Vertical everywhere: on a computer the
vertical play area fits the screen height, centred, with blurred home-art
side fill.

- `index.html` — shell, HUD, panels, credits line
- `game.js` — runtime (3D world, traffic, orders, shop, save, sounds)
- `three.min.js` — Three.js r160 (MIT licence, header retained)
- `gltf-loader.js` — three.js GLTFLoader (MIT), global-build adaptation
- `assets/*.glb` — CC0 models listed above (21 files, ~860 KB)
- `img/home-screen.png` — Dawud's exact home screen image

## Credits
Buildings, cars and trees: Retro Town Buildings + Low Poly City Kit by
Kayque Rotondo, CC0 1.0. Three.js + GLTFLoader: three.js authors, MIT.

## Play
Serve the folder statically and open `index.html`. Phone portrait or
computer (vertical fit). Steering wheel bottom-left (or drag the road),
horn + rocket bottom-right, pause top-left for upgrades/settings.
Keyboard: A/D or arrows steer, Space horn, Shift/W/↑ rocket boost.
Progress saves in localStorage.
