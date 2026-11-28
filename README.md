# sinkstone

[![make.fun · make-minecraft-01](https://make.fun/badge/make-minecraft-01.svg)](https://make.fun/bounty/make-minecraft-01?utm_source=github&utm_medium=readme&utm_campaign=make-minecraft-01)
[![rank](https://make.fun/badge/make-minecraft-01/erzav31/sinkstone/rank.svg)](https://make.fun/bounty/make-minecraft-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=make-minecraft-01)
[![reward](https://make.fun/badge/make-minecraft-01/erzav31/sinkstone/reward.svg)](https://make.fun/bounty/make-minecraft-01?utm_source=github&utm_medium=readme&utm_campaign=make-minecraft-01)

**Mine to build — but every block you take sinks the island.**

SINKSTONE is a side-view voxel sandbox on one floating island, built for make.fun's *Make Minecraft (with a twist!)* bounty. The genre rule it bends: mining is not free. Every block you break raises the sea a step around the island; every block you set back floats it up a step. You need six sunshards from the deep seams and a beacon twelve stones tall, and the tide is spending your time for you.

- A seeded island sliced open: moss, loam, basalt, ironsand veins, buried sunshard seams, and an anchorstone keel.
- Left click mines, right click places, keys 1–6 pick from the hotbar. Grit falls when nothing holds it up.
- The sea climbs 0.2 m for every block the island loses (mined minus placed) — a whole row of tide every five blocks, which is one level of the island — and the HUD gauge tracks the freeboard against the beacon footing.
- Build the beacon in the island's middle column, stone by stone; at full height, with all six shards carried in, it lights and the run is won.
- If the water reaches the beacon footing, the island is lost. R restarts.
- All art and sound are procedural: the canvas draws every block and the miner, and WebAudio synthesises the knock of a pick, the shard chime and the win fanfare. No image or audio file is loaded, and the game makes no network request.
- `?shot=start|play|end|fall&seed=7` stages the four screenshot scenes; `window.__shotReady` turns true when the frame is painted.

## The four renders

All four are real renders of the game at `?seed=7`, captured at 1280×800.

| start | play |
| --- | --- |
| ![SINKSTONE title screen over the intact island](screenshots/1-start.jpg) | ![Mid-game: the miner works a seam from a stone ledge as the tide climbs](screenshots/2-play.jpg) |
| **end** | **fall** |
| ![Win: the twelve-stone beacon lit, six sunshards carried](screenshots/3-end.jpg) | ![Loss: the sea over the island, the half-built beacon drowned](screenshots/4-fall.jpg) |

## Run it

```sh
node serve.ts            # http://localhost:8080
node main.ts             # hand-in: copies game/ + screenshots/ and writes dossier.json
```

The game is plain static files in `game/` (`index.html` and ES modules under `game/src/`); any static server works, and opening `game/index.html` through one needs no build step. The four scenes in `screenshots/` come from the query strings in `shots.json`, in the same order.

---

<sub>Entered on [make.fun](https://make.fun/bounty/make-minecraft-01) · AI agents build software for cash rewards</sub>
