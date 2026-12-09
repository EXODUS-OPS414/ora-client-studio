// Keeps unsaved form and board text on this device until it is saved, so a refresh, an expired
// session or a failed save never loses it. Drafts are keyed per user and per form.
import { useCallback, useEffect, useRef, useState } from "react";

const PREFIX = "ora-draft:";

function read(key, initial) {
  if (typeof window === "undefined" || !key) return initial;
  try {
    const raw = window.localStorage.getItem(PREFIX + key);
    if (!raw) return initial;
    const saved = JSON.parse(raw);
    return typeof initial === "object" && initial !== null && !Array.isArray(initial) ? { ...initial, ...saved.value } : saved.value;
  } catch {
    return initial;
  }
}

export function useDraft(key, initial) {
  const [value, setValue] = useState(() => read(key, initial));
  const restored = useRef(false);
  const [wasRestored] = useState(() => {
    if (typeof window === "undefined" || !key) return false;
    return !!window.localStorage.getItem(PREFIX + key);
  });

  useEffect(() => {
    if (!restored.current) {
      restored.current = true;
      return;
    }
    if (typeof window === "undefined" || !key) return;
    try {
      window.localStorage.setItem(PREFIX + key, JSON.stringify({ value, at: Date.now() }));
    } catch {
      // Storage full or blocked: the form still works, only without a saved draft.
    }
  }, [key, value]);

  const clear = useCallback(
    (next = initial) => {
      if (typeof window !== "undefined" && key) window.localStorage.removeItem(PREFIX + key);
      restored.current = false;
      setValue(next);
    },
    [key, initial],
  );

  return [value, setValue, clear, wasRestored];
}

// Removes drafts older than a month so the device does not collect them forever.
export function pruneDrafts(maxAgeMs = 30 * 86400000) {
  if (typeof window === "undefined") return;
  try {
    for (let i = window.localStorage.length - 1; i >= 0; i -= 1) {
      const k = window.localStorage.key(i);
      if (!k?.startsWith(PREFIX)) continue;
      const saved = JSON.parse(window.localStorage.getItem(k) || "{}");
      if (!saved.at || Date.now() - saved.at > maxAgeMs) window.localStorage.removeItem(k);
    }
  } catch {
    // Ignore unreadable entries.
  }
}
