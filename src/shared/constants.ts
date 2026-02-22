// ============================================================
// NoteMute 共通定数（background / content 両方から参照可能）
// ============================================================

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
 * 記事リンクの URL パターン
 * note.com の記事 URL は /{username}/n/{article_id} 形式
 */
export const ARTICLE_URL_PATTERN = /^\/([^/]+)\/n\/[a-z0-9]+$/;

/**
 * ユーザープロフィール URL パターン
 * note.com のプロフィール URL は /{username} 形式（予約パスを除外）
 */
export const USER_URL_PATTERN = /^\/([^/]+)\/?$/;

/**
 * リンク URL のパス部分からユーザー名を抽出する
 * /{username} や /{username}/n/xxx → username を返す
 * 予約パスの場合は null を返す
 */
export function extractUsernameFromPath(pathname: string): string | null {
  const match = pathname.match(/^\/([^/]+)/);
  if (!match?.[1]) return null;
  if (RESERVED_PATHS.has(match[1])) return null;
  return match[1];
}
