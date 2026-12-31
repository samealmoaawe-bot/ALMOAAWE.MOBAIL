import type { ReactNode } from "react";

const P = {
  home: "M3 11l9-8 9 8v10H3z", search: "M11 4a7 7 0 100 14 7 7 0 000-14zM16 16l5 5",
  user: "M12 4a4 4 0 100 8 4 4 0 000-8zM4 21c1-8 15-8 16 0", add: "M12 5v14M5 12h14",
  stamp: "M4 12l5 5L20 6", undo: "M9 7L4 12l5 5M4 12h10a6 6 0 016 6",
  gift: "M4 10h16v11H4zM3 7h18v3H3zM12 7v14M12 7C6 7 7 1 12 7c5-6 6 0 0 0",
  chat: "M4 20l1.5-4A8 8 0 1112 20a8 8 0 01-4-1z", image: "M3 5h18v14H3zM3 17l6-6 5 5 3-3 4 4",
  lock: "M6 11h12v10H6zM8 11V8a4 4 0 018 0v3", phone: "M7 2h10v20H7zM11 18h2",
};
export function Icon({ n, s = 22 }: { n: keyof typeof P; s?: number }) {
  return (
    <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={P[n]} />
    </svg>
  );
}

export const box = "bg-white border border-[#DCE3F0] rounded-[18px] p-4";
export const input = "w-full h-[50px] px-3.5 rounded-[14px] bg-white border border-[#C5CFE3] text-base";
const base = "w-full min-h-[50px] px-3.5 rounded-[14px] font-semibold flex items-center justify-center gap-2 disabled:opacity-50 ";
export const btn = {
  primary: base + "bg-[#2563EB] text-white",
  navy: base + "bg-[#1D3B8B] text-white",
  soft: base + "bg-[#E3EAF7] text-[#1D3B8B]",
  danger: base + "bg-[#FDECEC] text-[#9B1C1C]",
  dark: base + "bg-[#0F172A] text-white",
  whatsapp: base + "bg-[#0B6B3A] text-white",
};

export function Shell({ subtitle, active, children }: { subtitle: string; active?: "home" | "card"; children: ReactNode }) {
  const last = localStorage.getItem("maawi_code");
  const links = [
    { k: "home", n: "home" as const, t: "الرئيسية", href: "/" },
    { k: "card", n: "gift" as const, t: "بطاقتي", href: last ? `/?code=${encodeURIComponent(last)}` : "/" },
    { k: "chat", n: "chat" as const, t: "تواصل", href: "https://wa.me/218910865456" },
  ];
  return (
    <div dir="rtl" className="min-h-screen max-w-md mx-auto flex flex-col bg-[#F8FAFC] text-[#1E293B]">
      <header className="flex items-center gap-3 bg-[#1D3B8B] text-white p-5">
        <Icon n="phone" s={32} />
        <div>
          <h1 className="text-[19px] font-bold">المعاوي للهاتف النقال</h1>
          <p className="text-[13px]">{subtitle}</p>
        </div>
      </header>
      <main className="flex-1 flex flex-col gap-3.5 p-5">{children}</main>
      {active && (
        <nav className="sticky bottom-0 flex justify-around bg-[#0F172A] p-2.5">
          {links.map((l) => (
            <a key={l.k} href={l.href} className={`flex flex-col items-center gap-1 text-xs ${l.k === active ? "text-[#7DB0FF]" : "text-slate-300"}`}>
              <Icon n={l.n} />
              {l.t}
            </a>
          ))}
        </nav>
      )}
    </div>
  );
}
