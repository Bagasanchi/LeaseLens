"use client";

import React, { useEffect, useRef, useState } from "react";
import { createClient, type Session, type SupabaseClient } from "@supabase/supabase-js";
import SubmissionHistory from "./SubmissionHistory";

type CheckStep = "type" | "upload" | "consent";

export default function IntakeForm({ url, publishableKey, limitMiB }: { url: string; publishableKey: string; limitMiB: number }) {
  const [client] = useState(() => createClient(url, publishableKey));
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  useEffect(() => {
    const { data } = client.auth.onAuthStateChange((_event, current) => setSession(current));
    return () => data.subscription.unsubscribe();
  }, [client]);
  if (!session) return (
    <main className="mx-auto max-w-xl space-y-4 px-4 py-10">
      <h1 className="text-2xl font-semibold">Өөрийн гэрээг хадгалах</h1>
      {session === undefined ? <p>Бүртгэл шалгаж байна…</p> : <>
        <p>Имэйлээр нэвтрээд энэ цонхонд буцаж ирнэ үү.</p>
        <a href="/login" target="_blank" rel="noopener" className="text-cobalt-600 underline">Имэйлээр нэвтрэх</a>
      </>}
    </main>
  );
  return <SignedInForm key={session.user.id} client={client} session={session} limitMiB={limitMiB} />;
}

