// DOM rendering for Ember & Tide: cards with huge values and colour+shape suits,
// HP bars, intent banner, clash slots, combo marker, timer and overlays.
import { SUITS, counters } from './cards.js';
import { powerBreakdown } from './engine.js';

const el = (id) => document.getElementById(id);

export function formatTimer(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** Build one card element. opts: {mini, selected, unaffordable, counterTag, keyHint, intent, dealt} */
export function cardElement(card, opts = {}) {
  const suit = SUITS[card.suit];
  const node = document.createElement(opts.clickable ? 'button' : 'div');
  node.className = `card ${card.suit}` + (opts.selected ? ' selected' : '')
    + (opts.unaffordable ? ' unaffordable' : '') + (opts.intent ? ' intent-card' : '')
    + (opts.dealt ? ' dealt' : '');
  node.dataset.cardId = card.id;
  if (opts.clickable) node.type = 'button';
  node.setAttribute('aria-label',
    `${suit.name} ${card.value}, ${card.name}, costs ${card.cost} lanterns${card.gift ? `, gift ${card.gift}` : ''}`);
  node.innerHTML = `
    ${opts.counterTag ? '<span class="counter-tag">COUNTER +3 ⚔</span>' : ''}
    <span class="suit-band"><span>${suit.icon} ${suit.name}</span><span class="cost">🏮 ${card.cost}</span></span>
    <span class="big-value">${card.value}</span>
    <span class="suit-icon">${suit.icon}</span>
    <span class="card-name">${card.name}</span>
    <span class="gift">${card.gift ? suit.giftText : `beats ${SUITS[suit.beats].icon} ${SUITS[suit.beats].name}`}</span>
    ${opts.keyHint ? `<span class="key-hint">[${opts.keyHint}]</span>` : ''}`;
  return node;
}

function renderFighter(state, who) {
  const f = state[who];
  el(`${who}-hp-fill`).style.width = `${Math.max(0, (f.hp / f.maxHp) * 100)}%`;
  el(`${who}-hp-text`).textContent = `${Math.max(0, f.hp)} / ${f.maxHp} HP`;
  const shield = el(`${who}-shield`);
  shield.classList.toggle('hidden', f.shield <= 0);
  shield.textContent = `🛡 ${f.shield}`;
}

/** Full table render from engine state. handlers: {onCard(cardId)} */
export function renderTable(state, handlers = {}) {
  el('round-pill').textContent = `ROUND ${Math.max(1, state.round)}`;
  const timer = el('timer-pill');
  timer.textContent = `⏱ ${formatTimer(state.timer)}`;
  timer.classList.toggle('low', state.phase === 'aim' && state.timer <= 10);
  const combo = el('combo-pill');
  combo.classList.toggle('hidden', state.combo < 2);
  if (state.combo >= 2) combo.textContent = `🔥 COMBO ×${state.combo}`;
  el('score-value').textContent = String(state.score);
  el('difficulty-pill').textContent = `◆ ${state.diff.label.toUpperCase()}`;
  el('player-deck-count').textContent = String(state.player.deck.length);
  el('player-discard-count').textContent = String(state.player.discard.length);
  renderFighter(state, 'keeper');
  renderFighter(state, 'player');
  el('keeper-deck-count').textContent = String(state.keeper.deck.length);
  el('energy-pips').textContent = '🏮'.repeat(Math.min(8, state.energy)) || '·';
  el('energy-text').textContent = `${state.energy} lantern${state.energy === 1 ? '' : 's'}`;

  const intent = state.intent;
  const banner = el('intent-banner');
  if (state.phase === 'aim' && intent) {
    const suit = SUITS[intent.suit];
    banner.textContent = `⚠ Keeper will play ${suit.icon} ${suit.name} ${intent.low}–${intent.high} — counter it!`;
  } else if (state.phase === 'clash') banner.textContent = '⚔ Clash!';
  else if (state.phase === 'over') banner.textContent = state.winner === 'player' ? '🏆 The lantern is yours!' : '🏮 The Keeper keeps the lantern';
  else banner.textContent = 'The Keeper is choosing…';

  const keeperHand = el('keeper-hand');
  keeperHand.replaceChildren(...state.keeper.hand.map((card) =>
    cardElement(card, { mini: true, intent: intent?.cardId === card.id })));

  const playerHand = el('player-hand');
  playerHand.replaceChildren(...state.player.hand.map((card, index) => {
    const node = cardElement(card, {
      clickable: true,
      selected: state.selectedId === card.id,
      unaffordable: card.cost > state.energy,
      counterTag: Boolean(intent && counters(card.suit, intent.suit) && state.phase === 'aim'),
      keyHint: index + 1,
    });
    node.addEventListener('click', () => handlers.onCard?.(card.id));
    return node;
  }));

  const clashKeeper = el('clash-keeper');
  const clashPlayer = el('clash-player');
  if (state.clash?.keeperCard) clashKeeper.replaceChildren(cardElement(state.clash.keeperCard));
  else clashKeeper.innerHTML = '<div class="empty-slot">Keeper<br>card</div>';
  if (state.clash?.playerCard) clashPlayer.replaceChildren(cardElement(state.clash.playerCard));
  else clashPlayer.innerHTML = '<div class="empty-slot">Your<br>card</div>';

  if (state.message) el('arena-message').textContent = state.message;
  const selected = state.player.hand.find((c) => c.id === state.selectedId);
  const forecastMain = el('forecast-main');
  const forecastDetail = el('forecast-detail');
  const forecastVerdict = el('forecast-verdict');
  if (selected && intent && state.phase === 'aim') {
    const foe = { suit: intent.suit, value: intent.low };
    const mine = powerBreakdown(state, selected, foe, 'player');
    const keeperBonus = counters(intent.suit, selected.suit) ? 3 : 0;
    const keeperLow = intent.low + keeperBonus;
    const keeperHigh = intent.high + keeperBonus;
    forecastMain.textContent = `${SUITS[selected.suit].icon} ${selected.name} = ${mine.power} POWER`;
    forecastDetail.textContent = `${mine.parts.map((part) => part.label).join(' + ')}  vs Keeper ${keeperLow}–${keeperHigh}`;
    forecastVerdict.textContent = mine.power > keeperHigh ? '✓ GUARANTEED WIN'
      : mine.power > keeperLow ? '◐ WINNING RANGE' : '⚠ RISKY — FIND A COUNTER';
    forecastVerdict.className = mine.power > keeperHigh ? 'verdict-win'
      : mine.power > keeperLow ? 'verdict-range' : 'verdict-risk';
  } else {
    forecastMain.textContent = state.phase === 'over' ? 'Duel complete' : 'Pick a card';
    forecastDetail.textContent = 'Counter, combo and echo bonuses appear here.';
    forecastVerdict.textContent = 'READ THE INTENT';
    forecastVerdict.className = '';
  }
  el('play-btn').disabled = !(state.phase === 'aim' && selected && selected.cost <= state.energy);
  el('discard-btn').disabled = !(state.phase === 'aim' && !state.discardedThisRound);
  el('pass-btn').disabled = state.phase !== 'aim';
}

/** Floating damage/heal marker over the arena. side: 'keeper' | 'player'. */
export function popDamage(text, side, kind = '') {
  const pop = document.createElement('div');
  pop.className = `damage-pop ${kind}`;
  pop.textContent = text;
  pop.style.left = side === 'keeper' ? '30%' : '62%';
  pop.style.top = side === 'keeper' ? '8%' : '55%';
  el('damage-layer').append(pop);
  setTimeout(() => pop.remove(), 1500);
}

export function shakeClash() {
  for (const id of ['clash-keeper', 'clash-player']) {
    const slot = el(id);
    slot.classList.remove('shaking');
    void slot.offsetWidth;
    slot.classList.add('shaking');
  }
}

/** Overlay screens: 'title' | 'win' | 'loss' | 'draw' | null to hide. */
export function renderOverlay(kind, state) {
  const overlay = el('overlay');
  if (!kind) { overlay.classList.add('hidden'); return; }
  overlay.classList.remove('hidden');
  const title = el('overlay-title');
  const sub = el('overlay-sub');
  const art = el('overlay-art');
  const start = el('start-btn');
  const foot = el('overlay-foot');
  const showHowto = kind === 'title';
  el('howto-list').classList.toggle('hidden', !showHowto);
  el('cycle-diagram').classList.toggle('hidden', !showHowto);
  el('difficulty-row').classList.toggle('hidden', !showHowto);
  if (kind === 'title') {
    art.textContent = '🔥🌊'; title.textContent = 'EMBER & TIDE';
    sub.textContent = "Read the Keeper's intent. Counter the suit. Burn the rest.";
    start.textContent = '▶ Start the duel';
    foot.textContent = 'First to drop the other to 0 HP wins the lantern.';
  } else if (kind === 'win') {
    art.textContent = '🏆🏮✨'; title.textContent = 'YOU WIN!';
    sub.textContent = `The Keeper bows. Lantern claimed in ${state.round} rounds with ${Math.max(0, state.player.hp)} HP to spare.`;
    start.textContent = '↻ Duel again';
    foot.textContent = `Final score ${state.score} · Best combo chain kept burning.`;
  } else if (kind === 'loss') {
    art.textContent = '🌊🏮💨'; title.textContent = 'THE KEEPER WINS';
    sub.textContent = `Your lantern gutters out in round ${state.round}. Counter the intent suit and chain your combos.`;
    start.textContent = '↻ Try again';
    foot.textContent = `Final score ${state.score} · The tide always turns.`;
  } else {
    art.textContent = '🤝🏮'; title.textContent = 'DEAD HEAT';
    sub.textContent = 'Both lanterns go out together. The Keeper calls it a draw.';
    start.textContent = '↻ Duel again';
    foot.textContent = `Final score ${state.score}.`;
  }
}
