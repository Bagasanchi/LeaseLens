"use client";
import {useEffect,useState} from "react";
import type {SupabaseClient} from "@supabase/supabase-js";
import {useText} from "@/components/Preferences";
import {reportTopics,type ReviewFinding} from "@/lib/report-topics";

type Finding = ReviewFinding & {
  position:number;
  source:"ai"|"lawyer";
  review_state:"pending"|"approved"|"edited"|"rejected";
  law_reference:string;
  lawyer_note:string;
  ai_original:{risk:ReviewFinding["risk"];explanation:string;suggestion:string}|null;
};
type Row = {
  id:string;contract_type:string;created_at:string;summary:string;
  review_status:"queued"|"in_review"|"approved"|null;
  approved_at:string|null;lawyer_note:string;reviewer_name:string|null;reviewer_license:string|null;
  lease_ai_findings:Finding[];
};

const COLUMNS = "id,contract_type,created_at,summary,review_status,approved_at,lawyer_note,reviewer_name,reviewer_license,"+
  "lease_ai_findings(position,topic,risk,quote,explanation,suggestion,source,review_state,law_reference,lawyer_note,ai_original)";

export default function SavedReviews({client,userId}:{client:SupabaseClient;userId:string}){
  const t=useText();
  const [rows,setRows]=useState<Row[]>([]);
  const [failed,setFailed]=useState(false);
  const [page,setPage]=useState(0);
  useEffect(()=>{
    let active=true;
    setFailed(false);
    client.from("lease_ai_reports").select(COLUMNS)
      .eq("owner_id",userId).order("created_at",{ascending:false}).order("id").range(page*10,page*10+10)
      .then(({data,error})=>{if(active){setRows((data as unknown as Row[])??[]);setFailed(Boolean(error));}});
    return ()=>{active=false;};
  },[client,userId,page]);
  const riskLabel=(risk:string)=>risk==="high"?t("Өндөр","High"):risk==="mid"?t("Дунд","Medium"):t("Бага","Low");
  return <section className="space-y-3 rounded-xl border p-5">
    <h2 className="text-lg font-semibold">{t("Хадгалсан тайлан","Saved reviews")}</h2>
    {failed && <p role="alert">{t("Тайланг уншихад алдаа гарлаа.","Could not load reviews.")}</p>}
    {rows.slice(0,10).map(row=>{
      const approved=row.review_status==="approved";
      // Before approval, show the AI's own wording even if a lawyer has started editing.
      const findings=row.lease_ai_findings.slice().sort((a,b)=>a.position-b.position)
        .map(f=>approved||!f.ai_original?f:{...f,...f.ai_original});
      return <details key={row.id}><summary>{row.contract_type==="labor"?t("Хөдөлмөрийн гэрээ","Employment contract"):t("Түрээсийн гэрээ","Rental agreement")} · {new Date(row.created_at).toLocaleDateString()}
        {approved ? <> · <strong>{t("Хуульч баталсан","Lawyer approved")}</strong></>
          : row.review_status ? <> · {t("Хуульчийн хяналт хүлээгдэж байна","Awaiting lawyer review")}</> : null}</summary>
      {approved
        ? <p>{t("Хянасан хуульч","Reviewed by")}: <strong>{row.reviewer_name}</strong> ({t("үнэмлэх","licence")} {row.reviewer_license}) · {row.approved_at && new Date(row.approved_at).toLocaleDateString()}</p>
        : row.review_status && <p>{t("Энэ бол AI-ийн урьдчилсан тайлан. Хуульч хянаж баталсны дараа энд шинэчлэгдэнэ.","This is the AI's preliminary report. It will be updated here once a lawyer has reviewed and approved it.")}</p>}
      {approved && row.lawyer_note && <p><strong>{t("Хуульчийн дүгнэлт","Lawyer's conclusion")}:</strong> {row.lawyer_note}</p>}
      <p>{row.summary}</p>
      {findings.map(f=><article key={f.position} className="my-3 border-l pl-3">
        <strong>{t(reportTopics[f.topic][0],reportTopics[f.topic][1])} · {riskLabel(f.risk)}</strong>
        {approved && f.source==="lawyer" && <span> · {t("Хуульч нэмсэн","Added by the lawyer")}</span>}
        {approved && f.review_state==="edited" && <span> · {t("Хуульч зассан","Edited by the lawyer")}</span>}
        <blockquote>{f.quote}</blockquote><p>{f.explanation}</p><p>{f.suggestion}</p>
        {approved && f.law_reference && <p>{t("Хуулийн иш","Law reference")}: {f.law_reference}</p>}
        {approved && f.lawyer_note && <p>{t("Хуульчийн тэмдэглэл","Lawyer's note")}: {f.lawyer_note}</p>}
      </article>)}</details>;
    })}
    {page>0 && <button onClick={()=>setPage(page-1)}>{t("Өмнөх","Previous")}</button>}
    {rows.length>10 && <button onClick={()=>setPage(page+1)}>{t("Дараах","Next")}</button>}
  </section>;
}
