const tiers = Object.keys(catalog);
const cardsById = new Map();
for (const rarity of tiers) {
  for (const card of catalog[rarity].cards) {
    card.rarity = rarity;
    cardsById.set(card.id, card);
  }
}
