import {
  copyFileSync,
  existsSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { resolve } from "node:path";
import react from "@vitejs/plugin-react";
import { type Plugin, defineConfig } from "vite";

/**
 * ビルド後に manifest.json と content.css を出力フォルダにコピーするプラグイン
 */
function copyExtensionFiles(): Plugin {
  return {
    name: "copy-extension-files",
    writeBundle() {
      const outDir = resolve(__dirname, "note_mute_browser");

      // manifest.json をコピー
      copyFileSync(
        resolve(__dirname, "manifest.json"),
        resolve(outDir, "manifest.json"),
      );

      // content.css をコピー（src/content/styles.css → content.css）
      const contentCssSrc = resolve(__dirname, "src/content/styles.css");
      if (existsSync(contentCssSrc)) {
        copyFileSync(contentCssSrc, resolve(outDir, "content.css"));
      }

      // HTML ファイルを出力ルートに移動（Vite は src/ 配下に出力するため）
      const htmlEntries = [
        { src: "src/popup/popup.html", dest: "popup.html" },
        { src: "src/onboarding/onboarding.html", dest: "onboarding.html" },
      ];
      for (const entry of htmlEntries) {
        const nestedHtml = resolve(outDir, entry.src);
        if (existsSync(nestedHtml)) {
          let html = readFileSync(nestedHtml, "utf-8");
          // パス参照を修正（../../ → ./ に置換、出力ルートに移動するため）
          html = html.replace(/(?:\.\.\/)+/g, "./");
          writeFileSync(resolve(outDir, entry.dest), html);
        }
      }
      // ネストされたディレクトリを削除
      const nestedSrc = resolve(outDir, "src");
      if (existsSync(nestedSrc)) {
        rmSync(nestedSrc, { recursive: true, force: true });
      }
    },
  };
}

/**
 * Chrome拡張用マルチエントリービルド設定
 *
 * エントリーポイント:
 *   - background: Service Worker（ストレージ管理・メッセージハブ）
 *   - content:    Content Script（DOM操作・ミュート処理）
 *   - popup:      Popup UI（React + Tailwind）
 */
export default defineConfig({
  // Chrome拡張機能では相対パスが必要
  base: "./",
  plugins: [react(), copyExtensionFiles()],
  resolve: {
    alias: {
      "@shared": resolve(__dirname, "src/shared"),
      "@content": resolve(__dirname, "src/content"),
      "@background": resolve(__dirname, "src/background"),
      "@popup": resolve(__dirname, "src/popup"),
    },
  },
  build: {
    // CLAUDE.md の指定: ビルド出力は note_mute_browser/ フォルダ
    outDir: "note_mute_browser",
    emptyOutDir: true,
    // Service Worker では ES modules を使用
    target: "chrome120",
    rollupOptions: {
      input: {
        background: resolve(__dirname, "src/background/index.ts"),
        content: resolve(__dirname, "src/content/index.ts"),
        popup: resolve(__dirname, "src/popup/popup.html"),
        onboarding: resolve(__dirname, "src/onboarding/onboarding.html"),
      },
      output: {
        // 各エントリーポイントの出力ファイル名を固定
        // manifest.json のパスと一致させる
        entryFileNames: "[name].js",
        chunkFileNames: "chunks/[name]-[hash].js",
        assetFileNames: (assetInfo) => {
          if (assetInfo.name?.endsWith(".css")) {
            return "[name][extname]";
          }
          return "assets/[name]-[hash][extname]";
        },
      },
    },
    // Content Script / Service Worker は単一ファイルが望ましい
    cssCodeSplit: false,
    sourcemap: process.env.NODE_ENV === "development",
  },
});
