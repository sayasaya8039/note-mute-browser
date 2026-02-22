// ============================================================
// NoteMute Content Script
// ============================================================
// note.com のページ上で動作し、ミュート対象の記事カードを非表示にする。
// 【v1.3.0】 根本原因修正: 無限スクロールのバッチラッパー問題。
//   フレームワークが挿入する中間ラッパー div に display:contents を
//   適用し、全カードを Grid 直接子として扱わせる。
//   MutationObserver は 250ms debounce バッチ処理。

import type {
  MuteEntry,
  MutesResponse,
  SettingsResponse,
  ArticleInfo,
  FilterLogic,
} from "@shared/types";
import {
  SELECTORS,
  OBSERVER_CONFIG,
  DEBOUNCE_MS,
  HIDDEN_CLASS,
  extractUsernameFromHref,
  extractUsernameFromUserLink,
  findCardContainer,
  resetDisplayCache,
  isGridContainer,
  isFlexContainer,
  isContentsElement,
} from "./selectors";

// --- ローカルキャッシュ ---
let mutedUsers = new Set<string>();
let mutedKeywordEntries: MuteEntry[] = [];
let excludeKeywordEntries: MuteEntry[] = [];
let normalKeywordEntries: MuteEntry[] = [];
let globalEnabled = true;
let debugMode = false;
let filterLogic: FilterLogic = "OR";
let hidePaidArticles = false;
let hideMembershipArticles = false;
let processedCards = new WeakSet<HTMLElement>();
const hiddenElements = new Set<HTMLElement>();
const MUTE_BTN_USER_ATTR = "data-notemute-user";
const usernameCache = new WeakMap<HTMLElement, string>();

// --- バッチ処理用 ---
let pendingNodes = new Set<HTMLElement>();
let batchTimer: ReturnType<typeof setTimeout> | null = null;
let rafId: number | null = null;
let debounceTimer: ReturnType<typeof setTimeout> | null = null;
let retryTimerIds: ReturnType<typeof setTimeout>[] = [];


// --- マーカー属性 ---
const HIDDEN_ATTR = "data-notemute-hidden";
const CONTENTS_ATTR = "data-notemute-contents";

// ============================================================
// ミュートモーダル（シングルトン・Shadow DOM）
// ============================================================

let modalHost: HTMLElement | null = null;
let modalShadow: ShadowRoot | null = null;

const MODAL_CSS = `
:host{position:fixed;z-index:999999;pointer-events:none;top:0;left:0;width:100%;height:100%}
.backdrop{position:fixed;inset:0;pointer-events:auto;display:none}
.modal{position:absolute;pointer-events:auto;background:#fff;border-radius:12px;box-shadow:0 8px 32px rgba(0,0,0,.18);padding:16px;min-width:260px;max-width:320px;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;font-size:14px;color:#333;display:none;animation:fadeIn .15s ease}
@keyframes fadeIn{from{opacity:0;transform:translateY(-4px)}to{opacity:1;transform:translateY(0)}}
.close{position:absolute;top:8px;right:10px;background:none;border:none;font-size:18px;cursor:pointer;color:#999;padding:4px}
.close:hover{color:#333}
.user{font-weight:600;margin-bottom:12px;color:#555;font-size:13px}
.btn{display:block;width:100%;padding:10px;margin:6px 0;border:none;border-radius:8px;cursor:pointer;font-size:13px;font-weight:500;text-align:left;transition:background .12s}
.btn-user{background:#fee;color:#c0392b}
.btn-user:hover{background:#fdd}
.btn-kw{background:#eef6ff;color:#2980b9}
.btn-kw:hover{background:#ddeeff}
.divider{border:none;border-top:1px solid #eee;margin:10px 0}
.kw-input{width:100%;padding:8px 10px;border:1px solid #ddd;border-radius:6px;font-size:13px;margin-bottom:6px;box-sizing:border-box}
.kw-input:focus{outline:none;border-color:#2980b9}
.done{text-align:center;padding:20px;color:#27ae60;font-weight:600;font-size:15px}
.duration-row{display:flex;gap:4px;margin:8px 0 4px;flex-wrap:wrap}
.dur{padding:4px 8px;border:1px solid #ddd;border-radius:12px;font-size:11px;cursor:pointer;background:#f8f8f8;color:#555;transition:all .12s}
.dur:hover{border-color:#999}
.dur.active{background:#27ae60;color:#fff;border-color:#27ae60}
@media(prefers-color-scheme:dark){
.modal{background:#2a2a2a;color:#ddd;box-shadow:0 8px 32px rgba(0,0,0,.4)}
.close:hover{color:#fff}
.user{color:#aaa}
.btn-user{background:#3a2020;color:#e74c3c}
.btn-user:hover{background:#4a2525}
.btn-kw{background:#1a2a3a;color:#5dade2}
.btn-kw:hover{background:#1f3040}
.divider{border-color:#444}
.kw-input{background:#333;border-color:#555;color:#ddd}
.kw-input:focus{border-color:#5dade2}
.dur{background:#333;border-color:#555;color:#aaa}
.dur:hover{border-color:#888}
.dur.active{background:#27ae60;color:#fff;border-color:#27ae60}
}`;

