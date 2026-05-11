// ============================================================
// note.com DOM セレクタ定義
// ============================================================
//
// note.com は Svelte で構築されており、
// 記事カードは動的にレンダリングされる。
// そのため MutationObserver による監視が必須。
//
// セレクタ戦略:
//   1. URL パターン（安定性が高い）を第一優先で使用
//   2. CSS クラスは Tailwind ユーティリティ + BEM 系プレフィックス（t-, m-, o-, a-, p-）
//   3. note.com はリニューアルでクラスが変わる可能性があるため、
//      セレクタは複数のフォールバック候補を持つ
//
// DOM 調査結果（2024-02 WebFetch 調査）:
//   - トップページ: t-timeline-new, t-timeline-new__body
//   - 検索ページ:   p-search, p-search__result
//   - ハッシュタグ:  t-container, t-container__body
//   - プロフィール: Tailwind ベース（w-full, lg:w-96 等）
//   - 共通: line-clamp-2/3, rounded-full（アバター）, aspect-[1280/670]（サムネ）
//   - 記事 URL パターン: /username/n/article_id
// ============================================================

/**
 * 記事リンクの URL パターン
 * note.com の記事 URL は /{username}/n/{article_id} 形式
 */
export const ARTICLE_URL_PATTERN = /^\/([^/]+)\/n\/[a-z0-9]+$/;

/**
 * ユーザープロフィール URL パターン
 * note.com のプロフィール URL は /{username} 形式（予約パスを除外）
 */
export const USER_URL_PATTERN = /^\/([^/]+)\/?$/;

/** note.com の予約パス（ユーザー名と誤認しないためのブロックリスト） */
export const RESERVED_PATHS = new Set([
  // ナビゲーション
  "following",
  "recommend",
  "popular",
  "new",
  "explore",
  "ranking",
  "categories",
  // コンテンツ分類
  "search",
  "hashtag",
  "tag",
  "topic",
  "contest",
  "contests",
  "magazine",
  "membership",
  // アカウント
  "settings",
  "notifications",
  "messages",
  "signup",
  "login",
  "premium",
  // 静的ページ
  "info",
  "help",
  "terms",
  "privacy",
  "about",
  "note_and",
  // 技術
  "api",
  "embed",
  "widget",
]);

/**
 * カード要素の検出セレクタ（優先順位順）
 * note.com のカードを特定するための汎用セレクタ群
 */
export const CARD_SELECTORS = [
  "[data-note-id]",
  ".post",
  "article",
  '[class*="largeNoteWrapper"]',
  'div[class*="note-card"]',
] as const;

/** CARD_SELECTORS を結合したセレクタ文字列 */
const CARD_SELECTOR_COMBINED = CARD_SELECTORS.join(", ");

/** DOM セレクタ定数 */
export const SELECTORS = {
  // --- 記事リンク ---
  articleLink: 'a[href*="/n/"]',

  // --- ユーザー名リンク ---
  userLink: [
    'a[href^="/"]',
    ':not([href*="/n/"])',
    ':not([href*="/search"])',
    ':not([href*="/hashtag"])',
    ':not([href*="/tag/"])',
    ':not([href*="/topic/"])',
    ':not([href*="/contest"])',
    ':not([href*="/following"])',
    ':not([href*="/recommend"])',
    ':not([href*="/explore"])',
    ':not([href*="/ranking"])',
    ':not([href*="/settings"])',
    ':not([href*="/notifications"])',
    ':not([href*="/premium"])',
  ].join(""),

  // --- ページ別コンテナ ---
  timelineContainer: ".t-timeline-new__body, [class*='timeline']",
  searchContainer: ".p-search__result, [class*='search']",
  hashtagContainer: ".t-container__body",
  gridContainer: "[class*='grid-cols']",
  followingContainer: "[class*='grid'][class*='gap']",

  // --- 記事カード内要素 ---
  cardTitle: [
    "h3",
    "h2",
    "[class*='line-clamp']",
    "[class*='font-bold'][class*='text-text-primary']",
    "[class*='font-bold']",
  ].join(", "),

  cardBody:
    "[class*='line-clamp-3'], [class*='line-clamp-2'], p[class*='text-']",

  userAvatar:
    "img[class*='rounded-full'], img[src*='cloudfront.net'][class*='round']",

  userName: "[class*='text-text-secondary'], [class*='text-note-muted']",

  // --- MutationObserver 監視対象 ---
  observeTarget: "#__next, main, [id='main-content']",

  // --- Grid/Feed コンテナ（多段 reflow 強制用） ---
  // div[style*="grid"] も追加: inline style で grid を設定するケースに対応
  gridFeedContainers: [
    'div[style*="grid"]',
    '[class*="grid"]',
    '[class*="feed"]',
    '[class*="timeline"]',
    "main",
    "section",
    '[role="feed"]',
    ".notes-grid",
    ".timeline-grid",
  ].join(", "),
} as const;

