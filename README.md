# Rocket Rickshaw — Desi Delivery

Chase-cam rickshaw food-delivery game. Drive through traffic, dodge cows
and wedding processions, honk everything out of the way, rocket-boost,
deliver the food while it's hot, earn rupees, upgrade the rickshaw.

## How it was built
Dawud's workflow (`~/workspace/custom-skills/game-build-workflow/WORKFLOW.md`):
all art generated from code in Blender headless (no asset stores, no stock,
no AI images), pre-rendered to sprite sheets, vanilla JS + 2D canvas PWA,
phone-first portrait. Gameplay/HUD follow Dawud's inspo image (behind-the-
rickshaw chase view, steering wheel, horn + rocket buttons, order card,
minimap). Home screen is Dawud's exact image, unmodified, with invisible
buttons over the drawn ones.

- `index.html` — shell, HUD, panels
- `game.js` — runtime (pseudo-3D road, traffic, orders, shop, save)
- `img/` — WebP sprite sheets + `world.json` manifest + home screen

No external assets used. A realistic PBR tuk-tuk model Dawud offered and
free Sketchfab assets were deliberately not used: style consistency with
his Pixar/toy home screen + inspo, and payload budget. All geometry is
original code (`drafts/hero_scene.py` primitives, `drafts/render_chase.py`).

## Play
Serve the folder statically and open `index.html` on a phone (portrait).
Steering wheel bottom-left (or drag the road), horn + rocket bottom-right,
pause top-left for upgrades/settings. Progress saves in localStorage.
