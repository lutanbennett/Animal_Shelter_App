// "I paid for this" remembers each person's last choice (#whopd t4). It lives in this browser, not in the database: a phone or a
// login is one person here, a remembered tick needs no migration, and it only ever PRE-FILLS a tick that stays in plain sight.
// Client-safe.

const KEY = "bill-i-paid";

export function rememberedIPaid(): boolean {
  try {
    return typeof window !== "undefined" && window.localStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
}

export function rememberIPaid(paid: boolean) {
  try {
    window.localStorage.setItem(KEY, paid ? "1" : "0");
  } catch {
    // No storage (private mode): the tick still works, it just is not remembered.
  }
}