function handleEscapeKey(e: KeyboardEvent): void {
  if (e.key === "Escape") hideModal();
}

function getModal(): { shadow: ShadowRoot; host: HTMLElement } {
  if (modalHost && modalShadow) {
    if (!modalHost.isConnected) {
      document.body.appendChild(modalHost);
    }
    return { shadow: modalShadow, host: modalHost };
  }
  modalHost = document.createElement("notemute-modal");
  modalShadow = modalHost.attachShadow({ mode: "open" });
  const style = document.createElement("style");
  style.textContent = MODAL_CSS;
  modalShadow.appendChild(style);
  const backdrop = document.createElement("div");
  backdrop.className = "backdrop";
  backdrop.addEventListener("click", hideModal);
  modalShadow.appendChild(backdrop);
  const modal = document.createElement("div");
  modal.className = "modal";
  modalShadow.appendChild(modal);
  document.body.appendChild(modalHost);
  return { shadow: modalShadow, host: modalHost };
}

const DURATION_OPTIONS = [
  { label: "永久", ms: 0 },
  { label: "1h", ms: 3600000 },
  { label: "1d", ms: 86400000 },
  { label: "7d", ms: 604800000 },
  { label: "30d", ms: 2592000000 },
] as const;

function createDurationRow(id: string): HTMLElement {
  const row = document.createElement("div");
  row.className = "duration-row";
  row.dataset.durGroup = id;
  for (let i = 0; i < DURATION_OPTIONS.length; i++) {
    const o = DURATION_OPTIONS[i];
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = i === 0 ? "dur active" : "dur";
    btn.dataset.ms = String(o.ms);
    btn.textContent = o.label;
    row.appendChild(btn);
  }
  return row;
}

function setupDurationRow(modal: HTMLElement, groupId: string): void {
  const row = modal.querySelector(`[data-dur-group="${groupId}"]`);
  if (!row) return;
  row.addEventListener("click", (e) => {
    const btn = (e.target as HTMLElement).closest(".dur") as HTMLElement | null;
    if (!btn) return;
    for (const b of row.querySelectorAll(".dur")) b.classList.remove("active");
    btn.classList.add("active");
  });
}

function getSelectedDuration(modal: HTMLElement, groupId: string): number | undefined {
  const row = modal.querySelector(`[data-dur-group="${groupId}"]`);
  if (!row) return undefined;
  const active = row.querySelector(".dur.active") as HTMLElement | null;
  if (!active) return undefined;
  const ms = Number.parseInt(active.dataset.ms ?? "0", 10);
  return ms > 0 ? Date.now() + ms : undefined;
}

