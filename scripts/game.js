// 三种包型按 10:5:1 独立抽取。每个卡位的候选稀有度等概率，同档卡牌等概率。
const packTypes = [
  { weight: 10, slots: [['MTR'], ['SCR'], ['SSR', 'UR']] },
  { weight: 5, slots: [['SSR'], ['MTR'], ['AR', 'USR']] },
  { weight: 1, slots: [['MTR'], ['SSR', 'SCR'], ['OR', 'BP', '◇AR', 'SE']] }
];
const totalWeight = packTypes.reduce((sum, type) => sum + type.weight, 0);
const result = document.querySelector('.result');
function pick(items) {
  return items[Math.floor(Math.random() * items.length)];
}

function drawPack() {
  let roll = Math.random() * totalWeight;
  const type = packTypes.find(item => {
    roll -= item.weight;
    return roll < 0;
  });
  return type.slots.map(options => pick(catalog[pick(options)].cards));
}

const showcase = document.querySelector('.showcase');
const drawButtons = document.querySelectorAll('[data-draw]');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const effects = {
  UR: 'moon', USR: 'moon', AR: 'prism', OR: 'gold', BP: 'gold',
  '◇AR': 'lotus', SE: 'lotus'
};
let opening = false;
let openingTimers = [];
let featuredCards = [];
let featuredIndex = 0;

function showResult(packs, featuredSlots) {
  const list = document.createElement('ol');
  list.className = packs.length === 1 ? 'single-result' : 'batch-result';
  for (const [index, pack] of packs.entries()) {
    const group = document.createElement('li');
    for (const [slot, card] of pack.entries()) {
      const tile = document.createElement('div');
      tile.dataset.rarity = card.rarity;
      tile.dataset.effect = featuredSlots.has(index * 3 + slot) ? effects[card.rarity] : 'silk';
      const delay = packs.length === 1 ? slot * 165 : index * 64 + slot * 35;
      tile.style.setProperty('--delay', `${delay}ms`);
      tile.style.setProperty('--back', `url("${catalog[card.rarity].backThumb}")`);
      tile.setAttribute('aria-label', `${card.name} ${card.id}`);
      tile.title = `${card.name} ${card.id}`;
      const image = document.createElement('img');
      image.src = card.thumb;
      image.decoding = 'async';
      image.fetchPriority = index < 2 ? 'high' : 'auto';
      image.addEventListener('error', () => { image.src = card.front; }, { once: true });
      image.alt = card.name;
      const label = document.createElement('span');
      label.textContent = card.rarity;
      tile.append(image, label);
      group.append(tile);
    }
    list.append(group);
  }
  result.replaceChildren(list);
  list.addEventListener('animationend', event => {
    if (event.target === list) list.remove();
  });
}

function highlightCard() {
  const card = featuredCards[featuredIndex];
  const effect = effects[card.rarity];
  gameAudio.playEffect(effect === 'lotus' || effect === 'gold' ? 'star' : 'glow');
  showcase.dataset.effect = effect;
  showcase.dataset.rarity = card.rarity;
  const orbit = document.createElement('div');
  orbit.className = 'orbit';
  const stars = effect === 'lotus' ? 60 : effect === 'gold' ? 36 : 18;
  for (let i = 0; i < stars; i++) {
    const star = document.createElement('i');
    star.style.setProperty('--angle', `${i * 360 / stars}deg`);
    star.style.setProperty('--distance', `${39 + (i * 37) % 30}cqw`);
    star.style.setProperty('--size', `${3 + (i * 7) % 9}px`);
    star.style.animationDelay = `${(i * 47) % 280}ms`;
    orbit.append(star);
  }
  const portrait = document.createElement('div');
  portrait.className = 'portrait';
  showArtwork(portrait, '--front', card.thumb, card.front);
  const title = document.createElement('strong');
  title.id = 'featured-title';
  title.textContent = `${card.rarity} · ${card.name}`;
  showcase.querySelector('.featured-card').replaceChildren(orbit, portrait, title);
  const last = featuredIndex === featuredCards.length - 1;
  const progress = featuredCards.length > 1 ? `${featuredIndex + 1} / ${featuredCards.length}　` : '';
  showcase.querySelector('button').textContent = progress + (last ? '点击任意位置关闭' : '点击任意位置查看下一张');
  if (!showcase.open) showcase.showModal();
  showcase.querySelector('button').focus({ preventScroll: true });
}

