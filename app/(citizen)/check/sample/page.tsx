import Link from "next/link";
import { intakeEnabled } from "@/lib/intake";
import { getFindings, getText } from "@/lib/store";
import { getRiskLabel } from "@/lib/risk";

export const dynamic = "force-dynamic";

export default function SamplePage() {
  const id = "chk_delivered_1";
  const findings = getFindings(id).filter(finding => finding.status !== "rejected");
  return (
    <main className="mx-auto max-w-3xl space-y-6 px-4 py-10">
      <Link href="/" className="text-cobalt-600 underline">← Нүүр хуудас</Link>
      <h1 className="font-serif text-3xl">Жишээ түрээсийн гэрээ ба тайлан</h1>
      <p>Энэ жишээг үзэхэд хувийн гэрээ оруулах шаардлагагүй.</p>
      <details className="rounded-xl border p-5">
        <summary className="cursor-pointer font-semibold">Жишээ гэрээг унших</summary>
        <p className="mt-4 whitespace-pre-wrap">{getText(id)?.maskedText}</p>
      </details>
      <h2 className="text-xl font-semibold">Жишээ тайлангийн дүгнэлтүүд</h2>
      {findings.map(finding => (
        <article key={finding.id} className="space-y-3 rounded-xl border bg-white p-5">
          <h3 className="font-semibold">Эрсдэл · {getRiskLabel(finding.risk)}</h3>
          <blockquote className="border-l-2 pl-3">{finding.clauseQuote}</blockquote>
          <p>{finding.explanation}</p>
          <p>{finding.suggestion}</p>
        </article>
      ))}
      {intakeEnabled() && <Link href="/check/new" className="inline-block text-cobalt-600 underline">Өөрийн гэрээг хадгалах →</Link>}
    </main>
  );
}
