// CR-02 (#crmst t3): a login with no role anywhere belongs to no shelter.
// CR-08 (#crshd t7): a shelter's list fetches only its own logins, never every sign-in on the platform.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { listUsersOfShelter } from "./access-requests.ts";

function fakeAdmin(users, roles, { asked = [], fail } = {}) {
  return {
    auth: {
      admin: {
        listUsers: async () => assert.fail("listUsers() reads every sign-in on the platform"),
        getUserById: async (id) => {
          asked.push(id);
          if (fail) return { data: { user: null }, error: fail };
          const user = users.find((u) => u.id === id) ?? null;
          return { data: { user }, error: user ? null : { status: 404, message: "User not found" } };
        },
      },
    },
    from: () => {
      let shelter;
      const q = {
        select: () => q,
        eq: (_c, v) => ((shelter = v), q),
        order: () => q,
        range: async () => ({ data: roles.filter((r) => r.shelter_id === shelter), error: null }),
      };
      return q;
    },
  };
}

const users = [{ id: "here" }, { id: "roleless" }, { id: "other" }];
const roles = [
  { user_id: "here", shelter_id: "A" },
  { user_id: "here", shelter_id: "A" },
  { user_id: "gone", shelter_id: "A" },
  { user_id: "other", shelter_id: "B" },
];

test("only logins holding a role at the shelter are fetched and listed", async () => {
  const asked = [];
  const { users: got, error } = await listUsersOfShelter(fakeAdmin(users, roles, { asked }), "A");
  assert.equal(error, undefined);
  assert.deepEqual(got.map((u) => u.id), ["here"]);
  assert.deepEqual(asked.sort(), ["gone", "here"]);
  assert.deepEqual((await listUsersOfShelter(fakeAdmin(users, roles), null)).users, []);
});

test("a failed lookup is reported, not a shorter list", async () => {
  const got = await listUsersOfShelter(fakeAdmin(users, roles, { fail: { status: 500, message: "down" } }), "A");
  assert.deepEqual(got.users, []);
  // #crshd t6: the failure is reported in plain words; its own text goes to the log.
  assert.match(got.error, /^Something went wrong \(reference [0-9a-f]{8}\)\.$/);
});

test("no Security screen or Recent changes reads every sign-in itself", () => {
  for (const path of ["../../app/admin/security/page.tsx", "../../app/admin/recent-changes/page.tsx"]) {
    const src = readFileSync(new URL(path, import.meta.url), "utf8");
    assert.doesNotMatch(src, /listAllUsers|\.listUsers\(/, path);
    assert.match(src, /listUsersOfShelter\(/, path);
  }
});