function showMuteModal(
  username: string,
  title: string,
  anchorEl: HTMLElement,
): void {
  const { shadow } = getModal();
  const backdrop = shadow.querySelector(".backdrop") as HTMLElement;
  const modal = shadow.querySelector(".modal") as HTMLElement;
  const rect = anchorEl.getBoundingClientRect();

  // DOM API でモーダル構築（innerHTML の XSS リスク回避）
  modal.textContent = "";

  const closeBtn = document.createElement("button");
  closeBtn.className = "close";
  closeBtn.setAttribute("aria-label", "閉じる");
  closeBtn.textContent = "\u00d7";
  modal.appendChild(closeBtn);

  const userDiv = document.createElement("div");
  userDiv.className = "user";
  userDiv.textContent = `@${username}`;
  modal.appendChild(userDiv);

  const userBtn = document.createElement("button");
  userBtn.className = "btn btn-user";
  userBtn.dataset.action = "user";
  userBtn.textContent = `ユーザーをミュート (@${username})`;
  modal.appendChild(userBtn);

  modal.appendChild(createDurationRow("user-dur"));

  const divider = document.createElement("hr");
  divider.className = "divider";
  modal.appendChild(divider);

  const kwInput = document.createElement("input");
  kwInput.className = "kw-input";
  kwInput.type = "text";
  kwInput.value = title;
  kwInput.placeholder = "キーワード";
  kwInput.setAttribute("aria-label", "ミュートキーワード");
  modal.appendChild(kwInput);

  const kwBtn = document.createElement("button");
  kwBtn.className = "btn btn-kw";
  kwBtn.dataset.action = "keyword";
  kwBtn.textContent = "キーワードをミュート";
  modal.appendChild(kwBtn);

  modal.appendChild(createDurationRow("kw-dur"));

  const top = Math.min(rect.bottom + 8, window.innerHeight - 300);
  const left = Math.min(rect.left, window.innerWidth - 340);
  modal.style.top = `${top}px`;
  modal.style.left = `${Math.max(8, left)}px`;
  modal.style.display = "block";
  backdrop.style.display = "block";
  document.addEventListener("keydown", handleEscapeKey);

  setupDurationRow(modal, "user-dur");
  setupDurationRow(modal, "kw-dur");

  closeBtn.addEventListener("click", hideModal);
  userBtn.addEventListener("click", () => {
    const expiresAt = getSelectedDuration(modal, "user-dur");
    chrome.runtime
      .sendMessage({ type: "QUICK_MUTE", payload: { username, expiresAt } })
      .catch(() => {});
    showModalDone();
  });
  kwBtn.addEventListener("click", () => {
    const kw = kwInput.value.trim();
    if (kw) {
      const expiresAt = getSelectedDuration(modal, "kw-dur");
      chrome.runtime
        .sendMessage({ type: "ADD_MUTE", payload: { muteType: "keyword", value: kw, expiresAt } })
        .catch(() => {});
      showModalDone();
    }
  });
}

function showModalDone(): void {
  if (!modalShadow) return;
  const modal = modalShadow.querySelector(".modal") as HTMLElement;
  modal.innerHTML = '<div class="done">\u2713 ミュート完了</div>';
  setTimeout(hideModal, 1500);
}

function hideModal(): void {
  document.removeEventListener("keydown", handleEscapeKey);
  if (!modalShadow) return;
  const modal = modalShadow.querySelector(".modal") as HTMLElement;
  const backdrop = modalShadow.querySelector(".backdrop") as HTMLElement;
  if (modal) modal.style.display = "none";
  if (backdrop) backdrop.style.display = "none";
}

// ============================================================
// Background からミュートリスト取得 / キャッシュ更新
// ============================================================

async function fetchAndCacheMutes(): Promise<void> {
  try {
    const [mutesRes, settingsRes] = await Promise.all([
      chrome.runtime.sendMessage({ type: "GET_MUTES" }) as Promise<MutesResponse>,
      chrome.runtime.sendMessage({ type: "GET_SETTINGS" }) as Promise<SettingsResponse>,
    ]);
    if (mutesRes?.payload) {
      updateLocalCache(mutesRes.payload.mutes, mutesRes.payload.globalEnabled);
    }
    if (settingsRes?.payload) {
      debugMode = settingsRes.payload.debugMode ?? false;
      filterLogic = settingsRes.payload.filterLogic ?? "OR";
      hidePaidArticles = settingsRes.payload.hidePaidArticles ?? false;
      hideMembershipArticles =
        settingsRes.payload.hideMembershipArticles ?? false;
    }
  } catch {
    // 拡張機能のコンテキストが無効になった場合は無視
  }
}

