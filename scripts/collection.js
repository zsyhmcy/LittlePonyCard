const inventory = document.querySelector('#inventory');
const gallery = document.querySelector('#gallery');
const grid = gallery || inventory;
const search = document.querySelector('.card-search input');
const filters = document.querySelector('.filters');
let selectedTier = '';
const viewer = document.querySelector('.viewer');

// 列表在独立滚动容器内，只提前加载附近的卡图。
const imageObserver = new IntersectionObserver(entries => {
  const viewport = grid.getBoundingClientRect();
  for (const entry of entries) {
    if (!entry.isIntersecting) continue;
    const image = entry.target;
    const bounds = entry.boundingClientRect;
    image.fetchPriority = bounds.top < viewport.bottom && bounds.bottom > viewport.top ? 'high' : 'low';
    image.src = image.dataset.thumb;
    imageObserver.unobserve(image);
  }
}, { root: grid, rootMargin: '240px 0px' });

function normalizeSearch(text) {
  return text.normalize('NFKC').toLowerCase().replace(/[\s_\-]/g, '');
}

function createCardTile(card, quantity) {
  const row = document.createElement('li');
  row.dataset.rarity = card.rarity;
  row.dataset.search = [card.name, card.nameEn, card.id].map(normalizeSearch).join(' ');
  const button = document.createElement('button');
  button.type = 'button';
  const art = document.createElement('div');
  art.className = quantity > 1 ? 'art stacked' : 'art';
  const image = document.createElement('img');
  image.dataset.thumb = card.thumb;
  image.dataset.full = card.front;
  image.alt = '';
  image.decoding = 'async';
  image.addEventListener('error', () => { image.src = image.dataset.full; }, { once: true });
  imageObserver.observe(image);
  art.append(image);
  if (quantity) {
    const badge = document.createElement('b');
    badge.textContent = quantity;
    art.append(badge);
    button.setAttribute('aria-label', `查看${card.name}，${card.id}，共${quantity}张`);
  }
  const label = document.createElement('span');
  label.textContent = card.id;
  button.append(art, card.name, label);
  button.addEventListener('click', () => openViewer(card, quantity));
  row.append(button);
  if (quantity) {
    const price = document.createElement('strong');
    price.className = 'unit-price';
    price.textContent = `${yuan(cardPrices[card.id].cents)} / 张`;
    const recycle = document.createElement('button');
    recycle.className = 'recycle';
    recycle.type = 'button';
    recycle.textContent = '回收';
    recycle.setAttribute('aria-label', `回收${card.name} ${card.id}`);
    recycle.addEventListener('click', () => openRecycle(card, quantity));
    row.append(price, recycle);
  }
  return row;
}

function filterCards() {
  const terms = search.value.trim().split(/\s+/).map(normalizeSearch);
  let matches = 0;
  for (const tile of grid.children) {
    const inTier = !selectedTier || tile.dataset.rarity === selectedTier;
    tile.hidden = !inTier || !terms.every(term => tile.dataset.search.includes(term));
    if (!tile.hidden) matches++;
  }
  grid.scrollTop = 0;
  document.querySelector('.card-search button').hidden = !search.value;
  document.querySelector('.card-search output').textContent = `${matches} 种`;
  const empty = document.querySelector('.empty-message');
  empty.hidden = matches > 0;
  empty.textContent = grid.children.length ? '没有匹配的卡牌，试试其他关键词或稀有度' : '库存为空';
  if (filters) {
    for (const button of filters.children) {
      button.setAttribute('aria-pressed', button.value === selectedTier);
    }
  }
}

function showGallery() {
  gallery.replaceChildren(...Array.from(cardsById.values(), card => createCardTile(card)));
  for (const rarity of ['', ...tiers]) {
    const button = document.createElement('button');
    button.type = 'button';
    button.value = rarity;
    button.textContent = rarity || `全部 ${cardsById.size}`;
    button.addEventListener('click', () => {
      selectedTier = rarity;
      filterCards();
    });
    filters.append(button);
  }
  filterCards();
}

function openViewer(card, quantity) {
  const count = quantity ? ` × ${quantity}` : '';
  viewer.querySelector('h2').textContent = `${card.name} · ${card.id}${count}`;
  const preview = viewer.querySelector('.card');
  preview.dataset.rarity = card.rarity;
  showArtwork(preview, '--front', card.thumb, card.front);
  const tier = catalog[card.rarity];
  showArtwork(preview, '--back', tier.backThumb, tier.back);
  viewer.showModal();
}

function enableRotation() {
  const viewport = viewer.querySelector('.viewport');
  const card = viewport.querySelector('.card');
  let yaw = 0;
  let pitch = 0;
  let drag = null;

  function rotate() {
    card.style.transform = `rotateX(${pitch}deg) rotateY(${yaw}deg)`;
  }

  function reset() {
    yaw = pitch = 0;
    rotate();
  }

  viewer.querySelector('.reset').addEventListener('click', reset);
  viewport.addEventListener('pointerdown', event => {
    if (drag || event.button !== 0) return;
    viewport.setPointerCapture(event.pointerId);
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY };
  });
  viewport.addEventListener('pointermove', event => {
    if (drag?.id !== event.pointerId) return;
    const degreesPerPixel = 180 / card.offsetWidth;
    yaw += (event.clientX - drag.x) * degreesPerPixel;
    pitch -= (event.clientY - drag.y) * degreesPerPixel;
    drag.x = event.clientX;
    drag.y = event.clientY;
    rotate();
  });
  viewport.addEventListener('lostpointercapture', () => {
    drag = null;
  });
  viewer.addEventListener('close', () => {
    drag = null;
    reset();
  });
}

enableRotation();
function updateSearch() {
  if (!search.value.trim()) {
    selectedTier = '';
    if (filters) filters.scrollLeft = 0;
  }
  filterCards();
}

search.addEventListener('input', updateSearch);
document.querySelector('.card-search button').addEventListener('click', () => {
  search.value = '';
  updateSearch();
  search.focus();
});
if (gallery) showGallery();
