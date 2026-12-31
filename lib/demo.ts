// The public /demo pages: made-up contracts kept in this browser only.
// demoFetch answers the same paths as the lawyer and admin API routes and never
// uses the network, so the demo cannot reach real accounts or contracts.

type Risk = "high" | "mid" | "low";
type Kind = "rental" | "labor";
export type DemoFinding = {
  id: string; clauseQuote: string; risk: Risk; explanation: string; lawArticleId: string; suggestion: string;
  source: "ai" | "lawyer"; status: "pending" | "approved" | "edited" | "rejected"; lawyerNote?: string;
};
export type DemoReport = {
  id: string; type: Kind; clientName: string; question: string; summary: string; maskedText: string;
  status: "queued" | "in_review" | "approved"; lawyerId?: string; lawyerNote?: string;
  createdAt: string; slaDueAt: string; approvedAt?: string; findings: DemoFinding[];
};
type DemoLawyer = { id: string; email: string; name: string; licenseNumber: string; verified: boolean; suspended: boolean; approvedBefore: number };
type DemoState = { seededAt: number; reports: DemoReport[]; lawyers: DemoLawyer[]; pricing: { standard: number; urgent: number } };

const KEY = "lease.demo.v1";
const HOUR = 3600_000;
export const DEMO_CITIZEN = "Б. Ану";
const ME = "lawyer-1";

