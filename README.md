[![turkey-run-game-01](https://make.fun/badge/turkey-run-game-01.svg)](https://make.fun/c/turkey-run-game-01)
[![rank](https://make.fun/badge/turkey-run-game-01/sholaah/turkey-run-game/rank.svg)](https://make.fun/c/turkey-run-game-01)
[![reward](https://make.fun/badge/turkey-run-game-01/sholaah/turkey-run-game/reward.svg)](https://make.fun/c/turkey-run-game-01)

# Gobble Run — The Great Turkey Escape

Thanksgiving is coming. The farmer wants dinner. **You are dinner** — unless you
reach the forest.

A complete, original turkey escape game that plays offline in a desktop browser
from its own files. No build step, no network requests, no libraries: plain
canvas 2D, hand-drawn art, and synthesized WebAudio sound.

## How to play

- **Move** — Arrow keys / WASD (or drag on touch)
- **Sprint** — Hold Shift. Faster, but it drains stamina and makes noise — the
  farmer hears you coming.
- **Dash** — Space (or the DASH button). A quick burst, briefly untouchable.
- **Hide** — E near a haystack (or the HIDE button). The farmer loses your trail.
- **Pause** — P • **Mute** — M

Grab corn for points — **5 corn unlock each gate**, so you have to roam the farm
and be seen doing it — dodge the farmer's thrown carving knives, keep out of the
hot oven, and escape through three places that grow harder: **the Farmyard →
the Barn (the farm dog is loose) → the Kitchen**. Reach the gate in each stage;
the back door of the kitchen is freedom. Three lives. Caught three times and
you are Thanksgiving dinner.

## The farmer

He patrols the farm, and he is not stupid: when he sees you (or hears you
sprinting) his alert fills and he gives chase; lose him and he searches your
last known spot; get close to the gate and he cuts between you and the way
out. While chasing he winds up and throws a carving knife — watch for the
flash and sidestep it.

## Play it

```sh
node serve.ts
# open http://localhost:8080
```

## Entry

Built for the [make.fun turkey-run-game-01 bounty](https://make.fun/c/turkey-run-game-01)
("Make the best turkey escape game"). `main.ts` copies `game/` and
`screenshots/` to `/output` and writes `dossier.json` with the kit's vendored
library. Screenshots in `screenshots/` are real renders of this game's own
code (see `shots.json` for the scenes).

## License

MIT — see [LICENSE](LICENSE).
