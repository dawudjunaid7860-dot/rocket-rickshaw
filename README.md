# Rocket Rickshaw — Desi Delivery

Real-time 3D chase-cam rickshaw food-delivery game. Drive through traffic,
dodge cows and wedding processions, honk everything out of the way,
rocket-boost, deliver the food while it's hot, earn rupees, upgrade the
rickshaw.

## How it was built
Dawud's order (2026-12-18): "proper 3d buildings and stuff not flat pics…
best graphics animations gameplay and looks". The v1 pre-rendered-sprite
renderer was replaced with real-time 3D (Three.js, bundled locally — no
CDN, no build step). All geometry and textures are generated from code:
chunky toy/Pixar-style pastel Indian street, procedural canvas textures
(road, sidewalks, striped awnings, building facades, sign boards, skyline),
warm sun + soft shadows, ACES tone mapping, fog depth. No asset stores, no
stock, no AI images. A realistic PBR tuk-tuk model Dawud offered and free
Sketchfab assets were deliberately not used: style consistency with his
home screen + gameplay inspo image, and payload budget.

Gameplay/HUD follow Dawud's inspo image (behind-the-rickshaw chase view,
steering wheel, horn + rocket buttons, order card with FOOD HOT bars,
minimap). Home screen is Dawud's exact image, unmodified, with invisible
buttons over the drawn ones. Vertical everywhere: on a computer the
vertical play area fits the screen height, centred, with blurred home-art
side fill.

- `index.html` — shell, HUD, panels
- `game.js` — runtime (3D world, traffic, orders, shop, save, sounds)
- `three.min.js` — Three.js r160 (MIT licence, header retained)
- `img/home-screen.png` — Dawud's exact home screen image

## Play
Serve the folder statically and open `index.html`. Phone portrait or
computer (vertical fit). Steering wheel bottom-left (or drag the road),
horn + rocket bottom-right, pause top-left for upgrades/settings.
Keyboard: A/D or arrows steer, Space horn, Shift/W/↑ rocket boost.
Progress saves in localStorage.
