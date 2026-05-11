// ============================================================
// ミュートエントリ追加フォーム（キーワード詳細フィルタ対応）
// ============================================================

import type { MuteType } from "@shared/types";
import { useCallback, useState } from "react";

/** ミュート期間プリセット */
const DURATION_PRESETS = [
  { label: "永久", value: "" },
  { label: "1時間", value: "3600000" },
  { label: "1日", value: "86400000" },
  { label: "7日", value: "604800000" },
  { label: "30日", value: "2592000000" },
  { label: "カスタム", value: "custom" },
] as const;

interface AddFormProps {
  readonly muteType: MuteType;
  readonly existingValues: ReadonlySet<string>;
  readonly onAdd: (
    value: string,
    options?: {
      matchTargets?: ("title" | "body" | "tag")[];
      caseSensitive?: boolean;
      exclude?: boolean;
      expiresAt?: number;
    },
  ) => void;
}

export function AddForm({ muteType, existingValues, onAdd }: AddFormProps) {
  const [inputValue, setInputValue] = useState("");
  const [error, setError] = useState("");
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [matchTitle, setMatchTitle] = useState(false);
  const [matchBody, setMatchBody] = useState(false);
  const [matchTag, setMatchTag] = useState(false);
  const [caseSensitive, setCaseSensitive] = useState(false);
  const [exclude, setExclude] = useState(false);
  const [durationPreset, setDurationPreset] = useState("");
  const [customAmount, setCustomAmount] = useState("1");
  const [customUnit, setCustomUnit] = useState<"hours" | "days">("hours");

  const placeholder =
    muteType === "user"
      ? "ユーザー名を入力（例: username）"
      : "キーワードを入力（例: 広告）";

  const validate = useCallback(
    (value: string): string => {
      const trimmed = value.trim();
      if (trimmed === "") {
        return "値を入力してください";
      }
      if (existingValues.has(trimmed.toLowerCase())) {
        return "既に登録されています";
      }
      return "";
    },
    [existingValues],
  );

  const computeExpiresAt = useCallback((): number | undefined => {
    if (durationPreset === "") return undefined;
    if (durationPreset === "custom") {
      const amount = Number.parseInt(customAmount, 10);
      if (Number.isNaN(amount) || amount <= 0) return undefined;
      const ms = customUnit === "hours" ? amount * 3600000 : amount * 86400000;
      return Date.now() + ms;
    }
    return Date.now() + Number.parseInt(durationPreset, 10);
  }, [durationPreset, customAmount, customUnit]);

  const handleSubmit = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      const trimmed = inputValue.trim();
      const validationError = validate(trimmed);

      if (validationError) {
        setError(validationError);
        return;
      }

      const expiresAt = computeExpiresAt();

      const keywordOptions =
        muteType === "keyword"
          ? {
              matchTargets:
                [
                  ...(matchTitle ? (["title"] as const) : []),
                  ...(matchBody ? (["body"] as const) : []),
                  ...(matchTag ? (["tag"] as const) : []),
                ].length > 0
                  ? [
                      ...(matchTitle ? (["title"] as const) : []),
                      ...(matchBody ? (["body"] as const) : []),
                      ...(matchTag ? (["tag"] as const) : []),
                    ]
                  : undefined,
              caseSensitive: caseSensitive || undefined,
              exclude: exclude || undefined,
            }
          : {};

      onAdd(trimmed, { ...keywordOptions, expiresAt });
      setInputValue("");
      setError("");
      setDurationPreset("");
    },
    [
      inputValue,
      validate,
      onAdd,
      muteType,
      matchTitle,
      matchBody,
      matchTag,
      caseSensitive,
      exclude,
      computeExpiresAt,
    ],
  );

  const handleChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      setInputValue(e.target.value);
      if (error) {
        setError("");
      }
    },
    [error],
  );

  return (
    <form
      onSubmit={handleSubmit}
      className="px-4 py-3 border-b border-note-border dark:border-gray-700"
    >
      <div className="flex gap-2">
        <div className="flex-1 relative">
          <input
            type="text"
            value={inputValue}
            onChange={handleChange}
            placeholder={placeholder}
            aria-label={
              muteType === "user"
                ? "ミュートするユーザー名"
                : "ミュートするキーワード"
            }
            className={`w-full px-3 py-2 text-sm rounded-lg border transition-colors
              bg-white dark:bg-gray-800
              text-note-text dark:text-gray-200
              placeholder-note-muted dark:placeholder-gray-500
              focus:outline-none focus:ring-2 focus:ring-note-green/50
              ${
                error
                  ? "border-note-danger"
                  : "border-note-border dark:border-gray-600"
              }`}
          />
        </div>
        <button
          type="submit"
          aria-label="追加"
          className="shrink-0 px-4 py-2 text-sm font-medium text-white bg-note-green rounded-lg
            hover:bg-note-green/90 active:bg-note-green/80
            transition-colors disabled:opacity-50"
        >
          追加
        </button>
      </div>
      {error && <p className="mt-1.5 text-2xs text-note-danger">{error}</p>}

      {/* ミュート期間セレクタ（全ミュートタイプ共通） */}
      <div className="mt-2 px-0">
        <div className="flex items-center gap-2">
          <span className="text-2xs text-note-muted dark:text-gray-500 shrink-0">
            期間:
          </span>
          <select
            value={durationPreset}
            onChange={(e) => setDurationPreset(e.target.value)}
            aria-label="ミュート期間"
            className="flex-1 text-2xs px-2 py-1 rounded border border-note-border dark:border-gray-600
              bg-white dark:bg-gray-800 text-note-text dark:text-gray-200
              focus:outline-none focus:ring-1 focus:ring-note-green/50"
          >
            {DURATION_PRESETS.map((p) => (
              <option key={p.value} value={p.value}>
                {p.label}
              </option>
            ))}
          </select>
        </div>
        {durationPreset === "custom" && (
          <div className="flex items-center gap-2 mt-1.5">
            <input
              type="number"
              min="1"
              value={customAmount}
              onChange={(e) => setCustomAmount(e.target.value)}
              aria-label="カスタム期間の数値"
              className="w-16 text-2xs px-2 py-1 rounded border border-note-border dark:border-gray-600
                bg-white dark:bg-gray-800 text-note-text dark:text-gray-200
                focus:outline-none focus:ring-1 focus:ring-note-green/50"
            />
            <select
              value={customUnit}
              onChange={(e) =>
                setCustomUnit(e.target.value as "hours" | "days")
              }
              aria-label="カスタム期間の単位"
              className="text-2xs px-2 py-1 rounded border border-note-border dark:border-gray-600
                bg-white dark:bg-gray-800 text-note-text dark:text-gray-200
                focus:outline-none focus:ring-1 focus:ring-note-green/50"
            >
              <option value="hours">時間</option>
              <option value="days">日</option>
            </select>
          </div>
        )}
      </div>

      {/* キーワード用詳細フィルタ */}
      {muteType === "keyword" && (
        <div className="mt-2">
          <button
            type="button"
            onClick={() => setShowAdvanced(!showAdvanced)}
            aria-label="詳細フィルタオプション"
            className="text-2xs text-note-muted dark:text-gray-500 hover:text-note-text dark:hover:text-gray-300 transition-colors"
          >
            {showAdvanced ? "▾ 詳細オプション" : "▸ 詳細オプション"}
          </button>
          {showAdvanced && (
            <div className="mt-1.5 space-y-1.5 pl-1">
              <div className="flex items-center gap-3">
                <span className="text-2xs text-note-muted dark:text-gray-500 w-12 shrink-0">
                  対象:
                </span>
                <label className="flex items-center gap-1 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={matchTitle}
                    onChange={(e) => setMatchTitle(e.target.checked)}
                    className="h-3 w-3 rounded border-gray-300 text-note-green focus:ring-note-green"
                    aria-label="タイトルを対象に含める"
                  />
                  <span className="text-2xs text-note-text dark:text-gray-300">
                    タイトル
                  </span>
                </label>
                <label className="flex items-center gap-1 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={matchBody}
                    onChange={(e) => setMatchBody(e.target.checked)}
                    className="h-3 w-3 rounded border-gray-300 text-note-green focus:ring-note-green"
                    aria-label="本文を対象に含める"
                  />
                  <span className="text-2xs text-note-text dark:text-gray-300">
                    本文
                  </span>
                </label>
                <label className="flex items-center gap-1 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={matchTag}
                    onChange={(e) => setMatchTag(e.target.checked)}
                    className="h-3 w-3 rounded border-gray-300 text-note-green focus:ring-note-green"
                    aria-label="タグを対象に含める"
                  />
                  <span className="text-2xs text-note-text dark:text-gray-300">
                    タグ
                  </span>
                </label>
              </div>
              <div className="flex items-center gap-3">
                <label className="flex items-center gap-1 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={caseSensitive}
                    onChange={(e) => setCaseSensitive(e.target.checked)}
                    className="h-3 w-3 rounded border-gray-300 text-note-green focus:ring-note-green"
                    aria-label="大文字小文字を区別"
                  />
                  <span className="text-2xs text-note-text dark:text-gray-300">
                    大文字小文字区別
                  </span>
                </label>
                <label className="flex items-center gap-1 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={exclude}
                    onChange={(e) => setExclude(e.target.checked)}
                    className="h-3 w-3 rounded border-gray-300 text-note-green focus:ring-note-green"
                    aria-label="除外キーワードとして設定"
                  />
                  <span className="text-2xs text-note-text dark:text-gray-300">
                    除外（否定マッチ）
                  </span>
                </label>
              </div>
            </div>
          )}
        </div>
      )}
    </form>
  );
}
