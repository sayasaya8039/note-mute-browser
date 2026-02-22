// ============================================================
// chrome.storage ラッパー（sync 優先 + local フォールバック）
// ============================================================

import {
  type MuteEntry,
  type MuteType,
  type MuteStats,
  type NoteMuteSettings,
  type StorageData,
  BUILTIN_PRESETS,
  DEFAULT_STORAGE,
  DEFAULT_SETTINGS,
  DEFAULT_STATS,
} from "./types";

/** sync ストレージの安全上限（8KB/item, 100KB total → 80KB マージン） */
const SYNC_SIZE_LIMIT = 80_000;

// ============================================================
// コアストレージ（sync/local 自動切り替え）
// ============================================================

/**
 * ミュートリストのサイズを推定
 */
function estimateSize(mutes: MuteEntry[]): number {
  return new TextEncoder().encode(JSON.stringify(mutes)).length;
}

/**
 * ミュートリストを保存（sync 優先、大きければ local フォールバック）
 */
export async function saveMuteList(mutes: MuteEntry[]): Promise<void> {
  if (estimateSize(mutes) > SYNC_SIZE_LIMIT) {
    await chrome.storage.local.set({ mutes, storageOverflow: true });
    await chrome.storage.sync.set({ storageOverflow: true });
  } else {
    await chrome.storage.sync.set({ mutes, storageOverflow: false });
    // local 側のミュートリストをクリーンアップ
    await chrome.storage.local.remove("mutes");
  }
}

/**
 * ミュートリストを読み込み（overflow フラグで切り替え）
 */
async function loadMuteList(): Promise<MuteEntry[]> {
  const syncData = await chrome.storage.sync.get([
    "mutes",
    "storageOverflow",
  ]);
  if (syncData.storageOverflow) {
    const localData = await chrome.storage.local.get("mutes");
    return (localData.mutes as MuteEntry[] | undefined) ?? [];
  }
  return (syncData.mutes as MuteEntry[] | undefined) ?? [];
}

/**
 * 設定を保存（sync ストレージ）
 */
async function saveSettings(settings: NoteMuteSettings): Promise<void> {
  await chrome.storage.sync.set({ settings });
}

/**
 * 設定を読み込み
 */
async function loadSettings(): Promise<NoteMuteSettings> {
  const data = await chrome.storage.sync.get("settings");
  if (data.settings) {
    return { ...DEFAULT_SETTINGS, ...(data.settings as NoteMuteSettings) };
  }
  return { ...DEFAULT_SETTINGS };
}

// ============================================================
// ミュートリスト CRUD
// ============================================================

/** 期限切れクリーンアップの最小間隔（5分） */
const EXPIRY_CLEANUP_INTERVAL = 5 * 60 * 1000;
let lastExpiryCleanup = 0;

/**
 * ミュートリスト全体を取得（期限切れエントリを自動除去）
 * ストレージへの書き戻しは EXPIRY_CLEANUP_INTERVAL ごとに行う
 */
export async function getMuteList(): Promise<MuteEntry[]> {
  const mutes = await loadMuteList();
  const now = Date.now();
  const active = mutes.filter(
    (m) => m.expiresAt === undefined || m.expiresAt > now,
  );
  // 期限切れエントリの永続化クリーンアップは定期的に実行
  if (active.length < mutes.length && now - lastExpiryCleanup > EXPIRY_CLEANUP_INTERVAL) {
    lastExpiryCleanup = now;
    await saveMuteList(active);
  }
  return active;
}

/**
 * ミュートエントリを追加
 */
export async function addMute(
  muteType: MuteType,
  value: string,
  options?: {
    matchTargets?: readonly ("title" | "body" | "tag")[];
    caseSensitive?: boolean;
    exclude?: boolean;
    expiresAt?: number;
  },
): Promise<MuteEntry[]> {
  const mutes = await getMuteList();
  const normalizedValue = value.trim().toLowerCase();

  // 重複チェック
  const exists = mutes.some(
    (m) => m.type === muteType && m.value.toLowerCase() === normalizedValue,
  );
  if (exists) return mutes;

  const newEntry: MuteEntry = {
    id: crypto.randomUUID(),
    type: muteType,
    value: value.trim(),
    createdAt: new Date().toISOString(),
    enabled: true,
    order: mutes.length,
    ...(options?.matchTargets && { matchTargets: options.matchTargets }),
    ...(options?.caseSensitive && { caseSensitive: true }),
    ...(options?.exclude && { exclude: true }),
    ...(options?.expiresAt && { expiresAt: options.expiresAt }),
  };

  const updated = [...mutes, newEntry];
  await saveMuteList(updated);
  return updated;
}

/**
 * ミュートエントリを削除
 */
export async function removeMute(id: string): Promise<MuteEntry[]> {
  const mutes = await getMuteList();
  const updated = mutes.filter((m) => m.id !== id);
  await saveMuteList(updated);
  return updated;
}

/**
 * ミュートエントリの有効/無効を切り替え
 */
export async function toggleMute(
  id: string,
  enabled: boolean,
): Promise<MuteEntry[]> {
  const mutes = await getMuteList();
  const updated = mutes.map((m) => (m.id === id ? { ...m, enabled } : m));
  await saveMuteList(updated);
  return updated;
}

/**
 * ミュートエントリを更新
 */
export async function updateMute(
  id: string,
  updates: Partial<Omit<MuteEntry, "id" | "type" | "createdAt">>,
): Promise<MuteEntry[]> {
  const mutes = await getMuteList();
  const updated = mutes.map((m) => (m.id === id ? { ...m, ...updates } : m));
  await saveMuteList(updated);
  return updated;
}

/**
 * ミュートリストの並び替え
 */
