// Search over the lawyer's contract list. No imports, so tests can load it.

const LATIN: Record<string, string> = {
  а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", ё: "yo", ж: "j", з: "z", и: "i", й: "i", к: "k", л: "l", м: "m",
  н: "n", о: "o", ө: "o", п: "p", р: "r", с: "s", т: "t", у: "u", ү: "u", ф: "f", х: "h", ц: "ts", ч: "ch",
  ш: "sh", щ: "sh", ъ: "", ы: "y", ь: "i", э: "e", ю: "yu", я: "ya",
};

/** Lower case Latin letters, so "Bat" and "Бат" match each other. */
const normalize = (value: string) =>
  value.normalize("NFC").toLowerCase().replace(/[а-яёөү]/g, (c) => LATIN[c] ?? c).replace(/kh/g, "h");

type Searchable = { id: string; type: "rental" | "labor"; clientName: string; question: string };

/** True when every word of the search is in the client's name, question, contract type or ID. */
export function matchesSearch(check: Searchable, search: string): boolean {
  const type = check.type === "rental" ? "Түрээс rental" : "Хөдөлмөр labor";
  const haystack = normalize([check.clientName, check.question, type, check.id].join(" "));
  return normalize(search).split(/\s+/).filter(Boolean).every((word) => haystack.includes(word));
}
