"use client";
import {useText} from "@/components/Preferences";

import SavedReviews from "./SavedReviews";
import SignIn from "./SignIn";
import { NewPassword, SecuritySettings, TwoStepPrompt } from "./Security";
import { useEffect, useState } from "react";
import { createClient, type Session, type SupabaseClient } from "@supabase/supabase-js";

type Props = { url: string; publishableKey: string; intake: boolean };

export default function AccountPanel({ url, publishableKey, intake }: Props) {
  const t=useText();
  const [client] = useState(() => createClient(url, publishableKey));
  const [session, setSession] = useState<Session | null>();
  const [notice, setNotice] = useState("");
  // True after opening a password reset link, until a new password is saved.
  const [recovery, setRecovery] = useState(false);
  // Whether this session still has to enter a two-step verification code.
  const [needsCode, setNeedsCode] = useState<boolean>();
  useEffect(() => {
    // Supabase leaves an expired/invalid link's reason in the URL hash without reporting it.
    const reason = new URLSearchParams(location.hash.slice(1)).get("error_description");
    if (reason) { setNotice(reason); history.replaceState(history.state, "", location.pathname + location.search); }
  }, []);
  useEffect(() => {
    const { data } = client.auth.onAuthStateChange((event, current) => {
      setSession(current);
      if (event === "SIGNED_IN") setNotice("");
      if (event === "PASSWORD_RECOVERY") setRecovery(true);
      if (event === "SIGNED_OUT") setRecovery(false);
    });
    return () => data.subscription.unsubscribe();
  }, [client]);
  useEffect(() => {
    if (!session) { setNeedsCode(undefined); return; }
    let active = true;
    // Run outside the auth callback, which must not await other auth calls.
    setTimeout(() => {
      client.auth.mfa.getAuthenticatorAssuranceLevel().then(({ data }) => {
        // If the check fails, show the account; the server still refuses staff pages without a code.
        if (active) setNeedsCode(Boolean(data && data.nextLevel === "aal2" && data.currentLevel !== "aal2"));
      });
    }, 0);
    return () => { active = false; };
  }, [client, session]);
  const signOut = () => { void client.auth.signOut({ scope: "local" }); };

  if (session === undefined) return <p role="status">{t("Бүртгэл ачаалж байна…","Loading account…")}</p>;
  if (!session) return <SignIn client={client} notice={notice} setNotice={setNotice} />;
  if (needsCode === undefined) return <p role="status">{t("Бүртгэл ачаалж байна…","Loading account…")}</p>;
  if (needsCode) return <TwoStepPrompt client={client} onSignOut={signOut} />;
  if (recovery) return <NewPassword client={client} onDone={() => setRecovery(false)} />;
  return <Profile key={session.user.id} client={client} session={session} intake={intake} onExit={setNotice} />;
}

