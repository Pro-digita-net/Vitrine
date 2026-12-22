import test from "node:test";
import assert from "node:assert/strict";
import { completeList } from "../src/admin/pages-api.js";

for (const limit of [100, 200, 1000]) test("Collection dépassant " + limit, async () => {
  const data = Array.from({length: 2101}, (_,id) => ({id}));
  const result = await completeList("/entries?collection=saas", async url => {
    const params = new URL(url, "http://localhost").searchParams;
    assert.equal(params.get("collection"), "saas");
    const offset = Number(params.get("offset"));
    return { data: data.slice(offset, offset+limit), page: { offset, limit, total: data.length, has_more: offset+limit<data.length }, raw: { applications: ["test"] } };
  });
  assert.deepEqual(result.raw.data, data);
  assert.deepEqual(result.raw.applications, ["test"]);
});
test("Refus d'une boucle ou d'une réponse tronquée", async () => {
  for (const page of [undefined, {offset:0, total:2, has_more:true}, {offset:0, total:2, has_more:false}])
    await assert.rejects(completeList("/files", async () => ({page, data:[{id:1}]})), /incomplète/);
});
