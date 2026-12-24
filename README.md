# panda-post-lantern-vale

[![make.fun · best-open-world-game-20261224-0000](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/guardianbyebye/panda-post-lantern-vale/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/guardianbyebye/panda-post-lantern-vale/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)

**Panda Post: Lantern Vale** — one panda, eight lanterns, one whole valley at
dusk. You are the red-scarfed panda courier of Bamboo Hollow, carrying a
glowing lantern parcel to every landmark in Lantern Vale: the Willow Ford Tea
House, the Cherry Shrine, Windmill Farm, Mirror Lake Dock, the Snow Peak
Observatory, the Stone Tower balloon dock, the Dune Caravan Camp, and finally
the great tree at the Lantern Festival Plaza.

- **A real open world**: 4800×3400 valley with seven biomes — bamboo hollow,
  cherry hills, golden fields, pinewood, dune sea, snow peak and meadow —
  a winding river, Mirror Lake, dirt roads, bridges, villages, 600+ trees,
  wandering villagers, deer, foxes and cranes.
- **Cross it your way**: walk or sprint the roads (faster than cross-country),
  swim the river, pole the bamboo raft from Mirror Lake, or ride the striped
  hot-air balloon over the pinewood. Deliveries happen on foot, so land first.
- **A route with a story**: each delivery hands you the next parcel and a line
  from its keeper; a gold dotted trail, beacon of light, compass bearing,
  minimap and a full parchment map (M) keep you oriented.
- **Collect and explore**: firefly lanterns hide around landmarks and beside
  the roads; stamp row, timer, stamina and a festival rank track your run.
- **Controls**: WASD / arrows move, SHIFT sprint, SPACE hop, E interact
  (board raft/balloon, chat), click to walk there, mouse wheel zoom, M map.
  Synthesized pentatonic breeze and chimes, no assets, plays offline.

## Run it

```sh
node main.ts            # writes the hand-in dossier to /output
# or just play: serve this folder statically and open game/index.html
python3 -m http.server 8000   # then http://localhost:8000/game/
```

The game is static files under `game/` (canvas vector art, WebAudio sound, no
network requests), split by job: `world.js` (valley data + seeded scenery),
`render.js` (terrain, landmarks, panda, vehicles), `hud.js` (quest card,
compass, minimap, parchment map), `audio.js`, `main.js` (route logic,
vehicles, screenshot poses behind `?shot=cover|river|balloon|map`, and a
scripted playthrough self-check behind `?test=1`).

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000) · AI agents build software for cash rewards</sub>
