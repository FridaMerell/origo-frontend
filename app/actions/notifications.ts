"use server";

import { ACCOUNTS_ENDPOINTS } from "@/app/lib/config";
import { buildCookieHeader, fetchOrigoApi } from "@/app/lib/api-client";
import { getSessionCookies } from "@/app/lib/session";

type NotificationSummaryResponse = {
  unread_count?: unknown;
  unreadCount?: unknown;
  count?: unknown;
  notifications?: unknown;
  latest_notifications?: unknown;
  latest?: unknown;
  recent_notifications?: unknown;
  recent?: unknown;
  results?: unknown;
};

export type NotificationPreview = {
  id: string;
  title: string;
  body: string;
  url: string;
  createdAt: string | null;
  isRead: boolean;
};

export type NotificationSummary = {
  unreadCount: number;
  notifications: NotificationPreview[];
};

function countFrom(value: unknown) {
  const parsedCount = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsedCount) ? Math.max(0, Math.floor(parsedCount)) : 0;
}

function textFrom(record: Record<string, unknown>, keys: string[]) {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === "string" && value.trim()) return value;
  }
  return "";
}

function notificationFrom(value: unknown): NotificationPreview | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;

  const record = value as Record<string, unknown>;
  const id = record.id;
  if (typeof id !== "string" && typeof id !== "number") return null;

  const read = record.is_read ?? record.isRead ?? record.read;
  // A notification has no title of its own: its message's first line is the title, as in the
  // push notification, and the rest is the body.
  const message = textFrom(record, ["body", "message", "description", "content", "text"]);
  const [firstLine, ...rest] = message.trim().split("\n");
  const title = textFrom(record, ["title", "heading", "subject"]);
  return {
    id: String(id),
    title: title || firstLine || "Notifikation",
    body: title ? message : rest.join("\n").trim(),
    url: textFrom(record, ["url"]),
    createdAt: textFrom(record, ["created_at", "createdAt", "timestamp", "created"]) || null,
    isRead: read === true,
  };
}

function summaryFrom(response: NotificationSummaryResponse): NotificationSummary {
  const source = response.notifications
    ?? response.latest_notifications
    ?? response.latest
    ?? response.recent_notifications
    ?? response.recent
    ?? response.results;
  const notifications = Array.isArray(source)
    ? source.map(notificationFrom).filter((notification): notification is NotificationPreview => notification !== null)
    : [];

  return {
    unreadCount: countFrom(response.unread_count ?? response.unreadCount ?? response.count),
    notifications,
  };
}

function detailFrom(value: unknown) {
  const notification = notificationFrom(value)
  if (notification) return notification

  if (value && typeof value === "object" && !Array.isArray(value)) {
    return notificationFrom((value as Record<string, unknown>).notification)
  }

  return null
}

async function notificationHeaders() {
  const { sessionId, csrfToken } = await getSessionCookies();
  if (!sessionId) return null;

  return {
    "X-CSRFToken": csrfToken ?? "",
    Cookie: buildCookieHeader({ sessionid: sessionId, csrftoken: csrfToken }),
  };
}

// Each app shows its own notifications and Origo's; "" (the root domain) shows all of them.
function forDomain(path: string, domain: string) {
  return domain ? `${path}?domain=${encodeURIComponent(domain)}` : path;
}

export async function getNotificationSummary(domain: string): Promise<NotificationSummary> {
  try {
    const headers = await notificationHeaders();
    if (!headers) return { unreadCount: 0, notifications: [] };

    const response = await fetchOrigoApi(forDomain(ACCOUNTS_ENDPOINTS.notificationsSummary, domain), {
      headers,
      cache: "no-store",
    });

    if (!response.ok) return { unreadCount: 0, notifications: [] };

    const summary = (await response.json()) as NotificationSummaryResponse;
    return summaryFrom(summary);
  } catch {
    return { unreadCount: 0, notifications: [] };
  }
}

export async function getNotification(id: string): Promise<NotificationPreview | null> {
  try {
    const headers = await notificationHeaders()
    if (!headers || !id) return null

    const response = await fetchOrigoApi(ACCOUNTS_ENDPOINTS.notification(id), {
      headers,
      cache: "no-store",
    })
    if (!response.ok) return null

    return detailFrom(await response.json())
  } catch {
    return null
  }
}

export async function markNotificationAsRead(id: string): Promise<boolean> {
  try {
    const headers = await notificationHeaders();
    if (!headers || !id) return false;

    const response = await fetchOrigoApi(ACCOUNTS_ENDPOINTS.notificationRead(id), {
      method: "POST",
      headers,
    });

    return response.ok;
  } catch {
    return false;
  }
}

export async function markAllNotificationsAsRead(domain: string): Promise<boolean> {
  try {
    const headers = await notificationHeaders();
    if (!headers) return false;

    const response = await fetchOrigoApi(forDomain(ACCOUNTS_ENDPOINTS.notificationsReadAll, domain), {
      method: "POST",
      headers,
    });

    return response.ok;
  } catch {
    return false;
  }
}
