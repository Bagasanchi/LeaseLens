/**
 * PII masking for Mongolian contracts (FR-07).
 * Masks: register numbers, phones, bank accounts/cards, passports, emails, names, home addresses, diagnoses.
 * Test: node --experimental-strip-types --test tests/*.test.mjs
 */

// JS \b only knows Latin letters, so boundaries are spelled out with Unicode classes.
const re = (source: string, flags = "gu") =>
  new RegExp(`(?<![\\p{L}\\p{N}])(?:${source})(?![\\p{L}\\p{N}])`, flags);

// Amounts like "50000000 төгрөг" must stay readable for the review.
const NOT_MONEY = "(?!\\s*(?:төг|₮))";

const REGISTER_PATTERNS = [
  re("[А-ЯЁӨҮ]{2}\\s?\\d{8}"),
  re("(?<=Регистр(?:ийн)?(?:\\s+дугаар)?\\s*[:№]?\\s*)[А-ЯЁӨҮA-Z0-9]{6,12}", "giu"),
];

const PHONE_PATTERNS = [
  re(`(?<!\\d[\\s-])(?:\\+?976[\\s-]?)?[5-9]\\d{3}[\\s-]?\\d{4}(?![\\s-]\\d)${NOT_MONEY}`), // not inside a card's digit groups
  re("(?<=Утас(?:ны)?(?:\\s+дугаар)?\\s*:?\\s*)\\+?\\d[\\d ()-]{5,}\\d", "giu"),
];

const BANK_ACCOUNT_PATTERNS = [
  re("MN\\d{2}(?:\\s?\\d){16}"), // IBAN
  re("\\d{4}(?:[\\s-]?\\d{4}){3}"), // card
  re(`\\d{9,16}${NOT_MONEY}`),
  re("(?<=данс(?:ны)?(?:\\s+дугаар)?\\s*[:№]\\s*)\\d[\\d -]{5,}\\d", "giu"),
];

const ID_PATTERNS = [re("[A-Z]{1,2}\\d{7}")]; // passport

const EMAIL_PATTERNS = [re("[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}")];

// Genitive words that start institution names, not "Батын Болд"-style personal names.
const INSTITUTIONS = "Улсын|Засгийн|Төрийн|Нийслэлийн|Хотын|Аймгийн|Дүүргийн|Сумын|Хорооны|Банкны|Шүүхийн|Хуулийн|Иргэний|Хөдөлмөрийн|Монголын";
const NAME_PART = "[А-ЯЁӨҮ][а-яёөү]+(?:-[А-ЯЁӨҮа-яёөү][а-яёөү]+)?";
const NAME_PATTERNS = [
  re(`[А-ЯЁӨҮ]\\.\\s?${NAME_PART}`), // Б. Дорж
  re(`(?!(?:${INSTITUTIONS}) )[А-ЯЁӨҮ][а-яёөү]+(?:ын|ийн|ий|ны|ний|н) +${NAME_PART}`), // Батын Болд
  re("(?<=(?:Овог,?\\s*нэр|Нэр)\\s*:\\s*)\\p{L}[^\\n,;]{0,58}\\p{L}"), // Нэр: ...
];

// Flat-level parts identify a home; district and city alone do not, and appear in court clauses.
const ADDRESS_PATTERNS = [
  re("\\d+(?:-?р)?\\s*хоро[оа][а-яёөү]*", "giu"),
  re("\\d+[а-яё]?(?:-?р)?\\s*байр[а-яёөү]*", "giu"),
  re("\\d+\\s*тоо[тд][а-яёөү]*", "giu"),
  re("\\d+(?:-?р)?\\s*гудамж[а-яёөү]*", "giu"),
  re("[А-ЯЁӨҮ][а-яёөү-]+\\s+(?:гудамж|хотхон)[а-яёөү]*", "gu"),
];

// Named diagnoses only: generic words (өвчин, эмнэлэг, жирэмсэн) are sick-leave and protection terms the review needs.
const HEALTH_PATTERNS = [
  re("(?<=онош(?:ийн)?\\s*:\\s*)\\S[^\\n;]{0,79}", "giu"), // rest of the line
  re("(?:чихрийн шижин|хорт хавдар|сүрьеэ|гепатит|элэгний үрэвсэл|астма|эпилепси|сэтгэл гутрал|шизофрени|даралт ихсэлт|зүрхний шигдээс|цус харвалт)[а-яёөү]*", "giu"),
  re("ХДХВ|ДОХ"), // case-sensitive: "дохио" means signal
  re("[A-TV-Z]\\d{2}(?:\\.\\d{1,2})?"), // ICD-10
];

export type MaskType = "register" | "phone" | "bank" | "name" | "address" | "health" | "email" | "id";

export interface MaskResult {
  maskedText: string;
  // start/end are positions in the original text.
  masks: Array<{
    type: MaskType;
    original: string;
    masked: string;
    start: number;
    end: number;
  }>;
}

const MASK_TOKENS: Record<MaskType, string> = {
  register: "[РЕГИСТР]",
  phone: "[УТАС]",
  bank: "[ДАНС]",
  name: "[НЭР]",
  address: "[ХАЯГ]",
  health: "[ЭРҮҮЛ МЭНД]",
  email: "[ИМЭЙЛ]",
  id: "[БИЧИГ БАРИМТ]",
};

export function maskPII(text: string): MaskResult {
  const masks: MaskResult["masks"] = [];

  // Earlier types win where matches overlap.
  const applyMasks = (patterns: RegExp[], type: MaskType) => {
    for (const pattern of patterns) {
      for (const match of text.matchAll(pattern)) {
        const original = match[0];
        const start = match.index!;
        const end = start + original.length;
        if (!original.trim() || masks.some((m) => start < m.end && end > m.start)) continue;
        masks.push({ type, original, masked: MASK_TOKENS[type], start, end });
      }
    }
  };

  applyMasks(EMAIL_PATTERNS, "email");
  applyMasks(REGISTER_PATTERNS, "register");
  applyMasks(PHONE_PATTERNS, "phone");
  applyMasks(BANK_ACCOUNT_PATTERNS, "bank");
  applyMasks(ID_PATTERNS, "id");
  applyMasks(HEALTH_PATTERNS, "health");
  applyMasks(ADDRESS_PATTERNS, "address");
  applyMasks(NAME_PATTERNS, "name");

  masks.sort((a, b) => a.start - b.start);
  let maskedText = "";
  let cursor = 0;
  for (const mask of masks) {
    maskedText += text.slice(cursor, mask.start) + mask.masked;
    cursor = mask.end;
  }
  return { maskedText: maskedText + text.slice(cursor), masks };
}

export function unmaskText(maskedText: string, masks: MaskResult["masks"]): string {
  let result = maskedText;
  // Ascending: everything before each token is already restored, so it sits at its original start.
  for (const mask of [...masks].sort((a, b) => a.start - b.start)) {
    result = result.slice(0, mask.start) + mask.original + result.slice(mask.start + mask.masked.length);
  }
  return result;
}

export function getMaskStats(masks: MaskResult["masks"]) {
  const counts: Record<MaskType, number> = {
    register: 0,
    phone: 0,
    bank: 0,
    name: 0,
    address: 0,
    health: 0,
    email: 0,
    id: 0,
  };

  for (const mask of masks) {
    counts[mask.type]++;
  }

  return counts;
}
