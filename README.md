# NoteMute - note.com ミュート拡張機能

note.com のタイムライン・検索・プロフィールページから、指定したユーザーやキーワードを含む記事を非表示にする Chrome 拡張機能です。有料記事・メンバーシップ記事のフィルタリングにも対応。

## 機能

### ミュート

- **ユーザーミュート** — 指定ユーザーの記事をすべて非表示
- **キーワードミュート** — タイトル・本文にキーワードを含む記事を非表示（AND/OR 切替対応）
- **除外キーワード** — 特定キーワードを含む記事はミュートしない（ホワイトリスト）
- **ワンクリックミュート** — 記事カード上のボタンからモーダルで即座にミュート
- **有効期限** — 1h / 1d / 7d / 30d / 永久から選択可能
- **コンテキストメニュー** — 右クリックからユーザーミュート・キーワードミュート

### 記事フィルタ

- **有料記事フィルタ** — バッジ付きの有料記事を自動非表示
- **メンバーシップ記事フィルタ** — メンバーシップ限定記事を自動非表示

### プリセット

- **AI記事フィルタ** — ChatGPT / Claude / Gemini 等の AI 関連キーワードを一括ミュート
- **炎上ワードフィルタ** — 炎上・批判系キーワードを一括ミュート
- **スパムフィルタ** — 副業・情報商材系キーワードを一括ミュート

### その他

- **リアルタイム反映** — ミュート設定変更が全タブに即時反映
- **SPA 完全対応** — Navigation API / 無限スクロール・ページ遷移でも漏れなく検知
- **統計ダッシュボード** — 日別・月別・ユーザー別のミュート統計を表示
- **インポート / エクスポート** — ミュート設定を JSON で共有・バックアップ
- **ダークモード対応** — OS / 手動でテーマ切替（自動・ライト・ダーク）
- **完全クライアントサイド** — サーバーへの通信なし、プライバシー安全

## 対応ページ

| ページ | パス |
|--------|------|
| ホーム（タイムライン） | `note.com/` |
| フォロー中 | `note.com/following` |
| 検索結果 | `note.com/search*` |
| ハッシュタグ | `note.com/hashtag/*` |
| ユーザープロフィール | `note.com/[username]` |

## 技術仕様

| 項目 | 値 |
|------|-----|
| Manifest | V3 |
| Permissions | `storage`, `contextMenus` |
| Host Permissions | `https://note.com/*` |
| Background | Service Worker (module) |
| Content Script | TypeScript（DOM API） |
| Popup UI | React 19 + Tailwind CSS 3 |
| ビルド | Vite 6 + TypeScript 5 |
| リンター / フォーマッター | Biome |
| テスト | Vitest 4 + happy-dom |

## インストール

### 方法 1: ソースからビルド

```bash
# 1. リポジトリをクローン
git clone https://github.com/<your-username>/note-mute-browser.git
cd note-mute-browser

# 2. 依存関係をインストール
npm install

# 3. ビルド
npm run build
```

### 方法 2: ビルド済みフォルダを使用

`note_mute_browser/` フォルダがビルド済み成果物です。

### Chrome にロード

1. Chrome で `chrome://extensions/` を開く
2. 右上の **「デベロッパーモード」** を ON にする
3. **「パッケージ化されていない拡張機能を読み込む」** をクリック
4. `note_mute_browser/` フォルダ（ビルド出力）を選択
5. NoteMute のアイコンがツールバーに表示される

### Edge / Brave にロード

同じ手順です。Edge は `edge://extensions/`、Brave は `brave://extensions/` を使用してください。

## 使い方

### ポップアップからミュート

1. ツールバーの NoteMute アイコンをクリック
2. 「ユーザー」または「キーワード」タブを選択
3. 入力欄にユーザー名またはキーワードを入力して追加

### 記事カードからミュート

1. note.com の記事カードにマウスを乗せる
2. 右上に表示されるミュートボタンをクリック
3. モーダルでユーザーミュートまたはキーワードミュートを選択
4. 有効期限を選んで確定

### コンテキストメニュー

1. note.com 上でユーザーリンクを右クリック → 「このユーザーをミュート」
2. テキストを選択して右クリック → 「"..." をキーワードミュート」

### 有料記事フィルタ

1. ポップアップの設定パネルを開く
2. 「有料記事を非表示」にチェック
3. タイムライン上のバッジ付き記事が自動的に非表示に

