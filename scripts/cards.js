const tiers = Object.keys(catalog);
const cardsById = new Map();
const thumbnailRoot = new URL('../assets/thumbs/', document.currentScript.src);
for (const rarity of tiers) {
  catalog[rarity].backThumb = new URL(`${rarity}-back.webp`, thumbnailRoot).href;
  for (const card of catalog[rarity].cards) {
    card.rarity = rarity;
    card.thumb = new URL(`${card.id}.webp`, thumbnailRoot).href;
    cardsById.set(card.id, card);
  }
}

// 预览先显示小图，高清图解码完成后再替换。快速切换时忽略旧请求。
function showArtwork(element, property, thumb, full) {
  const preview = `url("${thumb}")`;
  element.style.setProperty(property, preview);
  const image = new Image();
  image.src = full;
  image.decode().then(() => {
    if (element.isConnected && element.style.getPropertyValue(property) === preview) {
      element.style.setProperty(property, `url("${image.src}")`);
    }
  }).catch(() => {
    // 原图加载失败时保留已显示的小图。
  });
}
