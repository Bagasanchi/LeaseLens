import type { ReactNode } from "react";

export type MetricsReport = {
  byStatus: { queued: number; in_review: number; approved: number };
  byType: { rental: number; labor: number };
  byRisk: { high: number; mid: number; low: number };
  daily: { day: string; count: number }[];
  avgReviewHours: number | null;
  overdue: number;
  ai: { total: number; edited: number; rejected: number };
};

// Shown, with a notice, when the real numbers can't be loaded (signed out or no code entered).
const SAMPLE: MetricsReport = {
  byStatus: { queued: 6, in_review: 4, approved: 32 },
  byType: { rental: 27, labor: 15 },
  byRisk: { high: 38, mid: 61, low: 29 },
  daily: [1, 3, 2, 4, 3, 0, 1, 4, 5, 2, 6, 4, 2, 5].map((count, i) => ({ day: `2026-12-${17 + i}`, count })),
  avgReviewHours: 5.4,
  overdue: 1,
  ai: { total: 128, edited: 25, rejected: 7 },
};

const percent = (part: number, whole: number) => (whole > 0 ? `${((part / whole) * 100).toFixed(1)}%` : "—");
const hours = (h: number | null) => (h === null ? "—" : h < 1 ? `${Math.round(h * 60)} мин` : h < 48 ? `${h.toFixed(1)} цаг` : `${(h / 24).toFixed(1)} хоног`);

function Card({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <section className="bg-white rounded-xl border border-gray-200 p-6">
      <h3 className="font-semibold text-lg text-gray-900">{title}</h3>
      {note && <p className="text-sm text-gray-600">{note}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

function Bars({ rows }: { rows: { label: string; value: number; color?: string }[] }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <ul className="space-y-4">
      {rows.map((r) => (
        <li key={r.label} title={`${r.label}: ${r.value}`}>
          <div className="flex justify-between text-sm mb-1">
            <span className="text-gray-700">{r.label}</span>
            <span className="font-semibold text-gray-900">{r.value}</span>
          </div>
          <div className="h-3 bg-gray-100 rounded-r">
            <div className={`h-full rounded-r ${r.color ?? "bg-cobalt-500"}`} style={{ width: `${(r.value / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

export default function AdminMetricsPanel({ report }: { report: MetricsReport | null }) {
  const m = report ?? SAMPLE;
  const open = m.byStatus.queued + m.byStatus.in_review;
  const total = open + m.byStatus.approved;
  const maxDay = Math.max(1, ...m.daily.map((d) => d.count));
  const tiles = [
    { label: "Нийт тайлан", value: String(total), note: `${m.byStatus.approved} нь батлагдсан` },
    { label: "Дундаж хяналтын хугацаа", value: hours(m.avgReviewHours), note: "Ирснээс батлах хүртэл" },
    { label: "AI дүгнэлт хэвээр батлагдсан", value: percent(m.ai.total - m.ai.edited, m.ai.total), note: `${m.ai.total} дүгнэлтээс` },
    { label: "Хугацаа хэтэрсэн", value: String(m.overdue), note: `Нээлттэй ${open} гэрээнээс` },
  ];

  return (
    <div className="space-y-6">
      {!report && (
        <p className="p-3 bg-yellow-50 text-yellow-900 text-sm rounded-lg">
          <strong>Жишээ өгөгдөл.</strong> Бодит тоо ачаалагдаагүй байна. Нэвтрээгүй бол /me хуудсаар админаар нэвтэрч, хоёр шаттай баталгаажуулалтын кодоо оруулна уу.
        </p>
      )}
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {tiles.map((tile) => (
          <div key={tile.label} className="bg-white rounded-xl border border-gray-200 p-5">
            <p className="text-sm text-gray-700">{tile.label}</p>
            <p className="my-1 font-bold text-3xl text-gray-900">{tile.value}</p>
            <p className="text-sm text-gray-600">{tile.note}</p>
          </div>
        ))}
      </div>

      <Card title="Өдөр бүр ирсэн гэрээ" note="Сүүлийн 14 хоног">
        <ol className="flex gap-1 sm:gap-2">
          {m.daily.map((d) => (
            <li key={d.day} title={`${d.day}: ${d.count} гэрээ`} className="flex-1 min-w-0 text-center">
              <div className="h-40 flex flex-col justify-end items-center border-b border-gray-300">
                {d.count > 0 && <span className="text-xs font-medium text-gray-900 mb-1">{d.count}</span>}
                <div className="w-full max-w-[24px] bg-cobalt-500 rounded-t" style={{ height: `${(d.count / maxDay) * 80}%` }} />
              </div>
              <span className="text-xs text-gray-600">{Number(d.day.slice(8))}</span>
              <span className="sr-only">: {d.count} гэрээ</span>
            </li>
          ))}
        </ol>
      </Card>

      <div className="grid lg:grid-cols-2 gap-6">
        <Card title="Тайлангийн төлөв">
          <Bars rows={[
            { label: "Хүлээж байна", value: m.byStatus.queued },
            { label: "Хянаж байна", value: m.byStatus.in_review },
            { label: "Батлагдсан", value: m.byStatus.approved },
          ]} />
        </Card>
        <Card title="Гэрээний төрөл">
          <Bars rows={[
            { label: "Түрээсийн гэрээ", value: m.byType.rental },
            { label: "Хөдөлмөрийн гэрээ", value: m.byType.labor },
          ]} />
        </Card>
        <Card title="Илэрсэн эрсдэл" note="Дүгнэлтийн тоогоор">
          <Bars rows={[
            { label: "Өндөр эрсдэл", value: m.byRisk.high, color: "bg-risk-high" },
            { label: "Дунд эрсдэл", value: m.byRisk.mid, color: "bg-risk-mid" },
            { label: "Бага эрсдэл", value: m.byRisk.low, color: "bg-risk-low" },
          ]} />
        </Card>
        <Card title="Хуульч AI дүгнэлтийг хэрхэн шийдсэн" note="Батлагдсан тайлангуудаар">
          <Bars rows={[
            { label: "Хэвээр зөвшөөрсөн", value: m.ai.total - m.ai.edited },
            { label: "Зассан", value: m.ai.edited - m.ai.rejected },
            { label: "Хассан", value: m.ai.rejected },
          ]} />
        </Card>
      </div>
    </div>
  );
}
