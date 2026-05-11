// ============================================================
// ミュートリスト表示コンポーネント（ドラッグ&ドロップ対応）
// ============================================================

import type { MuteEntry } from "@shared/types";
import { useCallback, useEffect, useRef, useState } from "react";

/** 残り時間を人間が読める形式にフォーマット */
function formatRemaining(expiresAt: number): string {
  const diff = expiresAt - Date.now();
  if (diff <= 0) return "期限切れ";
  const minutes = Math.floor(diff / 60000);
  if (minutes < 60) return `残り ${minutes}分`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `残り ${hours}時間`;
  const days = Math.floor(hours / 24);
  return `残り ${days}日`;
}

interface MuteListProps {
  readonly mutes: readonly MuteEntry[];
  readonly onRemove: (id: string) => void;
  readonly onToggle: (id: string, enabled: boolean) => void;
  readonly onReorder: (orderedIds: string[]) => void;
}

export function MuteList({
  mutes,
  onRemove,
  onToggle,
  onReorder,
}: MuteListProps) {
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);
  const dragCounter = useRef(0);
  const [, setTick] = useState(0);

  // 期限付きエントリがある場合、1分ごとに残り時間表示を更新
  const hasExpiring = mutes.some((m) => m.expiresAt !== undefined);
  useEffect(() => {
    if (!hasExpiring) return;
    const id = setInterval(() => setTick((t) => t + 1), 60000);
    return () => clearInterval(id);
  }, [hasExpiring]);

  const handleDragStart = useCallback((e: React.DragEvent, index: number) => {
    setDragIndex(index);
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", String(index));
    if (e.currentTarget instanceof HTMLElement) {
      e.currentTarget.style.opacity = "0.4";
    }
  }, []);

  const handleDragEnd = useCallback((e: React.DragEvent) => {
    if (e.currentTarget instanceof HTMLElement) {
      e.currentTarget.style.opacity = "1";
    }
    setDragIndex(null);
    setDragOverIndex(null);
    dragCounter.current = 0;
  }, []);

  const handleDragEnter = useCallback((_e: React.DragEvent, index: number) => {
    dragCounter.current++;
    setDragOverIndex(index);
  }, []);

  const handleDragLeave = useCallback(() => {
    dragCounter.current--;
    if (dragCounter.current === 0) {
      setDragOverIndex(null);
    }
  }, []);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
  }, []);

  const handleDrop = useCallback(
    (e: React.DragEvent, dropIndex: number) => {
      e.preventDefault();
      setDragOverIndex(null);
      dragCounter.current = 0;

      if (dragIndex === null || dragIndex === dropIndex) return;

      const reordered = [...mutes];
      const [moved] = reordered.splice(dragIndex, 1);
      if (!moved) return;
      reordered.splice(dropIndex, 0, moved);
      onReorder(reordered.map((m) => m.id));
    },
    [dragIndex, mutes, onReorder],
  );

  if (mutes.length === 0) {
    return (
      <div className="flex items-center justify-center py-12 text-sm text-note-muted dark:text-gray-500">
        ミュート対象がありません
      </div>
    );
  }

  return (
    <ul className="divide-y divide-note-border dark:divide-gray-700">
      {mutes.map((entry, index) => (
        <li
          key={entry.id}
          draggable
          onDragStart={(e) => handleDragStart(e, index)}
          onDragEnd={handleDragEnd}
          onDragEnter={(e) => handleDragEnter(e, index)}
          onDragLeave={handleDragLeave}
          onDragOver={handleDragOver}
          onDrop={(e) => handleDrop(e, index)}
          aria-label={`ミュートエントリ: ${entry.value}`}
          className={`flex items-center justify-between px-4 py-2.5 transition-colors cursor-grab active:cursor-grabbing ${
            dragOverIndex === index && dragIndex !== index
              ? "bg-note-green/10 dark:bg-note-green/20"
              : "hover:bg-note-bg dark:hover:bg-gray-800"
          }`}
        >
          {/* ドラッグハンドル */}
          <span
            className="shrink-0 mr-1.5 text-note-muted dark:text-gray-600 select-none text-xs leading-none"
            aria-hidden="true"
          >
            &#x2807;
          </span>

          {/* 左側: 有効/無効チェック + 値 */}
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <input
              type="checkbox"
              checked={entry.enabled}
              onChange={() => onToggle(entry.id, !entry.enabled)}
              className="h-3.5 w-3.5 rounded border-gray-300 text-note-green focus:ring-note-green cursor-pointer shrink-0"
              aria-label="有効/無効切り替え"
            />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <span
                  className={`text-sm truncate ${
                    entry.enabled
                      ? "text-note-text dark:text-gray-200"
                      : "text-note-muted dark:text-gray-500 line-through"
                  }`}
                  title={entry.value}
                >
                  {entry.type === "user" ? "@" : ""}
                  {entry.value}
                </span>
                {entry.expiresAt !== undefined && (
                  <span
                    className={`text-2xs px-1.5 py-0.5 rounded-full whitespace-nowrap ${
                      entry.expiresAt - Date.now() < 3600000
                        ? "bg-orange-100 dark:bg-orange-900/30 text-orange-600 dark:text-orange-400"
                        : "bg-gray-100 dark:bg-gray-700 text-note-muted dark:text-gray-400"
                    }`}
                  >
                    {formatRemaining(entry.expiresAt)}
                  </span>
                )}
              </div>
              {/* Advanced filter badges + expiry badge */}
              {(entry.expiresAt ||
                (entry.type === "keyword" &&
                  (entry.matchTargets ||
                    entry.caseSensitive ||
                    entry.exclude))) && (
                <div className="flex flex-wrap gap-1 mt-0.5">
                  {entry.expiresAt &&
                    (() => {
                      const urgent = entry.expiresAt - Date.now() < 3600000;
                      return (
                        <span
                          className={`text-2xs px-1 py-0.5 rounded ${
                            urgent
                              ? "bg-orange-50 dark:bg-orange-900/30 text-orange-600 dark:text-orange-400"
                              : "bg-note-bg dark:bg-gray-700 text-note-muted dark:text-gray-500"
                          }`}
                        >
                          {formatRemaining(entry.expiresAt)}
                        </span>
                      );
                    })()}
                  {entry.type === "keyword" &&
                    entry.matchTargets?.map((t) => (
                      <span
                        key={t}
                        className="text-2xs px-1 py-0.5 rounded bg-note-bg dark:bg-gray-700 text-note-muted dark:text-gray-500"
                      >
                        {t === "title"
                          ? "タイトル"
                          : t === "body"
                            ? "本文"
                            : "タグ"}
                      </span>
                    ))}
                  {entry.type === "keyword" && entry.caseSensitive && (
                    <span className="text-2xs px-1 py-0.5 rounded bg-note-bg dark:bg-gray-700 text-note-muted dark:text-gray-500">
                      Aa
                    </span>
                  )}
                  {entry.type === "keyword" && entry.exclude && (
                    <span className="text-2xs px-1 py-0.5 rounded bg-red-50 dark:bg-red-900/30 text-note-danger dark:text-red-400">
                      除外
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* 右側: 削除ボタン */}
          <button
            type="button"
            onClick={() => onRemove(entry.id)}
            className="shrink-0 ml-2 p-1 text-note-muted hover:text-note-danger dark:text-gray-500 dark:hover:text-red-400 transition-colors"
            aria-label="削除"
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
                d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z"
                clipRule="evenodd"
              />
            </svg>
          </button>
        </li>
      ))}
    </ul>
  );
}
