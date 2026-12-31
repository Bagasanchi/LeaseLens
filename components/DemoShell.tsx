"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { DemoSession } from "@/components/AuthSession";
import { demoFetch, resetDemo } from "@/lib/demo";

const ROLES = [
  { href: "/demo/citizen", label: "Иргэн" },
  { href: "/demo/lawyer", label: "Хуульч" },
  { href: "/demo/admin", label: "Админ" },
];

export function DemoShell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  return (
    <DemoSession fetcher={demoFetch}>
      <div className="bg-yellow-50 border-b border-yellow-200 text-yellow-900 text-sm px-4 py-2">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center gap-x-4 gap-y-1">
          <Link href="/demo" className="font-semibold">Демо</Link>
          <nav className="flex gap-1" aria-label="Демо эрх сонгох">
            {ROLES.map((r) => (
              <Link key={r.href} href={r.href} aria-current={path?.startsWith(r.href) ? "page" : undefined}
                className={`px-3 py-2 rounded-lg font-medium ${path?.startsWith(r.href) ? "bg-yellow-200" : "hover:bg-yellow-100"}`}>{r.label}</Link>
            ))}
          </nav>
          <span>Бүх нэр, гэрээ, тоо зохиомол.</span>
          <button className="underline py-2 sm:ml-auto" onClick={() => { resetDemo(); window.location.href = "/demo"; }}>Дахин эхлүүлэх</button>
        </div>
      </div>
      {children}
    </DemoSession>
  );
}
