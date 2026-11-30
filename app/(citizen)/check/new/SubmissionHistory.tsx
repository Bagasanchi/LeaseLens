"use client";

import { useEffect, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";

type Submission = { id: string; created_at: string; contract_type: string; file_count: number };

type Attachment = { name: string; type: string; data: string };

function SavedFiles({ client, id, userId }: { client: SupabaseClient; id: string; userId: string }) {
  const [files, setFiles] = useState<Attachment[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  async function open() {
    setLoading(true);
    setError("");
    const result = await client.from("contract_submissions").select("files").eq("user_id", userId).eq("id", id).single();
    if (result.error) setError("Файлуудыг ачаалж чадсангүй.");
    else setFiles(result.data.files);
    setLoading(false);
  }
  if (files.length) return <ul>{files.map((file, index) => (
    <li key={index}><a download={file.name} href={`data:${file.type};base64,${file.data}`} className="underline">{file.name}</a></li>
  ))}</ul>;
  return <div><button disabled={loading} onClick={() => void open()} className="underline">
    {loading ? "Ачаалж байна…" : "Файл харах"}
  </button>{error && <p role="alert">{error}</p>}</div>;
}

export default function SubmissionHistory({ client, userId }: { client: SupabaseClient; userId: string }) {
  const [rows, setRows] = useState<Submission[]>([]);
  const [page, setPage] = useState(0);
  const [revision, setRevision] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const size = 10;
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    async function load() {
      const result = await client.from("contract_submissions")
        .select("id,created_at,contract_type,file_count").eq("user_id", userId)
        .order("created_at", { ascending: false }).order("id").range(page * size, (page + 1) * size);
      if (!active) return;
      if (result.error) setError("Жагсаалтыг ачаалж чадсангүй.");
      setRows(result.data ?? []);
      setLoading(false);
    }
    void load();
    return () => { active = false; };
  }, [client, userId, page, revision]);

  async function remove(id: string) {
    if (!confirm("Энэ гэрээ болон хавсаргасан бүх файлыг устгах уу?")) return;
    const result = await client.from("contract_submissions").delete().eq("user_id", userId).eq("id", id);
    if (result.error) { setError("Гэрээг устгаж чадсангүй."); return; }
    if (rows.length === 1 && page > 0) setPage(page - 1);
    setRevision(n => n + 1);
  }

  return (
    <section className="mt-8 space-y-3 rounded-xl border bg-white p-6">
      <h2 className="text-xl font-semibold">Миний хадгалсан гэрээнүүд</h2>
      {loading && <p>Ачаалж байна…</p>}
      {error && <p role="alert">{error} <button onClick={() => setRevision(n => n + 1)} className="underline">Дахин оролдох</button></p>}
      {!loading && !error && rows.length === 0 && <p>Хадгалсан гэрээ алга.</p>}
      {!loading && rows.slice(0, size).map(row => (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t py-3" key={row.id}>
          <div>
            <p>{row.contract_type === "labor" ? "Хөдөлмөрийн гэрээ" : "Түрээсийн гэрээ"} · {row.file_count} файл</p>
            <p className="text-sm text-gray-600">{new Date(row.created_at).toLocaleString("mn-MN")} · {row.id}</p>
            <SavedFiles client={client} id={row.id} userId={userId} />
          </div>
          <button className="text-red-700 underline" onClick={() => void remove(row.id)}>Устгах</button>
        </div>
      ))}
      {page > 0 && <button disabled={loading} onClick={() => setPage(page - 1)} className="mr-4 underline">Өмнөх</button>}
      {rows.length > size && <button disabled={loading} onClick={() => setPage(page + 1)} className="underline">Дараах</button>}
    </section>
  );
}