type Template = { type: Kind; title: string; question: string; summary: string; text: string; findings: [Risk, string, string, string][] };
export const demoContracts: Record<Kind, Template> = {
  rental: {
    type: "rental",
    title: "Орон сууц түрээслэх гэрээ",
    question: "Барьцаагаа бүтнээр нь буцааж авч чадах уу?",
    summary: "Барьцаа буцаах болон түрээс нэмэх нөхцөл түрээслэгчид эрсдэлтэй байна. Гарын үсэг зурахаас өмнө эдгээрийг тодруулаарай.",
    text: `ОРОН СУУЦ ТҮРЭЭСЛЭХ ГЭРЭЭ

Түрээслүүлэгч: [НЭР]
Түрээслэгч: [НЭР]
Хаяг: [ХАЯГ]

1. Түрээсийн төлбөр
1.1. Сарын түрээс 1,200,000 төгрөг байна.
1.2. Түрээслүүлэгч түрээсийн төлбөрийг хэдийд ч мэдэгдэлгүйгээр нэмэгдүүлэх эрхтэй.
1.3. Төлбөрийг сар бүрийн 5-ны дотор [ДАНС] дансанд шилжүүлнэ.

2. Барьцаа
2.1. Түрээслэгч 2,400,000 төгрөгийн барьцаа байршуулна.
2.2. Гэрээг ямар ч шалтгаанаар цуцалсан барьцааг буцаан олгохгүй.

3. Засвар үйлчилгээ
3.1. Орон сууцны бүх засварын зардлыг түрээслэгч хариуцна.

4. Гэрээ цуцлах
4.1. Талууд 30 хоногийн өмнө бичгээр мэдэгдэж гэрээг цуцалж болно.`,
    findings: [
      ["high", "Гэрээг ямар ч шалтгаанаар цуцалсан барьцааг буцаан олгохгүй.", "Түрээслүүлэгчийн буруугаас гэрээ цуцлагдсан ч барьцаагаа алдах нөхцөл байна.", "Гэрээ дууссанаас хойш 14 хоногийн дотор баримтаар нотлогдсон хохирлыг суутган, үлдэгдлийг буцаана гэж өөрчлөх."],
      ["high", "Түрээслүүлэгч түрээсийн төлбөрийг хэдийд ч мэдэгдэлгүйгээр нэмэгдүүлэх эрхтэй.", "Төлбөр хэзээ, хэдээр нэмэгдэхийг урьдчилан мэдэх боломжгүй.", "Гэрээний хугацаанд төлбөрийг зөвхөн талууд бичгээр тохиролцож өөрчилнө гэж бичих."],
      ["mid", "Орон сууцны бүх засварын зардлыг түрээслэгч хариуцна.", "Таны буруугаас үүсээгүй их засварын зардал ч танд ногдож болзошгүй.", "Түрээслэгч зөвхөн өөрийн буруугаас үүссэн эвдрэлийг хариуцна гэж тодруулах."],
      ["low", "Талууд 30 хоногийн өмнө бичгээр мэдэгдэж гэрээг цуцалж болно.", "Хоёр талд ижил үйлчлэх тодорхой нөхцөл байна.", "Өөрчлөх шаардлагагүй. Мэдэгдлээ бичгээр өгч, хуулбарыг нь хадгалаарай."],
    ],
  },
  labor: {
    type: "labor",
    title: "Хөдөлмөрийн гэрээ",
    question: "Илүү цагийн хөлсөө авах эрхтэй юу?",
    summary: "Илүү цагийн хөлс болон торгуулийн нөхцөл ажилтанд эрсдэлтэй байна. Цалин олгох өдөр тодорхой заагдсан.",
    text: `ХӨДӨЛМӨРИЙН ГЭРЭЭ

Ажил олгогч: [НЭР]
Ажилтан: [НЭР]
Албан тушаал: борлуулагч

1. Ажлын цаг
1.1. Ажилтан өдөрт 8 цаг, долоо хоногт 5 өдөр ажиллана.
1.2. Ажилтан шаардлагатай үед нэмэлт хөлсгүйгээр илүү цагаар ажиллана.

2. Цалин хөлс
2.1. Үндсэн цалин сард 2,000,000 төгрөг байна.
2.2. Цалинг сар бүрийн 10, 25-ны өдөр олгоно.

3. Хариуцлага
3.1. Хоцорсон тохиолдол бүрд ажилтны цалингаас 100,000 төгрөг суутгана.

4. Гэрээ цуцлах
4.1. Ажил олгогч гэрээг хэдийд ч үндэслэл заахгүйгээр цуцалж болно.`,
    findings: [
      ["high", "Ажилтан шаардлагатай үед нэмэлт хөлсгүйгээр илүү цагаар ажиллана.", "Илүү цагаар ажилласан ч нэмэлт хөлс авахгүй байх нөхцөл байна.", "Илүү цагаар ажилласан хугацаанд хуульд заасан нэмэгдэл хөлс олгоно гэж өөрчлөх."],
      ["high", "Ажил олгогч гэрээг хэдийд ч үндэслэл заахгүйгээр цуцалж болно.", "Ажлаас үндэслэлгүй халагдах эрсдэлтэй.", "Гэрээг зөвхөн хуульд заасан үндэслэл, журмаар цуцална гэж өөрчлөх."],
      ["mid", "Хоцорсон тохиолдол бүрд ажилтны цалингаас 100,000 төгрөг суутгана.", "Суутгалын хэмжээ зөрчлийн хүндээс хамаарахгүй, өндөр байна.", "Суутгалын дээд хэмжээ, журмыг хуульд нийцүүлэн тодорхой заах."],
      ["low", "Цалинг сар бүрийн 10, 25-ны өдөр олгоно.", "Цалин олгох өдөр тодорхой заагдсан.", "Өөрчлөх шаардлагагүй."],
    ],
  },
};

const LAWS = [
  { id: "l1", code: "Иргэний хууль", title: "Түрээсийн харилцаа", body: "Түрээслүүлэгч, түрээслэгчийн эрх, үүргийн ерөнхий зохицуулалт.", category: "rental" },
  { id: "l2", code: "Иргэний хууль", title: "Гэрээний ерөнхий үндэслэл", body: "Гэрээ байгуулах, өөрчлөх, цуцлах ерөнхий зохицуулалт.", category: "general" },
  { id: "l3", code: "Хөдөлмөрийн тухай хууль", title: "Ажлын цаг, илүү цаг", body: "Ажлын цаг болон илүү цагийн хөлсний зохицуулалт.", category: "labor" },
  { id: "l4", code: "Хөдөлмөрийн тухай хууль", title: "Гэрээ цуцлах", body: "Хөдөлмөрийн гэрээ цуцлах үндэслэл, журмын зохицуулалт.", category: "labor" },
];
// Earlier finished reports, so the metrics tab has something to show.
const PAST = { approved: 32, rental: 20, labor: 12, high: 35, mid: 58, low: 28, ai: 128, edited: 25, rejected: 7, hours: 5.4, daily: [1, 3, 2, 4, 3, 0, 1, 4, 2, 2, 3, 2, 2, 0] };

