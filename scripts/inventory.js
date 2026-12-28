function showInventory() {
  imageObserver.disconnect();
  const rows = document.createDocumentFragment();
  const quantities = holdings();
  updateWallet(quantities);
  // 库存按稀有度降序排列，同档保留最近抽到的顺序。
  for (const rarity of tiers) {
    for (const [card, quantity] of quantities) {
      if (card.rarity !== rarity) continue;
      rows.append(createCardTile(card, quantity));
    }
  }
  inventory.replaceChildren(rows);
  filterCards();
}

const recycleDialog = document.querySelector('.recycle-dialog');
let recyclingCard;

function openRecycle(card, quantity) {
  recyclingCard = card;
  const input = document.querySelector('#recycle-count');
  input.max = quantity;
  input.value = 1;
  document.querySelector('#recycle-card').textContent =
    `${card.name} · ${card.id}\n持有 ${quantity} 张 · ${yuan(cardPrices[card.id].cents)} / 张`;
  updateRecycleTotal();
  recycleDialog.showModal();
}

function updateRecycleTotal() {
  const input = document.querySelector('#recycle-count');
  const valid = input.validity.valid;
  document.querySelector('#confirm-recycle').disabled = !valid;
  document.querySelector('#recycle-total').textContent = valid
    ? yuan(input.valueAsNumber * cardPrices[recyclingCard.id].cents)
    : `请填写 1 至 ${input.max} 张`;
}

if (recycleDialog) {
  const input = document.querySelector('#recycle-count');
  input.addEventListener('input', updateRecycleTotal);
  document.querySelector('#recycle-all').addEventListener('click', () => {
    input.value = input.max;
    updateRecycleTotal();
  });
  document.querySelector('#cancel-recycle').addEventListener('click', () => recycleDialog.close());
  document.querySelector('#recycle-form').addEventListener('submit', event => {
    event.preventDefault();
    if (!recycleDialog.open || !input.validity.valid) return;
    const count = input.valueAsNumber;
    const id = recyclingCard.id;
    withGame(() => {
      if (!recycleDialog.open) return;
      if (count <= (holdings().get(recyclingCard) || 0)) {
        saveGame(records, { ...sold, [id]: (sold[id] || 0) + count });
      }
      recycleDialog.close();
      const scroll = inventory.scrollTop;
      showInventory();
      inventory.scrollTop = scroll;
    });
  });
}


bindGame(() => {
  if (recycleDialog.open) recycleDialog.close();
  if (viewer.open) viewer.close();
  showInventory();
});
