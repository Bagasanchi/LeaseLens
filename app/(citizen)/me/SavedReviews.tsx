"use client";
import {useEffect,useState} from "react";
import type {SupabaseClient} from "@supabase/supabase-js";
import {useText} from "@/components/Preferences";
import {reportTopics,type ReviewFinding} from "@/lib/report-topics";

type Row = {id:string;contract_type:string;created_at:string;summary:string;lease_ai_findings:(ReviewFinding & {position:number})[]};
export default function SavedReviews({client,userId}:{client:SupabaseClient;userId:string}){
  const t=useText();
  const [rows,setRows]=useState<Row[]>([]);
  const [failed,setFailed]=useState(false);
  const [page,setPage]=useState(0);
  useEffect(()=>{
    let active=true;
    setFailed(false);
    client.from("lease_ai_reports").select("id,contract_type,created_at,summary,lease_ai_findings(position,topic,risk,quote,explanation,suggestion)")
      .eq("owner_id",userId).order("created_at",{ascending:false}).order("id").range(page*10,page*10+10)
      .then(({data,error})=>{if(active){setRows(data??[]);setFailed(Boolean(error));}});
    return ()=>{active=false;};
  },[client,userId,page]);
  return <section className="space-y-3 rounded-xl border p-5">
    <h2 className="text-lg font-semibold">{t("Хадгалсан AI тайлан","Saved AI reviews")}</h2>
    {failed && <p role="alert">{t("Тайланг уншихад алдаа гарлаа.","Could not load reviews.")}</p>}
    {rows.slice(0,10).map(row=><details key={row.id}><summary>{row.contract_type==="labor"?t("Хөдөлмөрийн гэрээ","Employment contract"):t("Түрээсийн гэрээ","Rental agreement")} · {new Date(row.created_at).toLocaleDateString()}</summary>
      <p>{row.summary}</p>{row.lease_ai_findings.slice().sort((a,b)=>a.position-b.position).map(f=><article key={f.position} className="my-3 border-l pl-3">
      <strong>{t(reportTopics[f.topic][0],reportTopics[f.topic][1])} · {f.risk==="high"?t("Өндөр","High"):f.risk==="mid"?t("Дунд","Medium"):t("Бага","Low")}</strong>
      <blockquote>{f.quote}</blockquote><p>{f.explanation}</p><p>{f.suggestion}</p></article>)}</details>)}
    {page>0 && <button onClick={()=>setPage(page-1)}>{t("Өмнөх","Previous")}</button>}
    {rows.length>10 && <button onClick={()=>setPage(page+1)}>{t("Дараах","Next")}</button>}
  </section>;
}
