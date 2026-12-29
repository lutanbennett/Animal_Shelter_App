// What role `anon` is granted in `public`, read from the database's own catalogue in ONE query, so that
// check-public-views.mjs does not have to prove several hundred refusals by being refused several hundred times
// (#sblog: each refusal was a log line, and they were most of the test project's log volume).
// docs/decisions/2026-12-29-public-views-asks-the-catalogue.md
//
// The only answer this is trusted for is "NOT granted": Postgres refuses such a request, so there is nothing to try.
// Anything else (granted, unknown name, no token, a failed query) answers undefined or true, and the caller makes the
// real request and judges it as it always did.

export const PRIVILEGE_SQL = `
select
  (select json_object_agg(c.relname, json_build_object(
     'select', has_any_column_privilege('anon', c.oid, 'SELECT'),
     'insert', has_any_column_privilege('anon', c.oid, 'INSERT'),
     'update', has_any_column_privilege('anon', c.oid, 'UPDATE'),
     'delete', has_table_privilege('anon', c.oid, 'DELETE'),
     'columns', (select json_object_agg(a.attname, has_column_privilege('anon', c.oid, a.attnum, 'SELECT'))
                 from pg_attribute a where a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped)))
   from pg_class c
   where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p', 'v', 'm', 'f')) as relations,
  (select json_object_agg(name, granted) from (
     select p.proname as name, bool_or(has_function_privilege('anon', p.oid, 'EXECUTE')) as granted
     from pg_proc p where p.pronamespace = 'public'::regnamespace group by p.proname) f) as functions`;

const ACTION = { GET: "select", POST: "insert", PATCH: "update", DELETE: "delete" };

/** Wraps the query's one row. `catalogue` null (not available) makes every answer undefined. */
export function anonGrants(catalogue) {
  const relation = (name) => (Object.hasOwn(catalogue?.relations ?? {}, name) ? catalogue.relations[name] : undefined);
  return {
    /** May anon use this HTTP method on this table or view, on any column? */
    method: (name, method) => relation(name)?.[ACTION[method]],
    /** May anon read this column? A column the relation does not have answers false: asking for it is refused too. */
    column(name, column) {
      const columns = relation(name)?.columns;
      if (!columns) return undefined;
      return Object.hasOwn(columns, column) ? columns[column] : false;
    },
    /** May anon execute any function of this name? */
    fn: (name) => (Object.hasOwn(catalogue?.functions ?? {}, name) ? catalogue.functions[name] : undefined),
  };
}

/** The catalogue row, or null (with why, on stdout) when it cannot be read. */
export async function readAnonGrants(url, token, fetchImpl = fetch) {
  const host = new URL(url).hostname;
  const why = (reason) => {
    console.log(`note  anon grants not read from the catalogue (${reason}), so every refusal is proven by request.`);
    return null;
  };
  if (!token || !host.endsWith(".supabase.co")) return why("no access token for this project");
  try {
    const res = await fetchImpl(`https://api.supabase.com/v1/projects/${host.split(".")[0]}/database/query`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ query: PRIVILEGE_SQL }),
    });
    if (!res.ok) return why(`HTTP ${res.status}`);
    const row = (await res.json())?.[0];
    return row?.relations && row?.functions ? row : why("the query answered nothing");
  } catch (e) {
    return why(e.message);
  }
}
