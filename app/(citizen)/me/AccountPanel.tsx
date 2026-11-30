"use client";

import { useEffect, useState } from "react";
import { createClient, type Session, type SupabaseClient } from "@supabase/supabase-js";

type Props = { url: string; publishableKey: string; intake: boolean };

export default function AccountPanel({ url, publishableKey, intake }: Props) {
  const [client] = useState(() => createClient(url, publishableKey));
  const [session, setSession] = useState<Session | null>();
  const [notice, setNotice] = useState("");
  useEffect(() => {
    const { data } = client.auth.onAuthStateChange((event, current) => {
      setSession(current);
      if (event === "SIGNED_IN") setNotice("");
    });
    return () => data.subscription.unsubscribe();
  }, [client]);

  if (session === undefined) return <p role="status">Бүртгэл ачаалж байна…</p>;
  if (!session) return <section className="space-y-4">
    <p role="status">{notice || "Миний сан болон бүртгэлээ удирдахын тулд имэйлээр нэвтэрнэ үү."}</p>
    <a href="/checker/index.html#library" className="text-cobalt-600 underline">Имэйлээр бүртгүүлэх / нэвтрэх</a>
  </section>;
  return <Profile key={session.user.id} client={client} session={session} intake={intake} onExit={setNotice} />;
}