/**
 * MutationObserver の設定
 */
export const OBSERVER_CONFIG: MutationObserverInit = {
  childList: true,
  subtree: true,
};

/**
 * デバウンス間隔（ミリ秒）
 * 250ms: 無限スクロールの連続バッチ追加をしっかりまとめて処理する。
 */
export const DEBOUNCE_MS = 250;

/**
 * 隠蔽クラス名
 */
export const HIDDEN_CLASS = "note-mute-hidden";

// ============================================================
// Display キャッシュ（スキャン中の getComputedStyle を削減）
// ============================================================

let _displayCache = new WeakMap<HTMLElement, string>();

/** スキャンサイクル開始時にキャッシュをリセット */
export function resetDisplayCache(): void {
  _displayCache = new WeakMap();
}

function getCachedDisplay(el: HTMLElement): string {
  const cached = _displayCache.get(el);
  if (cached !== undefined) return cached;
  let d: string;
  // Tailwind クラス名による高速判定（getComputedStyle 回避）
  if (el.classList.contains("grid")) d = "grid";
  else if (el.classList.contains("inline-grid")) d = "inline-grid";
  else if (el.classList.contains("flex")) d = "flex";
  else if (el.classList.contains("inline-flex")) d = "inline-flex";
  else {
    try {
      d = getComputedStyle(el).display;
    } catch {
      d = "";
    }
  }
  _displayCache.set(el, d);
  return d;
}

export function isGridContainer(el: HTMLElement): boolean {
  const d = getCachedDisplay(el);
  return d === "grid" || d === "inline-grid";
}

export function isFlexContainer(el: HTMLElement): boolean {
  const d = getCachedDisplay(el);
  return d === "flex" || d === "inline-flex";
}

export function isContentsElement(el: HTMLElement): boolean {
  return getCachedDisplay(el) === "contents";
}

function getUniqueArticleHrefs(el: HTMLElement): Set<string> {
  const hrefs = new Set<string>();
  if (el.matches(SELECTORS.articleLink)) {
    const href = (el as HTMLAnchorElement).getAttribute("href");
    if (href) hrefs.add(href);
  }
  for (const link of el.querySelectorAll<HTMLAnchorElement>(
    SELECTORS.articleLink,
  )) {
    const href = link.getAttribute("href");
    if (href) hrefs.add(href);
  }
  return hrefs;
}

function hasDirectArticleLink(el: HTMLElement): boolean {
  for (const child of el.children) {
    if (child instanceof HTMLElement && child.matches(SELECTORS.articleLink)) {
      return true;
    }
  }
  return false;
}

/**
 * 無限スクロールで挿入される「複数カードだけを束ねる一時ラッパー」か判定する。
 * プロフィール/マガジンの外側カラムや section group を display:contents 化すると
 * ページレイアウトが崩れるため、直下の子が個別カードである場合だけ許可する。
 */