function updateLocalCache(mutes: MuteEntry[], enabled: boolean): void {
  globalEnabled = enabled;
  mutedUsers = new Set(
    mutes
      .filter((m) => m.type === "user" && m.enabled)
      .map((m) => m.value.toLowerCase()),
  );
  mutedKeywordEntries = mutes.filter((m) => m.type === "keyword" && m.enabled);
  excludeKeywordEntries = mutedKeywordEntries.filter((e) => e.exclude);
  normalKeywordEntries = mutedKeywordEntries.filter((e) => !e.exclude);
}

// ============================================================
// 有料・メンバーシップ記事検出
// ============================================================

/** ¥ + 数字パターン（価格バッジ検出用） */
const YEN_PRICE_RE = /[￥¥]\s*[\d,]+/;

/** ¥ 単独バッジパターン（note.com 新レイアウト: 価格なしで ¥ のみ表示） */
const YEN_ONLY_RE = /^[￥¥]$/;

/**
 * 有料記事を検出する。
 * 1. BEM セレクタ（旧レイアウト）
 * 2. aria-label に「有料」を含む要素
 * 3. カード内の短いテキスト要素に ¥+数字 パターン
 */
function detectPaidArticle(card: HTMLElement): boolean {
  // 1+2. BEM クラス + aria-label を単一セレクタで検出
  const badgeEl = card.querySelector(
    '[class*="Price"], [class*="price"], [aria-label*="有料"]',
  );
  if (badgeEl) {
    // aria-label マッチは即座に true
    if (badgeEl.getAttribute("aria-label")?.includes("有料")) return true;
    const text = badgeEl.textContent ?? "";
    if (text.includes("￥") || text.includes("¥")) return true;
  }

  // 3. テキストベース: 短いリーフ要素から ¥ バッジを検出
  //    記事本文の誤検出を防ぐため、子要素のない短いテキストのみ対象
  for (const el of card.querySelectorAll("span, small, label, p, div")) {
    if (el.children.length > 0) continue;
    const text = el.textContent?.trim() ?? "";
    if (text.length > 0 && text.length <= 12) {
      if (YEN_PRICE_RE.test(text) || YEN_ONLY_RE.test(text)) return true;
    }
  }

  return false;
}

/**
 * メンバーシップ記事を検出する。
 * 1. BEM セレクタ（旧レイアウト）
 * 2. aria-label / テキストに「メンバーシップ」「限定」を含む要素
 */
function detectMembershipArticle(card: HTMLElement): boolean {
  // 1. BEM クラス
  if (
    card.querySelector(
      '[class*="membershipBadge"], [class*="membership"]',
    )
  ) {
    return true;
  }

  // 2. aria-label ベース
  if (
    card.querySelector(
      '[aria-label*="メンバーシップ"], [aria-label*="限定"]',
    )
  ) {
    return true;
  }

  // 3. テキストベース: 短いリーフ要素から「メンバーシップ」を検出
  for (const el of card.querySelectorAll("span, small, label")) {
    if (el.children.length > 0) continue;
    const text = el.textContent?.trim() ?? "";
    if (
      text.length > 0 &&
      text.length <= 20 &&
      (text.includes("メンバーシップ") || text === "限定")
    ) {
      return true;
    }
  }

  return false;
}

// ============================================================
// 記事カード情報抽出
// ============================================================

function extractArticleInfo(card: HTMLElement): ArticleInfo | null {
  let username: string | null = null;

  const articleLink = card.querySelector<HTMLAnchorElement>(SELECTORS.articleLink);
  if (articleLink) {
    const href = articleLink.getAttribute("href");
    if (href) username = extractUsernameFromHref(href);
  }

  if (!username) {
    const userLinks = card.querySelectorAll<HTMLAnchorElement>(SELECTORS.userLink);
    for (const link of userLinks) {
      const href = link.getAttribute("href");
      if (href) {
        username = extractUsernameFromUserLink(href);
        if (username) break;
      }
    }
  }

  if (!username) return null;

  const titleEl = card.querySelector(SELECTORS.cardTitle);
  const title = titleEl?.textContent?.trim() ?? "";
  const bodyEl = card.querySelector(SELECTORS.cardBody);
  const bodyPreview = bodyEl?.textContent?.trim() ?? "";

  // 有料記事判定
  const isPaid = detectPaidArticle(card);

  // メンバーシップ判定
  const isMembership = detectMembershipArticle(card);

  usernameCache.set(card, username);
  return { username, title, bodyPreview, element: card, isPaid, isMembership };
}

