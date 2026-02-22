// ============================================================
// NoteMute 共通型定義
// ============================================================

/** ミュート種別 */
export type MuteType = "user" | "keyword";

/**
 * ミュートエントリ
 * ユーザー名またはキーワードによるミュート設定
 */
export interface MuteEntry {
  /** 一意識別子（UUID v4） */
  readonly id: string;
  /** ミュート種別 */
  readonly type: MuteType;
  /** ミュート対象の値（ユーザー名 or キーワード文字列） */
  readonly value: string;
  /** 登録日時（ISO 8601） */
  readonly createdAt: string;
  /** ミュート有効/無効（トグル用） */
  readonly enabled: boolean;
  /** メモ欄（任意文字列） */
  readonly memo?: string;
  /** 有効期限（Unix タイムスタンプ ms）。undefined = 永久 */
  readonly expiresAt?: number;
  /** マッチ対象（キーワード用）。undefined = 全フィールド */
  readonly matchTargets?: readonly ("title" | "body" | "tag")[];
  /** 大文字小文字を区別するか（デフォルト false） */
  readonly caseSensitive?: boolean;
  /** 除外キーワード（否定マッチ: このキーワードを含む記事は非表示にしない） */
  readonly exclude?: boolean;
  /** 並び順（ドラッグ & ドロップ用） */
  readonly order?: number;
}

/**
 * フィルタロジック
 */
export type FilterLogic = "AND" | "OR";

/**
 * 拡張機能設定
 */
export interface NoteMuteSettings {
  /** グローバル有効/無効 */
  globalEnabled: boolean;
  /** デバッグモード */
  debugMode: boolean;
  /** フィルタロジック（AND/OR） */
  filterLogic: FilterLogic;
  /** テーマ */
  theme: "auto" | "light" | "dark";
  /** 有料記事を非表示 */
  hidePaidArticles: boolean;
  /** メンバーシップ記事を非表示 */
  hideMembershipArticles: boolean;
}

/** 設定のデフォルト値 */
export const DEFAULT_SETTINGS: NoteMuteSettings = {
  globalEnabled: true,
  debugMode: false,
  filterLogic: "OR",
  theme: "auto",
  hidePaidArticles: false,
  hideMembershipArticles: false,
};

/**
 * ミュート統計情報
 */
export interface MuteStats {
  /** 日別ミュート数（"YYYY-MM-DD": count） */
  daily: Record<string, number>;
  /** 月別ミュート数（"YYYY-MM": count） */
  monthly: Record<string, number>;
  /** ユーザー別ミュート数（"username": count） */
  topUsers: Record<string, number>;
  /** 累計ミュート数 */
  totalMuted: number;
}

/** 統計のデフォルト値 */
export const DEFAULT_STATS: MuteStats = {
  daily: {},
  monthly: {},
  topUsers: {},
  totalMuted: 0,
};

/**
 * chrome.storage に保存するデータ構造
 */
export interface StorageData {
  /** ミュートエントリ一覧 */
  mutes: MuteEntry[];
  /** 拡張機能設定 */
  settings: NoteMuteSettings;
  /** 非表示にした記事の累計カウント（後方互換） */
  hiddenCount: number;
  /** ストレージがオーバーフローして local に退避しているか */
  storageOverflow?: boolean;
}

/** StorageData のデフォルト値 */
export const DEFAULT_STORAGE: StorageData = {
  mutes: [],
  settings: DEFAULT_SETTINGS,
  hiddenCount: 0,
  storageOverflow: false,
};

/**
 * プリセット定義
 */
export interface MutePreset {
  readonly name: string;
  readonly description: string;
  readonly keywords: readonly string[];
}

/** ビルトインプリセット */
export const BUILTIN_PRESETS: Record<string, MutePreset> = {
  aiFilter: {
    name: "AI記事フィルタ",
    description: "AI生成記事関連のキーワード",
    keywords: [
      "ChatGPT",
      "GPT-4",
      "GPT-5",
      "Claude",
      "AI生成",
      "生成AI",
      "プロンプト",
      "Gemini",
      "Copilot",
      "LLM",
    ],
  },
  flameWar: {
    name: "炎上ワード",
    description: "炎上・論争系キーワード",
    keywords: ["炎上", "批判殺到", "物議", "大荒れ", "許せない", "終わった"],
  },
  spam: {
    name: "スパムフィルタ",
    description: "宣伝・スパム系キーワード",
    keywords: [
      "無料プレゼント",
      "稼げる",
      "副業",
      "月収100万",
      "情報商材",
      "LINE登録",
    ],
  },
} as const;

// ============================================================
// メッセージング型定義（popup ↔ background ↔ content）
// ============================================================

/** ミュートエントリ追加 */
export interface AddMuteMessage {
  readonly type: "ADD_MUTE";
  readonly payload: {
    readonly muteType: MuteType;
    readonly value: string;
    readonly matchTargets?: readonly ("title" | "body" | "tag")[];
    readonly caseSensitive?: boolean;
    readonly exclude?: boolean;
    readonly expiresAt?: number;
  };
}

