// Run: node --experimental-strip-types tests/review-routes.test.mjs
// Which requests the Vercel filter lets through, and how finding ids are read.
import assert from "node:assert/strict";
import { isReviewAction } from "../lib/review-actions.ts";
import { parseFindingId, findingId, text } from "../lib/review-ids.ts";

const id = "11111111-2222-3333-4444-555555555555";
// proxy.ts lets POST/PATCH through when isReviewAction(path) is true.
const status = (method, path) => (["POST", "PATCH"].includes(method) && isReviewAction(path) ? 200 : 403);

for (const [method, path] of [
  ["POST", `/api/lawyer/checks/${id}/claim`],
  ["POST", `/api/lawyer/checks/${id}/findings`],
  ["POST", `/api/lawyer/checks/${id}/approve`],
  ["PATCH", `/api/lawyer/findings/${id}.3`],
  ["POST", `/api/admin/checks/${id}/reassign`],
  ["POST", `/api/admin/lawyers/${id}/verify`],
  ["POST", `/api/admin/lawyers/${id}/suspend`],
  ["POST", "/api/admin/lawyers"],
]) assert.equal(status(method, path), 200, `${method} ${path} should pass`);

for (const [method, path] of [
  ["POST", "/api/admin/pricing"],
  ["POST", `/api/checks/${id}/pay`],
  ["DELETE", `/api/lawyer/checks/${id}/claim`],
  ["POST", `/api/lawyer/checks/${id}/claim/extra`],
  ["POST", `/api/admin/lawyers/${id}/delete`],
  ["POST", "/api/admin/queue"],
]) assert.equal(status(method, path), 403, `${method} ${path} should stay blocked`);

assert.deepEqual(parseFindingId(findingId(id, 12)), { reportId: id, position: 12 });
assert.equal(parseFindingId(`${id}.x`), null);
assert.equal(parseFindingId("../../etc"), null);
assert.equal(text(undefined, 5), "");
assert.equal(text("abcdef", 5), null);
assert.equal(text(42, 5), null);
console.log("review routes: all checks passed");
