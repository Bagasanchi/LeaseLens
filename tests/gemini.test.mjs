// Run: node --experimental-strip-types tests/gemini.test.mjs
// Order of Gemini attempts, with a fake fetch.
import assert from "node:assert/strict";
import { callGemini } from "../lib/gemini.ts";

const env = { GEMINI_RETRY_WAIT_MS: "0", GEMINI_API_KEY_BACKUP: "backup" };
// AbortSignal.timeout timers do not keep Node running; this does, until the end.
const keepAlive = setInterval(() => {}, 1000);
const errors = console.error; console.error = () => {};

async function run(statuses, extraEnv = {}) {
  const calls = [];
  globalThis.fetch = async (url, init) => {
    calls.push(`${init.headers["x-goog-api-key"]}@${decodeURIComponent(url.split("/models/")[1].split(":")[0])}`);
    const status = statuses[calls.length - 1];
    if (status === "hang") return new Promise((_, reject) => init.signal.addEventListener("abort", () => reject(init.signal.reason)));
    return new Response("{}", { status });
  };
  const res = await callGemini("{}", "main", { ...env, ...extraEnv });
  return { status: res.status, calls };
}

// Works first time: one call.
assert.deepEqual(await run([200]), { status: 200, calls: ["main@gemini-3.8-flash"] });
// Overloaded once, then fine: quick retry on the same model.
assert.deepEqual(await run([503, 200]), { status: 200, calls: ["main@gemini-3.8-flash", "main@gemini-3.8-flash"] });
// Overloaded twice: fallback model with the backup key.
assert.deepEqual(await run([503, 503, 200]), { status: 200, calls: ["main@gemini-3.8-flash", "main@gemini-3.8-flash", "backup@gemini-3.7-flash"] });
// Quota limit: no pointless retry, straight to the backup key.
assert.deepEqual(await run([429, 200]), { status: 200, calls: ["main@gemini-3.8-flash", "backup@gemini-3.7-flash"] });
// Without a backup key, the fallback model uses the main key.
assert.deepEqual(await run([503, 503, 200], { GEMINI_API_KEY_BACKUP: "" }), { status: 200, calls: ["main@gemini-3.8-flash", "main@gemini-3.8-flash", "main@gemini-3.7-flash"] });
// Main model hangs past its time limit: the fallback still gets its turn.
assert.deepEqual(await run(["hang", 200], { GEMINI_ATTEMPT_TIMEOUT_MS: "50" }), { status: 200, calls: ["main@gemini-3.8-flash", "backup@gemini-3.7-flash"] });
// Everything fails: the last answer is returned for the route to report.
assert.equal((await run([503, 503, 503])).status, 503);
console.error = errors;
clearInterval(keepAlive);
console.log("gemini attempts: all checks passed");
