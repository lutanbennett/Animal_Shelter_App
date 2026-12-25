// CR-02 (#crmst t3): a login with no role anywhere belongs to no shelter.
import test from "node:test";
import assert from "node:assert/strict";
import { listUsersOfShelter } from "./access-requests.ts";

function fakeAdmin(users, roles) {
  return {
    auth: { admin: { listUsers: async () => ({ data: { users }, error: null }) } },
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

test("only logins holding a role at the shelter are listed; roleless and other-shelter logins are not", async () => {
  const users = [{ id: "here" }, { id: "roleless" }, { id: "other" }];
  const roles = [
    { user_id: "here", shelter_id: "A" },
    { user_id: "other", shelter_id: "B" },
  ];
  const { users: got } = await listUsersOfShelter(fakeAdmin(users, roles), "A");
  assert.deepEqual(got.map((u) => u.id), ["here"]);
  assert.deepEqual((await listUsersOfShelter(fakeAdmin(users, roles), null)).users, []);
});