function SignedInForm({ client, session, limitMiB }: { client: SupabaseClient; session: Session; limitMiB: number }) {
  const requestId = useRef("");
  const busy = useRef(false);
  const [receipt, setReceipt] = useState("");
  const [step, setStep] = useState<CheckStep>("type");
  const [type, setType] = useState<"rental" | "labor">("rental");
  const [files, setFiles] = useState<File[]>([]);
  const [question, setQuestion] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [consent, setConsent] = useState(false);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newFiles = Array.from(e.target.files || []);
    if (newFiles.length + files.length > 20) {
      setError("Хамгийн ихдээ 20 файл оруулах боломжтой");
      return;
    }
    const totalSize = [...files, ...newFiles].reduce((sum, f) => sum + f.size, 0);
    if (totalSize > limitMiB * 1024 * 1024) {
      setError(`Файлын нийт хэмжээ ${limitMiB} MiB-ээс их байна.`);
      return;
    }
    setFiles([...files, ...newFiles]);
    setError("");
  };

  const removeFile = (index: number) => {
    setFiles(files.filter((_, i) => i !== index));
  };

  const reorderFiles = (fromIndex: number, toIndex: number) => {
    const newFiles = [...files];
    const [removed] = newFiles.splice(fromIndex, 1);
    newFiles.splice(toIndex, 0, removed);
    setFiles(newFiles);
  };

  const handleTypeSubmit = () => {
    setStep("upload");
    setError("");
  };

  const handleUploadSubmit = () => {
    if (!files.length) {
      setError("Хамгийн багадаа 1 файл сонгоно уу.");
      return;
    }
    requestId.current = crypto.randomUUID();
    setConsent(false);
    setError("");
    setStep("consent");
  };

  const handleConsentSubmit = async () => {
    if (!consent || busy.current) return;
    busy.current = true;
    setLoading(true);
    setError("");
    try {
      const { data } = await client.auth.getSession();
      if (!data.session || data.session.user.id !== session.user.id) throw new Error("Дахин нэвтэрнэ үү.");
      const form = new FormData();
      form.set("id", requestId.current);
      form.set("type", type);
      form.set("question", question);
      form.set("consent", "private-storage-v1");
      files.forEach(file => form.append("files", file));
      const res = await fetch("/api/checks", {
        method: "POST", headers: { Authorization: `Bearer ${data.session.access_token}` }, body: form,
      });
      const result = await res.json();
      if (!res.ok) throw new Error(result.error || "Гэрээг хадгалж чадсангүй.");
      setReceipt(result.id);
      setFiles([]);
      setQuestion("");
      setConsent(false);
      setStep("type");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Гэрээг хадгалж чадсангүй.");
    } finally {
      setLoading(false);
      busy.current = false;
    }
  };

  const renderStepIndicator = () => (
    <div className="flex items-center justify-center mb-8">
      {["Төрөл", "Файл", "Зөвшөөрөл"].map((label, i) => (
        <React.Fragment key={label}>
          <div
            className={`flex items-center gap-2 ${
              (step === "type" && i === 0) ||
              (step === "upload" && i === 1) ||
              (step === "consent" && i === 2)
                ? "text-cobalt-500"
                : "text-gray-400"
            }`}
          >
            <div
              className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold ${
                (step === "type" && i === 0) ||
                (step === "upload" && i === 1) ||
                (step === "consent" && i === 2)
                  ? "bg-cobalt-500 text-white"
                  : "bg-gray-200"
              }`}
            >
              {i + 1}
            </div>
            <span className="hidden sm:block font-medium">{label}</span>
          </div>
          {i < 2 && (
            <div
              className={`w-16 h-0.5 mx-2 ${
                (step === "upload" && i === 0) || (step === "consent" && i <= 1)
                  ? "bg-cobalt-500"
                  : "bg-gray-200"
              }`}
            />
          )}
        </React.Fragment>
      ))}
    </div>
  );

  return (
    <main className="min-h-screen bg-gray-50 py-8 px-4">
      <header className="max-w-2xl mx-auto mb-6 flex items-center justify-between">
        <a href="/" className="flex items-center gap-3">
          <div className="w-8 h-10 bg-cobalt-500 clip-polygon" />
          <span className="text-2xl font-bold tracking-tight text-gray-900">Гэрээ шалгагч</span>
        </a>
      </header>

      <div className="max-w-2xl mx-auto">
        <p className="mb-4">Нэвтэрсэн бүртгэл: {session.user.email}</p>
        {receipt && <p role="status" className="mb-4 rounded-lg bg-green-50 p-3">Гэрээ таны бүртгэлд хадгалагдлаа. Дугаар: {receipt}</p>}
        {renderStepIndicator()}

        <div className="bg-white rounded-xl border border-gray-200 p-6">
          {error && <div className="mb-4 p-3 bg-red-50 text-red-600 text-sm rounded-lg">{error}</div>}

          {step === "type" && (
            <div className="space-y-6">
              <div>
                <h2 className="font-serif font-medium text-2xl text-gray-900 mb-2">Гэрээний төрөл сонгох</h2>
                <p className="text-gray-600">Шалгах гэрээний төрлийг сонгоно уу</p>
              </div>
              <div className="grid gap-4">
                {[
                  { value: "rental", label: "Түрээсийн гэрээ", desc: "Барьцаа, түрээс, засвар, гэрээ цуцлах нөхцөл" },
                  { value: "labor", label: "Хөдөлмөрийн гэрээ", desc: "Цалин, цаг, илүү цаг, ажлын нөхцөл" },
                ].map(({ value, label, desc }) => (
                  <button
                    key={value}
                    onClick={() => setType(value as "rental" | "labor")}
                    className={`p-4 rounded-xl border-2 text-left transition-all ${
                      type === value
                        ? "border-cobalt-500 bg-cobalt-50"
                        : "border-gray-200 hover:border-cobalt-300"
                    }`}
                  >
                    <div className="font-semibold text-gray-900">{label}</div>
                    <div className="text-sm text-gray-500 mt-1">{desc}</div>
                  </button>
                ))}
              </div>
              <button
                onClick={handleTypeSubmit}
                className="w-full bg-cobalt-500 text-white py-3 px-6 rounded-lg font-semibold text-base touch-target hover:bg-blue-600 transition-colors"
              >
                Дараачийн алхам →
              </button>
            </div>
          )}

          {step === "upload" && (
            <div className="space-y-6">
              <div>
                <h2 className="font-serif font-medium text-2xl text-gray-900 mb-2">Гэрээгээ оруулах</h2>
                <p className="text-gray-600">Зураг (JPG/PNG) эсвэл PDF файл хуулж оруулна уу. 20 хүртэл файл, нийт {limitMiB} MiB хүртэл.</p>
              </div>
              <div className="border-2 border-dashed border-gray-300 rounded-xl p-6 text-center">
                <input
                  type="file"
                  id="file-upload"
                  accept="image/jpeg,image/png,application/pdf"
                  multiple
                  onChange={handleFileUpload}
                  className="hidden"
                  disabled={loading}
                />
                <label
                  htmlFor="file-upload"
                  className="cursor-pointer flex flex-col items-center gap-3"
                >
                  <svg className="w-12 h-12 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                  </svg>
                  <span className="text-gray-600">Файл сонгох</span>
                  <span className="text-xs text-gray-400">JPG, PNG, PDF · 20 хүртэл файл · нийт {limitMiB} MiB</span>
                </label>
              </div>

              {files.length > 0 && (
                <div className="space-y-3">
                  <h3 className="font-medium text-gray-900">Оруулсан файлууд (хуудас дараалал):</h3>
                  {files.map((file, index) => (
                    <div
                      key={index}
                      className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg"
                    >
                      <button
                        onClick={() => removeFile(index)}
                        className="text-red-500 hover:text-red-700 p-1"
                        disabled={loading}
                      >
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                        </svg>
                      </button>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-gray-900 truncate">{file.name}</p>
                        <p className="text-xs text-gray-500">{(file.size / 1024).toFixed(1)} KB</p>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => index > 0 && reorderFiles(index, index - 1)}
                          disabled={index === 0 || loading}
                          className="p-1 text-gray-500 hover:text-cobalt-500 disabled:opacity-30"
                        >
                          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 10l7-7m0 0l7 7m-7-7v18" />
                          </svg>
                        </button>
                        <span className="text-sm text-gray-500 w-6 text-center">{index + 1}</span>
                        <button
                          onClick={() => index < files.length - 1 && reorderFiles(index, index + 1)}
                          disabled={index === files.length - 1 || loading}
                          className="p-1 text-gray-500 hover:text-cobalt-500 disabled:opacity-30"
                        >
                          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 14l-7 7m0 0l-7-7m7 7V5" />
                          </svg>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div>
                <label htmlFor="question" className="block font-medium text-gray-700 mb-2">
                  Асуудал бичих (сонголттой)
                </label>
                <textarea
                  id="question"
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  rows={3}
                  placeholder="Жишээ: Барьцааг хэрхэн буцааж авах вэ? Түрээс нэмэгдүүлэх нь зөвшөөрөгддөг үү?"
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-cobalt-500 focus:border-cobalt-500"
                  maxLength={500}
                />
              </div>

              <div className="flex gap-3">
                <button
                  onClick={() => setStep("type")}
                  className="flex-1 border border-gray-300 text-gray-700 py-3 px-6 rounded-lg font-semibold touch-target hover:bg-gray-50"
                >
                  ← Буцах
                </button>
                <button
                  onClick={handleUploadSubmit}
                  disabled={loading}
                  className="flex-1 bg-cobalt-500 text-white py-3 px-6 rounded-lg font-semibold touch-target hover:bg-blue-600 disabled:opacity-50"
                >
                  {loading ? "Илгээж байна..." : "Зөвшөөрөлд шилжүүлэх →"}
                </button>
              </div>
            </div>
          )}

          {step === "consent" && (
            <div className="space-y-6">
              <div>
                <h2 className="font-serif font-medium text-2xl text-gray-900 mb-2">Зөвшөөрөл</h2>
                <p className="text-gray-600">Файлууд, тэдгээрийн дараалал болон таны асуулт энэ бүртгэлд хадгалагдана.</p>
              </div>

              <p>{files.length} файл · {session.user.email}</p>
              <label className="flex items-start gap-3">
                <input type="checkbox" checked={consent} disabled={loading} onChange={e => setConsent(e.target.checked)} />
                Сонгосон файлууд болон асуултыг миний бүртгэлд хадгалахыг зөвшөөрч байна. Би хадгалсан гэрээгээ доорх жагсаалтаас устгаж болно.
              </label>
              <div className="flex gap-4">
                <button disabled={loading} onClick={() => setStep("upload")} className="rounded-lg border px-4 py-2">← Буцах</button>
                <button disabled={loading || !consent} onClick={handleConsentSubmit}
                  className="rounded-lg bg-cobalt-500 px-4 py-2 font-semibold text-white disabled:opacity-50">
                  {loading ? "Хадгалж байна…" : "Зөвшөөрч хадгалах"}
                </button>
              </div>
            </div>
          )}
        </div>
        <SubmissionHistory key={receipt} client={client} userId={session.user.id} />
      </div>
    </main>
  );
}
