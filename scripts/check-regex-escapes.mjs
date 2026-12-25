// Flags a regex literal that looks like a missing backslash: d{n}, s+ , s*, or a lone /s/ (CR-49).
// Reads src/ only. A hit is a real bug on today's tree or the check is wrong, so it must stay at zero.
import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";
const files = execSync("git ls-files src", { encoding: "utf8" }).split("\n").filter((f) => /\.(ts|tsx)$/.test(f));
const BAD = [/\/[^/\n]*[^\\\w\[]d\{\d/, /\/[\^(]s[+*]\/?/, /(?<![\w\\])\/s\/[gimsuy]*[,.)]/];
const hits = [];
for (const f of files) {
  readFileSync(f, "utf8").split("\n").forEach((line, i) => {
    if (/^\s*(\/\/|\*)/.test(line)) return;
    if (BAD.some((r) => r.test(line))) hits.push(`${f}:${i + 1}: ${line.trim().slice(0, 100)}`);
  });
}
if (hits.length) { console.log("NOT CLEAN: regex missing a backslash?\n" + hits.join("\n")); process.exitCode = 1; } else
console.log("regex escapes: no d{, s+, s* or lone /s/ without a backslash");
