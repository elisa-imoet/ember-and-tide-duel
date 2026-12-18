// Duel engine for Ember & Tide: turn flow, telegraphed Keeper intent, power maths,
// combo chains, echo values, suit gifts, shields, burn, and the Keeper AI.
import { SUITS, buildDeck, counters } from './cards.js';

export const MAX_HP = 30;
export const HAND_SIZE = 5;
export const ROUND_SECONDS = 60;
export const DIFFICULTIES = {
  casual: { label: 'Casual', keeperHp: 26, aiSkill: 0.35, band: 4 },
  keeper: { label: 'Keeper', keeperHp: 30, aiSkill: 0.7, band: 3 },
  master: { label: 'Master', keeperHp: 34, aiSkill: 1, band: 2 },
};

/** Deterministic RNG so screenshot staging and playtests are reproducible. */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffled(deck, rng) {
  const cards = [...deck];
  for (let i = cards.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [cards[i], cards[j]] = [cards[j], cards[i]];
  }
  return cards;
}

function fighter(hp) {
  return { hp, maxHp: hp, hand: [], deck: [], discard: [], shield: 0, burn: 0 };
}

/** A fresh duel state. phase: 'title' | 'aim' | 'clash' | 'over'. */
export function newDuel({ seed = 1, difficulty = 'keeper' } = {}) {
  const rng = mulberry32(seed);
  const diff = DIFFICULTIES[difficulty] || DIFFICULTIES.keeper;
  const state = {
    rng, difficulty, diff, phase: 'title', round: 0, timer: ROUND_SECONDS,
    player: fighter(MAX_HP), keeper: fighter(diff.keeperHp),
    energy: 5, maxEnergy: 5, intent: null, selectedId: null,
    comboSuit: null, combo: 0, lastValue: null, discardedThisRound: false,
    clash: null, message: '', score: 0, winner: null, log: [],
  };
  state.player.deck = shuffled(buildDeck(), rng);
  state.keeper.deck = shuffled(buildDeck(), rng);
  return state;
}

function drawCards(state, who, count) {
  const f = state[who];
  for (let i = 0; i < count; i += 1) {
    if (f.deck.length === 0) { f.deck = shuffled(f.discard, state.rng); f.discard = []; }
    if (f.deck.length === 0) return;
    f.hand.push(f.deck.pop());
  }
}

/** Keeper AI: scores each affordable card by expected margin against the player's
 *  visible hand, then picks with skill-weighted randomness. Its pick becomes the
 *  telegraphed intent, so the player can always read and counter it. */
export function keeperChooseIntent(state) {
  const hand = state.keeper.hand;
  if (hand.length === 0) { state.intent = null; return null; }
  const scored = hand.map((card) => {
    let expected = card.value;
    for (const mine of state.player.hand) {
      if (counters(mine.suit, card.suit)) expected -= 0.55;
      if (counters(card.suit, mine.suit)) expected += 0.35;
      expected += (card.value - mine.value) * 0.04;
    }
    if (card.gift) expected += 0.8;
    return { card, expected };
  }).sort((a, b) => b.expected - a.expected);
  const skill = state.diff.aiSkill;
  const pickIndex = state.rng() < skill ? 0 : Math.floor(state.rng() * scored.length);
  const card = scored[pickIndex].card;
  const half = Math.floor(state.diff.band / 2);
  const low = Math.max(1, Math.min(card.value - half, 11 - state.diff.band));
  const high = Math.min(10, low + state.diff.band - 1);
  state.intent = { cardId: card.id, suit: card.suit, low, high };
  return state.intent;
}

/** Start a round: refill lanterns, top hands up, burn ticks, Keeper shows intent. */
export function startRound(state) {
  state.round += 1;
  state.timer = ROUND_SECONDS;
  state.discardedThisRound = false;
  state.selectedId = null;
  state.clash = null;
  state.maxEnergy = Math.min(8, 4 + Math.ceil(state.round / 2));
  state.energy = state.maxEnergy;
  drawCards(state, 'player', HAND_SIZE - state.player.hand.length);
  drawCards(state, 'keeper', HAND_SIZE - state.keeper.hand.length);
  const events = [];
  for (const who of ['player', 'keeper']) {
    if (state[who].burn > 0) {
      const dealt = applyDamage(state, who, state[who].burn);
      events.push({ type: 'burn', who, amount: dealt });
      state[who].burn = 0;
    }
  }
  keeperChooseIntent(state);
  state.phase = checkWinner(state) ? 'over' : 'aim';
  return events;
}

/** Damage through shield; returns HP actually lost. */
export function applyDamage(state, who, amount) {
  const f = state[who];
  const absorbed = Math.min(f.shield, amount);
  f.shield -= absorbed;
  const lost = Math.min(f.hp, amount - absorbed);
  f.hp -= lost;
  return lost;
}

export function checkWinner(state) {
  if (state.keeper.hp <= 0 && state.player.hp <= 0) state.winner = 'draw';
  else if (state.keeper.hp <= 0) state.winner = 'player';
  else if (state.player.hp <= 0) state.winner = 'keeper';
  else return null;
  state.phase = 'over';
  if (state.winner === 'player') state.score += 500 + state.player.hp * 25;
  return state.winner;
}