const newId = () => Array.from({ length: 12 }, () => Math.floor(Math.random() * 16).toString(16)).join("");

function makeReport(type: Kind, clientName: string, createdAt: number): DemoReport {
  const t = demoContracts[type];
  const id = newId();
  return {
    id, type, clientName, question: t.question, summary: t.summary, maskedText: t.text, status: "queued",
    createdAt: new Date(createdAt).toISOString(), slaDueAt: new Date(createdAt + 24 * HOUR).toISOString(),
    findings: t.findings.map(([risk, clauseQuote, explanation, suggestion], i) => ({
      id: `${id}-${i}`, clauseQuote, risk, explanation, suggestion, lawArticleId: "", source: "ai", status: "pending",
    })),
  };
}

function seed(): DemoState {
  const now = Date.now();
  const claimed = makeReport("labor", "Г. Тэмүүлэн", now - 5 * HOUR);
  Object.assign(claimed, { status: "in_review", lawyerId: ME });
  claimed.findings[0].status = "approved";
  const other = makeReport("rental", "С. Номин", now - 9 * HOUR);
  Object.assign(other, { status: "in_review", lawyerId: "lawyer-2" });
  return {
    seededAt: now,
    reports: [claimed, other, makeReport("rental", DEMO_CITIZEN, now - 2 * HOUR), makeReport("labor", "Д. Билгүүн", now - HOUR)],
    lawyers: [
      { id: ME, name: "Б. Энхжин", email: "enkhjin@example.com", licenseNumber: "ЖИШЭЭ-001", verified: true, suspended: false, approvedBefore: 19 },
      { id: "lawyer-2", name: "Т. Ганзориг", email: "ganzorig@example.com", licenseNumber: "ЖИШЭЭ-002", verified: true, suspended: false, approvedBefore: 13 },
      { id: "lawyer-3", name: "О. Мишээл", email: "misheel@example.com", licenseNumber: "ЖИШЭЭ-003", verified: false, suspended: false, approvedBefore: 0 },
    ],
    pricing: { standard: 15000, urgent: 25000 },
  };
}

let memory: DemoState | undefined; // used when the browser blocks storage

function save(state: DemoState) {
  memory = state;
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* memory copy is enough */ }
}

function load(): DemoState {
  let state = memory;
  try { state = JSON.parse(localStorage.getItem(KEY) ?? "null") ?? undefined; } catch { /* use memory */ }
  // Start over after 12 hours, so the deadlines on screen stay realistic.
  if (!state || Date.now() - state.seededAt > 12 * HOUR) { state = seed(); save(state); }
  return state;
}

export const resetDemo = () => save(seed());
export const citizenReports = () =>
  load().reports.filter((r) => r.clientName === DEMO_CITIZEN).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
export function submitDemoContract(type: Kind): DemoReport {
  const state = load();
  const report = makeReport(type, DEMO_CITIZEN, Date.now());
  state.reports.push(report);
  save(state);
  return report;
}

const json = (body: unknown, status = 200) => Response.json(body, { status });
const fail = (error: string, status: number) => json({ error }, status);
const overall = (r: DemoReport): Risk => {
  const live = r.findings.filter((f) => f.status !== "rejected");
  return live.some((f) => f.risk === "high") ? "high" : live.some((f) => f.risk === "mid") ? "mid" : "low";
};