export function isLikelyBatchWrapper(wrapper: HTMLElement): boolean {
  if (
    wrapper.tagName === "ARTICLE" ||
    wrapper.tagName === "LI" ||
    wrapper.dataset.noteCard !== undefined ||
    hasDirectArticleLink(wrapper)
  ) {
    return false;
  }

  if (isGridContainer(wrapper) || isFlexContainer(wrapper)) return false;

  const className =
    typeof wrapper.className === "string" ? wrapper.className : "";
  if (className && /\b\w+__\w+/.test(className)) return false;

  let cardLikeChildren = 0;
  let meaningfulChildren = 0;

  for (const child of wrapper.children) {
    if (!(child instanceof HTMLElement)) continue;
    if (child.matches("script, style, template")) continue;

    const articleHrefCount = getUniqueArticleHrefs(child).size;
    if (articleHrefCount === 0) {
      if ((child.textContent ?? "").trim().length > 0) return false;
      continue;
    }

    meaningfulChildren++;

    if (articleHrefCount !== 1) return false;
    if (child.matches("main, section, header, nav, aside")) return false;

    cardLikeChildren++;
  }

  return cardLikeChildren >= 2 && cardLikeChildren === meaningfulChildren;
}

/**
 * 記事リンクの href からユーザー名を抽出する
 */
export function extractUsernameFromHref(href: string): string | null {
  const match = href.match(ARTICLE_URL_PATTERN);
  if (!match?.[1]) return null;
  const username = match[1];
  if (RESERVED_PATHS.has(username)) return null;
  return username;
}

/**
 * ユーザーリンクの href からユーザー名を抽出する
 */
export function extractUsernameFromUserLink(href: string): string | null {
  const match = href.match(USER_URL_PATTERN);
  if (!match?.[1]) return null;
  const username = match[1];
  if (RESERVED_PATHS.has(username)) return null;
  return username;
}

/**
 * コンテナから element を含む最小のカード要素まで掘り下げる。
 * 複数の articleLink を含む中間コンテナ（タブパネル等）を
 * 再帰的にスキップし、articleLink を1つだけ含む個別カードを返す。
 */
function narrowToCard(
  container: HTMLElement,
  element: HTMLElement,
): HTMLElement {
  if (container.querySelectorAll(SELECTORS.articleLink).length <= 1) {
    return container;
  }
  for (const child of container.children) {
    if (child instanceof HTMLElement && child.contains(element)) {
      return narrowToCard(child, element);
    }
  }
  return container;
}

/**
 * 記事カードの祖先要素を探索する
 * display:contents ラッパーを透過して実効レイアウト親を判定する。
 *
 * 構造例: Grid > BatchWrapper(contents) > Card > Link
 *   → BatchWrapper を飛ばして Card を返す
 */
export function findCardContainer(
  element: HTMLElement,
  maxDepth = 10,
): HTMLElement | null {
  let current: HTMLElement | null = element;
  let flexCandidate: HTMLElement | null = null;
  for (let i = 0; i < maxDepth && current; i++) {
    current = current.parentElement;
    if (!current) return flexCandidate;

    // display:contents な親を飛ばして実効レイアウト親を取得
    let layoutParent: HTMLElement | null = current.parentElement;
    while (layoutParent && getCachedDisplay(layoutParent) === "contents") {
      layoutParent = layoutParent.parentElement;
    }

    if (layoutParent) {
      const d = getCachedDisplay(layoutParent);
      if (d === "grid" || d === "inline-grid") {
        // layoutParent が subgrid の場合、さらに外側のグリッドの子を探す
        // subgrid 要素は外側グリッドの行/列スロットを占有するため、
        // 内側の子を非表示にしてもスロットが残り隙間になる
        const lpClass = layoutParent.className || "";
        if (lpClass.includes("subgrid")) {
          continue;
        }
        return narrowToCard(current, element);
      }
      if ((d === "flex" || d === "inline-flex") && !flexCandidate) {
        flexCandidate = current;
      }
    }

    // note.com のカード要素クラスパターンにマッチすればカード候補
    // ただし親にも同じセレクタにマッチする外殻がある場合は内側なのでスキップ
    if (current.matches(CARD_SELECTOR_COMBINED)) {
      const outer = current.parentElement?.closest(CARD_SELECTOR_COMBINED);
      if (!outer) return current;
    }
    if (current.dataset.noteCard !== undefined) return current;
    if (current.tagName === "LI") return current;
  }
  return flexCandidate;
}