### グローバル ON/OFF

ポップアップ上部のトグルスイッチで、拡張機能全体の有効/無効を切り替えられます。

## 開発

```bash
# 開発モード（ファイル変更を監視して自動ビルド）
npm run dev

# 本番ビルド
npm run build

# 型チェック
npm run typecheck

# リント
npm run lint

# フォーマット
npm run format

# テスト
npm run test

# テスト（ウォッチモード）
npm run test:watch
```

### プロジェクト構成

```
note_mute_browser/
├── src/
│   ├── __tests__/
│   │   └── setup.ts             # Chrome API モック（テスト共通）
│   ├── background/
│   │   └── index.ts             # Service Worker（メッセージハブ・ストレージ管理）
│   ├── content/
│   │   ├── index.ts             # DOM 操作・ミュート処理・有料記事検出
│   │   ├── selectors.ts         # DOM セレクタ定数・キャッシュ
│   │   └── styles.css           # ミュートボタン・非表示スタイル
│   ├── popup/
│   │   ├── App.tsx              # ポップアップメインコンポーネント
│   │   ├── index.tsx            # React エントリーポイント
│   │   ├── index.css            # Tailwind CSS エントリー
│   │   ├── popup.html           # ポップアップ HTML
│   │   └── components/
│   │       ├── AddForm.tsx      # ミュート追加フォーム
│   │       ├── MuteList.tsx     # ミュートリスト表示
│   │       ├── SearchBox.tsx    # 検索ボックス
│   │       ├── SettingsPanel.tsx # 設定パネル
│   │       └── StatsPanel.tsx   # 統計ダッシュボード
│   ├── onboarding/
│   │   └── onboarding.html     # 初回インストール案内ページ
│   └── shared/
│       ├── __tests__/
│       │   └── storage.test.ts  # ストレージ CRUD テスト（22件）
│       ├── constants.ts         # 共通定数・ユーティリティ
│       ├── storage.ts           # chrome.storage ラッパー（sync/local 自動切替）
│       └── types.ts             # 共通型定義・メッセージング型
├── public/
│   └── icons/                   # 拡張機能アイコン（16/48/128px）
├── manifest.json                # Manifest V3 定義
├── package.json
├── vite.config.ts               # Vite ビルド設定
├── vitest.config.ts             # Vitest テスト設定
├── tsconfig.json
├── biome.json
├── tailwind.config.js
└── postcss.config.js
```

### アーキテクチャ

```
┌──────────┐    sendMessage     ┌────────────┐    sendMessage    ┌──────────────┐
│  Popup   │ ──────────────── > │ Background │ ───────────────> │   Content    │
│ (React)  │ < ──────────────── │  (SW)      │ < ────────────── │   Script     │
└──────────┘    response        └────────────┘   MUTES_UPDATED  └──────────────┘
                                      │                                │
                                      v                                v
                              chrome.storage               MutationObserver +
                              (sync/local 自動切替)         Navigation API
                              (mutes, settings, stats)     (DOM 監視・非表示・
                                                            有料記事検出)
```

### パフォーマンス最適化

- **MutationObserver バッチ処理** — 250ms デバウンスで DOM 変更をバッチ処理
- **WeakSet / WeakMap キャッシュ** — 処理済みカード・ユーザー名をメモリ効率よくキャッシュ
- **キーワード事前分割** — exclude / normal を事前分割し、カードごとの filter() を排除
- **toLowerCase 重複排除** — キーワードマッチ時に title/body の小文字変換を1回に集約
- **CSS 一元管理** — manifest CSS のみで隠蔽スタイルを管理（JS 注入を廃止）
- **リトライタイマー自動キャンセル** — MutationObserver 発火時に不要な初期化リトライを打ち切り
- **Promise.all 並列化** — ミュートリスト・設定の取得を並列実行
- **pendingNodes Set** — 重複ノードの自動排除

## 変更履歴

### v1.5.1 (2026-05-12)

- **修正**: プロフィール/マガジン等のトップページ以外で、外側レイアウトが `display: contents` 化されて崩れる問題を修正
- **改善**: 無限スクロールのバッチラッパー判定を、直下の子が複数の個別記事カードである場合に限定
- **改善**: SPA 遷移後に残った不正な `data-notemute-contents` を再スキャン時に解除
- **追加**: 非トップページの外側 wrapper を透過化しないための content selector 回帰テストを追加

