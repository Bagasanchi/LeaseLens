import test from "node:test";
import assert from "node:assert/strict";
import { citizenReports, demoContracts, demoFetch, resetDemo, submitDemoContract } from "../lib/demo.ts";

const send = (path, method, body) => demoFetch(path, { method, body: body && JSON.stringify(body) });

test("demo quotes appear word for word in their contracts", () => {
  for (const c of Object.values(demoContracts)) for (const [, quote] of c.findings) assert.ok(c.text.includes(quote), quote);
});

test("the demo review flow works without any network request", async (t) => {
  t.mock.method(globalThis, "fetch", () => { throw new Error("network used"); });
  resetDemo();
  const { id } = submitDemoContract("rental");
  assert.equal((await send(`/api/lawyer/checks/${id}/approve`, "POST", {})).status, 409);
  assert.equal((await send(`/api/lawyer/checks/${id}/claim`, "POST")).status, 200);
  assert.equal((await send(`/api/lawyer/checks/${id}/findings`, "POST", { clauseQuote: "байхгүй заалт", explanation: "x" })).status, 400);
  const review = await (await demoFetch(`/api/lawyer/review/${id}`)).json();
  assert.equal(review.claimedByMe, true);
  for (const f of review.findings) assert.equal((await send(`/api/lawyer/findings/${f.id}`, "PATCH", { action: "approve" })).status, 200);
  assert.equal((await send(`/api/lawyer/checks/${id}/approve`, "POST", { generalNote: "Сайн" })).status, 200);
  const mine = citizenReports().find((r) => r.id === id);
  assert.equal(mine.status, "approved");
  assert.equal(mine.lawyerNote, "Сайн");
  const m = await (await demoFetch("/api/admin/metrics")).json();
  assert.equal(m.report.approved, 33);
  assert.equal(m.report.byType.rental + m.report.byType.labor, m.report.approved + m.queueLoad.waiting + m.queueLoad.inProgress);
  assert.equal((await demoFetch("/api/account")).status, 404);
});
