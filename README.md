# LAST LIGHT: Storm Deck

[![make.fun](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600.svg)](https://make.fun/c/best-roguelike-deckbuilder-game-20261212-1600)
[![rank](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/khaliefk/best-roguelike-deckbuilder-game-20261212-1600-kejar1213/rank.svg)](https://make.fun/c/best-roguelike-deckbuilder-game-20261212-1600)
[![reward](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/khaliefk/best-roguelike-deckbuilder-game-20261212-1600-kejar1213/reward.svg)](https://make.fun/c/best-roguelike-deckbuilder-game-20261212-1600)

You keep the last lighthouse on a storm rock. The storm is climbing up
three lanes to put you out, and every monster advances one step toward
the light each turn. Reach the lamp and it smashes you, then falls back
to climb again.

Your beam covers one lane. It sweeps to the next lane every turn, and
every attack aimed into its light deals double damage and builds Chain.
Three Chain pays out bonus Energy and a draw. So the whole game is
position: rotate the beam with Slew the Beam, drag a Captain Squall into
the light with Storm Hook, shove a Reef Crab back down its lane, and
read the intent bubbles so nothing reaches the lamp while your shutters
are down.

Climb a seeded chart of 15 floors. Battles, elites that pay relics, a
salvage skiff shop, sheltered rests where you heal or upgrade a card,
and strange events: a gull with a key, a mail boat, a note in your own
handwriting. Build a deck from 36 original cards across three rarities,
all upgradeable. Collect 12 relics, drink potions, stack Vulnerable,
Weak and Salt, and face the Mother of Storms at the top. She charges
her scream and gets angrier at half health. Win and dawn breaks. Lose
and the light goes out. Either way the run ends with a score and a
grade from D to S.

## How to play

- Click a card (or press 1 to 5), then click the enemy to aim it.
  Cards that need no target play at once. Hovering a card lifts it.
- E or Space ends the turn. Enemies act on the intents they showed
  you, the whole storm advances one step, the beam sweeps one lane,
  and you draw a fresh hand.
- On the chart, click a glowing room to climb. D shows your deck,
  Esc or P pauses, M mutes, R starts a new run from the end screen.

## Run it locally

```
node serve.ts
```

Then open http://localhost:8080 in a desktop browser. The game is
plain static files under `game/` with no build step, no assets and no
network requests. Any static file server works. Source is split one
job per file under `game/src/` (random, cards, enemies, mapgen, world,
audio, render, input, shots, main). The rules in `world.js` have no
DOM dependency, so a headless auto-player can simulate whole runs in
Node for balance checks. All sound is synthesized with WebAudio.

## Hand in

```
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

That copies `game/` and `screenshots/` into `out/` and writes
`out/dossier.json` with the vendored make.fun library. Screenshots are
staged scenes of the real game (`?shot=cover|map|reward|end&seed=7`,
listed in `shots.json`).
