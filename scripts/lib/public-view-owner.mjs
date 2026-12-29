// Who created a public_* view that is live in the database but not on the
// PUBLIC_VIEWS allow-list? check-public-views.mjs runs against the shared dev
// database with the allow-list of the branch under test. The schema-first rule
// applies a migration to dev before its PR merges, so a view added by ANOTHER
// unmerged branch is live in dev yet unlisted here: not this branch's fault,
// and nothing it can fix. A view this branch (or main) created and did not list
// is exactly what the check exists to catch and must stay red.
//
// The rule is deliberately narrow: "foreign" needs positive proof, a
// `create view <name>` in a migration on another origin/* branch. No such proof
// (unknown name, no remote branches fetched, git failing) is "unowned", and
// the caller fails. Never guess towards skip.
// docs/decisions/2026-10-16-public-views-foreign-branch-skip.md

import { execFileSync } from "node:child_process";

const SAFE_NAME = /^[a-z0-9_]+$/;

// Exit 1 is `git grep` finding nothing. Anything else is git failing to answer, which throws: the classifiers turn that
// into "own", so a ref git could not read never counts as "this branch has nothing".
function git(args, cwd) {
  try {
    return execFileSync("git", args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], maxBuffer: 1 << 26 });
  } catch (e) {
    if (args[0] === "grep" && e.status === 1) return "";
    throw e;
  }
}

function otherBranches(cwd) {
  return git(["for-each-ref", "--format=%(refname:short)", "refs/remotes/origin"], cwd)
    .split("\n")
    .map((b) => b.trim())
    .filter((b) => b && b !== "origin" && b !== "origin/HEAD" && b !== "origin/main");
}

function creates(ref, name, cwd) {
  const s = "[[:space:]]+";
  const pattern =
    `create${s}(or${s}replace${s})?(materialized${s})?view${s}(if${s}not${s}exists${s})?` +
    `(\\"?public\\"?\.)?\\"?${name}\\"?([^a-z0-9_]|$)`;
  return git(["grep", "-l", "-i", "-E", pattern, ref, "--", "supabase/migrations"], cwd).trim() !== "";
}

/**
 * @returns {{ own: string[], foreign: string[] }} refs (HEAD / origin/main) whose
 *   migrations create the view, and other origin/* branches that do.
 */
export function viewCreators(name, cwd = process.cwd()) {
  if (!SAFE_NAME.test(name)) return { own: ["(unrecognised name)"], foreign: [] };
  const own = ["HEAD", "origin/main"].filter((ref) => creates(ref, name, cwd));
  return { own, foreign: otherBranches(cwd).filter((b) => creates(b, name, cwd)) };
}

/** "foreign" only with proof and no own creator; everything else is "own". */
export function classifyUnlistedView(name, cwd) {
  return classify(viewCreators, name, cwd);
}

function classify(find, name, cwd) {
  let found;
  try {
    found = find(name, cwd);
  } catch {
    return { kind: "own", refs: ["(git could not answer)"] };
  }
  if (found.own.length === 0 && found.foreign.length > 0) return { kind: "foreign", branches: found.foreign };
  return { kind: "own", refs: found.own };
}

