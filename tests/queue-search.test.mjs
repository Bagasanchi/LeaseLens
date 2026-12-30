// Run: node --experimental-strip-types --test tests/*.test.mjs
import assert from "node:assert/strict";
import test from "node:test";
import { matchesSearch } from "../lib/queue-search.ts";

const bat = { id: "aaaa1111-0000-0000-0000-000000000000", type: "rental", clientName: "Бат", question: "Барьцаа буцаах уу?" };
const dorjoo = { id: "bbbb2222-0000-0000-0000-000000000000", type: "labor", clientName: "Dorjoo", question: "" };
const unnamed = { id: "cccc3333-0000-0000-0000-000000000000", type: "rental", clientName: "", question: "" };
const found = (search) => [bat, dorjoo, unnamed].filter((c) => matchesSearch(c, search));

test("an empty search shows everything", () => assert.equal(found("  ").length, 3));
test("finds a client in either alphabet", () => {
  for (const s of ["Бат", "bat", " BAT "]) assert.deepEqual(found(s), [bat]);
  for (const s of ["Dorjoo", "доржоо", "дорж"]) assert.deepEqual(found(s), [dorjoo]);
  assert.ok(matchesSearch({ ...bat, clientName: "Хулан" }, "khulan"));
});
test("finds by ID, contract type and question", () => {
  assert.deepEqual(found("cccc3333"), [unnamed]);
  assert.deepEqual(found("хөдөлмөр"), [dorjoo]);
  assert.deepEqual(found("барьцаа"), [bat]);
});
test("every word must match", () => {
  assert.deepEqual(found("бат түрээс"), [bat]);
  assert.deepEqual(found("бат хөдөлмөр"), []);
});