// ============================================================
// 高度フィルタ対応 shouldMute
// ============================================================

function matchesKeyword(
  entry: MuteEntry,
  info: ArticleInfo,
  titleLower: string,
  bodyLower: string,
): boolean {
  const targets = entry.matchTargets ?? ["title", "body"];
  const cs = entry.caseSensitive ?? false;
  const keyword = cs ? entry.value : entry.value.toLowerCase();

  for (const target of targets) {
    let text = "";
    if (cs) {
      if (target === "title") text = info.title;
      else if (target === "body") text = info.bodyPreview;
      else if (target === "tag") text = info.title;
    } else {
      if (target === "title") text = titleLower;
      else if (target === "body") text = bodyLower;
      else if (target === "tag") text = titleLower;
    }

    if (text.includes(keyword)) return true;
  }
  return false;
}

function shouldMute(info: ArticleInfo): boolean {
  if (mutedUsers.has(info.username.toLowerCase())) return true;
  if (hidePaidArticles && info.isPaid) return true;
  if (hideMembershipArticles && info.isMembership) return true;
  if (mutedKeywordEntries.length === 0) return false;

  const titleLower = info.title.toLowerCase();
  const bodyLower = info.bodyPreview.toLowerCase();

  for (const entry of excludeKeywordEntries) {
    if (matchesKeyword(entry, info, titleLower, bodyLower)) return false;
  }

  if (normalKeywordEntries.length === 0) return false;

  if (filterLogic === "AND") {
    return normalKeywordEntries.every((entry) =>
      matchesKeyword(entry, info, titleLower, bodyLower),
    );
  }
  return normalKeywordEntries.some((entry) =>
    matchesKeyword(entry, info, titleLower, bodyLower),
  );
}

// ============================================================
// レイアウトヘルパー
// ============================================================

// ============================================================
// バッチラッパー透過化（display: contents）
// ============================================================
// 無限スクロールでフレームワークが挿入する中間ラッパー div を
// display:contents で透過させ、中のカードを Grid 直接子として扱わせる。
//
// 初期ロード: Grid > Card > Card > Card（直接子 → 正常）
// スクロール後: Grid > Card > [BatchDiv > Card > Card]（ネスト → gap 発生）
//                                 ↑ ここに display:contents を適用
//
// 判定条件:
// - Grid コンテナの直接子である
// - 自身は Grid/Flex コンテナではない
// - 内部にカード（a[href*="/n/"]）を含む
// - カード系のクラスを持たない（自身がカードではない）

const flattenedWrappers = new WeakSet<HTMLElement>();
let cachedGridContainers: HTMLElement[] | null = null;

function flattenBatchWrappers(): void {
  if (!cachedGridContainers) {
    cachedGridContainers = Array.from(
      document.querySelectorAll<HTMLElement>(SELECTORS.gridFeedContainers),
    );
  }

  for (const grid of cachedGridContainers) {
    if (!isGridContainer(grid)) continue;

    for (const child of grid.children) {
      if (!(child instanceof HTMLElement)) continue;
      if (flattenedWrappers.has(child)) continue;

      // 既にカード判定可能な要素はスキップ
      if (
        child.tagName === "ARTICLE" ||
        child.tagName === "LI" ||
        child.dataset.noteCard !== undefined ||
        child.querySelector(":scope > " + SELECTORS.articleLink)
      ) {
        continue;
      }

      // 自身が Grid/Flex なら中間ラッパーではない
      if (isGridContainer(child) || isFlexContainer(child)) continue;

      // 構造的なクラス名を持つ要素はバッチラッパーではない
      // (BEM 系 __body, __nav, __header 等、Tailwind ユーティリティでない固有クラス)
      if (child.className && /\b\w+__\w+/.test(child.className)) continue;

      // 内部にカードリンクがあるか確認
      const hasCardLinks = child.querySelector(SELECTORS.articleLink);
      if (!hasCardLinks) continue;

      // 内部に Grid 直接子になれるカード要素が複数あれば中間ラッパー
      // display:contents で透過させる
      child.setAttribute(CONTENTS_ATTR, "");
      flattenedWrappers.add(child);
    }
  }
}

