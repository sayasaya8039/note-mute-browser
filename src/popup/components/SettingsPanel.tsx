// ============================================================
// 設定パネルコンポーネント
// ============================================================

import type {
  ExportResponse,
  FilterLogic,
  MuteEntry,
  MutesResponse,
  NoteMuteSettings,
  SettingsResponse,
} from "@shared/types";
import { useCallback, useEffect, useState } from "react";

export function SettingsPanel() {
  const [settings, setSettings] = useState<NoteMuteSettings | null>(null);
  const [importText, setImportText] = useState("");
  const [showImport, setShowImport] = useState(false);
  const [feedback, setFeedback] = useState("");

  useEffect(() => {
    (
      chrome.runtime.sendMessage({
        type: "GET_SETTINGS",
      }) as Promise<SettingsResponse>
    ).then((res) => {
      if (res?.payload) {
        setSettings(res.payload);
      }
    });
  }, []);

  const updateSettings = useCallback(
    (partial: Partial<NoteMuteSettings>) => {
      if (!settings) return;
      const updated = { ...settings, ...partial };
      setSettings(updated);
      chrome.runtime.sendMessage({
        type: "UPDATE_SETTINGS",
        payload: { settings: partial },
      });
    },
    [settings],
  );

  const showFeedback = useCallback((msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(""), 2000);
  }, []);

  const handleExport = useCallback(async () => {
    const res = (await chrome.runtime.sendMessage({
      type: "EXPORT_MUTES",
    })) as ExportResponse;
    if (res?.payload) {
      await navigator.clipboard.writeText(JSON.stringify(res.payload, null, 2));
      showFeedback("クリップボードにコピーしました");
    }
  }, [showFeedback]);

  const handleImport = useCallback(async () => {
    try {
      const parsed = JSON.parse(importText) as {
        mutes?: MuteEntry[];
      };
      if (!parsed.mutes || !Array.isArray(parsed.mutes)) {
        showFeedback("無効な形式です");
        return;
      }
      const res = (await chrome.runtime.sendMessage({
        type: "IMPORT_MUTES",
        payload: { mutes: parsed.mutes },
      })) as MutesResponse;
      if (res?.payload) {
        showFeedback(`${parsed.mutes.length}件インポートしました`);
        setImportText("");
        setShowImport(false);
      }
    } catch {
      showFeedback("JSONの解析に失敗しました");
    }
  }, [importText, showFeedback]);

  const handlePreset = useCallback(
    async (presetId: string) => {
      await chrome.runtime.sendMessage({
        type: "APPLY_PRESET",
        payload: { presetId },
      });
      showFeedback("プリセットを適用しました");
    },
    [showFeedback],
  );

  if (!settings) {
    return (
      <div className="flex items-center justify-center py-8 text-sm text-note-muted dark:text-gray-500">
        読み込み中...
      </div>
    );
  }

  return (
    <div className="p-4 space-y-4 overflow-y-auto">
      {/* フィードバック */}
      {feedback && (
        <div className="text-xs text-center text-note-green bg-note-green/10 rounded py-1.5">
          {feedback}
        </div>
      )}

      {/* 記事フィルタ */}
      <div className="space-y-2">
        <div className="text-xs font-medium text-note-text dark:text-gray-300 block mb-1.5">
          記事フィルタ
        </div>
        <label className="flex items-center gap-2.5 cursor-pointer">
          <input
            type="checkbox"
            checked={settings.hidePaidArticles}
            onChange={(e) =>
              updateSettings({ hidePaidArticles: e.target.checked })
            }
            className="h-3.5 w-3.5 rounded border-gray-300 text-note-green focus:ring-note-green"
            aria-label="有料記事を非表示"
          />
          <span className="text-xs text-note-text dark:text-gray-300">
            有料記事を非表示
          </span>
        </label>
        <label className="flex items-center gap-2.5 cursor-pointer">
          <input
            type="checkbox"
            checked={settings.hideMembershipArticles}
            onChange={(e) =>
              updateSettings({ hideMembershipArticles: e.target.checked })
            }
            className="h-3.5 w-3.5 rounded border-gray-300 text-note-green focus:ring-note-green"
            aria-label="メンバーシップ記事を非表示"
          />
          <span className="text-xs text-note-text dark:text-gray-300">
            メンバーシップ記事を非表示
          </span>
        </label>
      </div>

      {/* フィルタロジック */}
      <div>
        <div className="text-xs font-medium text-note-text dark:text-gray-300 block mb-1.5">
          フィルタロジック
        </div>
        <div className="flex gap-1">
          {(["AND", "OR"] as FilterLogic[]).map((logic) => (
            <button
              key={logic}
              type="button"
              onClick={() => updateSettings({ filterLogic: logic })}
              aria-label={`フィルタロジック: ${logic}`}
              className={`flex-1 py-1.5 text-xs font-medium rounded transition-colors ${
                settings.filterLogic === logic
                  ? "bg-note-green text-white"
                  : "bg-note-bg dark:bg-gray-800 text-note-muted dark:text-gray-400 hover:text-note-text dark:hover:text-gray-200"
              }`}
            >
              {logic}
            </button>
          ))}
        </div>
      </div>

      {/* デバッグモード */}
      <label className="flex items-center gap-2.5 cursor-pointer">
        <input
          type="checkbox"
          checked={settings.debugMode}
          onChange={(e) => updateSettings({ debugMode: e.target.checked })}
          className="h-3.5 w-3.5 rounded border-gray-300 text-note-green focus:ring-note-green"
          aria-label="デバッグモード"
        />
        <span className="text-xs text-note-text dark:text-gray-300">
          デバッグモード
        </span>
      </label>

      {/* テーマ */}
      <div>
        <div className="text-xs font-medium text-note-text dark:text-gray-300 block mb-1.5">
          テーマ
        </div>
        <div className="flex gap-1">
          {(
            [
              { value: "auto", label: "自動" },
              { value: "light", label: "ライト" },
              { value: "dark", label: "ダーク" },
            ] as const
          ).map(({ value, label }) => (
            <button
              key={value}
              type="button"
              onClick={() => updateSettings({ theme: value })}
              aria-label={`テーマ: ${label}`}
              className={`flex-1 py-1.5 text-xs font-medium rounded transition-colors ${
                settings.theme === value
                  ? "bg-note-green text-white"
                  : "bg-note-bg dark:bg-gray-800 text-note-muted dark:text-gray-400 hover:text-note-text dark:hover:text-gray-200"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* プリセット */}
      <div>
        <div className="text-xs font-medium text-note-text dark:text-gray-300 block mb-1.5">
          プリセット
        </div>
        <div className="flex flex-col gap-1">
          {[
            { id: "aiFilter", label: "AI記事フィルタ" },
            { id: "flameWar", label: "炎上ワード" },
            { id: "spam", label: "スパムフィルタ" },
          ].map(({ id, label }) => (
            <button
              key={id}
              type="button"
              onClick={() => handlePreset(id)}
              aria-label={`プリセット: ${label}`}
              className="text-left px-3 py-1.5 text-xs rounded bg-note-bg dark:bg-gray-800 text-note-text dark:text-gray-300
                hover:bg-note-green/10 dark:hover:bg-note-green/20 transition-colors"
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* エクスポート/インポート */}
      <div className="space-y-2">
        <div className="flex gap-1">
          <button
            type="button"
            onClick={handleExport}
            aria-label="エクスポート"
            className="flex-1 py-1.5 text-xs font-medium rounded bg-note-bg dark:bg-gray-800
              text-note-text dark:text-gray-300 hover:bg-note-green/10 dark:hover:bg-note-green/20 transition-colors"
          >
            エクスポート
          </button>
          <button
            type="button"
            onClick={() => setShowImport(!showImport)}
            aria-label="インポート"
            className="flex-1 py-1.5 text-xs font-medium rounded bg-note-bg dark:bg-gray-800
              text-note-text dark:text-gray-300 hover:bg-note-green/10 dark:hover:bg-note-green/20 transition-colors"
          >
            インポート
          </button>
        </div>
        {showImport && (
          <div className="space-y-1.5">
            <textarea
              value={importText}
              onChange={(e) => setImportText(e.target.value)}
              placeholder="エクスポートしたJSONを貼り付け..."
              aria-label="インポートJSON入力"
              className="w-full h-20 px-2 py-1.5 text-xs rounded border resize-none
                bg-white dark:bg-gray-800
                text-note-text dark:text-gray-200
                border-note-border dark:border-gray-600
                focus:outline-none focus:ring-2 focus:ring-note-green/50"
            />
            <button
              type="button"
              onClick={handleImport}
              disabled={!importText.trim()}
              aria-label="インポートを実行"
              className="w-full py-1.5 text-xs font-medium rounded bg-note-green text-white
                hover:bg-note-green/90 disabled:opacity-50 transition-colors"
            >
              インポート実行
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