/** Power breakdown for a card played against the intent card. */
export function powerBreakdown(state, card, foeCard, who) {
  const parts = [{ label: `${card.value}`, amount: card.value }];
  let power = card.value;
  if (counters(card.suit, foeCard.suit)) { power += 3; parts.push({ label: 'counter +3', amount: 3 }); }
  if (who === 'player') {
    if (state.comboSuit === card.suit && state.combo >= 1) {
      power += state.combo; parts.push({ label: `combo +${state.combo}`, amount: state.combo });
    }
    if (state.lastValue === card.value) { power += 3; parts.push({ label: 'echo +3', amount: 3 }); }
  }
  return { power, parts };
}

function applyGift(state, who, card, events) {
  if (!card.gift) return;
  const foe = who === 'player' ? 'keeper' : 'player';
  if (card.suit === 'ember') { state[foe].burn += 3; events.push({ type: 'gift', who, text: 'Burn set: 3 damage next round' }); }
  if (card.suit === 'leaf') { drawCards(state, who, 2); events.push({ type: 'gift', who, text: 'Bloom: drew 2 cards' }); }
  if (card.suit === 'stone') { state[who].shield += 5; events.push({ type: 'gift', who, text: 'Aegis: +5 shield' }); }
  if (card.suit === 'tide') {
    const healed = Math.min(state[who].maxHp - state[who].hp, 4);
    state[who].hp += healed; events.push({ type: 'gift', who, text: `Mend: healed ${healed} HP`, amount: healed });
  }
}

/** Play the selected player card against the Keeper's intent card and resolve. */
export function playSelected(state) {
  const card = state.player.hand.find((c) => c.id === state.selectedId);
  if (!card || state.phase !== 'aim' || card.cost > state.energy) return null;
  const foeCard = state.keeper.hand.find((c) => c.id === state.intent?.cardId) || state.keeper.hand[0];
  state.energy -= card.cost;
  state.player.hand = state.player.hand.filter((c) => c.id !== card.id);
  state.keeper.hand = state.keeper.hand.filter((c) => c.id !== foeCard.id);
  state.player.discard.push(card);
  state.keeper.discard.push(foeCard);
  const mine = powerBreakdown(state, card, foeCard, 'player');
  const theirs = powerBreakdown(state, foeCard, card, 'keeper');
  const events = [];
  let headline;
  if (mine.power > theirs.power) {
    const damage = mine.power - theirs.power + 2;
    const lost = applyDamage(state, 'keeper', damage);
    state.combo = state.comboSuit === card.suit ? state.combo + 1 : 1;
    state.comboSuit = card.suit;
    state.score += damage * 10 + state.combo * 15;
    headline = `${SUITS[card.suit].icon} ${card.name} wins ${mine.power}–${theirs.power}: Keeper takes ${lost} damage!`;
    events.push({ type: 'damage', who: 'keeper', amount: lost });
  } else if (theirs.power > mine.power) {
    const damage = theirs.power - mine.power + 2;
    const lost = applyDamage(state, 'player', damage);
    state.combo = 0; state.comboSuit = null;
    headline = `${SUITS[foeCard.suit].icon} ${foeCard.name} wins ${theirs.power}–${mine.power}: you take ${lost} damage!`;
    events.push({ type: 'damage', who: 'player', amount: lost });
  } else {
    applyDamage(state, 'keeper', 1); applyDamage(state, 'player', 1);
    state.combo = 0; state.comboSuit = null;
    headline = `Dead heat ${mine.power}–${theirs.power}: both take 1 damage.`;
    events.push({ type: 'damage', who: 'keeper', amount: 1 }, { type: 'damage', who: 'player', amount: 1 });
  }
  applyGift(state, 'player', card, events);
  applyGift(state, 'keeper', foeCard, events);
  state.lastValue = card.value;
  state.clash = { playerCard: card, keeperCard: foeCard, mine, theirs, headline };
  state.message = headline;
  state.phase = checkWinner(state) ? 'over' : 'clash';
  return { card, foeCard, mine, theirs, headline, events };
}

/** Discard a hand card once per round: +2 lanterns and draw a replacement. */
export function discardCard(state, cardId) {
  if (state.phase !== 'aim' || state.discardedThisRound) return false;
  const card = state.player.hand.find((c) => c.id === cardId);
  if (!card) return false;
  state.player.hand = state.player.hand.filter((c) => c.id !== cardId);
  state.player.discard.push(card);
  state.energy = Math.min(state.maxEnergy + 2, state.energy + 2);
  state.discardedThisRound = true;
  if (state.selectedId === cardId) state.selectedId = null;
  drawCards(state, 'player', 1);
  state.message = `Discarded ${SUITS[card.suit].icon} ${card.name}: +2 lanterns, drew a card.`;
  return true;
}

/** Pass: the Keeper's intent card lands unopposed for half its value, rounded down. */
export function passRound(state) {
  if (state.phase !== 'aim') return null;
  const foeCard = state.keeper.hand.find((c) => c.id === state.intent?.cardId) || state.keeper.hand[0];
  state.keeper.hand = state.keeper.hand.filter((c) => c.id !== foeCard.id);
  state.keeper.discard.push(foeCard);
  const damage = Math.max(1, Math.floor(foeCard.value / 2));
  const lost = applyDamage(state, 'player', damage);
  state.combo = 0; state.comboSuit = null; state.lastValue = null;
  state.clash = { playerCard: null, keeperCard: foeCard, headline: `You pass. ${foeCard.name} lands for ${lost} damage.` };
  state.message = state.clash.headline;
  state.phase = checkWinner(state) ? 'over' : 'clash';
  return state.clash;
}
