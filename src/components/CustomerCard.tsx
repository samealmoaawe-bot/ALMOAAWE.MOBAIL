import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";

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
  }, []);

  async function loadStoreContent() {
    const { data } = await supabase
      .from("store_content")
      .select("id,content_type,title,description,image_url")
      .eq("is_active", true)
      .order("created_at", { ascending: false });

    if (data) {
      setGallery(data.filter((d) => d.content_type === "gallery").slice(0, 4));
      setOffers(data.filter((d) => d.content_type === "offer"));
    }
  }

  async function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) return;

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
      setMessage("لم يتم العثور على بطاقة مطابقة لرقم الهاتف أو الكود.");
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
          className="px-5 py-3 rounded-xl bg-amber-400 text-slate-950 font-bold text-sm"
        >
          {loading ? "بحث..." : "عرض البطاقة"}
        </button>
      </form>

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
                    {r.is_claimed ? "مستلمة" : stamps >= r.target_stamps ? "جاهزة" : "قادمة"}
                  </span>
                </div>
              ))}
            </div>
          )}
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
