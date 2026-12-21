// Run: node --experimental-strip-types tests/quote-match.test.mjs
import assert from "node:assert/strict";
import { locateQuote } from "../lib/quote-match.ts";

const contract = `2.4. Түрээс өгөгч  урьдчилан мэдэгдэлгүйгээр
гэрээг цуцлах эрхтэй.
3.1. "Барьцаа" нь 450,000 төгрөг — буцаагдахгүй.
Түрээслэгч: [НЭР], утас [УТАС].`;

// Exact quotes come back unchanged.
assert.equal(locateQuote(contract, "гэрээг цуцлах эрхтэй"), "гэрээг цуцлах эрхтэй");
// Spacing and line breaks differ: the contract's own wording is returned.
assert.equal(locateQuote(contract, "Түрээс өгөгч урьдчилан мэдэгдэлгүйгээр гэрээг цуцлах эрхтэй"),
  "Түрээс өгөгч  урьдчилан мэдэгдэлгүйгээр\nгэрээг цуцлах эрхтэй");
// Different quotation marks and dash.
assert.equal(locateQuote(contract, "«Барьцаа» нь 450,000 төгрөг - буцаагдахгүй"), `"Барьцаа" нь 450,000 төгрөг — буцаагдахгүй`);
// Mask tokens and regex characters in the quote are matched literally.
assert.equal(locateQuote(contract, "утас [УТАС]."), "утас [УТАС].");
assert.equal(locateQuote(contract, "450,000 (төгрөг)"), null);
// Words that are not in the contract are refused.
assert.equal(locateQuote(contract, "барьцааг буцааж өгнө"), null);
assert.equal(locateQuote(contract, "   "), null);
console.log("quote matching: all checks passed");