/** ミュートエントリ削除 */
export interface RemoveMuteMessage {
  readonly type: "REMOVE_MUTE";
  readonly payload: {
    readonly id: string;
  };
}

/** ミュートエントリ有効/無効トグル */
export interface ToggleMuteMessage {
  readonly type: "TOGGLE_MUTE";
  readonly payload: {
    readonly id: string;
    readonly enabled: boolean;
  };
}

/** ミュート一覧取得 */
export interface GetMutesMessage {
  readonly type: "GET_MUTES";
}

/** グローバル有効/無効トグル */
export interface ToggleGlobalMessage {
  readonly type: "TOGGLE_GLOBAL";
  readonly payload: {
    readonly enabled: boolean;
  };
}

/** 統計取得 */
export interface GetStatsMessage {
  readonly type: "GET_STATS";
}

/** 統計加算（content → background） */
export interface IncrementStatsMessage {
  readonly type: "INCREMENT_STATS";
  readonly payload: {
    readonly count: number;
    readonly username?: string;
  };
}

/** Content Script → Background: 非表示カウント加算（後方互換） */
export interface IncrementHiddenMessage {
  readonly type: "INCREMENT_HIDDEN";
  readonly payload: {
    readonly count: number;
  };
}

/** Content Script 用: ミュートボタンクリック */
export interface QuickMuteMessage {
  readonly type: "QUICK_MUTE";
  readonly payload: {
    readonly username: string;
    readonly expiresAt?: number;
  };
}

/** インポート */
export interface ImportMutesMessage {
  readonly type: "IMPORT_MUTES";
  readonly payload: {
    readonly mutes: MuteEntry[];
  };
}

/** エクスポート */
export interface ExportMutesMessage {
  readonly type: "EXPORT_MUTES";
}

/** 設定取得 */
export interface GetSettingsMessage {
  readonly type: "GET_SETTINGS";
}

/** 設定更新 */
export interface UpdateSettingsMessage {
  readonly type: "UPDATE_SETTINGS";
  readonly payload: {
    readonly settings: Partial<NoteMuteSettings>;
  };
}

/** バージョンチェック */
export interface CheckVersionMessage {
  readonly type: "CHECK_VERSION";
}

/** プリセット適用 */
export interface ApplyPresetMessage {
  readonly type: "APPLY_PRESET";
  readonly payload: {
    readonly presetId: string;
  };
}

/** ミュートエントリ更新 */
export interface UpdateMuteMessage {
  readonly type: "UPDATE_MUTE";
  readonly payload: {
    readonly id: string;
    readonly updates: Partial<Omit<MuteEntry, "id" | "type" | "createdAt">>;
  };
}

/** ミュートリスト並び替え */
export interface ReorderMutesMessage {
  readonly type: "REORDER_MUTES";
  readonly payload: {
    readonly orderedIds: string[];
  };
}

// --- レスポンス型 ---

/** ミュート一覧レスポンス */
export interface MutesResponse {
  readonly type: "MUTES_UPDATED";
  readonly payload: {
    readonly mutes: MuteEntry[];
    readonly globalEnabled: boolean;
  };
}

/** 統計レスポンス */
export interface StatsResponse {
  readonly type: "STATS";
  readonly payload: MuteStats;
}

/** 設定レスポンス */
export interface SettingsResponse {
  readonly type: "SETTINGS";
  readonly payload: NoteMuteSettings;
}

/** エクスポートレスポンス */
export interface ExportResponse {
  readonly type: "EXPORT";
  readonly payload: {
    readonly mutes: MuteEntry[];
    readonly exportedAt: string;
    readonly version: string;
  };
}

/** バージョンチェックレスポンス */
export interface VersionResponse {
  readonly type: "VERSION";
  readonly payload: {
    readonly isNew: boolean;
    readonly version: string;
  };
}

/** 全メッセージのユニオン型 */
export type Message =
  | AddMuteMessage
  | RemoveMuteMessage
  | ToggleMuteMessage
  | GetMutesMessage
  | ToggleGlobalMessage
  | GetStatsMessage
  | IncrementStatsMessage
  | IncrementHiddenMessage
  | QuickMuteMessage
  | ImportMutesMessage
  | ExportMutesMessage
  | GetSettingsMessage
  | UpdateSettingsMessage
  | CheckVersionMessage
  | ApplyPresetMessage
  | UpdateMuteMessage
  | ReorderMutesMessage;

/** 全レスポンスのユニオン型 */
export type Response =
  | MutesResponse
  | StatsResponse
  | SettingsResponse
  | ExportResponse
  | VersionResponse;

// ============================================================
// Content Script 用ユーティリティ型
// ============================================================

/** 記事カードから抽出した情報 */
export interface ArticleInfo {
  /** note.com ユーザー名（URL から抽出、例: "username"） */
  readonly username: string;
  /** 記事タイトルテキスト */
  readonly title: string;
  /** 記事本文プレビューテキスト（取得できない場合は空文字） */
  readonly bodyPreview: string;
  /** 記事カードの DOM 要素参照 */
  readonly element: HTMLElement;
  /** 有料記事かどうか */
  readonly isPaid: boolean;
  /** メンバーシップ記事かどうか */
  readonly isMembership: boolean;
}