### v1.5.0 (2026-02-22)

- **改善**: CSS 一元管理（JS 注入の INJECTED_CSS を廃止、manifest CSS に統合）
- **改善**: リトライタイマーを MutationObserver 発火時に自動キャンセル
- **改善**: fullRescan 時に processedCards を初期化（再評価漏れ防止）
- **改善**: matchesKeyword の toLowerCase 呼び出しを事前計算で1回に集約
- **改善**: Escape キーリスナーをモーダル表示時のみ有効化
- **改善**: cleanupEmptyAncestors を Array.from 排除の for ループに最適化
- **改善**: fetchAndCacheMutes を Promise.all で並列化
- **修正**: MUTES_UPDATED 受信時に設定を取得してからリスキャン（stale settings 防止）
- **改善**: pendingNodes を Set 化（重複ノード排除）
- **改善**: コンテキストメニューのキーワード長を200文字に制限
- **改善**: App.tsx の typeMutes / existingValues を useMemo でメモ化
- **改善**: estimateSize を Blob → TextEncoder に変更（同期・軽量化）
- **改善**: getMuteList の期限切れクリーンアップを5分間隔に抑制
- **改善**: createDurationRow を innerHTML → DOM API に変換（XSS リスク排除）

### v1.4.0 (2026-02-22)

- **追加**: ユーザー名 WeakMap キャッシュ（重複抽出の排除）
- **追加**: Grid コンテナキャッシュ（バッチ処理ごとの再クエリ排除）
- **追加**: Navigation API（Chrome 102+）による SPA ナビゲーション検知
- **追加**: テスト基盤（Vitest 4 + happy-dom + Chrome API モック）
- **追加**: storage.ts テスト（22件: CRUD・インポート・設定・統計・バージョン）

### v1.3.0 (2026-02-22)

- **追加**: インポート時のスキーマバリデーション（isValidMuteEntry）
- **改善**: キーワードエントリを exclude / normal に事前分割（カードごとの filter 排除）
- **改善**: detectPaidArticle の DOM クエリを3回→2回に統合
- **改善**: 非表示要素を Set で追跡（restoreHiddenCards の querySelectorAll 排除）
- **追加**: Background メッセージハンドラに default case（未知メッセージの安全な処理）

### v1.2.0 (2026-02-22)

- **修正**: デバッグ用 console.log を本番コードから除去
- **修正**: innerHTML を DOM API に置換（XSS リスク排除）
- **修正**: manifest.json と package.json のバージョンを同期

### v1.1.1 (2026-02-22)

- **修正**: 有料記事フィルタが note.com の新レイアウトで機能しない問題を修正

### v1.1.0

- **追加**: 有料記事フィルタ（バッジ付き記事の自動非表示）
- **追加**: メンバーシップ記事フィルタ
- **追加**: プリセット機能（AI記事 / 炎上ワード / スパム）
- **追加**: ミュート有効期限（1h / 1d / 7d / 30d / 永久）
- **追加**: 除外キーワード（ホワイトリスト）
- **追加**: フィルタロジック切替（AND / OR）
- **追加**: 統計ダッシュボード
- **追加**: インポート / エクスポート
- **追加**: テーマ切替（自動 / ライト / ダーク）
- **追加**: オンボーディングページ
- **改善**: 無限スクロール時のバッチラッパー透過化（Grid gap 修正）
- **改善**: モーダル位置計算の修正（スクロール時の画面外配置を修正）

### v1.0.0

- 初回リリース
- ユーザーミュート / キーワードミュート
- ワンクリックミュートボタン
- SPA 対応（MutationObserver + pushState 監視）

## ZIP 圧縮（Chrome Web Store 提出用）

```bash
# Linux / macOS / WSL
cd /path/to/note_mute_browser && zip -r NoteMute.zip note_mute_browser/

# PowerShell（Windows）
Compress-Archive -Path "note_mute_browser\*" -DestinationPath "NoteMute.zip"
```

## プライバシー

- **完全クライアントサイド** — サーバーへの通信は一切ありません
- **最小権限** — `storage` + `contextMenus` 権限のみ使用
- **データ保存先** — ブラウザのローカルストレージのみ

## ライセンス

MIT