function Profile({ client, session, intake, onExit }: {
  client: SupabaseClient; session: Session; intake: boolean; onExit: (message: string) => void;
}) {
  const t=useText();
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
    if (error) throw new Error(t("Устгах хүсэлтийг шинэчилж чадсангүй. Дахин оролдоно уу.","Could not update the deletion request."));
    setConfirmation("");
    setEditingDeletion(false);
    setCanRequest(false);
    setMessage(pending ? t("Устгах хүсэлт бүртгэгдлээ. Админ хүсэлтийг шийдвэрлэх хүртэл бүртгэл идэвхтэй байна.","Deletion requested. Your account stays active until an administrator processes it.") : t("Устгах хүсэлтээ цуцаллаа.","Deletion request cancelled."));
  }

  async function run(action: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setMessage("");
    try { await action(); }
    catch (err) { setMessage(err instanceof Error ? err.message : t("Хүсэлт амжилтгүй боллоо.","Request failed.")); }
    finally { setBusy(false); }
  }

  async function currentSession() {
    const { data } = await client.auth.getSession();
    if (data.session?.user.id !== user.id) throw new Error(t("Бүртгэл өөрчлөгдсөн байна. Хуудсаа дахин нээнэ үү.","Account changed. Reload the page."));
    return data.session;
  }

  async function saveName() {
    await currentSession();
    const { error } = await client.auth.updateUser({ data: { display_name: name.trim() } });
    if (error) throw new Error(t("Нэр хадгалж чадсангүй. Дахин оролдоно уу.","Could not save the name. Try again."));
    setName(name.trim());
    setMessage(t("Нэрийг хадгаллаа.","Name saved."));
  }

  async function signOut() {
    await currentSession();
    const { error } = await client.auth.signOut({ scope: "local" });
    if (error) throw new Error(t("Гарахад алдаа гарлаа. Дахин оролдоно уу.","Sign-out failed. Try again."));
    onExit(t("Та бүртгэлээсээ гарлаа.","You have signed out."));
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
      throw new Error(result.error || t("Бүртгэл устгаж чадсангүй.","Could not delete the account."));
    }
    setDeleted(true);
    onExit(t("Таны бүртгэлийг устгалаа.","Your account has been deleted."));
    const latest = await client.auth.getSession();
    if (latest.data.session?.user.id === user.id) await client.auth.signOut({ scope: "local" });
  }

  if (deleted) return <p role="status">{t("Таны бүртгэлийг устгалаа.","Your account has been deleted.")}</p>;
  return <section className="space-y-6">
    <div className="space-y-3 rounded-xl border bg-white p-5">
      <h2 className="text-lg font-semibold">{t("Бүртгэлийн мэдээлэл","Account details")}</h2>
      <p>{email}</p>
      <p className="text-sm text-gray-600">{t("Бүртгүүлсэн өдөр","Joined")} · {new Date(user.created_at).toLocaleDateString("mn-MN")}</p>
      <form className="space-y-2" onSubmit={event => { event.preventDefault(); void run(saveName); }}>
        <label className="block">{t("Харагдах нэр","Display name")}
          <input value={name} maxLength={80} disabled={busy} onChange={event => setName(event.target.value)}
            className="mt-1 block w-full rounded-lg border p-2" autoComplete="nickname" />
        </label>
        <button disabled={busy} className="text-cobalt-600 underline">{t("Нэр хадгалах","Save name")}</button>
      </form>
    </div>
    <SecuritySettings client={client} session={session} />
    <SavedReviews client={client} userId={user.id} />
    <Library client={client} userId={user.id} />
    <nav className="flex flex-wrap gap-4" aria-label={t("Бүртгэл","Account")}>
      
      {intake && <a className="text-cobalt-600 underline" href="/submissions">{t("Хадгалсан гэрээнүүд","Saved contracts")}</a>}
      <button disabled={busy} className="underline" onClick={() => void run(signOut)}>{t("Гарах","Sign out")}</button>
    </nav>
    <div className="space-y-3 rounded-xl border p-5">
      <h2 className="text-lg font-semibold">{t("Бүртгэл устгах","Delete account")}</h2>
      <p>{t("Таны бүртгэл, хадгалсан харьцуулалт, оруулсан гэрээ болон худалдан авалтын түүх бүрмөсөн устна.","Your account, saved comparisons, submitted contracts and purchase history will be permanently deleted.")}</p>
      {requested && <div className="space-y-2">
        <p role="status">{t("Устгах хүсэлт бүртгэгдсэн. Админ шийдвэрлэхийг хүлээж байна.","Deletion requested. Awaiting administrator review.")}</p>
        <button disabled={busy} className="underline" onClick={() => void run(() => setRequest(false))}>{t("Устгах хүсэлтийг цуцлах","Cancel deletion request")}</button>
      </div>}
      {editingDeletion ? <form className="space-y-3" onSubmit={event => { event.preventDefault(); void run(remove); }}>
        <label className="block">{t("Баталгаажуулахын тулд бүртгэлтэй имэйлээ бичнэ үү.","Enter your registered email to confirm.")}
          <input type="email" required disabled={busy} autoComplete="off" value={confirmation}
            onChange={event => setConfirmation(event.target.value)} className="mt-1 block w-full rounded-lg border p-2" />
        </label>
        <button disabled={busy || !email || confirmation.trim().toLowerCase() !== email.toLowerCase()}
          className="mr-4 rounded-lg bg-red-700 px-4 py-2 text-white disabled:opacity-50">{t("Бүрмөсөн устгах","Permanently delete")}</button>
        <button type="button" disabled={busy} className="underline" onClick={() => { setConfirmation(""); setEditingDeletion(false); setCanRequest(false); }}>{t("Болих","Cancel")}</button>
        {canRequest && !requested && <div className="space-y-2">
          <p>{t("Та хүсэлтээ бүртгэлдээ хадгалуулж, админаар шийдвэрлүүлэх боломжтой.","You can submit a deletion request for administrator review.")}</p>
          <button type="button" disabled={busy || !email || confirmation.trim().toLowerCase() !== email.toLowerCase()}
            className="underline" onClick={() => void run(() => setRequest(true))}>{t("Устгах хүсэлт бүртгүүлэх","Request deletion")}</button>
        </div>}
      </form> : <button disabled={busy} className="text-red-700 underline" onClick={() => setEditingDeletion(true)}>{t("Бүртгэл устгах…","Delete account…")}</button>}
    </div>
    <p role="status" aria-live="polite">{busy ? t("Хүсэлтийг боловсруулж байна…","Processing…") : message}</p>
  </section>;
}

