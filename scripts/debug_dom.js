// ============================================================
// NoteMute DOM デバッグスクリプト
// ============================================================
// 使い方: note.com/following を開き、DevTools Console にこのコードを貼り付ける
// 結果をコピーして開発者に共有してください

(() => {
  const results = {
    url: location.href,
    timestamp: new Date().toISOString(),

    // 1. 記事リンク（a[href*="/n/"]）の検出
    articleLinks: [],

    // 2. カード候補要素
    articleTags: document.querySelectorAll("article").length,
    gridContainers: document.querySelectorAll('[class*="grid"]').length,
    flexContainers: document.querySelectorAll('[class*="flex"]').length,

    // 3. MutationObserver ターゲット
    nextDiv: !!document.querySelector("#__next"),
    mainTag: !!document.querySelector("main"),
    mainContent: !!document.querySelector('[id="main-content"]'),

    // 4. 全 a タグのサンプル
    allLinkSamples: [],
  };

  // 記事リンク収集
  const artLinks = document.querySelectorAll('a[href*="/n/"]');
  artLinks.forEach((a, i) => {
    if (i < 20) {
      const card =
        a.closest("article") || a.parentElement?.parentElement?.parentElement;
      results.articleLinks.push({
        href: a.getAttribute("href"),
        text: a.textContent?.trim().substring(0, 50),
        parentTag: a.parentElement?.tagName,
        parentClass: a.parentElement?.className?.substring(0, 80),
        cardTag: card?.tagName,
        cardClass: card?.className?.substring(0, 80),
      });
    }
  });

  // リンク全体のサンプル（最初の30件のhref）
  const allLinks = document.querySelectorAll('a[href^="/"]');
  allLinks.forEach((a, i) => {
    if (i < 30) {
      results.allLinkSamples.push(a.getAttribute("href"));
    }
  });

  // 5. ページ内のHTMLスナップショット（最初のカード周辺）
  const firstCard = document.querySelector('a[href*="/n/"]');
  if (firstCard) {
    let ancestor = firstCard;
    for (let i = 0; i < 6 && ancestor.parentElement; i++) {
      ancestor = ancestor.parentElement;
    }
    results.cardHtmlSample = ancestor.outerHTML.substring(0, 3000);
  } else {
    // 記事リンクが無い場合、mainの子要素構造を出力
    const main =
      document.querySelector("main") || document.querySelector("#__next");
    if (main) {
      const children = Array.from(main.children).map((c) => ({
        tag: c.tagName,
        class: c.className?.substring(0, 80),
        childCount: c.children.length,
        text: c.textContent?.substring(0, 60),
      }));
      results.mainChildren = children.slice(0, 10);
    }
  }

  console.log("=== NoteMute DOM Debug ===");
  console.log(JSON.stringify(results, null, 2));
  console.log("=== Copy the above JSON and share ===");
  return results;
})();
