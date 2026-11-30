import Link from "next/link";

export default function LoginPage() {
  const emailLoginEnabled = Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_PUBLISHABLE_KEY);

  return (
    <main className="min-h-screen bg-gray-50 flex items-center justify-center px-4 py-12">
      <section className="w-full max-w-md rounded-xl border border-gray-200 bg-white p-6">
        <h1 className="font-serif text-3xl font-medium text-gray-900">Нэвтрэх</h1>
        <p className="mt-3 text-gray-700">Утсаар нэвтрэх нь демо горимд байна. SMS код илгээхгүй.</p>
        {emailLoginEnabled ? (
          <a
            href="/checker/index.html#library"
            className="mt-6 block rounded-lg bg-cobalt-500 px-4 py-3 text-center font-semibold text-white"
          >
            Имэйлээр бүртгүүлэх / нэвтрэх
          </a>
        ) : (
          <p className="mt-4 text-gray-700">Энэ орчинд имэйлээр нэвтрэх тохиргоо хийгдээгүй байна.</p>
        )}
        <Link href="/" className="mt-4 inline-block text-cobalt-600 underline">Нүүр хуудас</Link>
      </section>
    </main>
  );
}
