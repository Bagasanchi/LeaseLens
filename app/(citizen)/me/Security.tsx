"use client";
// Password and two-step verification (authenticator app) for /me.
import { useEffect, useState } from "react";
import type { Session, SupabaseClient } from "@supabase/supabase-js";
import { useText } from "@/components/Preferences";
import { authMessage, MIN_PASSWORD } from "@/lib/auth-errors";

const field = "mt-1 block w-full rounded-lg border p-2";
const primary = "rounded-lg bg-cobalt-500 px-4 py-2 font-medium text-white disabled:opacity-50";
const codeInput = "mt-1 block w-40 rounded-lg border p-2 text-center font-mono text-lg tracking-widest";
const cleanCode = (value: string) => value.replace(/\D/g, "").slice(0, 6);

/** Asked after signing in when the account has two-step verification turned on. */
export function TwoStepPrompt({ client, onSignOut }: { client: SupabaseClient; onSignOut: () => void }) {
  const t = useText();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function verify(event: React.FormEvent) {
    event.preventDefault();
    if (busy || code.length !== 6) return;
    setBusy(true);
    setMessage("");
    try {
      const { data, error } = await client.auth.mfa.listFactors();
      const factor = data?.totp?.[0];
      if (error || !factor) throw error ?? new Error(t("Баталгаажуулах апп олдсонгүй.", "No authenticator app is set up."));
      // On success the session is upgraded, and /me shows the account.
      const result = await client.auth.mfa.challengeAndVerify({ factorId: factor.id, code });
      if (result.error) { setMessage(authMessage(result.error, t)); setCode(""); }
    } catch (err) {
      setMessage(err instanceof Error ? err.message : authMessage(null, t));
    } finally {
      setBusy(false);
    }
  }

  return <section className="space-y-4 rounded-xl border bg-white p-5">
    <h1 className="text-xl font-semibold">{t("Хоёр шаттай баталгаажуулалт", "Two-step verification")}</h1>
    <p>{t("Баталгаажуулах апп (Google Authenticator гэх мэт) дээрх 6 оронтой кодыг оруулна уу.", "Enter the 6-digit code from your authenticator app (such as Google Authenticator).")}</p>
    <form className="space-y-3" onSubmit={verify}>
      <label className="block">{t("Код", "Code")}
        <input inputMode="numeric" autoComplete="one-time-code" autoFocus required value={code} disabled={busy}
          onChange={e => setCode(cleanCode(e.target.value))} className={codeInput} />
      </label>
      <button disabled={busy || code.length !== 6} className={primary}>{busy ? t("Шалгаж байна…", "Checking…") : t("Баталгаажуулах", "Verify")}</button>
    </form>
    <p role="status" aria-live="polite">{message}</p>
    <p className="text-sm text-gray-600">{t("Утсаа алдсан бол админтай холбогдоно уу.", "Lost your phone? Contact an administrator.")}</p>
    <button type="button" className="text-sm underline" onClick={onSignOut}>{t("Гарах", "Sign out")}</button>
  </section>;
}

function PasswordFields({ client, onSaved, submitLabel }: { client: SupabaseClient; onSaved: () => void; submitLabel: string }) {
  const t = useText();
  const [password, setPassword] = useState("");
  const [repeat, setRepeat] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    if (password.length < MIN_PASSWORD) return setMessage(t(`Нууц үг дор хаяж ${MIN_PASSWORD} тэмдэгт байна.`, `Use at least ${MIN_PASSWORD} characters.`));
    if (password !== repeat) return setMessage(t("Хоёр нууц үг таарахгүй байна.", "The two passwords don't match."));
    setBusy(true);
    setMessage("");
    try {
      const { error } = await client.auth.updateUser({ password });
      if (error) setMessage(authMessage(error, t));
      else { setPassword(""); setRepeat(""); setMessage(t("Нууц үгийг хадгаллаа.", "Password saved.")); onSaved(); }
    } catch {
      setMessage(t("Холбогдож чадсангүй. Дахин оролдоно уу.", "Could not connect. Try again."));
    } finally {
      setBusy(false);
    }
  }

  return <form className="space-y-3" onSubmit={save}>
    <label className="block">{t("Шинэ нууц үг", "New password")}
      <input required type="password" autoComplete="new-password" minLength={MIN_PASSWORD} value={password} disabled={busy} onChange={e => setPassword(e.target.value)} className={field} />
    </label>
    <label className="block">{t("Нууц үгээ давтана уу", "Repeat the password")}
      <input required type="password" autoComplete="new-password" value={repeat} disabled={busy} onChange={e => setRepeat(e.target.value)} className={field} />
    </label>
    <button disabled={busy} className={primary}>{busy ? t("Хадгалж байна…", "Saving…") : submitLabel}</button>
    <p role="status" aria-live="polite">{message}</p>
  </form>;
}

/** Shown after opening a password reset link. */
export function NewPassword({ client, onDone }: { client: SupabaseClient; onDone: () => void }) {
  const t = useText();
  return <section className="space-y-4 rounded-xl border bg-white p-5">
    <h1 className="text-xl font-semibold">{t("Шинэ нууц үг тохируулах", "Set a new password")}</h1>
    <PasswordFields client={client} onSaved={onDone} submitLabel={t("Нууц үг хадгалах", "Save password")} />
  </section>;
}

type Enrolment = { factorId: string; qr: string; secret: string };

