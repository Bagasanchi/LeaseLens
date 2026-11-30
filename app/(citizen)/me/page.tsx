import Link from "next/link";
import { intakeEnabled } from "@/lib/intake";
import AccountPanel from "./AccountPanel";

export const dynamic = "force-dynamic";

export default function AccountPage() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;
  return (
    <main className="mx-auto max-w-xl space-y-6 px-4 py-10">
      <Link href="/" className="text-cobalt-600 underline">← Нүүр хуудас</Link>
      <h1 className="font-serif text-3xl">Миний бүртгэл</h1>
      {url && key ? <AccountPanel url={url} publishableKey={key} intake={intakeEnabled()} />
        : <p>Энэ орчинд имэйлээр нэвтрэх тохиргоо хийгдээгүй байна.</p>}
    </main>
  );
}