/** The statements of the migrations on `ref` that mention `name`, comments removed, lower case. */
function statementsNaming(ref, name, cwd) {
  const mentions = git(["grep", "-l", "-i", "-E", `(^|[^a-z0-9_])${name}([^a-z0-9_]|$)`, ref, "--", "supabase/migrations"], cwd);
  return mentions
    .split("\n")
    .filter(Boolean)
    .flatMap((spec) =>
      git(["show", spec.trim()], cwd)
        .replace(/\/\*[\s\S]*?\*\//g, " ")
        .replace(/--.*$/gm, " ")
        .toLowerCase()
        .split(";")
        .map((s) => s.trim()),
    );
}

/** Is this a `grant execute on function … name … to … anon|public`? A grant made any other way is no proof. */
function grantsAnon(statement, name) {
  const m = statement.match(/^grant\s+(?:execute|all(?:\s+privileges)?)\s+on\s+(?:function|routine)s?\s+([\s\S]+?)\s+to\s+([\s\S]+)$/);
  if (!m || !/(^|[^a-z0-9_."])"?(anon|public)"?([^a-z0-9_."]|$)/.test(m[2])) return false;
  let list = m[1];
  while (/\([^()]*\)/.test(list)) list = list.replace(/\([^()]*\)/g, ""); // argument lists hold commas of their own
  return list.split(",").some((f) => f.trim().replace(/"/g, "").replace(/^public\./, "") === name);
}

/**
 * For a function, main or this branch owns it if their migrations create it (or rename to it, or grant it); another
 * branch counts only when its migration grants it to anon (#pvfnc).
 */
export function functionGranters(name, cwd = process.cwd()) {
  if (!SAFE_NAME.test(name)) return { own: ["(unrecognised name)"], foreign: [] };
  const makes = new RegExp(`(create\\s+(or\\s+replace\\s+)?function\\s+("?public"?\\.)?"?${name}"?\\s*\\(|rename\\s+to\\s+"?${name}"?$)`);
  const own = ["HEAD", "origin/main"].filter((ref) => statementsNaming(ref, name, cwd).some((s) => makes.test(s) || grantsAnon(s, name)));
  if (own.length) return { own, foreign: [] };
  return { own, foreign: otherBranches(cwd).filter((b) => statementsNaming(b, name, cwd).some((s) => grantsAnon(s, name))) };
}

export function classifyUnlistedFunction(name, cwd) {
  return classify(functionGranters, name, cwd);
}

/**
 * One sentence on whose change probably made `name` fail, for the failure line itself (#ckdev). It only words a
 * failure: it never decides whether something fails. The database is shared, so the object a run trips over may come
 * from a branch the reader has never seen.
 */
const causes = new Map();

export function probableCause(name, cwd = process.cwd()) {
  const key = `${cwd} ${name}`;
  if (!causes.has(key)) {
    try {
      causes.set(key, findCause(name, cwd));
    } catch {
      causes.set(key, ""); // no origin/main (a shallow checkout): word nothing, never stop the run
    }
  }
  return causes.get(key);
}

function findCause(name, cwd) {
  if (!SAFE_NAME.test(name)) return "";
  const s = "[[:space:]]+";
  const pattern =
    `(create${s}(or${s}replace${s})?(materialized${s})?(view|table|function)${s}(if${s}not${s}exists${s})?|alter${s}(view|table|function)${s})` +
    `(\\"?public\\"?\.)?\\"?${name}\\"?([^a-z0-9_]|$)`;
  const branches = git(["for-each-ref", "--format=%(refname:short)", "refs/remotes/origin"], cwd)
    .split("\n")
    .map((x) => x.trim())
    .filter((x) => x && x !== "origin" && x !== "origin/HEAD" && x !== "origin/main");
  // One git grep over every tree at once: a run with many failures must not crawl.
  const found = git(["grep", "-l", "-i", "-E", pattern, "HEAD", "origin/main", ...branches, "--", "supabase/migrations"], cwd)
    .split("\n")
    .filter(Boolean);
  const filesOn = (ref) => found.filter((l) => l.startsWith(`${ref}:`)).map((l) => l.slice(ref.length + 1).replace("supabase/migrations/", ""));
  const main = filesOn("origin/main");
  const here = filesOn("HEAD").filter((f) => !main.includes(f));
  if (here.length) return `YOURS: this branch's own migration ${here.join(", ")} creates or alters it`;
  const others = branches.flatMap((x) => {
    const added = filesOn(x).filter((f) => !main.includes(f));
    return added.length ? [`${x} (${added.join(", ")})`] : [];
  });
  if (others.length) return `PROBABLY NOT YOURS: another branch's migration, applied to the shared dev database: ${others.join("; ")}`;
  if (main.length) {
    return `already on main (${main.at(-1)}): if your PR did not touch it, main is wrong or an unpushed migration changed it on the shared dev database`;
  }
  return "PROBABLY NOT YOURS: no migration on any fetched branch names it, so someone applied it to the shared dev database from an unpushed branch";
}
