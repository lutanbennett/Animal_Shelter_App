// The keep-and-clear line: which tables hold the system itself (KEPT by every reset) and, by omission, which hold a
// shelter's content (CLEARED). Drawn once, for reset-test-data.mjs on 2026-11-07, and moved here unchanged on 2026-11-29 so
// the trial wipes (scripts/trial-wipe.mjs, #sndpt) read the SAME line rather than a second one.
// Sample reference and physical rows (zones, enclosures, medication, diets, clinics) are kept by the trial wipes too, and
// listed in their report so the shelter can correct them; only content goes.
// Tables whose rows are the system itself, not the shelter's content.
export const KEEP_TABLES = new Set([
  "schema_migrations",
  // the card system. user_roles STAYS: it is what gives Lutan's login its Admin role, and
  // clearing it would leave every kept login with no role and no way back into Settings. Its
  // rows for throwaway logins and disposable roles are deleted by name instead (below).
  "roles", "role_groups", "role_cards", "role_permissions", "user_roles",
  "card_features", "card_grants", "card_includes", "features", "permission_activities",
  // physical setup
  "zones", "enclosures", "premises", "facility_maps", "map_rooms", "map_room_placements",
  // reference lists
  "medication", "diet_types", "diet_ingredients", "diets", "blood_test_types",
  "immunization_types", "procedure_types", "bill_kinds", "frequency", "units",
  "item_unit_conversions", "donation_channels", "group_origins", "rounds",
  "clinics", "doctors", "doctor_clinics",
  // translations
  "translatable_fields", "translatable_labels", "translations", "label_sources",
  // website structure. site_content, its photos and shop_links are content and GO: site_content
  // names a featured resident and shop_links a shelter friend, both of which are being cleared,
  // so keeping those rows would leave the public site pointing at records that no longer exist.
  "site_pages", "public_stat_switches",
  // config singletons. impact_baselines is NOT here: its three rows were set by a dry-run login
  // (dryrun-admin-baseline-20261007@example.test), so they are test figures themselves, and its
  // stamp trigger deliberately RESTORES set_by on any update that does not change a baseline
  // figure — so the reference to that login cannot be nulled, and keeping the table would mean
  // either keeping the throwaway login or switching off a second trigger. It goes with the content.
  "calendar_sync_state", "receipt_counters", "fixed_outgoings",
  "bill_accounts", "status_alert_checks",
]);
