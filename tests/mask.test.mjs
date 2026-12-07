// Run: node --experimental-strip-types --test tests/*.test.mjs
import assert from "node:assert/strict";
import { maskPII, unmaskText } from "../lib/mask.ts";

const hidden = (text, ...secrets) => {
  const { maskedText, masks } = maskPII(text);
  for (const s of secrets) assert.ok(!maskedText.includes(s), `"${s}" leaked in: ${maskedText}`);
  assert.equal(unmaskText(maskedText, masks), text, "round trip");
  return maskedText;
};
const kept = (text) => assert.equal(maskPII(text).maskedText, text, `over-masked: ${maskPII(text).maskedText}`);

// Personal data is hidden
hidden("Түрээс өгөгч: Б. Дорж\nХууль: Ц.Бат-Эрдэнэ", "Дорж", "Бат-Эрдэнэ");
hidden("Ажилтан Батын Болд нь", "Батын Болд");
hidden("Овог нэр: Ганбаатар Сарантуяа, утас", "Ганбаатар Сарантуяа");
hidden("Регистр: 88019912345", "88019912345");
hidden("регистрийн дугаар УБ99112233 бүхий", "99112233");
hidden("Утас: 976 8899 7766", "8899", "7766");
hidden("холбогдох утас +976-99112233.", "99112233");
hidden("Утас: 11-312345", "312345");
hidden("1234 5678 9012 3456 гэсэн данстай", "1234", "5678", "9012", "3456");
hidden("Утас: 9911 2233, 8811 4455", "9911", "2233", "8811", "4455");
hidden("Хаан банкны 5000123456 тоот данс", "5000123456");
hidden("IBAN MN12 0005 0050 0012 3456", "0012 3456");
hidden("Данс: 4900 1234 56", "4900 1234 56");
hidden("Паспорт E1234567", "E1234567");
hidden("имэйл bold.bat@gmail.com руу", "bold.bat@gmail.com");
hidden("Сүхбаатар дүүргийн 1-р хорооллын 15 тоотой оршин суух", "1-р хороол", "15 тоот");
hidden("3-р хороо, 15а байр, 42 тоот", "3-р хороо", "15а байр", "42 тоот");
hidden("Ажилтан чихрийн шижин өвчтэй", "чихрийн шижин");
hidden("Онош: E11.9 хоёрдугаар хэлбэр", "E11.9", "хоёрдугаар хэлбэр");

// Contract terms stay readable
kept("Түрээсийн сарын үнэ 450,000 (дөрвөн зуун тавин мянга) төгрөг байна.");
kept("өдөр тутам 5,000 төгрөгөөр, нийт 15 000 000 төгрөг");
kept("сарын цалин 85000000 төгрөг");
kept("2026 оны 11 дүгээр сарын 20-нд Улаанбаатар хот, Сүхбаатар дүүрэгт");
kept("Монгол Улсын Иргэний хууль, Хөдөлмөрийн тухай хуулийн 1.4.");
kept("хуультай харшилсан нөхцөл хүчингүй");
kept("Ажилтан өвчний улмаас ажил тасалбал эмнэлгийн хуудас бүрдүүлнэ.");
kept("жирэмсэн эмэгтэйг ажлаас халахыг хориглоно.");
kept("гэрээг 30 хоногийн өмнө мэдэгдэнэ. Түрээслэгч нь 3 сар");
kept("дохио өгөх");

// Several tokens of one type restore to their own originals
const t = "Б. Дорж ба Ц. Бат нар";
const r = maskPII(t);
assert.equal(r.maskedText, "[НЭР] ба [НЭР] нар");
assert.equal(unmaskText(r.maskedText, r.masks), t);
console.log("mask ok");
