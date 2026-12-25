/**
 * JSON for a <script type="application/ld+json"> (CR-01, #crmst t2). The text goes in through dangerouslySetInnerHTML, so
 * "</script>" inside an admin-typed name or address must not survive: "<", ">" and "&" become \uXXXX escapes (still the same
 * JSON when parsed), as do U+2028 and U+2029. One helper, used by every structured-data block.
 */
export function jsonLdScript(data: unknown): string {
  return JSON.stringify(data)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}
