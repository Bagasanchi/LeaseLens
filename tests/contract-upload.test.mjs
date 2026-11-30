import assert from "node:assert/strict";
import test from "node:test";
import { consentVersion, parseSubmission } from "../lib/contract-upload.ts";

const id = "53e07313-2a8f-4a47-bcb2-23a28ceee081";

function form() {
  const data = new FormData();
  data.set("id", id);
  data.set("consent", consentVersion);
  data.set("type", "rental");
  data.set("question", "Example");
  data.append("files", new File(["%PDF-example"], "one.pdf", { type: "application/pdf" }));
  return data;
}

const parse = data => parseSubmission(new Request("http://localhost/api/checks", { method: "POST", body: data }), 1);

test("multipart submission retains file bytes and order, ownership comes from the database", async () => {
  const data = form();
  data.append("user_id", "client-supplied-owner");
  data.append("files", new File([Uint8Array.from([255,216,255])], "two.jpg", { type: "image/jpeg" }));
  const result = await parse(data);
  assert.equal(result.id, id);
  assert.equal(result.consent_version, consentVersion);
  assert.equal(result.question, "Example");
  assert.ok(!("user_id" in result));
  assert.deepEqual(result.files.map(x => x.name), ["one.pdf", "two.jpg"]);
  assert.equal(Buffer.from(result.files[0].data, "base64").toString(), "%PDF-example");
});

test("requires affirmative consent and at least one attachment", async () => {
  for (const key of ["consent", "files"]) {
    const data = form();
    data.delete(key);
    await assert.rejects(parse(data), { status: 400 });
  }
});

test("rejects an invalid signature and enforces the combined size limit", async () => {
  const data = form();
  data.set("files", new File(["hello"], "bad.pdf", { type: "application/pdf" }));
  await assert.rejects(parse(data), { status: 400 });
  data.set("files", new File(["%PDF-", new Uint8Array(1024 * 1024)], "large.pdf", { type: "application/pdf" }));
  await assert.rejects(parse(data), { status: 413 });
});

test("an oversized request stream is rejected without relying on Content-Length", async () => {
  const stream = new ReadableStream({
    pull(controller) { controller.enqueue(new Uint8Array(64 * 1024)); },
  });
  const req = new Request("http://localhost/api/checks", {
    method: "POST", body: stream, duplex: "half", headers: { "Content-Type": "multipart/form-data; boundary=test" },
  });
  await assert.rejects(parseSubmission(req, 1), { status: 413 });
  assert.equal(req.headers.has("content-length"), false);
});
