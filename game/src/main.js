// Ember & Tide entry point: input (mouse + keyboard), the round timer, clash
// sequencing, difficulty choice, and screenshot staging via ?shot=.
import { SUITS } from './cards.js';
import { discardCard, newDuel, passRound, playSelected, startRound } from './engine.js';
import { popDamage, renderOverlay, renderTable, shakeClash } from './render.js';
import { isMuted, sounds, toggleMute } from './audio.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || 7;
let difficulty = 'keeper';
let discardArmed = false;
let state;
let overlayKind = 'title';
let clashTimer = null;

function intentLine() {
  if (!state.intent) return '';
  const suit = SUITS[state.intent.suit];
  return `Keeper will play ${suit.icon} ${suit.name} ${state.intent.low}–${state.intent.high}. Pick a counter!`;
}

function refresh() {
  renderTable(state, { onCard: pickCard });
  renderOverlay(overlayKind, state);
  document.getElementById('discard-btn').classList.toggle('armed', discardArmed);
}

function beginDuel() {
  state = newDuel({ seed: seed + Math.floor(Math.random() * 100000), difficulty });
  overlayKind = null;
  discardArmed = false;
  const events = startRound(state);
  state.message = intentLine();
  sounds.deal();
  refresh();
  return events;
}

function nextRound() {
  if (state.phase === 'over') { finishDuel(); return; }
  const events = startRound(state);
  for (const event of events) {
    if (event.type === 'burn') popDamage(`🔥 −${event.amount}`, event.who, 'hurt');
  }
  if (state.phase === 'over') { finishDuel(); return; }
  state.message = intentLine();
  sounds.deal();
  refresh();
}

function finishDuel() {
  overlayKind = state.winner === 'player' ? 'win' : state.winner === 'keeper' ? 'loss' : 'draw';
  if (state.winner === 'player') sounds.win(); else sounds.loss();
  refresh();
}

function afterClash(result) {
  sounds.play();
  shakeClash();
  for (const event of result?.events || []) {
    if (event.type === 'damage' && event.amount > 0) {
      popDamage(`−${event.amount} HP`, event.who, event.who === 'keeper' ? '' : 'hurt');
      if (event.who === 'keeper') sounds.hit(); else sounds.hurt();
    }
    if (event.type === 'gift') { sounds.gift(); popDamage(event.text, event.who, 'heal'); }
  }
  refresh();
  clearTimeout(clashTimer);
  clashTimer = setTimeout(() => {
    if (state.phase === 'over') finishDuel();
    else nextRound();
  }, 1900);
}

function pickCard(cardId) {
  if (state.phase !== 'aim') return;
  if (discardArmed) {
    if (discardCard(state, cardId)) sounds.discard();
    discardArmed = false;
    refresh();
    return;
  }
  if (state.selectedId === cardId) { playCard(); return; }
  state.selectedId = cardId;
  sounds.select();
  refresh();
}

function playCard() {
  const result = playSelected(state);
  if (result) afterClash(result);
}

function pass() {
  const result = passRound(state);
  if (result) afterClash({ events: [{ type: 'damage', who: 'player', amount: 0 }] });
}

function toggleDiscardArm() {
  if (state.phase !== 'aim' || state.discardedThisRound) return;
  discardArmed = !discardArmed;
  state.message = discardArmed ? '♻ Pick a card to discard for +2 lanterns.' : intentLine();
  refresh();
}

function wireControls() {
  document.getElementById('play-btn').addEventListener('click', playCard);
  document.getElementById('pass-btn').addEventListener('click', pass);
  document.getElementById('discard-btn').addEventListener('click', toggleDiscardArm);
  document.getElementById('start-btn').addEventListener('click', beginDuel);
  document.getElementById('help-btn').addEventListener('click', () => {
    overlayKind = overlayKind === 'title' ? null : 'title';
    refresh();
  });
  document.getElementById('mute-btn').addEventListener('click', (event) => {
    event.currentTarget.textContent = toggleMute() ? '🔇 Muted' : '🔊 Sound';
  });
  for (const btn of document.querySelectorAll('.diff-btn')) {
    btn.addEventListener('click', () => {
      difficulty = btn.dataset.diff;
      for (const other of document.querySelectorAll('.diff-btn')) {
        other.classList.toggle('selected', other === btn);
      }
    });
  }
  window.addEventListener('keydown', (event) => {
    const key = event.key.toLowerCase();
    if (overlayKind && (key === 'enter' || key === ' ')) { event.preventDefault(); beginDuel(); return; }
    if (key >= '1' && key <= '5') {
      const card = state.player.hand[Number(key) - 1];
      if (card) pickCard(card.id);
    } else if (key === 'enter') playCard();
    else if (key === 'd') toggleDiscardArm();
    else if (key === 'h') { overlayKind = overlayKind === 'title' ? null : 'title'; refresh(); }
    else if (key === 'm') {
      document.getElementById('mute-btn').textContent = toggleMute() ? '🔇 Muted' : '🔊 Sound';
    }
  });
}

// Round timer: counts down during aim; timeout passes the round.
setInterval(() => {
  if (!state || state.phase !== 'aim' || overlayKind || params.get('shot')) return;
  state.timer -= 0.25;
  if (state.timer <= 0) { state.timer = 0; pass(); return; }
  renderTable(state, { onCard: pickCard });
}, 250);

const shot = params.get('shot');
if (shot) {
  const staged = stageShot(shot, seed);
  state = staged.state;
  overlayKind = staged.overlay;
} else {
  state = newDuel({ seed, difficulty });
  startRound(state);
  state.phase = 'title';
  state.message = intentLine();
}
wireControls();
refresh();

// Handle for headless playtests: read state, drive real controls.
window.__emberTide = {
  get state() { return state; },
  get overlay() { return overlayKind; },
  beginDuel, playCard, pass, pickCard,
  muted: isMuted,
};