// ============================================================
// applyMute — カードを非表示にする
// ============================================================

function applyMute(card: HTMLElement): void {
  if (card.classList.contains(HIDDEN_CLASS)) return;

  card.classList.add(HIDDEN_CLASS);
  card.setAttribute(HIDDEN_ATTR, "");
  hiddenElements.add(card);

  // 空ラッパー連鎖: 全子要素が非表示なら親も非表示
  cleanupEmptyAncestors(card);
}

/**
 * 非表示にした要素の親を上方向にチェックし、
 * 全子要素が非表示なら親ラッパーも非表示にする。
 * display:contents が適用されたラッパーも対象。
 */
function cleanupEmptyAncestors(el: HTMLElement): void {
  let parent = el.parentElement;
  while (parent) {
    // ページ構造の根本要素には触れない
    if (
      parent === document.body ||
      parent.tagName === "MAIN" ||
      parent.id === "__next" ||
      parent.id === "main-content"
    ) {
      break;
    }

    let allHidden = true;
    for (let i = 0; i < parent.children.length; i++) {
      const child = parent.children[i];
      if (
        child instanceof HTMLElement &&
        !child.classList.contains(HIDDEN_CLASS)
      ) {
        allHidden = false;
        break;
      }
    }

    if (!allHidden) break;

    // 全子要素が非表示 → このラッパーも非表示
    parent.classList.add(HIDDEN_CLASS);
    parent.setAttribute(HIDDEN_ATTR, "");
    hiddenElements.add(parent);
    parent = parent.parentElement;
  }
}

/**
 * 非表示にしたカードをすべて表示に戻す。
 */
function restoreHiddenCards(): void {
  for (const el of hiddenElements) {
    el.classList.remove(HIDDEN_CLASS);
    el.removeAttribute(HIDDEN_ATTR);
    el.style.removeProperty("display");
  }
  hiddenElements.clear();
}

// ============================================================
// カードスキャン
// ============================================================

function scanCards(force: boolean): void {
  const start = performance.now();
  resetDisplayCache();
  cachedGridContainers = null;

  if (!globalEnabled) {
    if (force) restoreHiddenCards();
    return;
  }

  if (force) restoreHiddenCards();

  flattenBatchWrappers();

  // articleLink のみでカード検出（userLink は extractArticleInfo 内で参照）
  const articleLinks = document.querySelectorAll<HTMLAnchorElement>(
    SELECTORS.articleLink,
  );
  const scannedInThisRun = new WeakSet<HTMLElement>();
  let newlyHiddenCount = 0;

  for (const link of articleLinks) {
    const card = findCardContainer(link);
    if (!card || scannedInThisRun.has(card)) continue;
    scannedInThisRun.add(card);

    const alreadyProcessed = processedCards.has(card);
    const alreadyHidden = card.classList.contains(HIDDEN_CLASS);
    // 有料/メンバーシップフィルタ ON の場合、未ミュートのカードは
    // バッジが後から描画される可能性があるため毎回再チェック
    const needsArticleFilter =
      (hidePaidArticles || hideMembershipArticles) && !alreadyHidden;
    const needsMuteCheck = force || !alreadyProcessed || needsArticleFilter;
    let muted = false;
    let username: string | null = null;

    if (needsMuteCheck) {
      processedCards.add(card);
      const info = extractArticleInfo(card);
      if (info) {
        username = info.username;
        if (shouldMute(info)) {
          muted = true;
          newlyHiddenCount++;
          applyMute(card);
        }
      }
    }

    // ミュート済みカードにはボタン不要（非表示のため）
    if (!muted && !card.querySelector(".notemute-btn")) {
      if (!username) username = extractUsernameFromCard(card);
      if (username) injectButtonForCard(card, username);
    }
  }

  if (newlyHiddenCount > 0 && !force) {
    chrome.runtime
      .sendMessage({
        type: "INCREMENT_HIDDEN",
        payload: { count: newlyHiddenCount },
      })
      .catch(() => {});
  }

  const duration = performance.now() - start;
  if (debugMode) {
    console.log(
      `[NoteMute] scanCards: ${duration.toFixed(1)}ms, force=${force}, links=${articleLinks.length}, hidden=${newlyHiddenCount}`,
    );
  }
}

