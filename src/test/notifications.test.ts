import { describe, it, expect } from "vitest";
import {
  buildAnnouncementItem,
  countUnreadAnnouncements,
  countUnreadNotifications,
  filterAnnouncements,
  filterNotifications,
  INITIAL_APP_ANNOUNCEMENTS,
  markAllNotificationsAsRead,
  markNotificationReadById,
  synthesizeWorkspaceNotifications,
} from "../lib/notifications";

describe("notifications and announcements logic", () => {
  const sampleAnnouncements = [
    buildAnnouncementItem({
      title: "Xperter 2.4 · Chrome & Liquid Glass Workspace",
      summary: "Refined liquid-lens refraction and adaptive frost controls.",
      category: "update",
      version: "v2.4",
      author: "Core Team",
      pinned: true,
      nowMs: 1761264000000,
    }),
    buildAnnouncementItem({
      title: "Custom Task Alarm Audio",
      summary: "Upload custom sound files directly inside Task Settings.",
      category: "feature",
      version: "v2.5",
      author: "Task Engineering",
      pinned: false,
      nowMs: 1761177600000,
    }),
    buildAnnouncementItem({
      title: "Vault Secondary Lock & Drive Sync",
      summary: "Zero-trust document vault synced cleanly with Google Drive.",
      category: "security",
      version: "v2.1",
      author: "Security Team",
      pinned: false,
      nowMs: 1760745600000,
    }),
  ];

  it("starts with empty INITIAL_APP_ANNOUNCEMENTS (zero fake notifications)", () => {
    expect(INITIAL_APP_ANNOUNCEMENTS).toEqual([]);
  });

  it("filterAnnouncements filters by category and search query and keeps pinned first", () => {
    const all = filterAnnouncements(sampleAnnouncements, "all", "");
    expect(all.length).toBe(3);
    expect(all[0]?.pinned).toBe(true);

    const features = filterAnnouncements(sampleAnnouncements, "feature", "");
    expect(features.length).toBe(1);
    expect(features.every((a) => a.category === "feature")).toBe(true);

    const securitySearch = filterAnnouncements(sampleAnnouncements, "all", "Zero-trust");
    expect(securitySearch.length).toBe(1);
    expect(securitySearch[0]?.category).toBe("security");
  });

  it("countUnreadAnnouncements tracks unread announcement IDs accurately", () => {
    const unreadInitial = countUnreadAnnouncements(sampleAnnouncements, [
      sampleAnnouncements[1]!.id,
      sampleAnnouncements[2]!.id,
    ]);
    expect(unreadInitial).toBe(1);

    const unreadAllRead = countUnreadAnnouncements(
      sampleAnnouncements,
      sampleAnnouncements.map((a) => a.id),
    );
    expect(unreadAllRead).toBe(0);
  });

  it("buildAnnouncementItem normalizes and creates a new announcement", () => {
    const created = buildAnnouncementItem({
      title: "  Focus Halo Live  ",
      summary: "  Pomodoro focus timer and notes hub available. ",
      category: "feature",
      version: "v3.0",
      author: "Product",
      pinned: true,
      nowMs: 1762000000000,
    });

    expect(created.title).toBe("Focus Halo Live");
    expect(created.summary).toBe("Pomodoro focus timer and notes hub available.");
    expect(created.category).toBe("feature");
    expect(created.version).toBe("v3.0");
    expect(created.pinned).toBe(true);
    expect(created.acknowledgedCount).toBe(1);
  });

  it("synthesizeWorkspaceNotifications combines unread items, friend requests, and announcements", () => {
    const list = synthesizeWorkspaceNotifications({
      currentUserUid: "usr_me",
      contacts: [
        {
          id: "conv_1",
          name: "Aria Vance",
          unread: 3,
          lastMessageText: "Shared a workspace update",
          lastMessageTime: "10:42 AM",
          updatedAtMs: 1761300000000,
        },
      ],
      friendRequests: [
        {
          id: "freq_1",
          fromUid: "usr_peer",
          fromLumenId: "LMN-8K2P9Q",
          fromName: "Devon Cross",
          toUid: "usr_me",
          toLumenId: "LMN-1A2B3C",
          toName: "Me",
          status: "pending",
          createdAtMs: 1761310000000,
        },
      ],
      announcements: sampleAnnouncements,
      readAnnouncementIds: [sampleAnnouncements[1]!.id, sampleAnnouncements[2]!.id],
      readNotificationIds: [],
      customNotifications: [],
    });

    expect(list.length).toBeGreaterThanOrEqual(4);
    expect(filterNotifications(list, "requests").length).toBe(1);
    expect(filterNotifications(list, "announcements").length).toBe(3);
    expect(countUnreadNotifications(list)).toBeGreaterThanOrEqual(3);

    const firstId = list[0]!.id;
    const afterSingleRead = markNotificationReadById(list, firstId);
    expect(afterSingleRead.find((n) => n.id === firstId)?.read).toBe(true);

    const afterAllRead = markAllNotificationsAsRead(afterSingleRead);
    expect(countUnreadNotifications(afterAllRead)).toBe(0);
  });
});
