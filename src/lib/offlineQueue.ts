"use client";

export type QueuedMutation = {
  id: string; // UUID / crypto.randomUUID() for idempotency
  endpoint: string;
  payload: Record<string, unknown>;
  createdAt: number;
};

const STORAGE_KEY = "meso_diet_offline_queue_v1";

export function readQueue(): QueuedMutation[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function enqueueMutation(
  endpoint: string,
  payload: Record<string, unknown>
): QueuedMutation {
  const item: QueuedMutation = {
    id: crypto.randomUUID(),
    endpoint,
    payload,
    createdAt: Date.now(),
  };
  const next = [...readQueue(), item];
  localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  return item;
}

export async function flushQueue(): Promise<{ synced: number; remaining: number }> {
  const queue = readQueue();
  if (!queue.length || !navigator.onLine) {
    return { synced: 0, remaining: queue.length };
  }

  const remaining: QueuedMutation[] = [];
  let synced = 0;

  for (const item of queue) {
    try {
      const res = await fetch(item.endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": item.id,
        },
        body: JSON.stringify({ ...item.payload, client_event_id: item.id }),
      });
      if (res.ok) {
        synced += 1;
      } else {
        remaining.push(item);
      }
    } catch {
      remaining.push(item);
    }
  }

  localStorage.setItem(STORAGE_KEY, JSON.stringify(remaining));
  return { synced, remaining: remaining.length };
}
