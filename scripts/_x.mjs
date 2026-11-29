import { signedInPage } from "./lib/driven-session.mjs";
const base = process.argv[2] || "http://localhost:3008";
const { browser, page } = await signedInPage({ args: ["admin", "--port", "3008"], base });
const res = await page.goto(base + "/admin/status", { waitUntil: "networkidle", timeout: 120000 });
console.log("status", res.status(), page.url());
const text = await page.locator("main").innerText();
for (const t of ["UPS battery", "Drive mirror on the Pi", "Spare boot disk"]) {
  const i = text.indexOf(t); console.log("----", t, "\n", i < 0 ? "NOT FOUND" : text.slice(i, i + 400));
}
await browser.close();
