// ============================================================
// 統計パネルコンポーネント
// ============================================================

import type { MuteStats, StatsResponse } from "@shared/types";
import { useEffect, useState } from "react";

function BarChart({ data }: { data: Record<string, number> }) {
  const entries = Object.entries(data).slice(-7);
  const max = Math.max(...entries.map(([, v]) => v), 1);
  return (
    <svg
      viewBox="0 0 280 100"
      className="w-full h-24"
      aria-label="過去7日間のミュート数グラフ"
      role="img"
    >
      {entries.map(([date, count], i) => (
        <g key={date}>
          <rect
            x={i * 40 + 5}
            y={100 - (count / max) * 80}
            width="30"
            height={(count / max) * 80}
            fill="#24b3ad"
            rx="3"
          />
          <text
            x={i * 40 + 20}
            y="98"
            textAnchor="middle"
            fontSize="8"
            fill="currentColor"
          >
            {date.slice(5)}
          </text>
        </g>
      ))}
    </svg>
  );
}

export function StatsPanel() {
  const [stats, setStats] = useState<MuteStats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (
      chrome.runtime.sendMessage({
        type: "GET_STATS",
      }) as Promise<StatsResponse>
    ).then((res) => {
      if (res?.payload) {
        setStats(res.payload);
      }
      setLoading(false);
    });
  }, []);

  if (loading || !stats) {
    return (
      <div className="flex items-center justify-center py-12 text-sm text-note-muted dark:text-gray-500">
        読み込み中...
      </div>
    );
  }

  const today = new Date().toISOString().slice(0, 10);
  const thisMonth = today.slice(0, 7);
  const todayCount = stats.daily[today] ?? 0;
  const monthCount = stats.monthly[thisMonth] ?? 0;

  const topUsers = Object.entries(stats.topUsers)
    .sort(([, a], [, b]) => b - a)
    .slice(0, 5);

  return (
    <div className="p-4 space-y-4 overflow-y-auto">
      {/* サマリー */}
      <div className="grid grid-cols-3 gap-2">
        <div className="bg-note-bg dark:bg-gray-800 rounded-lg p-2.5 text-center">
          <div className="text-lg font-bold text-note-green">
            {stats.totalMuted}
          </div>
          <div className="text-2xs text-note-muted dark:text-gray-500">
            累計
          </div>
        </div>
        <div className="bg-note-bg dark:bg-gray-800 rounded-lg p-2.5 text-center">
          <div className="text-lg font-bold text-note-text dark:text-gray-200">
            {todayCount}
          </div>
          <div className="text-2xs text-note-muted dark:text-gray-500">
            今日
          </div>
        </div>
        <div className="bg-note-bg dark:bg-gray-800 rounded-lg p-2.5 text-center">
          <div className="text-lg font-bold text-note-text dark:text-gray-200">
            {monthCount}
          </div>
          <div className="text-2xs text-note-muted dark:text-gray-500">
            今月
          </div>
        </div>
      </div>

      {/* 日別グラフ */}
      <div>
        <h3 className="text-xs font-medium text-note-text dark:text-gray-300 mb-2">
          過去7日間
        </h3>
        <div className="bg-note-bg dark:bg-gray-800 rounded-lg p-3">
          <BarChart data={stats.daily} />
        </div>
      </div>

      {/* トップユーザー */}
      {topUsers.length > 0 && (
        <div>
          <h3 className="text-xs font-medium text-note-text dark:text-gray-300 mb-2">
            ミュート上位ユーザー
          </h3>
          <ul className="space-y-1">
            {topUsers.map(([username, count]) => (
              <li
                key={username}
                className="flex items-center justify-between py-1.5 px-3 bg-note-bg dark:bg-gray-800 rounded text-xs"
              >
                <span className="text-note-text dark:text-gray-300 truncate">
                  @{username}
                </span>
                <span className="text-note-muted dark:text-gray-500 shrink-0 ml-2">
                  {count}件
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