function metrics(s: DemoState) {
  const now = Date.now();
  const by = (status: DemoReport["status"]) => s.reports.filter((r) => r.status === status);
  const done = by("approved");
  const late = s.reports.filter((r) => r.status !== "approved" && Date.parse(r.slaDueAt) < now);
  const shown = s.reports.flatMap((r) => r.findings).filter((f) => f.status !== "rejected");
  const ai = done.flatMap((r) => r.findings).filter((f) => f.source === "ai");
  const total = PAST.ai + ai.length;
  const rejected = PAST.rejected + ai.filter((f) => f.status === "rejected").length;
  const edited = PAST.edited + ai.filter((f) => f.status === "edited" || f.status === "rejected").length;
  const day = (time: number) => new Date(time + 8 * HOUR).toISOString().slice(0, 10); // Ulaanbaatar, UTC+8
  const spent = done.reduce((sum, r) => sum + (Date.parse(r.approvedAt!) - Date.parse(r.createdAt)) / HOUR, 0);
  const count = (key: "rental" | "labor") => PAST[key] + s.reports.filter((r) => r.type === key).length;
  const risk = (key: Risk) => PAST[key] + shown.filter((f) => f.risk === key).length;
  return {
    queueLoad: { waiting: by("queued").length, inProgress: by("in_review").length, overdue: late.length },
    slaBreaches: { total: late.length, last24h: late.length, byLawyer: {} },
    verification: {
      pending: s.lawyers.filter((l) => !l.verified && !l.suspended).length,
      verified: s.lawyers.filter((l) => l.verified && !l.suspended).length,
      rejected: s.lawyers.filter((l) => l.suspended).length,
    },
    library: { laws: new Set(LAWS.map((l) => l.code)).size, articles: LAWS.length, lastUpdated: new Date(s.seededAt).toISOString(), items: LAWS },
    pricing: s.pricing,
    aiEditRate: { total, edited, rejected, rate: (edited / total) * 100 },
    report: {
      approved: PAST.approved + done.length,
      byType: { rental: count("rental"), labor: count("labor") },
      byRisk: { high: risk("high"), mid: risk("mid"), low: risk("low") },
      daily: PAST.daily.map((n, i) => {
        const d = day(now - (13 - i) * 24 * HOUR);
        return { day: d, count: n + s.reports.filter((r) => day(Date.parse(r.createdAt)) === d).length };
      }),
      avgReviewHours: (PAST.hours * PAST.approved + spent) / (PAST.approved + done.length),
    },
  };
}

