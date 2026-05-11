import { beforeEach, describe, expect, it } from "vitest";
import { resetStorage } from "../../__tests__/setup";
import {
  addMute,
  checkVersion,
  getGlobalEnabled,
  getMuteList,
  getMuteStats,
  getSettings,
  importMutes,
  incrementStats,
  removeMute,
  resetStats,
  setGlobalEnabled,
  toggleMute,
  updateSettings,
} from "../storage";
import type { MuteEntry } from "../types";

beforeEach(() => {
  resetStorage();
});

describe("getMuteList", () => {
  it("returns empty array when no mutes exist", async () => {
    const mutes = await getMuteList();
    expect(mutes).toEqual([]);
  });

  it("filters expired entries", async () => {
    await chrome.storage.sync.set({
      mutes: [
        {
          id: "1",
          type: "user",
          value: "alice",
          enabled: true,
          createdAt: "2024-01-01",
          expiresAt: 1,
        },
        {
          id: "2",
          type: "user",
          value: "bob",
          enabled: true,
          createdAt: "2024-01-01",
        },
      ],
      storageOverflow: false,
    });
    const mutes = await getMuteList();
    expect(mutes).toHaveLength(1);
    expect(mutes[0]?.value).toBe("bob");
  });
});

describe("addMute", () => {
  it("adds a user mute", async () => {
    const mutes = await addMute("user", "alice");
    expect(mutes).toHaveLength(1);
    expect(mutes[0]?.type).toBe("user");
    expect(mutes[0]?.value).toBe("alice");
    expect(mutes[0]?.enabled).toBe(true);
  });

  it("adds a keyword mute with options", async () => {
    const mutes = await addMute("keyword", "spam", {
      caseSensitive: true,
      exclude: true,
      matchTargets: ["title"],
    });
    expect(mutes).toHaveLength(1);
    expect(mutes[0]?.caseSensitive).toBe(true);
    expect(mutes[0]?.exclude).toBe(true);
    expect(mutes[0]?.matchTargets).toEqual(["title"]);
  });

  it("prevents duplicate entries", async () => {
    await addMute("user", "alice");
    const mutes = await addMute("user", "Alice");
    expect(mutes).toHaveLength(1);
  });

  it("adds mute with expiration", async () => {
    const future = Date.now() + 86400000;
    const mutes = await addMute("user", "temp_user", { expiresAt: future });
    expect(mutes).toHaveLength(1);
    expect(mutes[0]?.expiresAt).toBe(future);
  });
});

describe("removeMute", () => {
  it("removes a mute by id", async () => {
    const added = await addMute("user", "alice");
    const id = added[0]?.id ?? "";
    const remaining = await removeMute(id);
    expect(remaining).toHaveLength(0);
  });

  it("does nothing for non-existent id", async () => {
    await addMute("user", "alice");
    const remaining = await removeMute("non-existent");
    expect(remaining).toHaveLength(1);
  });
});

describe("toggleMute", () => {
  it("disables a mute", async () => {
    const added = await addMute("user", "alice");
    const id = added[0]?.id ?? "";
    const updated = await toggleMute(id, false);
    expect(updated[0]?.enabled).toBe(false);
  });

  it("re-enables a mute", async () => {
    const added = await addMute("user", "alice");
    const id = added[0]?.id ?? "";
    await toggleMute(id, false);
    const updated = await toggleMute(id, true);
    expect(updated[0]?.enabled).toBe(true);
  });
});

describe("importMutes", () => {
  it("imports valid entries", async () => {
    const entries: MuteEntry[] = [
      {
        id: "ext-1",
        type: "user",
        value: "imported_user",
        enabled: true,
        createdAt: "2024-01-01",
      },
      {
        id: "ext-2",
        type: "keyword",
        value: "imported_kw",
        enabled: true,
        createdAt: "2024-01-01",
      },
    ];
    const result = await importMutes(entries);
    expect(result).toHaveLength(2);
  });

  it("deduplicates against existing entries", async () => {
    await addMute("user", "alice");
    const entries: MuteEntry[] = [
      {
        id: "ext-1",
        type: "user",
        value: "alice",
        enabled: true,
        createdAt: "2024-01-01",
      },
      {
        id: "ext-2",
        type: "user",
        value: "bob",
        enabled: true,
        createdAt: "2024-01-01",
      },
    ];
    const result = await importMutes(entries);
    expect(result).toHaveLength(2);
  });

  it("rejects invalid entries", async () => {
    const entries = [
      {
        id: "bad-1",
        type: "invalid",
        value: "test",
        enabled: true,
        createdAt: "2024-01-01",
      },
      {
        id: "bad-2",
        type: "user",
        value: "",
        enabled: true,
        createdAt: "2024-01-01",
      },
      {
        id: "bad-3",
        type: "keyword",
        value: "valid",
        enabled: true,
        createdAt: "2024-01-01",
      },
    ] as unknown as MuteEntry[];
    const result = await importMutes(entries);
    expect(result).toHaveLength(1);
    expect(result[0]?.value).toBe("valid");
  });
});

describe("settings", () => {
  it("returns default settings", async () => {
    const settings = await getSettings();
    expect(settings.globalEnabled).toBe(true);
    expect(settings.debugMode).toBe(false);
    expect(settings.filterLogic).toBe("OR");
    expect(settings.theme).toBe("auto");
  });

  it("updates partial settings", async () => {
    const updated = await updateSettings({ debugMode: true, theme: "dark" });
    expect(updated.debugMode).toBe(true);
    expect(updated.theme).toBe("dark");
    expect(updated.globalEnabled).toBe(true);
  });

  it("sets and gets global enabled", async () => {
    await setGlobalEnabled(false);
    const enabled = await getGlobalEnabled();
    expect(enabled).toBe(false);
  });
});

describe("stats", () => {
  it("returns default stats", async () => {
    const stats = await getMuteStats();
    expect(stats.totalMuted).toBe(0);
    expect(stats.daily).toEqual({});
  });

  it("increments stats", async () => {
    const stats = await incrementStats(5, "alice");
    expect(stats.totalMuted).toBe(5);
    expect(stats.topUsers.alice).toBe(5);
  });

  it("accumulates stats", async () => {
    await incrementStats(3);
    const stats = await incrementStats(7);
    expect(stats.totalMuted).toBe(10);
  });

  it("resets stats", async () => {
    await incrementStats(10);
    await resetStats();
    const stats = await getMuteStats();
    expect(stats.totalMuted).toBe(0);
  });
});

describe("checkVersion", () => {
  it("detects new version on first run", async () => {
    const result = await checkVersion();
    expect(result.isNew).toBe(true);
    expect(result.version).toBe("1.3.0");
  });

  it("detects same version on subsequent run", async () => {
    await checkVersion();
    const result = await checkVersion();
    expect(result.isNew).toBe(false);
  });
});
