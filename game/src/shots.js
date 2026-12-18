// Screenshot staging behind ?shot=mid|title|win|loss. Each scene builds a legal
// duel state with the real engine objects (hands, intent, combo, HP, timer) so the
// frame is exactly what the game renders mid-play; the same seed gives the same frame.
import { makeCard } from './cards.js';
import { newDuel, startRound } from './engine.js';

function setHand(state, who, specs) {
  state[who].hand = specs.map(([suit, value], i) => makeCard(suit, value, i + 7));
}

/** Stage the named scene and return the overlay kind to show (or null). */
export function stageShot(name, seed = 7) {
  const state = newDuel({ seed, difficulty: 'keeper' });
  if (name === 'title') {
    startRound(state);
    state.phase = 'title';
    state.message = "Counter the Keeper's suit: Ember burns Leaf, Leaf roots Stone, Stone dams Tide, Tide douses Ember.";
    return { state, overlay: 'title' };
  }
  if (name === 'win' || name === 'loss') {
    state.round = name === 'win' ? 9 : 11;
    state.timer = name === 'win' ? 41 : 18;
    state.score = name === 'win' ? 1240 : 640;
    state.combo = name === 'win' ? 3 : 0;
    state.comboSuit = name === 'win' ? 'ember' : null;
    setHand(state, 'keeper', [['tide', 8], ['leaf', 5], ['stone', 9], ['ember', 4]]);
    setHand(state, 'player', [['ember', 9], ['leaf', 7], ['tide', 6], ['stone', 3]]);
    state.energy = 4; state.maxEnergy = 7;
    state.intent = { cardId: state.keeper.hand[0].id, suit: 'tide', low: 7, high: 9 };
    if (name === 'win') {
      state.keeper.hp = 0; state.player.hp = 14; state.winner = 'player';
      state.clash = { keeperCard: makeCard('leaf', 8, 21), playerCard: makeCard('ember', 10, 22) };
      state.message = '🔥 Sunheart wins 15–8: Keeper takes 9 damage!';
    } else {
      state.keeper.hp = 17; state.player.hp = 0; state.winner = 'keeper';
      state.clash = { keeperCard: makeCard('tide', 10, 23), playerCard: makeCard('ember', 7, 24) };
      state.message = '🌊 Ocean Heart wins 13–7: you take 8 damage!';
    }
    state.phase = 'over';
    return { state, overlay: name };
  }
  // mid (cover): round 7, combo burning, Keeper intent telegraphed, counter selected.
  state.round = 7;
  state.timer = 38;
  state.keeper.deck = state.keeper.deck.slice(0, 24);
  state.player.deck = state.player.deck.slice(0, 23);
  state.score = 860;
  state.combo = 3;
  state.comboSuit = 'ember';
  state.lastValue = 6;
  state.keeper.hp = 14;
  state.player.hp = 21;
  state.player.shield = 5;
  state.energy = 6; state.maxEnergy = 7;
  setHand(state, 'keeper', [['leaf', 8], ['tide', 5], ['stone', 10], ['ember', 3], ['leaf', 6]]);
  setHand(state, 'player', [['ember', 9], ['tide', 7], ['leaf', 4], ['stone', 8], ['ember', 6]]);
  state.intent = { cardId: state.keeper.hand[0].id, suit: 'leaf', low: 7, high: 9 };
  state.selectedId = state.player.hand[0].id;
  state.clash = { keeperCard: makeCard('leaf', 6, 31), playerCard: makeCard('ember', 6, 32) };
  state.message = '🔥 Ember 6 countered Leaf 6 last round (−8). Now counter Leaf 7–9: your Ember 9 is ready!';
  state.phase = 'aim';
  return { state, overlay: null };
}