function advanceShowcase() {
  if (!showcase.open) return;
  featuredIndex++;
  if (featuredIndex < featuredCards.length) highlightCard();
  else finishOpening();
}

showcase.addEventListener('click', advanceShowcase);
showcase.addEventListener('cancel', event => {
  event.preventDefault();
  advanceShowcase();
});

function finishOpening() {
  gameAudio.stopEffect();
  for (const timer of openingTimers) clearTimeout(timer);
  openingTimers = [];
  opening = false;
  showcase.close();
  showcase.querySelector('.featured-card').replaceChildren();
  featuredCards = [];
  featuredIndex = 0;
  document.querySelector('.stage').classList.remove('opening');
  updateDrawButtons();
}

function playOpening(packs, featuredSlots) {
  gameAudio.playEffect('open');
  const single = packs.length === 1;
  const duration = reducedMotion.matches ? 500 : single ? 1250 : 1600;
  opening = true;
  for (const button of drawButtons) button.disabled = true;
  document.querySelector('.stage').classList.add('opening');
  result.replaceChildren();
  showResult(packs, featuredSlots);
  // 首张稀有卡在翻牌期间预取，优先让本轮缩略图完成加载。
  if (featuredCards.length) {
    const preview = new Image();
    preview.fetchPriority = 'low';
    preview.src = featuredCards[0].front;
  }
  if (!reducedMotion.matches) {
    // 十连抽按翻牌节奏点缀几声，避免 30 张卡同时发声。
    const beats = single ? [460, 625, 790] : [460, 652, 844, 1036];
    for (const delay of beats) {
      openingTimers.push(setTimeout(() => gameAudio.playEffect('flip'), delay));
    }
  }
  openingTimers.push(setTimeout(featuredCards.length ? highlightCard : finishOpening, duration));
}

window.addEventListener('pagehide', () => {
  if (opening) finishOpening();
});

function updateDrawButtons() {
  const funds = balance();
  for (const button of drawButtons) {
    button.disabled = opening || funds < Number(button.dataset.draw) * packPrice;
  }
  const note = document.querySelector('.funds-note');
  note.hidden = funds >= 10 * packPrice;
  note.textContent = funds < packPrice ? '余额不足，可在库存回收卡牌' : '余额不足 200 元，可继续单抽';
}

function updateCounts() {
  updateWallet(holdings());
  updateDrawButtons();
  // 每包固定三张，直接从已有记录计算，避免另存一份累计数据。
  const packs = records.length / 3;
  document.querySelector('#pack-count').textContent = `${packs} 包`;
  document.querySelector('#total-cost').textContent = `${packs * packPrice / 100} 元`;
  const counts = document.querySelector('.counts');
  counts.replaceChildren();
  for (const rarity of tiers) {
    const row = document.createElement('span');
    row.dataset.rarity = rarity;
    const number = document.createElement('b');
    number.textContent = records.filter(card => card.rarity === rarity).length;
    row.append(rarity, number);
    counts.append(row);
  }
}

function draw(amount) {
  if (opening || balance() < amount * packPrice) return;
  const packs = Array.from({ length: amount }, drawPack);
  const cards = packs.flat();
  // 历史记录保留已回收的卡号，同一张卡只在首次抽到时展示。
  const seenIds = new Set(records.map(card => card.id));
  const featuredSlots = new Set();
  featuredCards = [];
  for (const [index, card] of cards.entries()) {
    if (!effects[card.rarity] || seenIds.has(card.id)) continue;
    featuredSlots.add(index);
    featuredCards.push(card);
    seenIds.add(card.id);
  }
  saveGame([...cards, ...records], sold);
  updateCounts();
  playOpening(packs, featuredSlots);
}

for (const button of drawButtons) {
  button.addEventListener('click', () => withGame(() => draw(Number(button.dataset.draw))));
}

bindGame(() => {
  if (opening) finishOpening();
  updateCounts();
  result.replaceChildren();
});