// ============================================================
// カードからユーザー名抽出
// ============================================================

function extractUsernameFromCard(card: HTMLElement): string | null {
  const articleLink = card.querySelector<HTMLAnchorElement>(SELECTORS.articleLink);
  if (articleLink) {
    const href = articleLink.getAttribute("href");
    if (href) {
      const name = extractUsernameFromHref(href);
      if (name) return name;
    }
  }
  const userLinks = card.querySelectorAll<HTMLAnchorElement>(SELECTORS.userLink);
  for (const link of userLinks) {
    const href = link.getAttribute("href");
    if (href) {
      const name = extractUsernameFromUserLink(href);
      if (name) return name;
    }
  }
  return null;
}

// ============================================================
// ミュートボタン注入（単一カード用）
// ============================================================

function injectButtonForCard(card: HTMLElement, username: string): void {
  card.classList.add("notemute-card-container");

  const button = document.createElement("button");
  button.className = "notemute-btn";
  button.setAttribute(MUTE_BTN_USER_ATTR, username.toLowerCase());
  button.textContent = "\uD83D\uDD07";
  button.title = `@${username} をミュート`;
  button.setAttribute("aria-label", `@${username} をミュート`);

  if (mutedUsers.has(username.toLowerCase())) {
    button.textContent = "\uD83D\uDD07\u2713";
    button.classList.add("notemute-btn--active");
    button.disabled = true;
  }

  button.addEventListener("click", (e) => {
    e.preventDefault();
    e.stopPropagation();
    const info = extractArticleInfo(card);
    const title = info?.title ?? "";
    showMuteModal(username, title, button);
  });

  card.appendChild(button);
}

// ============================================================
// デバウンス / リスキャン / ボタン同期
// ============================================================

function debouncedScan(): void {
  if (debounceTimer !== null) clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => {
    if (rafId !== null) cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(() => {
      scanCards(false);
      rafId = null;
    });
    debounceTimer = null;
  }, DEBOUNCE_MS);
}

function fullRescan(): void {
  processedCards = new WeakSet();
  scanCards(true);
  syncMuteButtons();
}

function syncMuteButtons(): void {
  const buttons = document.querySelectorAll<HTMLButtonElement>(
    `[${MUTE_BTN_USER_ATTR}]`,
  );
  for (const btn of buttons) {
    const username = btn.getAttribute(MUTE_BTN_USER_ATTR);
    if (!username) continue;
    if (mutedUsers.has(username)) {
      btn.textContent = "\uD83D\uDD07\u2713";
      btn.classList.add("notemute-btn--active");
      btn.disabled = true;
    } else {
      btn.textContent = "\uD83D\uDD07";
      btn.classList.remove("notemute-btn--active");
      btn.disabled = false;
    }
  }
}

// ============================================================
// MutationObserver（250ms debounce バッチ処理）
// ============================================================

function processBatch(): void {
  if (pendingNodes.size === 0) return;

  const nodes = [...pendingNodes];
  pendingNodes.clear();

  if (!globalEnabled) return;

  resetDisplayCache();
  cachedGridContainers = null;
  flattenBatchWrappers();

  let newlyHiddenCount = 0;

  for (const node of nodes) {
    const links: HTMLAnchorElement[] = [];
    if (node.matches?.(SELECTORS.articleLink)) {
      links.push(node as unknown as HTMLAnchorElement);
    }
    if (node.querySelectorAll) {
      links.push(
        ...node.querySelectorAll<HTMLAnchorElement>(SELECTORS.articleLink),
      );
    }

    for (const link of links) {
      const card = findCardContainer(link);
      if (!card || processedCards.has(card)) continue;
      processedCards.add(card);

      const info = extractArticleInfo(card);
      if (!info) continue;

      if (shouldMute(info)) {
        newlyHiddenCount++;
        applyMute(card);
      }
    }
  }

  if (newlyHiddenCount > 0) {
    chrome.runtime
      .sendMessage({
        type: "INCREMENT_HIDDEN",
        payload: { count: newlyHiddenCount },
      })
      .catch(() => {});
  }
}

