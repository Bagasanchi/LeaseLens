"use client";
// Signed-out view of /me: email + password, create account, forgot password,
// and the email sign-in link as a backup.
import { useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { useText } from "@/components/Preferences";
import { authMessage, MIN_PASSWORD } from "@/lib/auth-errors";

type Mode = "password" | "signup" | "forgot" | "link";

export default function SignIn({ client, notice, setNotice }: {
  client: SupabaseClient; notice: string; setNotice: (message: string) => void;
}) {
  const t = useText();
  const [mode, setMode] = useState<Mode>("password");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [repeat, setRepeat] = useState("");
  const [busy, setBusy] = useState(false);
  const back = typeof location === "undefined" ? undefined : location.origin + "/me";

  function switchTo(next: Mode) {
    setMode(next);
    setPassword("");
    setRepeat("");
    setNotice("");
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    const address = email.trim();
    if (mode === "signup") {
      if (password.length < MIN_PASSWORD) return setNotice(t(`Нууц үг дор хаяж ${MIN_PASSWORD} тэмдэгт байна.`, `Use at least ${MIN_PASSWORD} characters.`));
      if (password !== repeat) return setNotice(t("Хоёр нууц үг таарахгүй байна.", "The two passwords don't match."));
    }
    setBusy(true);
    setNotice("");
    try {
      if (mode === "password") {
        const { error } = await client.auth.signInWithPassword({ email: address, password });
        if (error) setNotice(authMessage(error, t));
      } else if (mode === "signup") {
        const { data, error } = await client.auth.signUp({ email: address, password, options: { emailRedirectTo: back } });
        if (error) setNotice(authMessage(error, t));
        else if (!data.session) setNotice(t("Баталгаажуулах холбоосыг имэйлээр илгээлээ. Холбоосыг нээгээд нэвтэрнэ үү.", "We sent you a confirmation link. Open it, then sign in."));
      } else if (mode === "forgot") {
        const { error } = await client.auth.resetPasswordForEmail(address, { redirectTo: back });
        // Same message whether or not the account exists, so the form does not reveal who has one.
        setNotice(error ? authMessage(error, t) : t("Энэ имэйлээр бүртгэл байвал нууц үг сэргээх холбоос илгээгдлээ.", "If an account uses this email, a password reset link is on its way."));
      } else {
        const { error } = await client.auth.signInWithOtp({ email: address, options: { emailRedirectTo: back } });
        setNotice(error ? authMessage(error, t) : t("Нэвтрэх холбоосыг имэйлээр илгээлээ.", "Check your email for the sign-in link."));
      }
    } catch {
      setNotice(t("Холбогдож чадсангүй. Дахин оролдоно уу.", "Could not connect. Try again."));
    } finally {
      setBusy(false);
    }
  }

  const titles: Record<Mode, string> = {
    password: t("Нэвтрэх", "Sign in"),
    signup: t("Бүртгүүлэх", "Create an account"),
    forgot: t("Нууц үг сэргээх", "Reset your password"),
    link: t("Имэйлээр холбоос авч нэвтрэх", "Sign in with an email link"),
  };
  const buttons: Record<Mode, string> = {
    password: t("Нэвтрэх", "Sign in"),
    signup: t("Бүртгүүлэх", "Create account"),
    forgot: t("Сэргээх холбоос авах", "Send reset link"),
    link: t("Нэвтрэх холбоос авах", "Send sign-in link"),
  };
  const field = "mt-1 block w-full rounded-lg border p-2";

  return <section className="space-y-4 rounded-xl border bg-white p-5">
    <h1 className="text-xl font-semibold">{titles[mode]}</h1>
    <form className="space-y-3" onSubmit={submit}>
      <label className="block">{t("Имэйл", "Email")}
        <input required type="email" autoComplete="email" value={email} disabled={busy} onChange={e => setEmail(e.target.value)} className={field} />
      </label>
      {(mode === "password" || mode === "signup") && <label className="block">{t("Нууц үг", "Password")}
        <input required type="password" value={password} disabled={busy} minLength={mode === "signup" ? MIN_PASSWORD : undefined}
          autoComplete={mode === "signup" ? "new-password" : "current-password"} onChange={e => setPassword(e.target.value)} className={field} />
      </label>}
      {mode === "signup" && <label className="block">{t("Нууц үгээ давтана уу", "Repeat the password")}
        <input required type="password" value={repeat} disabled={busy} autoComplete="new-password" onChange={e => setRepeat(e.target.value)} className={field} />
      </label>}
      {mode === "signup" && <p className="text-sm text-gray-600">{t(`Дор хаяж ${MIN_PASSWORD} тэмдэгт. Бусад сайтад хэрэглэдэггүй нууц үг сонгоно уу.`, `At least ${MIN_PASSWORD} characters. Pick one you don't use on other sites.`)}</p>}
      <button disabled={busy} className="rounded-lg bg-cobalt-500 px-4 py-2 font-medium text-white disabled:opacity-50">
        {busy ? t("Түр хүлээнэ үү…", "Please wait…") : buttons[mode]}
      </button>
    </form>
    <p role="status" aria-live="polite">{notice}</p>
    <nav className="flex flex-wrap gap-x-4 gap-y-2 text-sm" aria-label={t("Нэвтрэх арга", "Ways to sign in")}>
      {mode !== "password" && <button type="button" className="text-cobalt-600 underline" onClick={() => switchTo("password")}>{t("Нууц үгээр нэвтрэх", "Sign in with a password")}</button>}
      {mode !== "signup" && <button type="button" className="text-cobalt-600 underline" onClick={() => switchTo("signup")}>{t("Шинээр бүртгүүлэх", "Create an account")}</button>}
      {mode !== "forgot" && <button type="button" className="text-cobalt-600 underline" onClick={() => switchTo("forgot")}>{t("Нууц үгээ мартсан", "Forgot password")}</button>}
      {mode !== "link" && <button type="button" className="text-cobalt-600 underline" onClick={() => switchTo("link")}>{t("Нууц үггүйгээр, имэйлийн холбоосоор нэвтрэх", "No password? Get an email sign-in link")}</button>}
    </nav>
  </section>;
}
