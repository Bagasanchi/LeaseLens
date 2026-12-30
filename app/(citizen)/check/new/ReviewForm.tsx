"use client";
import {getBrowserClient} from "@/lib/supabase-browser";
import type {Session} from "@supabase/supabase-js";
import {reportTopics, type ReviewOutput} from "@/lib/report-topics";
import {useText} from "@/components/Preferences";

import { maskPII } from "@/lib/mask";
import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

type CheckStep = "type" | "upload" | "consent";

export default function ReviewForm({url,publicKey}:{url?:string;publicKey?:string}) {
  const [client] = useState(()=>url && publicKey ? getBrowserClient(url,publicKey) : null);
  // undefined while loading; null when signed out. Reviews need a signed-in account.
  const [session,setSession] = useState<Session|null|undefined>(client ? undefined : null);
  useEffect(()=>{
    if(!client) return;
    const {data} = client.auth.onAuthStateChange((_event,current)=>setSession(current));
    return ()=>data.subscription.unsubscribe();
  },[client]);
  // The server saves each review and puts it in the lawyer queue.
  const [saved,setSaved] = useState(false);
  const t=useText();
  const router = useRouter();
  const [step, setStep] = useState<CheckStep>("type");
  const [type, setType] = useState<"rental" | "labor">("rental");
  const [files, setFiles] = useState<File[]>([]);
  const [pageOrder, setPageOrder] = useState<number[]>([]);
  const [question, setQuestion] = useState("");
  // null until edited, so the account's display name fills the field.
  const [typedName, setTypedName] = useState<string|null>(null);
  const savedName = session?.user.user_metadata.display_name;
  const clientName = typedName ?? (typeof savedName === "string" ? savedName : "");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [preview,setPreview] = useState("");
  const [report,setReport] = useState<ReviewOutput|null>(null);

  const consentFlags = {
    ai: false,
    lawyer: false,
    transfer: false,
  };
  const [consent, setConsent] = useState(consentFlags);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newFiles = Array.from(e.target.files || []);
    if(newFiles.some(f=>f.size > 4000000 || !/\.(pdf|docx)$/i.test(f.name))) { setError("PDF / DOCX · 4 MB per file"); return; }
    if (newFiles.length + files.length > 20) {
      setError(t("Хамгийн ихдээ 20 файл оруулах боломжтой","Upload up to 20 files"));
      return;
    }
    const totalSize = [...files, ...newFiles].reduce((sum, f) => sum + f.size, 0);
    if (totalSize > 20 * 1024 * 1024) {
      setError(t("Нийт файл хэмжээ 20MB-ээс их байж болохгүй","The combined size limit is 20 MB"));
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

  const handleUploadSubmit = async () => {
    if (files.length === 0) {
      setError(t("Хамгийн багадаа 1 файл оруулна уу","Select at least one file"));
      return;
    }
    setLoading(true);
    setError("");
    try {
      const token = (await client?.auth.getSession())?.data.session?.access_token;
      if (!token) throw new Error(t("Гэрээ шалгахын тулд эхлээд нэвтэрнэ үү.","Sign in to review a contract."));
      const parts: string[] = [];
      for (const file of files) {
        const res = await fetch("/api/contract-text",{method:"POST",headers:{Authorization:`Bearer ${token}`},body:file});
        const data = await res.json().catch(() => null);
        if (!res.ok || typeof data?.text !== "string") {
          throw new Error(data?.error || t("Файл унших үйлчилгээ түр боломжгүй байна. Дахин оролдоно уу.","File extraction is unavailable. Please try again."));
        }
        parts.push(data.needsMasking ? maskPII(data.text).maskedText : data.text);
      }
      const joined = parts.join("\n\n");
      if(joined.length > 80000) throw new Error("Maximum combined length is 80,000 characters.");
      setPreview(joined);
      setStep("consent");
    } catch (err) {
      setError(err instanceof Error ? err.message : t("Алдаа гарлаа","Something went wrong"));
    } finally {
      setLoading(false);
    }
  };

  const handleConsentSubmit = async () => {
    if (!clientName.trim()) {
      setError(t("Нэрээ бичнэ үү","Enter your name"));
      return;
    }
    if (!consent.ai || !consent.lawyer || !consent.transfer) {
      setError(t("Бүх зөвшөөрлийг чагтлана уу","Confirm all three items"));
      return;
    }
    setLoading(true);
    setError("");
    try {
      const current = (await client?.auth.getSession())?.data.session;
      if (!current) throw new Error(t("Гэрээ шалгахын тулд эхлээд нэвтэрнэ үү.","Sign in to review a contract."));
      const response = await fetch("/api/contract-review",{method:"POST",headers:{"Content-Type":"application/json",Authorization:`Bearer ${current.access_token}`},body:JSON.stringify({type,question,clientName,text:preview,consent:true,language:document.documentElement.lang})});
      const data = await response.json();
      if(!response.ok) throw new Error(data.error);
      setSaved(data.saved === true);
      setReport({summary:data.summary,findings:data.findings});
    } catch(err) {
      setError(err instanceof Error ? err.message : "AI review failed.");
    } finally { setLoading(false); }

  };

  if(report) return <main className="max-w-2xl mx-auto p-6 space-y-5"><h1 className="text-2xl font-bold">{t("AI шинжилгээ","AI review")}</h1><p>{t("Урьдчилсан тайлан: хуульч хараахан хянаагүй.","Preliminary report: not yet reviewed by a lawyer.")}</p><p role="status">{saved ? t("Миний санд хадгаллаа. Хуульч хянаж баталсны дараа хянагдсан хувилбар тэнд гарна.","Saved to My library. Once a lawyer has reviewed and approved it, the reviewed version appears there.") : t("Тайлан хадгалагдсангүй, хуульчид илгээгдсэнгүй. Дахин шалгана уу.","The report could not be saved or sent for lawyer review. Please run the check again.")}</p>
    <p>{report.summary}</p>{report.findings.map((f,i)=><article className="border rounded-xl p-4 space-y-2" key={i}><strong>{({high:t("Өндөр","High"),mid:t("Дунд","Medium"),low:t("Бага","Low")} as Record<string,string>)[f.risk]} эрсдэл</strong><p>{t(reportTopics[f.topic][0],reportTopics[f.topic][1])}</p><blockquote>{f.quote}</blockquote><p>{f.explanation}</p><p>{f.suggestion}</p></article>)}<button onClick={()=>{setReport(null);setFiles([]);setPreview("");setQuestion("");setConsent(consentFlags);setStep("type")}}>{t("Шинэ гэрээ шалгах","Check another contract")}</button></main>;

  const renderStepIndicator = () => (
    <div className="flex items-center justify-center mb-8">
      {[t("Төрөл","Type"), t("Файл","Files"), t("Зөвшөөрөл","Consent")].map((label, i) => (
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
          <span className="text-2xl font-bold tracking-tight text-gray-900">Lease Lens</span>
        </a>
      </header>

      <div className="max-w-2xl mx-auto">
        {renderStepIndicator()}

        <div className="bg-white rounded-xl border border-gray-200 p-6">
          {session === null && <div className="mb-4 p-3 bg-cobalt-50 text-sm rounded-lg">{t("Гэрээ шалгахын тулд нэвтэрнэ үү.","Sign in to review a contract.")} <a href="/me" className="underline">{t("Нэвтрэх","Sign in")}</a></div>}
          {error && <div className="mb-4 p-3 bg-red-50 text-red-600 text-sm rounded-lg">{error}</div>}

          {step === "type" && (
            <div className="space-y-6">
              <div>
                <h2 className="font-serif font-medium text-2xl text-gray-900 mb-2">{t("Гэрээний төрөл сонгох","Choose a contract type")}</h2>
                <p className="text-gray-600">{t("Шалгах гэрээний төрлийг сонгоно уу","Select the type of contract to review")}</p>
              </div>
              <div className="grid gap-4">
                {[
                  { value: "rental", label: t("Түрээсийн гэрээ","Rental agreement"), desc: t("Барьцаа, түрээс, засвар, устгах нөхцөл","Deposit, rent, repairs and termination") },
                  { value: "labor", label: t("Хөдөлмөрийн гэрээ","Employment contract"), desc: t("Цалин, цаг, илүү цог, эрүүл мэнд, устгах","Pay, hours, overtime and termination") },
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
                {t("Дараачийн алхам →","Next →")}
              </button>
            </div>
          )}

          {step === "upload" && (
            <div className="space-y-6">
              <div>
                <h2 className="font-serif font-medium text-2xl text-gray-900 mb-2">{t("Гэрээгээ оруулах","Upload your contract")}</h2>
                <p className="text-gray-600">{t("Зураг (DOCX) эсвэл PDF файл хуулж оруулна уу. 20 хуудас, 20MB хүртэл.","Choose a PDF or Word document.")}</p>
              </div>
              <div className="border-2 border-dashed border-gray-300 rounded-xl p-6 text-center">
                <input
                  type="file"
                  id="file-upload"
                  accept=".pdf,.docx"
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
                  <span className="text-gray-600">{t("Файл сонгох эсвэл эндلүүлнэ үү","Choose files")}</span>
                  <span className="text-xs text-gray-400">{t("DOCX, PDF · 20 файлаас доош · 20MB хүртэл","DOCX or PDF · Up to 20 files · 4 MB each")}</span>
                </label>
              </div>

              {files.length > 0 && (
                <div className="space-y-3">
                  <h3 className="font-medium text-gray-900">{t("Оруулсан файлууд (хуудас дараалал):","Uploaded files in page order")}</h3>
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
                  {t("Асуудал бичих (сонголттой)","Your question (optional)")}
                </label>
                <textarea
                  id="question"
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  rows={3}
                  placeholder={t("Жишээ: Барьцааг хэрхэн буцааж авах вэ? Түрээс нэмэгдүүлэх нь зөвшөөрөгддөг үү?","For example, when can the landlord raise the rent?")}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-cobalt-500 focus:border-cobalt-500"
                  maxLength={500}
                />
              </div>

              <div className="flex gap-3">
                <button
                  onClick={() => setStep("type")}
                  className="flex-1 border border-gray-300 text-gray-700 py-3 px-6 rounded-lg font-semibold touch-target hover:bg-gray-50"
                >
                  {t("← Буцах","← Back")}
                </button>
                <button
                  onClick={handleUploadSubmit}
                  disabled={loading}
                  className="flex-1 bg-cobalt-500 text-white py-3 px-6 rounded-lg font-semibold touch-target hover:bg-blue-600 disabled:opacity-50"
                >
                  {loading ? t("Илгээж байна...","Uploading…") : t("Зөвшөөрөлд шилжүүлэх →","Review consent →")}
                </button>
              </div>
            </div>
          )}

          {step === "consent" && <p>{t("Тайлан таны санд хадгалагдаж, хуульч хянана.","Your report is saved to your library and reviewed by a lawyer.")}</p>}
          {step === "consent" && (
            <div className="space-y-6">
              <div>
                <h2 className="font-serif font-medium text-2xl text-gray-900 mb-2">{t("Зөвшөөрөл","Consent")}</h2>
                <p className="text-gray-600">{t("Доорх 3 нөхцөл бүрийг ойлгож, зөвшөөрнө үү","Read and confirm each item below")}</p>
              </div>

              <label className="block">{t("Таны нэр","Your name")}
                <input className="mt-1 block w-full rounded-lg border p-3" value={clientName} maxLength={80} autoComplete="name" required onChange={e=>setTypedName(e.target.value)} />
                <span className="mt-1 block text-sm text-gray-600">{t("Хуульч таны гэрээг энэ нэрээр олно. AI руу илгээхгүй.","The lawyer uses this name to find your contract. It is not sent to the AI.")}</span>
              </label>
              <label className="block">{t("AI-д илгээх текстийг шалгаж, үлдсэн хувийн мэдээллийг арилгана уу.","Review the text and remove any remaining personal information.")}
                <textarea className="block w-full border p-3" rows={10} value={preview} onChange={e=>setPreview(e.target.value)} />
              </label>
              {[
                {key:"ai",title:t("AI шинжилгээ","AI review"),desc:t("Текст болон асуултаа AI загвараар шинжлүүлэхийг зөвшөөрч байна.","I agree to have AI review this text and my question.")},
                {key:"lawyer",title:t("Урьдчилсан тайлан ба хуульчийн хяналт","Preliminary report and lawyer review"),desc:t("Эхний тайланг хуульч хянаагүй гэдгийг ойлгож байна. Миний нэр, хувийн мэдээллийг нуусан гэрээний текст, асуулт болон тайланг хадгалж, Lease Lens-ийн тусгай зөвшөөрөлтэй хуульч хянахыг зөвшөөрч байна.","I understand the first report has not been reviewed by a lawyer. I agree that my name, the contract text (with personal details hidden), my question and the report are stored and reviewed by a licensed Lease Lens lawyer.")},
                {key:"transfer",title:t("Текст дамжуулах","Send text"),desc:t("Дээрх текст болон асуултыг AI үйлчилгээ рүү илгээхийг зөвшөөрч байна.","I agree to send this text and question to the AI provider.")},
              ].map(({ key, title, desc }) => (
                <label
                  key={key}
                  className={`flex items-start gap-3 p-4 rounded-xl border-2 cursor-pointer transition-all ${
                    consent[key as keyof typeof consent]
                      ? "border-cobalt-500 bg-cobalt-50"
                      : "border-gray-200 hover:border-cobalt-300"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={consent[key as keyof typeof consent]}
                    onChange={() => setConsent({ ...consent, [key]: !consent[key as keyof typeof consent] })}
                    className="w-5 h-5 text-cobalt-500 border-gray-300 rounded focus:ring-cobalt-500 mt-0.5"
                  />
                  <div>
                    <div className="font-semibold text-gray-900">{title}</div>
                    <div className="text-sm text-gray-600 mt-1">{desc}</div>
                  </div>
                </label>
              ))}

              <div className="flex gap-3">
                <button
                  onClick={() => setStep("upload")}
                  className="flex-1 border border-gray-300 text-gray-700 py-3 px-6 rounded-lg font-semibold touch-target hover:bg-gray-50"
                >
                  {t("← Буцах","← Back")}
                </button>
                <button
                  disabled={loading} onClick={handleConsentSubmit}
                  className="flex-1 bg-cobalt-500 text-white py-3 px-6 rounded-lg font-semibold touch-target hover:bg-blue-600"
                >{loading ? t("Шинжилж байна…","Reviewing…") : t("AI тайлан гаргах","Generate AI report")}</button>
              </div>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
