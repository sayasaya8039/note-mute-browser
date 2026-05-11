// ============================================================
// 検索ボックスコンポーネント
// ============================================================

import { useCallback } from "react";

interface SearchBoxProps {
  readonly value: string;
  readonly onChange: (value: string) => void;
  readonly matchCount: number;
  readonly totalCount: number;
}

export function SearchBox({
  value,
  onChange,
  matchCount,
  totalCount,
}: SearchBoxProps) {
  const handleChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      onChange(e.target.value);
    },
    [onChange],
  );

  const handleClear = useCallback(() => {
    onChange("");
  }, [onChange]);

  return (
    <div className="px-4 py-2 border-b border-note-border dark:border-gray-700">
      <div className="relative">
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 20 20"
          fill="currentColor"
          className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-note-muted dark:text-gray-500"
          aria-hidden="true"
        >
          <path
            fillRule="evenodd"
            d="M9 3.5a5.5 5.5 0 100 11 5.5 5.5 0 000-11zM2 9a7 7 0 1112.452 4.391l3.328 3.329a.75.75 0 11-1.06 1.06l-3.329-3.328A7 7 0 012 9z"
            clipRule="evenodd"
          />
        </svg>
        <input
          type="text"
          value={value}
          onChange={handleChange}
          placeholder="検索..."
          aria-label="ミュートリスト検索"
          className="w-full pl-8 pr-16 py-1.5 text-xs rounded border
            bg-white dark:bg-gray-800
            text-note-text dark:text-gray-200
            placeholder-note-muted dark:placeholder-gray-500
            border-note-border dark:border-gray-600
            focus:outline-none focus:ring-2 focus:ring-note-green/50"
        />
        <span className="absolute right-8 top-1/2 -translate-y-1/2 text-2xs text-note-muted dark:text-gray-500">
          {matchCount}件 / {totalCount}件
        </span>
        {value && (
          <button
            type="button"
            onClick={handleClear}
            aria-label="検索をクリア"
            className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 text-note-muted hover:text-note-text dark:text-gray-500 dark:hover:text-gray-300"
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
        )}
      </div>
    </div>
  );
}
