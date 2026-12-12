# RIFTBOUND: LAST SENTINEL

A browser-based third-person 3D action-adventure. This repository keeps its existing KayKit and Kenney asset packs; the game loads those assets from the repository's public GitHub raw-content URLs.

## Game loop

Choose a Knight, Rogue, Mage or Ranger. Clear the guardians protecting three magical rifts, seal each rift, then defeat the Rift Warden in the central plaza. Combat earns experience, level-ups improve the player, and defeated guardians can drop health and stamina pickups.

## Controls

- WASD / arrow keys: move
- Mouse: rotate camera
- Left mouse: attack
- Right mouse / R: guard
- Shift: sprint
- Space: jump
- Q: class ability
- E: seal a cleared rift
- Esc: pause

Touch devices use the on-screen movement stick, camera drag and action controls.

## Run locally

The game source is stored in the repository as a split compressed archive. Reconstruct it at the repository root:

```bash
cat riftbound-source.parts/part-*.bin > /tmp/riftbound-source.tar.xz
tar -xJf /tmp/riftbound-source.tar.xz -C .
npm install
npm run dev
```

Use `npm run build` for a production build; Vite writes the site to `dist/`.

## Render

The included `render.yaml` defines a static site. Its build command reassembles and extracts the source archive, installs the dependencies, runs the Vite production build, and publishes `dist/`. No database, game server or API keys are required.

## Asset sources

The game references the existing KayKit Adventurers, KayKit Fantasy Weapons and Kenney City Kit Roads assets. Preserve their current paths in this repository. The supplied asset pack license files are the authoritative license notices; the included packs use CC0 1.0.

## Project systems

The extracted source contains:
- `src/engine.js`: Three.js renderer, GLTF loading, animation binding, input and effects.
- `src/world.js`: city environment, collisions, rifts and world animation.
- `src/game.js`: player classes, enemies, combat, abilities, progression and boss encounter.
- `src/main.js`: boot sequence, HUD and game-state UI.
- `src/style.css`: responsive interface and touch layout.
- `index.html`: game shell.

This is a client-side single-player game. WebGL 2 and a recent browser are recommended.
