// ============================================================
// NoteMute Service Worker（Background Script）
// ============================================================
// メッセージハブ: popup / content script との通信を仲介
// ストレージ管理: ミュートリスト CRUD + 設定 + 統計

import type {
  Message,
  MutesResponse,
  StatsResponse,
  SettingsResponse,
  ExportResponse,
  VersionResponse,
  Response,
} from "@shared/types";
import {
  addMute,
  getMuteList,
  removeMute,
  toggleMute,
  updateMute,
  reorderMutes,
  importMutes,
  applyPreset,
  getGlobalEnabled,
  setGlobalEnabled,
  getSettings,
  updateSettings,
  getMuteStats,
  incrementStats,
  incrementHiddenCount,
  checkVersion,
} from "@shared/storage";
import { extractUsernameFromPath } from "@shared/constants";

/**
 * 全ての note.com タブに MUTES_UPDATED メッセージをブロードキャスト
 */
async function broadcastMutesUpdate(): Promise<void> {
  const [mutes, globalEnabled] = await Promise.all([
    getMuteList(),
    getGlobalEnabled(),
  ]);

  const message: MutesResponse = {
    type: "MUTES_UPDATED",
    payload: { mutes, globalEnabled },
  };

  const tabs = await chrome.tabs.query({ url: "https://note.com/*" });
  for (const tab of tabs) {
    if (tab.id !== undefined) {
      chrome.tabs.sendMessage(tab.id, message).catch(() => {});
    }
  }
}

/**
 * MutesResponse を生成
 */
async function createMutesResponse(): Promise<MutesResponse> {
  const [mutes, globalEnabled] = await Promise.all([
    getMuteList(),
    getGlobalEnabled(),
  ]);
  return {
    type: "MUTES_UPDATED",
    payload: { mutes, globalEnabled },
  };
}

/**
 * メッセージハンドラ
 */
chrome.runtime.onMessage.addListener(
  (
    message: Message,
    _sender: chrome.runtime.MessageSender,
    sendResponse: (response: Response) => void,
  ): boolean => {
    handleMessage(message, sendResponse);
    return true;
  },
);

