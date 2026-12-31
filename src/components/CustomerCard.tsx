import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import { digits } from "../lib/digits";

interface LoyaltyCard {
  id: string;
  customer_code: string;
  full_name: string;
  phone: string;
  total_stamps: number;
  claimed_tiers: number[] | null;
}

interface CustomReward {
  id: string;
  target_stamps: number;
  reward_title: string;
  is_claimed: boolean;
}

interface StoreContent {
  id: string;
  content_type: "gallery" | "offer";
  title: string;
  description: string | null;
  image_url: string | null;
}

export function CustomerCard() {
  const [query, setQuery] = useState("");
  const [card, setCard] = useState<LoyaltyCard | null>(null);
  const [customRewards, setCustomRewards] = useState<CustomReward[]>([]);
  const [gallery, setGallery] = useState<StoreContent[]>([]);
  const [offers, setOffers] = useState<StoreContent[]>([]);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    loadStoreContent();
    const code = new URLSearchParams(window.location.search).get("code");
    if (code) {
      setQuery(code);
      search(code);
    }
  }, []);

  async function loadStoreContent() {
    const { data } = await supabase
      .from("store_content")
      .select("id,content_type,title,description,image_url")
      .eq("is_active", true)
      .order("created_at", { ascending: false });

    if (data) {
      setGallery(data.filter((d) => d.content_type === "gallery").reverse().slice(0, 4));
      setOffers(data.filter((d) => d.content_type === "offer"));
    }
  }

  function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    search(query);
  }

  async function search(value: string) {
    const trimmed = digits(value);
    if (!trimmed) {
      setMessage("أدخل رقم الهاتف أو كود البطاقة بالأرقام.");
      return;
    }

    setLoading(true);
    setMessage("");
    setCard(null);
    setCustomRewards([]);

    const { data, error } = await supabase
      .from("loyalty_cards")
      .select("id,customer_code,full_name,phone,total_stamps,claimed_tiers")
      .or(`phone.eq.${trimmed},customer_code.eq.${trimmed}`)
      .maybeSingle();

    if (error || !data) {
      setMessage(error ? "تعذر الاتصال بالخادم، حاول مرة أخرى." : "لم يتم العثور على بطاقة مطابقة لرقم الهاتف أو الكود.");
      setLoading(false);
      return;
    }

    setCard(data);

    const { data: rewards } = await supabase
      .from("custom_rewards")
      .select("id,target_stamps,reward_title,is_claimed")
      .eq("card_id", data.id)
      .order("target_stamps", { ascending: true });

    setCustomRewards(rewards || []);
    setLoading(false);
  }

  const stamps = card?.total_stamps ?? 0;
  const tiers = [
    { target: 10, label: "المستوى 1 (10 أختام)" },
    { target: 20, label: "المستوى 2 (20 ختم)" },
    { target: 30, label: "المستوى 3 (30 ختم)" },
  ];

  return (
    <div
      dir="rtl"
      className="min-h-screen bg-[#07111f] text-slate-100 p-4 max-w-xl mx-auto space-y-5"
    >
      <header className="flex items-center justify-between border-b border-slate-800 pb-3">
        <div>
          <h1 className="text-xl font-extrabold text-amber-300">
            المعاوي للهاتف النقال
          </h1>
          <p className="text-xs text-slate-400">
            بطاقة الولاء الرقمية التراكمية
          </p>
        </div>
        <a
          href="/admin"
          className="text-xs px-3 py-1.5 rounded-lg bg-slate-800 text-amber-200"
        >
          الإدارة
        </a>
      </header>

      <div className="space-y-2">
        <form onSubmit={handleSearch} className="flex gap-2">
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="أدخل رقم الهاتف أو كود العميل"
            className="flex-1 p-3 rounded-xl bg-slate-900 border border-slate-700 text-sm"
          />
          <button
            type="submit"
            disabled={loading}
            className="px-5 py-3 rounded-xl bg-amber-400 text-slate-950 font-bold text-sm disabled:opacity-50"
          >
            {loading ? "بحث..." : "عرض البطاقة"}
          </button>
        </form>
        <div className="text-center">
          <a
            href="/register"
            className="text-xs text-amber-300 hover:text-amber-200 underline"
          >
            عميل جديد؟ سجّل من هنا
          </a>
        </div>
      </div>

      {message && (
        <div className="p-3 rounded-xl bg-rose-950/60 border border-rose-500/40 text-xs text-rose-200">
          {message}
        </div>
      )}

      {card && (
        <section className="p-5 rounded-2xl bg-slate-900 border border-amber-400/30 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-white">{card.full_name}</h2>
              <p className="text-xs text-slate-400">
                {card.phone} • كود: {card.customer_code}
              </p>
            </div>
            <div className="text-left">
              <div className="text-2xl font-black text-amber-300">{stamps}</div>
              <div className="text-[11px] text-slate-400">إجمالي الأختام</div>
            </div>
          </div>

          <div className="grid grid-cols-5 gap-2" aria-label={`${stamps} ختم`}>
            {Array.from({ length: 10 }, (_, i) => {
              const filled = stamps > 0 && i < ((stamps - 1) % 10) + 1;
              return (
                <div
                  key={i}
                  className={`aspect-square rounded-full flex items-center justify-center font-bold ${
                    filled ? "bg-amber-400 text-slate-950" : "border-2 border-dashed border-slate-600 text-slate-400"
                  }`}
                >
                  {filled ? "✓" : i + 1}
                </div>
              );
            })}
          </div>

          <div className="grid grid-cols-3 gap-2">
            {tiers.map((t) => {
              const unlocked = stamps >= t.target;
              const claimed = (card.claimed_tiers || []).includes(t.target);
              return (
                <div
                  key={t.target}
                  className={`p-3 rounded-xl border text-center ${
                    unlocked
                      ? "bg-emerald-950/50 border-emerald-500/50"
                      : "bg-slate-800/60 border-slate-700"
                  }`}
                >
                  <div className="text-xs font-bold text-amber-200">
                    {t.label}
                  </div>
                  <div className="text-[11px] mt-1 text-slate-300">
                    {claimed ? "تم الاستلام" : unlocked ? "مستحق" : "قيد التجميع"}
                  </div>
                </div>
              );
            })}
          </div>

          {customRewards.length > 0 && (
            <div className="space-y-2 pt-2 border-t border-slate-800">
              <h3 className="text-xs font-bold text-emerald-300">
                مكافآت ما بعد 30 ختمًا
              </h3>
              {customRewards.map((r) => (
                <div
                  key={r.id}
                  className="flex items-center justify-between p-2.5 rounded-xl bg-slate-800/70 text-xs"
                >
                  <span>
                    {r.reward_title} ({r.target_stamps} ختم)
                  </span>
                  <span className="text-amber-300">
                    {r.is_claimed
                      ? "مستلمة"
                      : stamps >= r.target_stamps
                      ? "جاهزة"
                      : "قادمة"}
                  </span>
                </div>
              ))}
            </div>
          )}

          <a
            href={`https://wa.me/218910865456?text=${encodeURIComponent(
              `السلام عليكم، أنا ${card.full_name}، رقم بطاقتي ${card.customer_code}`
            )}`}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-green-600 hover:bg-green-500 text-white font-bold text-sm transition"
          >
            <svg
              className="w-5 h-5 fill-current"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path d="M20.52 3.48A11.86 11.86 0 0012.06 0C5.46 0 .1 5.36.1 11.96c0 2.11.55 4.17 1.6 5.99L0 24l6.23-1.63a11.92 11.92 0 005.83 1.49h.01c6.6 0 11.96-5.36 11.96-11.96 0-3.2-1.25-6.2-3.51-8.42zM12.07 21.84h-.01a9.87 9.87 0 01-5.03-1.38l-.36-.21-3.7.97.99-3.61-.24-.37a9.85 9.85 0 01-1.51-5.28c0-5.45 4.44-9.89 9.9-9.89 2.64 0 5.12 1.03 6.99 2.9a9.82 9.82 0 012.89 6.99c0 5.45-4.44 9.88-9.92 9.88zm5.42-7.41c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.65.07-.3-.15-1.26-.46-2.4-1.48-.89-.79-1.49-1.77-1.66-2.07-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.07-.15-.67-1.61-.92-2.21-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48 0 1.46 1.07 2.88 1.22 3.08.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.69.63.71.23 1.36.2 1.87.12.57-.09 1.76-.72 2.01-1.42.25-.7.25-1.3.17-1.42-.07-.12-.27-.2-.57-.35z" />
            </svg>
            <span>راسلنا على واتساب</span>
          </a>
        </section>
      )}

      {gallery.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-sm font-bold text-amber-200">معرض المحل</h2>
          <div className="grid grid-cols-2 gap-3">
            {gallery.map((item) => (
              <div
                key={item.id}
                className="rounded-xl overflow-hidden bg-slate-900 border border-slate-800"
              >
                {item.image_url && (
                  <img
                    src={item.image_url}
                    alt={item.title}
                    className="w-full h-32 object-cover"
                  />
                )}
                <div className="p-2 text-xs text-slate-200">{item.title}</div>
              </div>
            ))}
          </div>
        </section>
      )}

      {offers.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-sm font-bold text-emerald-300">العروض الحالية</h2>
          <div className="space-y-2">
            {offers.map((offer) => (
              <div
                key={offer.id}
                className="p-3 rounded-xl bg-slate-900 border border-slate-800"
              >
                {offer.image_url && (
                  <img src={offer.image_url} alt={offer.title} className="w-full h-40 object-cover rounded-lg mb-2" />
                )}
                <div className="text-sm font-bold text-white">{offer.title}</div>
                {offer.description && (
                  <p className="text-xs text-slate-400 mt-1">
                    {offer.description}
                  </p>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      <footer className="pt-3 border-t border-slate-800 text-xs text-slate-400 flex flex-wrap justify-between gap-2">
        <span>الزاوية — شارع الخرطوم</span>
        <div className="flex gap-3 text-amber-300">
          <a href="tel:0923126698">0923126698</a>
          <a href="tel:0910865456">0910865456</a>
        </div>
      </footer>
    </div>
  );
}