function scheduleBatch(): void {
  if (batchTimer !== null) clearTimeout(batchTimer);
  // Observer 発火でリトライタイマーは不要
  for (const id of retryTimerIds) clearTimeout(id);
  retryTimerIds = [];
  batchTimer = setTimeout(() => {
    batchTimer = null;
    processBatch();
    debouncedScan();
  }, DEBOUNCE_MS);
}

function startObserver(): void {
  const targets = document.querySelectorAll(SELECTORS.observeTarget);
  const observeTarget = targets.length > 0 ? targets[0] : document.body;
  if (!observeTarget) return;
  const observer = new MutationObserver((mutations) => {
    let hasNewNodes = false;
    for (const m of mutations) {
      for (const node of m.addedNodes) {
        if (node.nodeType === 1) {
          hasNewNodes = true;
          pendingNodes.add(node as HTMLElement);
        }
      }
    }
    if (hasNewNodes) scheduleBatch();
  });
  observer.observe(observeTarget as Node, OBSERVER_CONFIG);
}

// ============================================================
// SPA 対応
// ============================================================

function setupSpaDetection(): void {
  // Navigation API（Chrome 102+）を優先、非対応ブラウザは history パッチにフォールバック
  if ("navigation" in window) {
    (window as unknown as { navigation: EventTarget }).navigation.addEventListener(
      "navigatesuccess",
      () => onUrlChange(),
    );
  } else {
    const originalPushState = history.pushState.bind(history);
    history.pushState = (...args: Parameters<typeof history.pushState>) => {
      originalPushState(...args);
      onUrlChange();
    };
    const originalReplaceState = history.replaceState.bind(history);
    history.replaceState = (...args: Parameters<typeof history.replaceState>) => {
      originalReplaceState(...args);
      onUrlChange();
    };
    window.addEventListener("popstate", () => onUrlChange());
  }
}

function onUrlChange(): void {
  setTimeout(() => debouncedScan(), 300);
}

// ============================================================
// Background からのメッセージ受信
// ============================================================

chrome.runtime.onMessage.addListener(
  (
    message: MutesResponse,
    _sender: chrome.runtime.MessageSender,
    _sendResponse: (response: undefined) => void,
  ): boolean => {
    if (message.type === "MUTES_UPDATED" && message.payload) {
      updateLocalCache(message.payload.mutes, message.payload.globalEnabled);
      // 設定を取得してからリスキャン（stale settings 防止）
      chrome.runtime
        .sendMessage({ type: "GET_SETTINGS" })
        .then((res: SettingsResponse) => {
          if (res?.payload) {
            debugMode = res.payload.debugMode ?? false;
            filterLogic = res.payload.filterLogic ?? "OR";
            hidePaidArticles = res.payload.hidePaidArticles ?? false;
            hideMembershipArticles =
              res.payload.hideMembershipArticles ?? false;
          }
        })
        .catch(() => {})
        .finally(() => {
          fullRescan();
        });
    }
    return false;
  },
);

// ============================================================
// 初期化（document_start 対応）
// ============================================================

const RETRY_INTERVALS = [500, 1000, 2000, 4000];

async function initialize(): Promise<void> {
  if (!document.body) {
    await new Promise<void>((resolve) => {
      document.addEventListener("DOMContentLoaded", () => resolve(), {
        once: true,
      });
    });
  }

  await fetchAndCacheMutes();
  scanCards(false);
  startObserver();
  setupSpaDetection();

  retryTimerIds = RETRY_INTERVALS.map((delay) =>
    setTimeout(() => scanCards(false), delay),
  );
}

initialize();
