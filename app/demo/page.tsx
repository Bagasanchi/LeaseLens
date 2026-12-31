import Link from "next/link";

const roles = [
  { href: "/demo/citizen", title: "Иргэн", text: "Жишээ гэрээ шалгуулж, AI тайлангаа уншина." },
  { href: "/demo/lawyer", title: "Хуульч", text: "Гэрээг авч, AI-ийн дүгнэлт бүрийг хянаад батална." },
  { href: "/demo/admin", title: "Админ", text: "Дараалал, хуульчид, үнэ, тоон үзүүлэлтийг хянана." },
];

export default function DemoPage() {
  return (
    <main className="mx-auto max-w-3xl space-y-6 px-4 py-10">
      <h1 className="font-serif text-3xl">Lease Lens-ийг туршиж үзэх</h1>
      <p>Нэвтрэх шаардлагагүй. Аль эрхээр үзэхээ сонгоно уу.</p>
      <ul className="space-y-4">
        {roles.map((r) => (
          <li key={r.href}>
            <Link href={r.href} className="block rounded-xl border border-gray-200 bg-white p-5 hover:border-cobalt-300">
              <span className="block text-xl font-semibold text-gray-900">{r.title}</span>
              <span className="block text-gray-600">{r.text}</span>
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