function Profile({ client, session, intake, onExit }: {
  client: SupabaseClient; session: Session; intake: boolean; onExit: (message: string) => void;
}) {
  const user = session.user;
  const email = user.email || "";
  const [name, setName] = useState<string>(typeof user.user_metadata.display_name === "string" ? user.user_metadata.display_name : "");
  const [editingDeletion, setEditingDeletion] = useState(false);
  const [confirmation, setConfirmation] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [deleted, setDeleted] = useState(false);
  const requested = Boolean(user.user_metadata.lease_deletion_requested_at);
  const [canRequest, setCanRequest] = useState(false);

  async function setRequest(pending: boolean) {
    await currentSession();
    const { error } = await client.auth.updateUser({
      data: { lease_deletion_requested_at: pending ? new Date().toISOString() : null },
    });
    if (error) throw new Error("Устгах хүсэлтийг шинэчилж чадсангүй. Дахин оролдоно уу.");
    setConfirmation("");
    setEditingDeletion(false);
    setCanRequest(false);
    setMessage(pending ? "Устгах хүсэлт бүртгэгдлээ. Админ хүсэлтийг шийдвэрлэх хүртэл бүртгэл идэвхтэй байна." : "Устгах хүсэлтээ цуцаллаа.");
  }

  async function run(action: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setMessage("");
    try { await action(); }
    catch (err) { setMessage(err instanceof Error ? err.message : "Хүсэлт амжилтгүй боллоо."); }
    finally { setBusy(false); }
  }

  async function currentSession() {
    const { data } = await client.auth.getSession();
    if (data.session?.user.id !== user.id) throw new Error("Бүртгэл өөрчлөгдсөн байна. Хуудсаа дахин нээнэ үү.");
    return data.session;
  }

  async function saveName() {
    await currentSession();
    const { error } = await client.auth.updateUser({ data: { display_name: name.trim() } });
    if (error) throw new Error("Нэр хадгалж чадсангүй. Дахин оролдоно уу.");
    setName(name.trim());
    setMessage("Нэрийг хадгаллаа.");
  }

  async function signOut() {
    await currentSession();
    const { error } = await client.auth.signOut({ scope: "local" });
    if (error) throw new Error("Гарахад алдаа гарлаа. Дахин оролдоно уу.");
    onExit("Та бүртгэлээсээ гарлаа.");
  }

  async function remove() {
    const current = await currentSession();
    const response = await fetch("/api/account", {
      method: "DELETE",
      headers: { Authorization: `Bearer ${current.access_token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ confirmEmail: confirmation }),
    });
    const result = await response.json();
    if (!response.ok || result.deleted !== true) {
      setCanRequest(response.status === 503);
      throw new Error(result.error || "Бүртгэл устгаж чадсангүй.");
    }
    setDeleted(true);
    onExit("Таны бүртгэлийг устгалаа.");
    const latest = await client.auth.getSession();
    if (latest.data.session?.user.id === user.id) await client.auth.signOut({ scope: "local" });
  }

  if (deleted) return <p role="status">Таны бүртгэлийг устгалаа.</p>;
  return <section className="space-y-6">
    <div className="space-y-3 rounded-xl border bg-white p-5">
      <h2 className="text-lg font-semibold">Бүртгэлийн мэдээлэл</h2>
      <p>{email}</p>
      <p className="text-sm text-gray-600">Бүртгүүлсэн өдөр · {new Date(user.created_at).toLocaleDateString("mn-MN")}</p>
      <form className="space-y-2" onSubmit={event => { event.preventDefault(); void run(saveName); }}>
        <label className="block">Харагдах нэр
          <input value={name} maxLength={80} disabled={busy} onChange={event => setName(event.target.value)}
            className="mt-1 block w-full rounded-lg border p-2" autoComplete="nickname" />
        </label>
        <button disabled={busy} className="text-cobalt-600 underline">Нэр хадгалах</button>
      </form>
    </div>
    <nav className="flex flex-wrap gap-4" aria-label="Бүртгэл">
      <a className="text-cobalt-600 underline" href="/checker/index.html#library">Миний сан ба худалдан авалт</a>
      {intake && <a className="text-cobalt-600 underline" href="/check/new">Хадгалсан гэрээнүүд</a>}
      <button disabled={busy} className="underline" onClick={() => void run(signOut)}>Гарах</button>
    </nav>
    <div className="space-y-3 rounded-xl border p-5">
      <h2 className="text-lg font-semibold">Бүртгэл устгах</h2>
      <p>Таны бүртгэл, хадгалсан харьцуулалт, оруулсан гэрээ болон худалдан авалтын түүх бүрмөсөн устна.</p>
      {requested && <div className="space-y-2">
        <p role="status">Устгах хүсэлт бүртгэгдсэн. Админ шийдвэрлэхийг хүлээж байна.</p>
        <button disabled={busy} className="underline" onClick={() => void run(() => setRequest(false))}>Устгах хүсэлтийг цуцлах</button>
      </div>}
      {editingDeletion ? <form className="space-y-3" onSubmit={event => { event.preventDefault(); void run(remove); }}>
        <label className="block">Баталгаажуулахын тулд бүртгэлтэй имэйлээ бичнэ үү.
          <input type="email" required disabled={busy} autoComplete="off" value={confirmation}
            onChange={event => setConfirmation(event.target.value)} className="mt-1 block w-full rounded-lg border p-2" />
        </label>
        <button disabled={busy || !email || confirmation.trim().toLowerCase() !== email.toLowerCase()}
          className="mr-4 rounded-lg bg-red-700 px-4 py-2 text-white disabled:opacity-50">Бүрмөсөн устгах</button>
        <button type="button" disabled={busy} className="underline" onClick={() => { setConfirmation(""); setEditingDeletion(false); setCanRequest(false); }}>Болих</button>
        {canRequest && !requested && <div className="space-y-2">
          <p>Та хүсэлтээ бүртгэлдээ хадгалуулж, админаар шийдвэрлүүлэх боломжтой.</p>
          <button type="button" disabled={busy || !email || confirmation.trim().toLowerCase() !== email.toLowerCase()}
            className="underline" onClick={() => void run(() => setRequest(true))}>Устгах хүсэлт бүртгүүлэх</button>
        </div>}
      </form> : <button disabled={busy} className="text-red-700 underline" onClick={() => setEditingDeletion(true)}>Бүртгэл устгах…</button>}
    </div>
    <p role="status" aria-live="polite">{busy ? "Хүсэлтийг боловсруулж байна…" : message}</p>
  </section>;
}
