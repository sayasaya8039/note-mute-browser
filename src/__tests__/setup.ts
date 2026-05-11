/// <reference types="vitest/globals" />

// chrome.storage / chrome.runtime のモック
// sync / local は独立したストレージ領域を持つ
const syncData: Record<string, unknown> = {};
const localData: Record<string, unknown> = {};

const createStorageArea = (
  data: Record<string, unknown>,
): chrome.storage.StorageArea =>
  ({
    get: vi.fn(
      async (keys?: string | string[] | Record<string, unknown> | null) => {
        if (keys === null || keys === undefined) return { ...data };
        if (typeof keys === "string") {
          return keys in data ? { [keys]: data[keys] } : {};
        }
        if (Array.isArray(keys)) {
          const result: Record<string, unknown> = {};
          for (const k of keys) {
            if (k in data) result[k] = data[k];
          }
          return result;
        }
        const result: Record<string, unknown> = { ...keys };
        for (const k of Object.keys(keys)) {
          if (k in data) result[k] = data[k];
        }
        return result;
      },
    ),
    set: vi.fn(async (items: Record<string, unknown>) => {
      Object.assign(data, items);
    }),
    remove: vi.fn(async (keys: string | string[]) => {
      const arr = typeof keys === "string" ? [keys] : keys;
      for (const k of arr) delete data[k];
    }),
    clear: vi.fn(async () => {
      for (const k of Object.keys(data)) delete data[k];
    }),
    getBytesInUse: vi.fn(async () => 0),
    setAccessLevel: vi.fn(async () => {}),
    onChanged: {
      addListener: vi.fn(),
      removeListener: vi.fn(),
      hasListener: vi.fn(() => false),
      hasListeners: vi.fn(() => false),
      addRules: vi.fn(),
      getRules: vi.fn(),
      removeRules: vi.fn(),
    },
    QUOTA_BYTES: 102400,
  }) as unknown as chrome.storage.StorageArea;

const chromeMock = {
  storage: {
    sync: createStorageArea(syncData),
    local: createStorageArea(localData),
    session: createStorageArea({}),
    managed: createStorageArea({}),
    onChanged: {
      addListener: vi.fn(),
      removeListener: vi.fn(),
      hasListener: vi.fn(() => false),
      hasListeners: vi.fn(() => false),
      addRules: vi.fn(),
      getRules: vi.fn(),
      removeRules: vi.fn(),
    },
  },
  runtime: {
    getManifest: vi.fn(() => ({ version: "1.3.0" })),
    sendMessage: vi.fn(),
    onMessage: {
      addListener: vi.fn(),
      removeListener: vi.fn(),
      hasListener: vi.fn(() => false),
      hasListeners: vi.fn(() => false),
      addRules: vi.fn(),
      getRules: vi.fn(),
      removeRules: vi.fn(),
    },
    lastError: null,
    id: "test-extension-id",
    getURL: vi.fn((path: string) => `chrome-extension://test/${path}`),
  },
};

// @ts-expect-error: Chrome mock for testing
globalThis.chrome = chromeMock;

// crypto.randomUUID polyfill for happy-dom
if (!globalThis.crypto?.randomUUID) {
  let counter = 0;
  Object.defineProperty(globalThis.crypto, "randomUUID", {
    value: () => `test-uuid-${++counter}`,
  });
}

/** テスト間でストレージデータをリセット */
export function resetStorage(): void {
  for (const k of Object.keys(syncData)) delete syncData[k];
  for (const k of Object.keys(localData)) delete localData[k];
}
