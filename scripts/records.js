const historyList = document.querySelector('#history');
const clearRecords = document.querySelector('#clear-records');
function showHistory() {
  clearRecords.disabled = records.length === 0;
  if (!records.length) {
    historyList.textContent = '还没有抽到卡牌';
    return;
  }
  const rows = document.createDocumentFragment();
  for (const card of records) {
    const row = document.createElement('li');
    row.dataset.rarity = card.rarity;
    const label = document.createElement('span');
    label.textContent = card.id;
    row.append(card.name, label);
    rows.append(row);
  }
  historyList.replaceChildren(rows);
}

function showSaveMessage(message) {
  const status = document.querySelector('.save-message');
  status.hidden = false;
  status.textContent = message;
}

if (clearRecords) {
  const dialog = document.querySelector('#clear-dialog');
  clearRecords.addEventListener('click', () => dialog.showModal());
  document.querySelector('#confirm-clear').addEventListener('click', () => {
    withGame(() => {
      localStorage.removeItem(storageKey);
      sessionStorage.removeItem('pony-card-records');
      records = [];
      sold = {};
      startingFunds = initialFunds;
      showHistory();
      showSaveMessage('进度已清空，余额已恢复为 10,000 元。');
    });
  });

  const picker = document.querySelector('#save-file');
  const restoreDialog = document.querySelector('#restore-dialog');
  let pendingSave;

  document.querySelector('#export-save').addEventListener('click', () => {
    withGame(() => {
      const file = new Blob([JSON.stringify(snapshot())], { type: 'application/json' });
      const link = document.createElement('a');
      link.href = URL.createObjectURL(file);
      link.download = `FX03-${new Date().toISOString().slice(0, 10)}.json`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    });
  });
  document.querySelector('#import-save').addEventListener('click', () => picker.click());
  picker.addEventListener('change', async () => {
    const file = picker.files[0];
    picker.value = '';
    if (!file) return;
    try {
      pendingSave = parseSave(JSON.parse(await file.text()));
      const { draws, sales, funds } = pendingSave;
      const held = draws.length - Object.values(sales).reduce((sum, n) => sum + n, 0);
      document.querySelector('#restore-summary').textContent =
        `该存档已开 ${draws.length / 3} 包，持有 ${held} 张卡，余额 ${yuan(balance(draws, sales, funds))}。导入后将覆盖当前进度。`;
      restoreDialog.showModal();
    } catch {
      showSaveMessage('无法导入，请选择本游戏导出的完整 FX03 存档。');
    }
  });
  document.querySelector('#confirm-restore').addEventListener('click', () => {
    const { draws, sales, funds } = pendingSave;
    withGame(() => {
      saveGame(draws, sales, funds);
      showHistory();
      showSaveMessage('存档已恢复。');
    }, true);
  });
  restoreDialog.addEventListener('close', () => { pendingSave = null; });
}


bindGame(showHistory);