export async function reorderMutes(orderedIds: string[]): Promise<MuteEntry[]> {
  const mutes = await getMuteList();
  const idMap = new Map(mutes.map((m) => [m.id, m]));
  const reordered: MuteEntry[] = [];
  for (const [i, id] of orderedIds.entries()) {
    const entry = idMap.get(id);
    if (entry) {
      reordered.push({ ...entry, order: i });
      idMap.delete(id);
    }
  }
  // 残りのエントリを末尾に追加
  for (const entry of idMap.values()) {
    reordered.push({ ...entry, order: reordered.length });
  }
  await saveMuteList(reordered);
  return reordered;
}

/**
 * ミュートリストのインポート（既存とマージ、重複排除）
 */
function isValidMuteEntry(m: unknown): m is MuteEntry {
  if (typeof m !== "object" || m === null) return false;
  const e = m as Record<string, unknown>;
  return (
    typeof e.type === "string" &&
    (e.type === "user" || e.type === "keyword") &&
    typeof e.value === "string" &&
    e.value.trim().length > 0 &&
    typeof e.enabled === "boolean"
  );
}

export async function importMutes(
  newMutes: MuteEntry[],
): Promise<MuteEntry[]> {
  const validated = (Array.isArray(newMutes) ? newMutes : []).filter(isValidMuteEntry);
  const existing = await getMuteList();
  const existingKeys = new Set(
    existing.map((m) => `${m.type}:${m.value.toLowerCase()}`),
  );

  const toAdd = validated
    .filter((m) => {
      const key = `${m.type}:${m.value.toLowerCase()}`;
      return !existingKeys.has(key);
    })
    .map((m) => ({
      ...m,
      id: crypto.randomUUID(),
      createdAt: new Date().toISOString(),
      order: existing.length,
    }));

  const merged = [...existing, ...toAdd];
  await saveMuteList(merged);
  return merged;
}

/**
 * プリセットを適用
 */
export async function applyPreset(presetId: string): Promise<MuteEntry[]> {
  const preset = BUILTIN_PRESETS[presetId];
  if (!preset) return getMuteList();

  const presetEntries: MuteEntry[] = preset.keywords.map((kw, i) => ({
    id: crypto.randomUUID(),
    type: "keyword" as const,
    value: kw,
    createdAt: new Date().toISOString(),
    enabled: true,
    order: i,
  }));

  return importMutes(presetEntries);
}

// ============================================================
// 設定
// ============================================================

/**
 * グローバル有効/無効を取得
 */
export async function getGlobalEnabled(): Promise<boolean> {
  const settings = await loadSettings();
  return settings.globalEnabled;
}

/**
 * グローバル有効/無効を設定
 */
export async function setGlobalEnabled(enabled: boolean): Promise<void> {
  const settings = await loadSettings();
  await saveSettings({ ...settings, globalEnabled: enabled });
}

/**
 * 全設定を取得
 */
export async function getSettings(): Promise<NoteMuteSettings> {
  return loadSettings();
}

/**
 * 設定を部分更新
 */
export async function updateSettings(
  updates: Partial<NoteMuteSettings>,
): Promise<NoteMuteSettings> {
  const current = await loadSettings();
  const updated = { ...current, ...updates };
  await saveSettings(updated);
  return updated;
}

// ============================================================
// 統計
// ============================================================

/**
 * 統計を取得
 */
export async function getMuteStats(): Promise<MuteStats> {
  const data = await chrome.storage.local.get("muteStats");
  if (data.muteStats) {
    return { ...DEFAULT_STATS, ...(data.muteStats as MuteStats) };
  }
  return { ...DEFAULT_STATS };
}

/**
 * 統計を加算
 */
export async function incrementStats(
  count: number,
  username?: string,
): Promise<MuteStats> {
  const stats = await getMuteStats();
  const now = new Date();
  const dayKey = now.toISOString().slice(0, 10); // "YYYY-MM-DD"
  const monthKey = now.toISOString().slice(0, 7); // "YYYY-MM"

  stats.totalMuted += count;
  stats.daily[dayKey] = (stats.daily[dayKey] ?? 0) + count;
  stats.monthly[monthKey] = (stats.monthly[monthKey] ?? 0) + count;

  if (username) {
    stats.topUsers[username] = (stats.topUsers[username] ?? 0) + count;
  }

  // 古い日別データを削除（30日以上前）
  const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10);
  for (const key of Object.keys(stats.daily)) {
    if (key < thirtyDaysAgo) {
      delete stats.daily[key];
    }
  }

  await chrome.storage.local.set({ muteStats: stats });
  return stats;
}

/**
 * 統計をリセット
 */
export async function resetStats(): Promise<void> {
  await chrome.storage.local.set({ muteStats: DEFAULT_STATS });
}

/**
 * 統計を取得（getStats エイリアス）
 */
export const getStats = getMuteStats;

/**
 * 非表示カウントを取得（後方互換）
 */
export async function getHiddenCount(): Promise<number> {
  const stats = await getMuteStats();
  return stats.totalMuted;
}

/**
 * 非表示カウントを加算（後方互換 → incrementStats に委譲）
 */
export async function incrementHiddenCount(count: number): Promise<void> {
  await incrementStats(count);
}

// ============================================================
// バージョン管理
// ============================================================

/**
 * バージョンチェック
 */
export async function checkVersion(): Promise<{
  isNew: boolean;
  version: string;
}> {
  const manifest = chrome.runtime.getManifest();
  const version = manifest.version;
  const data = await chrome.storage.local.get("lastVersion");
  const lastVersion = (data.lastVersion as string | undefined) ?? "";
  const isNew = lastVersion !== version;

  if (isNew) {
    await chrome.storage.local.set({ lastVersion: version });
  }

  return { isNew, version };
}
