const storageKey = 'pony-card-records-FX03';
let records = [];
let sold = {};
const initialFunds = 1000000;
const packPrice = 2000;
let startingFunds = initialFunds;
const money = new Intl.NumberFormat('zh-CN', { style: 'currency', currency: 'CNY' });

function yuan(cents) {
  return money.format(cents / 100);
}

function snapshot(draws = records, sales = sold, funds = startingFunds) {
  return {
    version: 1,
    series: 'FX03',
    draws: draws.map(card => card.id),
    startingFunds: funds,
    sold: sales
  };
}

function parseSave(data) {
  if (!data || data.version !== 1 || data.series !== 'FX03' ||
      !Array.isArray(data.draws) || data.draws.length % 3 !== 0 ||
      !data.sold || typeof data.sold !== 'object' || Array.isArray(data.sold) ||
      !Number.isSafeInteger(data.startingFunds) || data.startingFunds < initialFunds ||
      data.startingFunds % packPrice !== 0 ||
      data.startingFunds > Math.max(initialFunds, data.draws.length / 3 * packPrice)) {
    throw new Error('存档格式错误');
  }
  const counts = new Map();
  const draws = data.draws.map(id => {
    if (!cardsById.has(id)) throw new Error('未知卡号');
    counts.set(id, (counts.get(id) || 0) + 1);
    return cardsById.get(id);
  });
  for (const [id, count] of Object.entries(data.sold)) {
    if (!Number.isSafeInteger(count) || count < 1 || count > (counts.get(id) || 0)) {
      throw new Error('回收数量错误');
    }
  }
  const funds = balance(draws, data.sold, data.startingFunds);
  if (!Number.isSafeInteger(funds) || funds < 0) throw new Error('余额错误');
  return { draws, sales: data.sold, funds: data.startingFunds };
}

function loadGame() {
  let text = localStorage.getItem(storageKey);
  const old = sessionStorage.getItem(storageKey);
  if (text === null && old !== null) {
    const legacy = JSON.parse(old);
    // 最早的版本只保存卡号，超过 500 包的旧进度按零余额迁移。
    const data = Array.isArray(legacy)
      ? { draws: legacy, sold: {}, startingFunds: Math.max(initialFunds, legacy.length / 3 * packPrice) }
      : legacy;
    const migrated = parseSave({ version: 1, series: 'FX03', startingFunds: initialFunds, ...data });
    saveGame(migrated.draws, migrated.sales, migrated.funds);
    text = localStorage.getItem(storageKey);
  }
  if (old !== null) sessionStorage.removeItem(storageKey);
  const state = text === null ? { draws: [], sales: {}, funds: initialFunds } : parseSave(JSON.parse(text));
  records = state.draws;
  sold = state.sales;
  startingFunds = state.funds;
}

function saveGame(draws, sales, funds = startingFunds) {
  localStorage.setItem(storageKey, JSON.stringify(snapshot(draws, sales, funds)));
  records = draws;
  sold = sales;
  startingFunds = funds;
}

function storageError() {
  let error = document.querySelector('.save-error');
  if (!error) {
    error = document.createElement('div');
    error.className = 'save-error';
    error.setAttribute('role', 'alert');
    document.body.append(error);
  }
  error.textContent = '无法读写存档，请检查浏览器的站点存储权限或可用空间。';
}

// 同一站点的多个标签页按顺序读写最新进度，避免用旧余额覆盖新记录。
function withGame(action, replace = false) {
  const run = () => {
    try {
      if (!replace) loadGame();
      action();
      document.querySelector('.save-error')?.remove();
    } catch (error) {
      storageError();
      console.warn('存档操作失败', error);
    }
  };
  if (navigator.locks) navigator.locks.request(storageKey, run).catch(storageError);
  else run();
}

function holdings() {
  const quantities = new Map();
  for (const card of records) {
    quantities.set(card, (quantities.get(card) || 0) + 1);
  }
  for (const [id, quantity] of Object.entries(sold)) {
    const card = cardsById.get(id);
    const remaining = quantities.get(card) - quantity;
    if (remaining > 0) quantities.set(card, remaining);
    else quantities.delete(card);
  }
  return quantities;
}

function balance(draws = records, sales = sold, funds = startingFunds) {
  const income = Object.entries(sales).reduce((total, [id, count]) => {
    return total + cardPrices[id].cents * count;
  }, 0);
  return funds + income - draws.length / 3 * packPrice;
}

function updateWallet(quantities) {
  let value = 0;
  for (const [card, count] of quantities) value += cardPrices[card.id].cents * count;
  document.querySelector('#balance').textContent = yuan(balance());
  document.querySelector('#card-value').textContent = yuan(value);
}


function bindGame(refresh) {
  window.addEventListener('pageshow', () => withGame(refresh));
  window.addEventListener('storage', event => {
    if (event.key === storageKey || event.key === null) withGame(refresh);
  });
}
