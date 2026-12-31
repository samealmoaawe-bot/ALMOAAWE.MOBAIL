import { MemberCard, RepairTracker, Invite, type Repair } from "./Extras";
import { TIERS, STAMP_RULE } from "../lib/rewards";
import { Shell, Icon, box, input, btn } from "./ui";
import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import { digits } from "../lib/digits";

interface LoyaltyCard {
  customer_code: string;
  full_name: string;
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
  const [repairs, setRepairs] = useState<Repair[]>([]);
  const [quiz, setQuiz] = useState("");

  useEffect(() => {
    loadStoreContent();
    supabase.from("quizzes").select("question").eq("is_active", true).limit(1)
      .then(({ data }) => setQuiz(data?.[0]?.question ?? ""));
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
      setMessage("أدخل رقم البطاقة أو رقم الهاتف.");
      return;
    }

    setLoading(true);
    setMessage("");
    setCard(null);
    setCustomRewards([]);

    const { data, error } = await supabase.rpc("find_card", { p_query: trimmed });

    if (error || !data) {
      setMessage(error ? (error.code === "P0001" ? error.message : "تعذر الاتصال بالخادم، حاول مرة أخرى.") : "لم يتم العثور على بطاقة مطابقة لرقم البطاقة أو الهاتف.");
      setLoading(false);
      return;
    }

    setCard(data.card);
    setCustomRewards(data.rewards);
    setRepairs(data.repairs);
    localStorage.setItem("maawi_code", data.card.customer_code);
    setLoading(false);
  }

  const stamps = card?.total_stamps ?? 0;
  const filled = stamps > 0 ? ((stamps - 1) % 10) + 1 : 0;
  const ready = [
    ...[10, 20, 30].filter((t) => stamps >= t && !(card?.claimed_tiers || []).includes(t)).map((t) => `${TIERS[t]} (عند ${t} ختم)`),
    ...customRewards.filter((r) => !r.is_claimed && stamps >= r.target_stamps).map((r) => `${r.reward_title} (عند ${r.target_stamps} ختم)`),
  ];
  const next = (Math.floor(stamps / 10) + 1) * 10;
  const nextTitle = TIERS[next] ?? customRewards.find((r) => r.target_stamps === next)?.reward_title ?? "يحددها المحل";
  const featured = offers[0];
  const picture = featured?.image_url;

  return (
    <Shell subtitle={card ? "بطاقتي" : "بطاقة الولاء الرقمية"} active={card ? "card" : "home"}>
      {!card ? (
        <>
          {featured && (
            <div className="rounded-[18px] bg-[#0F172A] text-white p-4">
              <div className="text-[13px]">عرض المحل</div>
              <h2 className="text-2xl font-bold my-1">{featured.title}</h2>
              <p>{featured.description}</p>
            </div>
          )}
          {picture && <img src={picture} alt={featured.title} className="w-full h-[150px] object-cover rounded-[18px]" />}
          <form onSubmit={handleSearch} className="flex flex-col gap-3">
            <label htmlFor="q" className="text-sm">رقم البطاقة أو رقم الهاتف</label>
            <input id="q" value={query} onChange={(e) => setQuery(e.target.value)} inputMode="numeric" placeholder="رقم البطاقة (4 أرقام)" className={input} />
            <button disabled={loading} className={btn.primary}><Icon n="search" />{loading ? "جاري البحث..." : "عرض بطاقتي"}</button>
          </form>
          <a href="/register" className={btn.soft}><Icon n="add" />عميل جديد؟ سجّل من هنا</a>
          {message && <p role="alert" className="rounded-[14px] bg-[#FDECEC] text-[#9B1C1C] p-3 text-sm">{message}</p>}
          {offers.slice(1).map((o) => (
            <div key={o.id} className={box}>
              {o.image_url && <img src={o.image_url} alt={o.title} className="w-full h-40 object-cover rounded-xl mb-2" />}
              <b>{o.title}</b>
              <p className="text-sm">{o.description}</p>
            </div>
          ))}
          {gallery.length > 0 && (
            <div className="grid grid-cols-2 gap-3">
              {gallery.map((g) => (
                <figure key={g.id} className={box + " !p-2"}>
                  {g.image_url && <img src={g.image_url} alt={g.title} className="w-full h-28 object-cover rounded-xl" />}
                  <figcaption className="text-xs pt-1">{g.title}</figcaption>
                </figure>
              ))}
            </div>
          )}
          <p className="text-sm text-center">{STAMP_RULE}</p>
          <p className="text-[13px] text-center">
            الزاوية، شارع الخرطوم<br />
            <a href="tel:0910865456">0910865456</a> · <a href="tel:0923126698">0923126698</a>
          </p>
          <a href="/admin" className="text-xs text-center text-slate-500 underline">الإدارة</a>
        </>
      ) : (
        <>
          <MemberCard name={card.full_name} code={card.customer_code} stamps={stamps} />
          <RepairTracker repairs={repairs} />
          <div className={box + " grid grid-cols-5 gap-2.5"}>
            {Array.from({ length: 10 }, (_, i) => (
              <div key={i} className={`aspect-square rounded-full flex items-center justify-center ${i < filled ? "bg-[#2563EB] text-white" : "border-2 border-dashed border-[#8796B5] text-[#1D3B8B]"}`}>
                {i < filled ? <Icon n="stamp" /> : i === 9 ? <Icon n="gift" /> : i + 1}
              </div>
            ))}
          </div>
          {ready.length > 0 && (
            <div className="rounded-[18px] bg-emerald-50 border border-emerald-300 p-4 text-emerald-900">
              <b>مكافآت جاهزة للاستلام</b>
              {ready.map((r) => <div key={r} className="text-sm">{r}</div>)}
            </div>
          )}
          <div className={box + " flex items-center gap-3"}>
            <Icon n="gift" s={32} />
            <div>
              <b>باقي {next - stamps} أختام للمكافأة القادمة</b>
              <div className="text-sm">{nextTitle}</div>
            </div>
          </div>
          <p className="text-sm text-center">{STAMP_RULE}</p>
          {quiz && (
            <div className={box}>
              <b>سؤال المسابقة</b>
              <p className="text-sm">{quiz}</p>
            </div>
          )}
          <Invite code={card.customer_code} />
          <a href={`https://wa.me/218910865456?text=${encodeURIComponent(`السلام عليكم، أنا ${card.full_name}، رقم بطاقتي ${card.customer_code}`)}`} target="_blank" rel="noopener noreferrer" className={btn.whatsapp}>
            <Icon n="chat" />راسلنا على واتساب
          </a>
        </>
      )}
    </Shell>
  );
}