/** Password and two-step settings on the account page. */
export function SecuritySettings({ client, session }: { client: SupabaseClient; session: Session }) {
  const t = useText();
  const meta = (session.user.app_metadata ?? {}) as { role?: unknown; roles?: unknown };
  const roles = [meta.role, ...(Array.isArray(meta.roles) ? meta.roles : [])];
  const staff = roles.includes("lawyer") || roles.includes("admin");
  const [twoStepOn, setTwoStepOn] = useState<boolean>();
  const [enrolment, setEnrolment] = useState<Enrolment | null>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;
    client.auth.mfa.listFactors().then(({ data }) => { if (active) setTwoStepOn(Boolean(data?.totp?.length)); });
    return () => { active = false; };
  }, [client, session]);

  async function start() {
    if (busy) return;
    setBusy(true);
    setMessage("");
    try {
      // Clear any half-finished setup first; only one app can be added at a time.
      const { data: list } = await client.auth.mfa.listFactors();
      for (const f of list?.all ?? []) {
        if (f.factor_type === "totp" && f.status !== "verified") await client.auth.mfa.unenroll({ factorId: f.id });
      }
      const { data, error } = await client.auth.mfa.enroll({ factorType: "totp", friendlyName: `LeaseLens ${new Date().toISOString().slice(0, 10)}` });
      if (error || !data) throw error;
      setEnrolment({ factorId: data.id, qr: data.totp.qr_code, secret: data.totp.secret });
    } catch (err) {
      setMessage(authMessage(err as { code?: string; message?: string }, t));
    } finally {
      setBusy(false);
    }
  }

  async function confirm(event: React.FormEvent) {
    event.preventDefault();
    if (busy || !enrolment || code.length !== 6) return;
    setBusy(true);
    setMessage("");
    try {
      const { error } = await client.auth.mfa.challengeAndVerify({ factorId: enrolment.factorId, code });
      if (error) { setMessage(authMessage(error, t)); setCode(""); return; }
      setEnrolment(null);
      setCode("");
      setTwoStepOn(true);
      setMessage(t("Хоёр шаттай баталгаажуулалт асаалттай боллоо. Цаашид нэвтрэх бүрт код асууна.", "Two-step verification is on. You'll be asked for a code each time you sign in."));
    } finally {
      setBusy(false);
    }
  }

  return <div className="space-y-5 rounded-xl border bg-white p-5">
    <h2 className="text-lg font-semibold">{t("Аюулгүй байдал", "Security")}</h2>
    <div className="space-y-2">
      <h3 className="font-medium">{t("Нууц үг", "Password")}</h3>
      <p className="text-sm text-gray-600">{t("Имэйлийн холбоосоор бүртгүүлсэн бол энд нууц үг тохируулж, цаашид нууц үгээр нэвтэрч болно.", "If you joined with an email link, set a password here to sign in with it from now on.")}</p>
      <PasswordFields client={client} onSaved={() => {}} submitLabel={t("Нууц үг хадгалах", "Save password")} />
    </div>
    <div className="space-y-3">
      <h3 className="font-medium">{t("Хоёр шаттай баталгаажуулалт", "Two-step verification")}</h3>
      {staff && !twoStepOn && <p className="rounded-lg bg-yellow-50 p-3 text-sm text-yellow-900">{t("Хуульч болон админ хуудсыг ашиглахын тулд үүнийг заавал асаана.", "Lawyers and admins must turn this on to use their pages.")}</p>}
      {twoStepOn === undefined ? <p className="text-sm text-gray-600">{t("Ачаалж байна…", "Loading…")}</p>
        : twoStepOn ? <p>{t("Асаалттай. Нэвтрэх бүрт баталгаажуулах аппын код асууна.", "On. Each sign-in asks for a code from your authenticator app.")}</p>
        : enrolment ? <form className="space-y-3" onSubmit={confirm}>
            <p>{t("1. Утсандаа баталгаажуулах апп (Google Authenticator, Microsoft Authenticator гэх мэт) суулгаад энэ QR кодыг уншуулна уу.", "1. Install an authenticator app (Google Authenticator, Microsoft Authenticator or similar) and scan this QR code.")}</p>
            {/* Supabase returns the QR code as an SVG data URL. */}
            <img src={enrolment.qr} alt={t("Баталгаажуулах аппад уншуулах QR код", "QR code to scan with your authenticator app")} width={180} height={180} className="rounded-lg border bg-white p-2" />
            <p className="text-sm text-gray-600">{t("QR уншихгүй бол энэ түлхүүрийг гараар оруулна уу:", "Can't scan? Enter this key by hand:")} <code className="break-all">{enrolment.secret}</code></p>
            <label className="block">{t("2. Апп дээр гарсан 6 оронтой код", "2. The 6-digit code your app shows")}
              <input inputMode="numeric" autoComplete="one-time-code" required value={code} disabled={busy}
                onChange={e => setCode(cleanCode(e.target.value))} className={codeInput} />
            </label>
            <button disabled={busy || code.length !== 6} className={primary}>{busy ? t("Шалгаж байна…", "Checking…") : t("Асаах", "Turn on")}</button>
          </form>
        : <button type="button" disabled={busy} onClick={() => void start()} className={primary}>{t("Тохируулах", "Set up")}</button>}
      <p role="status" aria-live="polite">{message}</p>
    </div>
  </div>;
}
