# Ember & Tide — Suit-Cycle Duel

A complete original card duel in the browser. Four suits chase each other in a
cycle — Ember burns Leaf, Leaf roots Stone, Stone dams Tide, Tide douses Ember.
Every round the Keeper telegraphs its next suit and value band, face up, so you
can read it and counter it for +3 power. Chain wins in one suit to build combo
damage, echo last round's value for another +3, pay lanterns to play, discard
for energy, and unleash the gifts on 9s and 10s: burn, bloom, aegis, mend.
First to drop the other from 30 HP to 0 wins the lantern.

Play: `node serve.ts`, then open http://localhost:8080. Mouse or keys 1–5,
Enter to play, D to discard, H for help, M to mute. Three difficulties,
60-second round timer, WebAudio synth sounds, fully offline static files
under `game/` with no build step and no network requests. The royal lantern
table adds a permanent suit-cycle panel and a live power forecast that breaks
down counter, combo and echo bonuses against the Keeper's telegraphed range,
plus deck/discard counts and difficulty at a glance. The photorealistic
lantern-table edition adds a rich felt-and-lantern backdrop and glossy
suit-tinted foil cards while keeping every marker readable.

Source split by job: `game/src/cards.js` (suits, costs, gifts),
`game/src/engine.js` (rules, intent, Keeper AI), `game/src/render.js`
(table, cards, overlays), `game/src/audio.js` (synth sounds),
`game/src/shots.js` (screenshot staging), `game/src/main.js` (input + timer),
`game/src/table.css` (night-table look).

[![make.fun · best-card-game-20261218-0000](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/elisa-imoet/ember-and-tide-duel/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/elisa-imoet/ember-and-tide-duel/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
