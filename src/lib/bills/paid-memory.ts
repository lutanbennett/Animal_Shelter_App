"use client";

import { useSyncExternalStore } from "react";

// "I paid for this" remembers each person's last choice (#whopd t4). It lives in this browser, not in the database: a phone or a
// login is one person here, a remembered tick needs no migration, and it only ever PRE-FILLS a tick that stays in plain sight.

const KEY = "bill-i-paid";
const listeners = new Set<() => void>();

function read(): boolean {
  try {
    return window.localStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
}

/** The remembered choice, false on the server and until the browser has been read. Setting it remembers it. */
export function useIPaid(): [boolean, (paid: boolean) => void] {
  const value = useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    read,
    () => false,
  );
  const set = (paid: boolean) => {
    try {
      window.localStorage.setItem(KEY, paid ? "1" : "0");
    } catch {
      // No storage (private mode): the tick still works for this page, it just is not remembered.
    }
    listeners.forEach((cb) => cb());
  };
  return [value, set];
}
