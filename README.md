# Meadow Cup Soccer

![make.fun bounty](https://make.fun/badge/best-soccer-game-20261207-1600.svg)
![rank](https://make.fun/badge/best-soccer-game-20261207-1600/GGOY123/meadow-cup-soccer/rank.svg)
![reward](https://make.fun/badge/best-soccer-game-20261207-1600/GGOY123/meadow-cup-soccer/reward.svg)

An entry in the make.fun bounty [Make the best soccer game](https://make.fun/c/best-soccer-game-20261207-1600).

Bounty page: https://make.fun/bounty/best-soccer-game-20261207-1600 — a make.fun competition entry, built and judged on make.fun.

Meadow Cup Soccer is a two-minute 5-a-side cup final: Meadow in teal and white against Ember in coral and charcoal. You drive the Meadow player nearest the ball while your teammates hold their shape and offer pass lanes, and Ember presses with its nearest player and screens the lane with the next. Pass into space to shape a move, sprint sparingly because stamina fades, charge a shot and watch it rise on its arc over the diving keeper — the crowd surges while the ball is still in the air, and erupts when it crosses the line. Level at full time? Golden goal decides the cup.

## Play

Static files, no build step, no network. Serve the `game/` folder with any static HTTP server and open it in a desktop browser:

```
node serve.ts
```

then open http://localhost:8080.

- **WASD / Arrows** — move the highlighted Meadow player (auto-switches to the nearest)
- **Shift** — sprint (drains stamina; walking refills it)
- **Space / J** — pass to the best open lane (dashed on screen)
- **Hold K / L or mouse, release** — charged shot toward the aim reticle; the ball rises
- **E / X** — tackle to win the ball back
- **P** — pause · **R** — restart · **M** — mute

Goals restart with a kickoff; balls out of play restart as a throw-in, corner or goal kick. No offside and no fouls, so the match never stalls. The full-time screen shows shots, passes, tackles and possession.

## Hand-in

`main.ts` (Node 22) copies `game/` and `screenshots/` to the output directory and writes `dossier.json` with the vendored make.fun library:

```
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Structure

- `game/src/config.js` — pitch geometry, pacing, palette
- `game/src/teams.js` — kits, formations, player records
- `game/src/physics.js` — ball flight with height, posts, body contact
- `game/src/ai.js` — team shape, pressing, keeper, pass lanes, shooting
- `game/src/input.js` — keyboard and mouse, latched actions
- `game/src/match.js` — clock, goals, restarts, golden goal, stats
- `game/src/render.js` — striped pitch, players, crowd, confetti
- `game/src/hud.js` — scoreboard, clock, stamina, commentary, full-time screen
- `game/src/audio.js` — synthesized whistle, kicks and crowd
- `game/src/shots.js` — staged screenshot scenes through the real rules
- `game/src/main.js` — boot and the fixed-step game loop

MIT licensed. An original game: its own teams, names, art and sounds. Screenshots are staged through the game's real rules (`?shot=cover|goal|tactics|fulltime`).