/** Stands in for fetch() on the demo pages. Unknown paths get a 404, never a real request. */
export async function demoFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const s = load();
  const method = init.method ?? "GET";
  const body = typeof init.body === "string" ? JSON.parse(init.body) : {};
  const report = (id: string) => s.reports.find((r) => r.id === id);
  const lawyerName = (id?: string) => s.lawyers.find((l) => l.id === id)?.name;
  const open = s.reports.filter((r) => r.status !== "approved").sort((a, b) => a.slaDueAt.localeCompare(b.slaDueAt));
  const done = (answer: unknown = { ok: true }, status = 200) => { save(s); return json(answer, status); };
  let m: RegExpExecArray | null;

  if (method === "GET") {
    if (path === "/api/lawyer/queue") {
      const mine = open.filter((r) => r.lawyerId === ME);
      const queue = [...mine, ...open.filter((r) => r.status === "queued")].map((r) => ({ ...r, claimedByMe: r.lawyerId === ME }));
      return json({ queue, activeCount: mine.length });
    }
    if ((m = /^\/api\/lawyer\/review\/([\w-]+)$/.exec(path))) {
      const r = report(m[1]);
      return r ? json({ ...r, claimedByMe: r.status === "in_review" && r.lawyerId === ME, overallRisk: overall(r) }) : fail("Шалгалт олдсонгүй", 404);
    }
    if (path === "/api/admin/queue") return json(open.map((r) => ({ ...r, lawyerName: lawyerName(r.lawyerId) })));
    if (path === "/api/admin/lawyers") {
      return json(s.lawyers.map((l) => ({
        ...l,
        activeChecks: open.filter((r) => r.lawyerId === l.id).length,
        approvedChecks: l.approvedBefore + s.reports.filter((r) => r.status === "approved" && r.lawyerId === l.id).length,
      })));
    }
    if (path === "/api/admin/metrics") return json(metrics(s));
  }

  if (method === "PATCH" && (m = /^\/api\/lawyer\/findings\/(\w+)-(\d+)$/.exec(path))) {
    const r = report(m[1]);
    const f = r?.findings.find((x) => x.id === `${m![1]}-${m![2]}`);
    if (!r || !f) return fail("Дүгнэлт олдсонгүй", 404);
    if (r.status !== "in_review" || r.lawyerId !== ME) return fail("Эхлээд гэрээг авна уу.", 409);
    f.status = body.action === "approve" ? "approved" : body.action === "edit" ? "edited" : "rejected";
    if (body.action === "edit") {
      f.risk = body.risk || f.risk;
      f.explanation = body.explanation || f.explanation;
      f.suggestion = body.suggestion || f.suggestion;
    }
    if (body.lawyerNote) f.lawyerNote = body.lawyerNote;
    return done(f);
  }

  if (method === "POST") {
    if ((m = /^\/api\/lawyer\/checks\/([\w-]+)\/(claim|findings|approve)$/.exec(path))) {
      const r = report(m[1]);
      if (!r) return fail("Шалгалт олдсонгүй", 404);
      if (m[2] === "claim") {
        if (r.status !== "queued") return fail("Conflict", 409);
        Object.assign(r, { status: "in_review", lawyerId: ME });
        return done();
      }
      if (r.status !== "in_review" || r.lawyerId !== ME) return fail("Эхлээд гэрээг авна уу.", 409);
      if (m[2] === "findings") {
        const quote = String(body.clauseQuote ?? "").trim();
        if (!quote || !r.maskedText.includes(quote)) return fail("Ишлэл гэрээний текстэд яг ийм хэлбэрээр байх ёстой. Гэрээнээс хуулж тавина уу.", 400);
        const f: DemoFinding = {
          id: `${r.id}-${r.findings.length}`, clauseQuote: quote, risk: body.risk, explanation: body.explanation,
          suggestion: body.suggestion, lawArticleId: body.lawArticleId, source: "lawyer", status: "approved",
        };
        r.findings.push(f);
        return done(f, 201);
      }
      if (r.findings.some((f) => f.status === "pending")) return fail("Бүх дүгнэлтийг эхлээд шийдвэрлэнэ үү.", 409);
      Object.assign(r, { status: "approved", lawyerNote: body.generalNote || "", approvedAt: new Date().toISOString() });
      return done();
    }
    if ((m = /^\/api\/admin\/checks\/([\w-]+)\/reassign$/.exec(path))) {
      const r = report(m[1]);
      if (!r || r.status !== "in_review") return fail("Шалгалт олдсонгүй", 404);
      Object.assign(r, { status: "queued", lawyerId: undefined });
      return done();
    }
    if (path === "/api/admin/lawyers") {
      if (![body.email, body.name, body.licenseNumber].every((v) => typeof v === "string" && v.trim())) return fail("Имэйл, нэр, үнэмлэхийн дугаар шаардлагатай", 400);
      s.lawyers.push({ id: "lawyer-" + newId(), email: body.email, name: body.name, licenseNumber: body.licenseNumber, verified: false, suspended: false, approvedBefore: 0 });
      return done({ ok: true }, 201);
    }
    if ((m = /^\/api\/admin\/lawyers\/([\w-]+)\/(verify|reject|suspend)$/.exec(path))) {
      const l = s.lawyers.find((x) => x.id === m![1]);
      if (!l) return fail("Хуульч олдсонгүй", 404);
      Object.assign(l, m[2] === "verify" ? { verified: true, suspended: false } : { verified: false, suspended: true });
      if (l.suspended) for (const r of open) if (r.lawyerId === l.id) Object.assign(r, { status: "queued", lawyerId: undefined });
      return done();
    }
    if (path === "/api/admin/pricing") {
      s.pricing = { standard: Number(body.standard) || 0, urgent: Number(body.urgent) || 0 };
      return done();
    }
  }
  return fail("Демо хувилбарт байхгүй үйлдэл.", 404);
}