async function handleMessage(
  message: Message,
  sendResponse: (response: Response) => void,
): Promise<void> {
  switch (message.type) {
    // ============================================================
    // ミュートリスト CRUD
    // ============================================================

    case "GET_MUTES": {
      const response = await createMutesResponse();
      sendResponse(response);
      break;
    }

    case "ADD_MUTE": {
      await addMute(message.payload.muteType, message.payload.value, {
        matchTargets: message.payload.matchTargets,
        caseSensitive: message.payload.caseSensitive,
        exclude: message.payload.exclude,
        expiresAt: message.payload.expiresAt,
      });
      const response = await createMutesResponse();
      sendResponse(response);
      await broadcastMutesUpdate();
      break;
    }

    case "REMOVE_MUTE": {
      await removeMute(message.payload.id);
      const response = await createMutesResponse();
      sendResponse(response);
      await broadcastMutesUpdate();
      break;
    }

    case "TOGGLE_MUTE": {
      await toggleMute(message.payload.id, message.payload.enabled);
      const response = await createMutesResponse();
      sendResponse(response);
      await broadcastMutesUpdate();
      break;
    }

    case "UPDATE_MUTE": {
      await updateMute(message.payload.id, message.payload.updates);
      const response = await createMutesResponse();
      sendResponse(response);
      await broadcastMutesUpdate();
      break;
    }

    case "REORDER_MUTES": {
      await reorderMutes(message.payload.orderedIds);
      const response = await createMutesResponse();
      sendResponse(response);
      await broadcastMutesUpdate();
      break;
    }

    // ============================================================
    // グローバル設定
    // ============================================================

    case "TOGGLE_GLOBAL": {
      await setGlobalEnabled(message.payload.enabled);
      const response = await createMutesResponse();
      sendResponse(response);
      await broadcastMutesUpdate();
      break;
    }

    case "GET_SETTINGS": {
      const settings = await getSettings();
      const response: SettingsResponse = {
        type: "SETTINGS",
        payload: settings,
      };
      sendResponse(response);
      break;
    }

    case "UPDATE_SETTINGS": {
      const updatedSettings = await updateSettings(message.payload.settings);
      const response: SettingsResponse = {
        type: "SETTINGS",
        payload: updatedSettings,
      };
      sendResponse(response);
      // 設定変更も全タブに通知（globalEnabled が変わった可能性）
      await broadcastMutesUpdate();
      break;
    }

    // ============================================================
    // 統計
    // ============================================================

    case "GET_STATS": {
      const stats = await getMuteStats();
      const response: StatsResponse = {
        type: "STATS",
        payload: stats,
      };
      sendResponse(response);
      break;
    }

    case "INCREMENT_STATS": {
      const stats = await incrementStats(
        message.payload.count,
        message.payload.username,
      );
      const response: StatsResponse = {
        type: "STATS",
        payload: stats,
      };
      sendResponse(response);
      break;
    }

    case "INCREMENT_HIDDEN": {
      // 後方互換: incrementStats に委譲
      await incrementHiddenCount(message.payload.count);
      const stats = await getMuteStats();
      const response: StatsResponse = {
        type: "STATS",
        payload: stats,
      };
      sendResponse(response);
      break;
    }

    // ============================================================
    // クイックミュート（Content Script のカード上ボタン）
    // ============================================================

    case "QUICK_MUTE": {
      await addMute("user", message.payload.username, {
        expiresAt: message.payload.expiresAt,
      });
      const response = await createMutesResponse();
      sendResponse(response);
      await broadcastMutesUpdate();
      break;
    }

    // ============================================================
    // インポート / エクスポート
    // ============================================================

    case "IMPORT_MUTES": {
      await importMutes(message.payload.mutes);
      const response = await createMutesResponse();
      sendResponse(response);
      await broadcastMutesUpdate();
      break;
    }

    case "EXPORT_MUTES": {
      const mutes = await getMuteList();
      const manifest = chrome.runtime.getManifest();
      const response: ExportResponse = {
        type: "EXPORT",
        payload: {
          mutes,
          exportedAt: new Date().toISOString(),
          version: manifest.version,
        },
      };
      sendResponse(response);
      break;
    }

    // ============================================================
    // プリセット
    // ============================================================

    case "APPLY_PRESET": {
      await applyPreset(message.payload.presetId);
      const response = await createMutesResponse();
      sendResponse(response);
      await broadcastMutesUpdate();
      break;
    }

    // ============================================================
    // バージョン
    // ============================================================

    case "CHECK_VERSION": {
      const versionInfo = await checkVersion();
      const response: VersionResponse = {
        type: "VERSION",
        payload: versionInfo,
      };
      sendResponse(response);
      break;
    }

    default: {
      sendResponse({
        type: "MUTES_UPDATED",
        payload: { mutes: [], globalEnabled: true },
      } satisfies MutesResponse);
      break;
    }
  }
}

// ============================================================
// Service Worker インストールイベント
// ============================================================

chrome.runtime.onInstalled.addListener(async (details) => {
  // コンテキストメニュー登録（install / update 両方で再作成）
  chrome.contextMenus.create({
    id: "notemute-mute-user",
    title: "このユーザーをミュート",
    contexts: ["link"],
    targetUrlPatterns: ["https://note.com/*"],
    documentUrlPatterns: ["https://note.com/*"],
  });

  chrome.contextMenus.create({
    id: "notemute-mute-keyword",
    title: '"%s" をキーワードミュート',
    contexts: ["selection"],
    documentUrlPatterns: ["https://note.com/*"],
  });

  if (details.reason === "install") {
    // 初回インストール: デフォルト設定を書き込み
    const syncData = await chrome.storage.sync.get(null);
    if (syncData.mutes === undefined) {
      await chrome.storage.sync.set({
        mutes: [],
        storageOverflow: false,
      });
    }

    // オンボーディングページを新しいタブで開く
    chrome.tabs.create({
      url: chrome.runtime.getURL("onboarding.html"),
    });
  }
});

// ============================================================
// コンテキストメニュー クリックハンドラ
// ============================================================

chrome.contextMenus.onClicked.addListener(async (info, _tab) => {
  if (info.menuItemId === "notemute-mute-user" && info.linkUrl) {
    try {
      const url = new URL(info.linkUrl);
      const username = extractUsernameFromPath(url.pathname);
      if (username) {
        await addMute("user", username);
        await broadcastMutesUpdate();
      }
    } catch {
      // 無効な URL は無視
    }
  }

  if (info.menuItemId === "notemute-mute-keyword" && info.selectionText) {
    const keyword = info.selectionText.trim().slice(0, 200);
    if (keyword) {
      await addMute("keyword", keyword);
      await broadcastMutesUpdate();
    }
  }
});
