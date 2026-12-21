// Run: node --experimental-strip-types --test tests/*.test.mjs
import assert from "node:assert/strict";
import test from "node:test";
import http from "node:http";
import { requireUser, rolesOf } from "../lib/auth.ts";
import { claimContractReview, claimInMemory, resetInMemoryLimits } from "../lib/rate-limit.ts";

// Token shaped like a Supabase access token, carrying the session's assurance level.
const jwt = (sub, aal) => ["e30", Buffer.from(JSON.stringify({ sub, aal })).toString("base64url"), "sig"].join(".");
const ADMIN_AAL2 = jwt("u2", "aal2"), ADMIN_AAL1 = jwt("u2", "aal1"), LAWYER_AAL2 = jwt("u3", "aal2"), LAWYER_AAL1 = jwt("u3", "aal1");
// A stand-in for Supabase: /auth/v1/user and /rest/v1/rpc/claim_contract_review.
const admin = { id: "u2", email: "b@example.com", app_metadata: { role: "admin" } };
const lawyer = { id: "u3", email: "c@example.com", app_metadata: { roles: ["lawyer"] } };
const users = {
  "tok-user": { id: "u1", email: "a@example.com", app_metadata: {} },
  [ADMIN_AAL2]: admin, [ADMIN_AAL1]: admin, [LAWYER_AAL2]: lawyer, [LAWYER_AAL1]: lawyer,
};
let rpc = "missing";
const server = http.createServer((req, res) => {
  const token = /^Bearer (.+)$/.exec(req.headers.authorization || "")?.[1];
  res.setHeader("Content-Type", "application/json");
  if (req.url === "/auth/v1/user") {
    const user = users[token];
    res.statusCode = user ? 200 : 401;
    return res.end(JSON.stringify(user || { msg: "invalid JWT" }));
  }
  if (req.url === "/rest/v1/rpc/claim_contract_review") {
    if (rpc === "missing") { res.statusCode = 404; return res.end(JSON.stringify({ code: "PGRST202" })); }
    return res.end(JSON.stringify(rpc === "deny" ? { allowed: false, retry_after_seconds: 42 } : { allowed: true }));
  }
  res.statusCode = 404; res.end("{}");
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
process.env.SUPABASE_URL = `http://127.0.0.1:${server.address().port}`;
process.env.SUPABASE_PUBLISHABLE_KEY = "sb_publishable_test";
test.after(() => server.close());

const req = (token) => new Request("http://x/api", { headers: token ? { Authorization: `Bearer ${token}` } : {} });

test("no token is 401", async () => {
  const r = await requireUser(req());
  assert.equal(r.ok, false); assert.equal(r.response.status, 401);
});
test("bad token is 401", async () => {
  const r = await requireUser(req("nope"));
  assert.equal(r.ok, false); assert.equal(r.response.status, 401);
});
test("signed-in user passes without a role", async () => {
  const r = await requireUser(req("tok-user"));
  assert.equal(r.ok, true); assert.equal(r.user.id, "u1");
});
test("roles come from app_metadata only", async () => {
  assert.equal((await requireUser(req("tok-user"), ["admin"])).response.status, 403);
  assert.equal((await requireUser(req(ADMIN_AAL2), ["admin"])).ok, true);
  assert.equal((await requireUser(req(LAWYER_AAL2), ["admin"])).response.status, 403);
  assert.equal((await requireUser(req(LAWYER_AAL2), ["lawyer", "admin"])).ok, true);
  assert.deepEqual(rolesOf({ role: "admin", roles: ["lawyer", 3] }), ["admin", "lawyer"]);
  assert.deepEqual(rolesOf(null), []);
});
test("lawyer and admin access needs two-step verification in the session", async () => {
  for (const token of [ADMIN_AAL1, LAWYER_AAL1]) {
    const r = await requireUser(req(token), ["lawyer", "admin"]);
    assert.equal(r.ok, false); assert.equal(r.response.status, 403);
    assert.equal((await r.response.json()).code, "mfa_required");
  }
  // Ordinary signed-in actions (no role asked) do not need it.
  assert.equal((await requireUser(req(ADMIN_AAL1))).ok, true);
});
test("missing configuration is 503", async () => {
  const saved = process.env.SUPABASE_URL; delete process.env.SUPABASE_URL;
  try { assert.equal((await requireUser(req("tok-user"))).response.status, 503); }
  finally { process.env.SUPABASE_URL = saved; }
});

test("in-memory limit: 5 per 10 minutes, 20 per day", () => {
  resetInMemoryLimits();
  const t0 = 1_000_000_000_000;
  for (let i = 0; i < 5; i++) assert.equal(claimInMemory("m", t0 + i).allowed, true);
  const sixth = claimInMemory("m", t0 + 10);
  assert.equal(sixth.allowed, false); assert.ok(sixth.retryAfterSeconds > 0 && sixth.retryAfterSeconds <= 600);
  assert.equal(claimInMemory("other", t0 + 10).allowed, true, "limits are per user");
  let t = t0 + 11 * 60_000, allowed = 5;
  while (claimInMemory("m", t).allowed) { allowed++; t += 3 * 60_000; }
  assert.equal(allowed, 20);
  assert.equal(claimInMemory("m", t0 + 25 * 3600_000).allowed, true, "resets after a day");
});
test("database limit is used when installed, memory limit when not", async () => {
  resetInMemoryLimits();
  rpc = "deny";
  const denied = await claimContractReview("u1", "tok-user");
  assert.deepEqual(denied, { allowed: false, retryAfterSeconds: 42 });
  rpc = "allow";
  for (let i = 0; i < 8; i++) assert.equal((await claimContractReview("u1", "tok-user")).allowed, true);
  rpc = "missing";
  for (let i = 0; i < 5; i++) assert.equal((await claimContractReview("u1", "tok-user")).allowed, true);
  assert.equal((await claimContractReview("u1", "tok-user")).allowed, false);
});
