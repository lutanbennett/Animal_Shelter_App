import test from "node:test";
import assert from "node:assert/strict";
import { groupKey, branchCodesIn, suggestBranch, groupUnmatched } from "./match-groups.ts";

const b = (id, supplierName, name, branchCode) => ({ id, supplierName, name, branchCode });
const branches = [b("diy48", "Mr. D.I.Y.", "Kad Farang", "00048"), b("diy676", "Mr. D.I.Y.", "Hang Dong", "00676"), b("solo", "Happy Animal Hospital", "Hang Dong", null)];

test("two spellings of one shop share a key", () => {
  assert.equal(groupKey("Mr. D.I.Y., Kad Farang branch 00048, Ban Waen"), groupKey("Mr. D.I.Y. (Bangkok) Co., Ltd., Kad Farang Chiang Mai branch 00048"));
});

test("branch numbers are read from branch / สาขา / five digits", () => {
  assert.deepEqual(branchCodesIn("Pet Mart branch 2 (สาขา 2)"), ["2"]);
  assert.deepEqual(branchCodesIn("Mr. D.I.Y. 00676"), ["00676"]);
  assert.deepEqual(branchCodesIn("No number here"), []);
});

test("the number decides between branches; no number and one candidate suggests it; a contradicting number suggests nothing", () => {
  assert.equal(suggestBranch("mr d i y", ["Mr. D.I.Y., branch 00048"], branches), "diy48");
  assert.equal(suggestBranch("mr d i y", ["Mr. D.I.Y."], branches), "");
  assert.equal(suggestBranch("happy animal hospital", ["Happy Animal Hospital, Hang Dong"], branches), "solo");
  assert.equal(suggestBranch("happy animal hospital", ["Happy Animal Hospital branch 9"], branches), "");
  assert.equal(suggestBranch("unknown shop", ["x"], branches), "");
});

test("groups: biggest first, strings kept, every account in exactly one group", () => {
  const accs = [
    { id: "1", supplier: "Mr. D.I.Y., Kad Farang branch 00048", accountRef: null },
    { id: "2", supplier: "Mr. D.I.Y. (Bangkok) Co., Ltd., branch 00048", accountRef: null },
    { id: "3", supplier: "Happy Animal Hospital, Hang Dong", accountRef: null },
  ];
  const g = groupUnmatched(accs, branches);
  assert.equal(g.length, 2);
  assert.equal(g[0].accountIds.length, 2);
  assert.equal(g[0].suggestedId, "diy48");
  assert.deepEqual(g.flatMap((x) => x.accountIds).sort(), ["1", "2", "3"]);
});
