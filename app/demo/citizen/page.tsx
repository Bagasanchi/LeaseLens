"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { citizenReports, demoContracts, submitDemoContract, type DemoReport } from "@/lib/demo";
import { getRiskLabel } from "@/lib/risk";

const STATUS = { queued: "Хуульч хүлээж байна", in_review: "Хуульч хянаж байна", approved: "Хуульч баталсан" };

export default function DemoCitizenPage() {
  const [reports, setReports] = useState<DemoReport[]>([]);
  const [openId, setOpenId] = useState<string | null>(null);
  const [type, setType] = useState<"rental" | "labor">("rental");

  useEffect(() => {
    const refresh = () => setReports(citizenReports());
    refresh();
    // Shows a lawyer's approval made in another tab.
    window.addEventListener("storage", refresh);
    return () => window.removeEventListener("storage", refresh);
  }, []);

  const report = reports.find((r) => r.id === openId);
  if (report) {
    const approved = report.status === "approved";
    return (
      <main className="mx-auto max-w-3xl space-y-5 px-4 py-10">
        <button onClick={() => setOpenId(null)} className="text-cobalt-600 underline">← Миний гэрээнүүд</button>
        <h1 className="font-serif text-3xl">{demoContracts[report.type].title}</h1>
        <p role="status" className={`rounded-lg p-3 text-sm ${approved ? "bg-green-100 text-green-800" : "bg-yellow-50 text-yellow-900"}`}>
          {approved ? "Хуульч хянаж баталсан тайлан." : "AI-ийн урьдчилсан тайлан. Хуульч хараахан баталгаажуулаагүй."}
        </p>
        <p>{report.summary}</p>
        {approved && report.lawyerNote && <p className="rounded-lg border p-4"><strong>Хуульчийн тэмдэглэл:</strong> {report.lawyerNote}</p>}
        {report.findings.filter((f) => !approved || f.status !== "rejected").map((f) => (
          <article key={f.id} className="space-y-3 rounded-xl border bg-white p-5">
            <h2 className="font-semibold">Эрсдэл · {getRiskLabel(f.risk)}</h2>
            <blockquote className="border-l-2 pl-3">{f.clauseQuote}</blockquote>
            <p>{f.explanation}</p>
            <p><strong>Санал:</strong> {f.suggestion}</p>
            {approved && f.lawyerNote && <p><strong>Хуульч:</strong> {f.lawyerNote}</p>}
          </article>
        ))}
        {!approved && <Link href={`/demo/lawyer/review/${report.id}`} className="inline-block text-cobalt-600 underline">Энэ гэрээг хуульчийн эрхээр нээх →</Link>}
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-3xl space-y-6 px-4 py-10">
      <h1 className="font-serif text-3xl">Гэрээ шалгах</h1>
      <div className="flex flex-wrap gap-3" role="group" aria-label="Жишээ гэрээ сонгох">
        {(["rental", "labor"] as const).map((key) => (
          <button key={key} onClick={() => setType(key)} aria-pressed={type === key}
            className={`rounded-xl border-2 px-4 py-3 font-semibold ${type === key ? "border-cobalt-500 bg-cobalt-50" : "border-gray-200"}`}>{demoContracts[key].title}</button>
        ))}
      </div>
      <pre className="max-h-72 overflow-auto whitespace-pre-wrap rounded-xl border bg-white p-5 font-sans text-sm">{demoContracts[type].text}</pre>
      <button onClick={() => { const r = submitDemoContract(type); setReports(citizenReports()); setOpenId(r.id); window.scrollTo(0, 0); }}
        className="rounded-lg bg-cobalt-500 px-6 py-3 font-semibold text-white hover:bg-blue-600">AI тайлан гаргах</button>
      <p className="text-sm text-gray-600">Демо тайланг урьдчилан бэлтгэсэн. AI руу юу ч илгээхгүй.</p>
      <h2 className="text-xl font-semibold">Миний гэрээнүүд</h2>
      <ul className="space-y-3">
        {reports.map((r) => (
          <li key={r.id}>
            <button onClick={() => { setReports(citizenReports()); setOpenId(r.id); window.scrollTo(0, 0); }} className="flex w-full flex-wrap justify-between gap-2 rounded-xl border bg-white p-4 text-left">
              <span className="font-medium">{demoContracts[r.type].title}</span>
              <span className="text-sm text-gray-600">{STATUS[r.status]}</span>
            </button>
          </li>
        ))}
      </ul>
    </main>
  );
}
