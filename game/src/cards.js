// Card definitions for Ember & Tide: four suits in a beats-cycle, values 1-10,
// lantern costs, and the gift each suit grants on its 9 and 10.
export const SUITS = {
  ember: { id: 'ember', name: 'EMBER', icon: '🔥', beats: 'leaf', verb: 'burns',
    giftName: 'Burn', giftText: '✨ Burn +3 next round' },
  leaf: { id: 'leaf', name: 'LEAF', icon: '🌿', beats: 'stone', verb: 'roots',
    giftName: 'Bloom', giftText: '✨ Bloom: draw 2' },
  stone: { id: 'stone', name: 'STONE', icon: '⛰', beats: 'tide', verb: 'dams',
    giftName: 'Aegis', giftText: '✨ Aegis: +5 shield' },
  tide: { id: 'tide', name: 'TIDE', icon: '🌊', beats: 'ember', verb: 'douses',
    giftName: 'Mend', giftText: '✨ Mend: heal 4' },
};
export const SUIT_ORDER = ['ember', 'leaf', 'stone', 'tide'];
const EPITHETS = ['', 'Spark', 'Kindling', 'Emberling', 'Flame', 'Pyre', 'Blaze', 'Inferno', 'Wildfire', 'Phoenix', 'Sunheart'];
const EPITHETS_BY_SUIT = {
  ember: EPITHETS,
  leaf: ['', 'Seed', 'Sprout', 'Fern', 'Vine', 'Sapling', 'Canopy', 'Thicket', 'Elderwood', 'Worldroot', 'Verdant Crown'],
  stone: ['', 'Pebble', 'Flint', 'Boulder', 'Crag', 'Cliff', 'Peak', 'Mountain', 'Monolith', 'Earthheart', 'First Stone'],
  tide: ['', 'Droplet', 'Ripple', 'Stream', 'Wave', 'Current', 'Surge', 'Maelstrom', 'Abyss', 'Moon Tide', 'Ocean Heart'],
};

/** Lantern cost of a value: 1-3 cost 1, 4-6 cost 2, 7-8 cost 3, 9-10 cost 4. */
export function lanternCost(value) {
  if (value <= 3) return 1;
  if (value <= 6) return 2;
  if (value <= 8) return 3;
  return 4;
}

/** One card object; id is unique inside a deck. */
export function makeCard(suit, value, copy = 0) {
  return {
    id: `${suit}-${value}-${copy}`,
    suit,
    value,
    cost: lanternCost(value),
    name: EPITHETS_BY_SUIT[suit][value],
    gift: value >= 9 ? SUITS[suit].giftName : null,
  };
}

/** A fresh 40-card deck: every suit, values 1-10. */
export function buildDeck() {
  const deck = [];
  for (const suit of SUIT_ORDER) {
    for (let value = 1; value <= 10; value += 1) deck.push(makeCard(suit, value));
  }
  return deck;
}

/** True when suit A counters suit B in the cycle (Ember>Leaf>Stone>Tide>Ember). */
export function counters(suitA, suitB) {
  return SUITS[suitA].beats === suitB;
}

/** Human line for the cycle, used on the title screen and in help. */
export function cycleLine() {
  return SUIT_ORDER.map((s) => `${SUITS[s].icon} ${SUITS[s].name} ${SUITS[s].verb}`).join(' → ') + ' → 🔥';
}