function Library({client,userId}:{client:SupabaseClient;userId:string}){
  const t=useText();
  const [comparisons,setComparisons]=useState<{id:string;title:string;promise:string;lease:string;revised:string}[]>([]);
  const [purchases,setPurchases]=useState<{id:string;title:string;amount_mnt:number;file_path:string}[]>([]);
  const [message,setMessage]=useState("");
  const [trials,setTrials]=useState<{id:string;amount:number}[]>([]);
  const prefix="leaselens.trial-purchase.";
  useEffect(()=>{let active=true;
    setTrials(Object.keys(localStorage).filter(k=>k.startsWith(prefix)).map(k=>JSON.parse(localStorage.getItem(k)!)).reverse());
    Promise.all([client.from("geree_haritsuulalt").select("id,title,promise,lease,revised").eq("user_id",userId).order("created_at",{ascending:false}),client.from("hudaldan_avalt").select("id,title,amount_mnt,file_path").eq("user_id",userId).order("purchased_at",{ascending:false})]).then(([c,p])=>{
      if(!active)return;
      if(c.error||p.error)setMessage(c.error?.message||p.error?.message||"");
      setComparisons(c.data||[]);setPurchases(p.data||[]);
    });return ()=>{active=false};
  },[client,userId]);
  return <section className="space-y-4 border rounded-xl p-5"><h2>{t("Миний сан","My library")}</h2>
    {comparisons.map(c=><details key={c.id}><summary>{c.title}</summary><p>{c.promise}</p><p>{c.lease}</p><p>{c.revised}</p><button onClick={async()=>{if(!confirm(t("Харьцуулалтыг устгах уу?","Delete this comparison?")))return;const {error}=await client.from("geree_haritsuulalt").delete().eq("id",c.id).eq("user_id",userId);if(error)setMessage(error.message);else setComparisons(rows=>rows.filter(x=>x.id!==c.id))}}>{t("Устгах","Delete")}</button></details>)}
    <h3>{t("Худалдан авалт","Purchases")}</h3>
    {purchases.map(p=><p key={p.id}>{p.title} · {p.amount_mnt} ₮ <button onClick={async()=>{const {data,error}=await client.storage.from("lease-purchases").download(p.file_path);if(error||!data){setMessage(error?.message||"Download failed");return;}const url=URL.createObjectURL(data);const a=document.createElement("a");a.href=url;a.download=p.file_path.split("/").pop()||"document";a.click();setTimeout(()=>URL.revokeObjectURL(url),10000)}}>{t("Татах","Download")}</button></p>)}
    {trials.map(p=><p key={p.id}>{t("Туршилт","Trial")} · {p.amount} ₮</p>)}
    <button onClick={()=>{const row={id:crypto.randomUUID(),createdAt:new Date().toISOString(),amount:10000,status:"trial"};localStorage.setItem(prefix+row.id,JSON.stringify(row));setTrials(rows=>[row,...rows]);}}>{t("Туршилтын худалдан авалт","Test purchase")} · 10,000 ₮</button><p role="status">{message}</p></section>
}