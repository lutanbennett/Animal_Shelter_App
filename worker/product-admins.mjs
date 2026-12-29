// The product administrators' sign-in addresses: the people who run the PLATFORM, not any one shelter.
// Extracted from worker/trial-notice.mjs (#stspl) so the status alert run sends a platform red to them through the
// same resolver, not a second one. A shelter's own admins (adminEmailsOf in src/lib/google/shelter-drive-tokens.ts)
// are the wrong people for anything here: they can neither see nor fix the platform.
//
// Reads product_admins and resolves each user through the Auth admin API, with the service-role key. Throws with
// the status when the list cannot be read; an address it cannot resolve is left out, never guessed.
// alertsOnly (#almut): leave out those switched off "Gets system alerts by email". The trial notice does not ask it: it
// is not a system alert.
export async function productAdminEmails({ base, serviceKey, fetchImpl = fetch, alertsOnly = false }) {
  const root = String(base).replace(/\/$/, "");
  const headers = { apikey: serviceKey, authorization: `Bearer ${serviceKey}`, "content-type": "application/json" };
  const pa = await fetchImpl(`${root}/rest/v1/product_admins?select=user_id${alertsOnly ? "&gets_alert_mail=is.true" : ""}`, { headers });
  if (!pa.ok) throw new Error(`reading the product administrators answered ${pa.status}`);
  const emails = [];
  for (const { user_id } of await pa.json()) {
    const u = await fetchImpl(`${root}/auth/v1/admin/users/${encodeURIComponent(user_id)}`, { headers });
    if (u.ok) {
      const j = await u.json();
      if (j?.email) emails.push(j.email);
    }
  }
  return [...new Set(emails)];
}
