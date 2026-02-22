# CLAUDE.md - note_mute_browser

## Chrome拡張開発ルール

### 必須要件
- **Manifest V3 のみ** — Manifest V2 は使用禁止
- **権限は最小原則** — 必要最小限の permissions / host_permissions のみ宣言
- **TypeScript + React + Vite** — 型安全・高速ビルド
- **Biome** — リンター/フォーマッター

### Manifest V3 制約
| 項目 | ルール |
|------|--------|
| Service Worker | background.service_worker（persistent background page 禁止） |
| Content Scripts | 必要なドメインのみに限定 |
| Permissions | activeTab 優先、<all_urls> 禁止 |
| CSP | inline script 禁止、nonce/hash 使用 |
| Storage | chrome.storage.local / sync を使用 |

### 権限最小化チェックリスト
- [ ] `<all_urls>` を使わず、対象ドメインを明示
- [ ] `tabs` 権限は本当に必要か確認
- [ ] `activeTab` で代替できないか検討
- [ ] optional_permissions で段階的に要求

### ビルド・デプロイ
- ビルド出力: `dist/` ではなく `note_mute_browser/` フォルダ
- アイコン: Python スクリプトで生成（16, 48, 128px）
- ZIP: `note_mute_browser/` フォルダを圧縮して提出

### 禁止事項
- any 型の使用
- API キーのハードコード
- console.log の本番残留
- 不要な外部ライブラリの追加
