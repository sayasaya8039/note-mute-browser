// ============================================================
// NoteMute Popup メインコンポーネント
// ============================================================

import type {
  MuteEntry,
  MuteType,
  MutesResponse,
  StatsResponse,
  VersionResponse,
} from "@shared/types";
import { useCallback, useEffect, useMemo, useState } from "react";
import { AddForm } from "./components/AddForm";
import { MuteList } from "./components/MuteList";
import { SearchBox } from "./components/SearchBox";
import { SettingsPanel } from "./components/SettingsPanel";
import { StatsPanel } from "./components/StatsPanel";

/** タブ種別 */
type TabType = "user" | "keyword" | "stats";

/** ビュー種別 */
type ViewType = "main" | "settings";

export function App() {
  const [activeTab, setActiveTab] = useState<TabType>("user");
  const [mutes, setMutes] = useState<MuteEntry[]>([]);
  const [globalEnabled, setGlobalEnabled] = useState(true);
  const [hiddenCount, setHiddenCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [view, setView] = useState<ViewType>("main");
  const [updateBanner, setUpdateBanner] = useState<string | null>(null);

  // 初期データ取得 + バージョンチェック
  useEffect(() => {
    Promise.all([
      chrome.runtime.sendMessage({
        type: "GET_MUTES",
      }) as Promise<MutesResponse>,
      chrome.runtime.sendMessage({
        type: "GET_STATS",
      }) as Promise<StatsResponse>,
      chrome.runtime.sendMessage({
        type: "CHECK_VERSION",
      }) as Promise<VersionResponse>,
    ]).then(([mutesRes, statsRes, versionRes]) => {
      if (mutesRes?.payload) {
        setMutes(mutesRes.payload.mutes);
        setGlobalEnabled(mutesRes.payload.globalEnabled);
      }
      if (statsRes?.payload) {
        setHiddenCount(statsRes.payload.totalMuted);
      }
      if (versionRes?.payload?.isNew) {
        setUpdateBanner(versionRes.payload.version);
      }
      setLoading(false);
    });
  }, []);

  // ミュート追加（詳細オプション対応 + 期間指定）
  const handleAdd = useCallback(
    async (
      value: string,
      options?: {
        matchTargets?: ("title" | "body" | "tag")[];
        caseSensitive?: boolean;
        exclude?: boolean;
        expiresAt?: number;
      },
    ) => {
      const muteType: MuteType = activeTab === "stats" ? "user" : activeTab;
      const response = (await chrome.runtime.sendMessage({
        type: "ADD_MUTE",
        payload: { muteType, value, ...options },
      })) as MutesResponse;

      if (response?.payload) {
        setMutes(response.payload.mutes);
      }
    },
    [activeTab],
  );

  // ミュート削除
  const handleRemove = useCallback(async (id: string) => {
    const response = (await chrome.runtime.sendMessage({
      type: "REMOVE_MUTE",
      payload: { id },
    })) as MutesResponse;

    if (response?.payload) {
      setMutes(response.payload.mutes);
    }
  }, []);

  // ミュート有効/無効トグル
  const handleToggle = useCallback(async (id: string, enabled: boolean) => {
    const response = (await chrome.runtime.sendMessage({
      type: "TOGGLE_MUTE",
      payload: { id, enabled },
    })) as MutesResponse;

    if (response?.payload) {
      setMutes(response.payload.mutes);
    }
  }, []);

  // ドラッグ&ドロップ並び替え
  const handleReorder = useCallback(async (orderedIds: string[]) => {
    const response = (await chrome.runtime.sendMessage({
      type: "REORDER_MUTES",
      payload: { orderedIds },
    })) as MutesResponse;

    if (response?.payload) {
      setMutes(response.payload.mutes);
    }
  }, []);

  // グローバル有効/無効トグル
  const handleGlobalToggle = useCallback(async () => {
    const newEnabled = !globalEnabled;
    setGlobalEnabled(newEnabled);

    const response = (await chrome.runtime.sendMessage({
      type: "TOGGLE_GLOBAL",
      payload: { enabled: newEnabled },
    })) as MutesResponse;

    if (response?.payload) {
      setGlobalEnabled(response.payload.globalEnabled);
      setMutes(response.payload.mutes);
    }
  }, [globalEnabled]);

  // 現在のタブに該当するエントリをフィルタ
  const currentType = activeTab === "stats" ? null : activeTab;
  const typeMutes = useMemo(
    () => (currentType ? mutes.filter((m) => m.type === currentType) : []),
    [mutes, currentType],
  );

  // 検索フィルタ
  const filteredMutes = useMemo(() => {
    if (!searchQuery.trim()) return typeMutes;
    const q = searchQuery.toLowerCase();
    return typeMutes.filter((m) => m.value.toLowerCase().includes(q));
  }, [typeMutes, searchQuery]);

  // 重複チェック用の値セット
  const existingValues = useMemo(
    () => new Set(typeMutes.map((m) => m.value.toLowerCase())),
    [typeMutes],
  );

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-note-muted text-sm">読み込み中...</div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-white dark:bg-gray-900">
      {/* アップデートバナー */}
      {updateBanner && (
        <div className="flex items-center justify-between px-4 py-2 bg-note-green/10 text-xs text-note-green">
          <span>NoteMute v{updateBanner} にアップデートされました</span>
          <button
            type="button"
            onClick={() => setUpdateBanner(null)}
            aria-label="バナーを閉じる"
            className="p-0.5 hover:text-note-green/70 transition-colors"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 20 20"
              fill="currentColor"
              className="w-3.5 h-3.5"
              aria-hidden="true"
            >
              <path
                fillRule="evenodd"
                d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z"
                clipRule="evenodd"
              />
            </svg>
          </button>
        </div>
      )}

      {/* ヘッダー */}
      <header className="flex items-center justify-between px-4 py-3 border-b border-note-border dark:border-gray-700">
        <div className="flex items-center gap-2">
          <h1 className="text-base font-bold text-note-text dark:text-gray-100">
            NoteMute
          </h1>
          <span className="text-2xs text-note-muted dark:text-gray-500">
            v1.5.1
          </span>
        </div>
        <div className="flex items-center gap-2">
          {/* 設定ボタン */}
          <button
            type="button"
            onClick={() => setView(view === "settings" ? "main" : "settings")}
            aria-label="設定"
            className={`p-1.5 rounded transition-colors ${
              view === "settings"
                ? "bg-note-green/10 text-note-green"
                : "text-note-muted dark:text-gray-500 hover:text-note-text dark:hover:text-gray-300"
            }`}
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 20 20"
              fill="currentColor"
              className="w-4 h-4"
              aria-hidden="true"
            >
              <path
                fillRule="evenodd"
                d="M7.84 1.804A1 1 0 018.82 1h2.36a1 1 0 01.98.804l.331 1.652a6.993 6.993 0 011.929 1.115l1.598-.54a1 1 0 011.186.447l1.18 2.044a1 1 0 01-.205 1.251l-1.267 1.113a7.047 7.047 0 010 2.228l1.267 1.113a1 1 0 01.206 1.25l-1.18 2.045a1 1 0 01-1.187.447l-1.598-.54a6.993 6.993 0 01-1.929 1.115l-.33 1.652a1 1 0 01-.98.804H8.82a1 1 0 01-.98-.804l-.331-1.652a6.993 6.993 0 01-1.929-1.115l-1.598.54a1 1 0 01-1.186-.447l-1.18-2.044a1 1 0 01.205-1.251l1.267-1.114a7.05 7.05 0 010-2.227L1.821 7.773a1 1 0 01-.206-1.25l1.18-2.045a1 1 0 011.187-.447l1.598.54A6.993 6.993 0 017.51 3.456l.33-1.652zM10 13a3 3 0 100-6 3 3 0 000 6z"
                clipRule="evenodd"
              />
            </svg>
          </button>
          {/* グローバルトグル */}
          <button
            type="button"
            onClick={handleGlobalToggle}
            aria-label={globalEnabled ? "ミュート有効" : "ミュート無効"}
            className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
              globalEnabled ? "bg-note-green" : "bg-gray-300 dark:bg-gray-600"
            }`}
          >
            <span
              className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform shadow-sm ${
                globalEnabled ? "translate-x-6" : "translate-x-1"
              }`}
            />
          </button>
        </div>
      </header>

      {/* 設定パネル表示時 */}
      {view === "settings" ? (
        <SettingsPanel />
      ) : (
        <>
          {/* 統計バー */}
          <div className="px-4 py-2 bg-note-bg dark:bg-gray-800 text-2xs text-note-muted dark:text-gray-400 flex justify-between">
            <span>
              {mutes.filter((m) => m.type === "user").length} ユーザー /{" "}
              {mutes.filter((m) => m.type === "keyword").length} キーワード
            </span>
            <span>{hiddenCount} 件非表示済み</span>
          </div>

          {/* タブ切り替え */}
          <div className="flex border-b border-note-border dark:border-gray-700">
            {[
              { key: "user" as const, label: "ユーザー" },
              { key: "keyword" as const, label: "キーワード" },
              { key: "stats" as const, label: "統計" },
            ].map(({ key, label }) => (
              <button
                key={key}
                type="button"
                onClick={() => {
                  setActiveTab(key);
                  setSearchQuery("");
                }}
                aria-label={`${label}タブ`}
                className={`flex-1 py-2.5 text-sm font-medium text-center transition-colors ${
                  activeTab === key
                    ? "text-note-green border-b-2 border-note-green"
                    : "text-note-muted dark:text-gray-400 hover:text-note-text dark:hover:text-gray-200"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* 統計タブ */}
          {activeTab === "stats" ? (
            <div className="flex-1 overflow-y-auto">
              <StatsPanel />
            </div>
          ) : (
            <>
              {/* 追加フォーム */}
              <AddForm
                muteType={activeTab}
                existingValues={existingValues}
                onAdd={handleAdd}
              />

              {/* 検索ボックス */}
              {typeMutes.length > 0 && (
                <SearchBox
                  value={searchQuery}
                  onChange={setSearchQuery}
                  matchCount={filteredMutes.length}
                  totalCount={typeMutes.length}
                />
              )}

              {/* ミュートリスト */}
              <div className="flex-1 overflow-y-auto">
                <MuteList
                  mutes={filteredMutes}
                  onRemove={handleRemove}
                  onToggle={handleToggle}
                  onReorder={handleReorder}
                />
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}
