import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";

interface LoyaltyCardRow {
  id: string;
  customer_code: string;
  full_name: string;
  phone: string;
  total_stamps: number;
  claimed_tiers: number[] | null;
}

interface StoreContentRow {
  id: string;
  content_type: "gallery" | "offer";
  title: string;
  description: string | null;
  image_url: string | null;
  is_active: boolean;
}

const ADMIN_PASSCODE = "MAW-2026";

export function AdminPanel() {
  const [authorized, setAuthorized] = useState(
    () => sessionStorage.getItem("maawi_admin_ok") === "1"
  );
  const [passcode, setPasscode] = useState("");
  const [cards, setCards] = useState<LoyaltyCardRow[]>([]);
  const [selectedCardId, setSelectedCardId] = useState("");
  const [stampsToAdd, setStampsToAdd] = useState(1);
  const [customTargetStamps, setCustomTargetStamps] = useState(35);
  const [customRewardTitle, setCustomRewardTitle] = useState("");
  const [gallery, setGallery] = useState<StoreContentRow[]>([]);
  const [offers, setOffers] = useState<StoreContentRow[]>([]);
  const [slotIndex, setSlotIndex] = useState(0);
  const [galleryTitle, setGalleryTitle] = useState("");
  const [galleryFile, setGalleryFile] = useState<File | null>(null);
  const [offerTitle, setOfferTitle] = useState("");
  const [offerDesc, setOfferDesc] = useState("");
  const [status, setStatus] = useState("");

  useEffect(() => {
    if (authorized) {
      loadCards();
      loadContent();
    }
  }, [authorized]);

  function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    if (passcode.trim() === ADMIN_PASSCODE) {
      sessionStorage.setItem("maawi_admin_ok", "1");
      setAuthorized(true);
      setStatus("");
    } else {
      setStatus("رمز الدخول غير صحيح.");
    }
  }

  async function loadCards() {
    const { data } = await supabase
      .from("loyalty_cards")
      .select("id,customer_code,full_name,phone,total_stamps,claimed_tiers")
      .order("created_at", { ascending: false });
    if (data) {
      setCards(data);
      if (!selectedCardId && data[0]) setSelectedCardId(data[0].id);
    }
  }

  async function loadContent() {
    const { data } = await supabase
      .from("store_content")
      .select("id,content_type,title,description,image_url,is_active")
      .order("created_at", { ascending: false });
    if (data) {
      setGallery(data.filter((r) => r.content_type === "gallery").slice(0, 4));
      setOffers(data.filter((r) => r.content_type === "offer"));
    }
  }

  async function handleAddStamps(e: React.FormEvent) {
    e.preventDefault();
    const current = cards.find((c) => c.id === selectedCardId);
    if (!current) return;

    const nextTotal = current.total_stamps + Number(stampsToAdd);
    const { error } = await supabase
      .from("loyalty_cards")
      .update({ total_stamps: nextTotal })
      .eq("id", current.id);

    if (!error) {
      await supabase.from("loyalty_transactions").insert({
        card_id: current.id,
        stamps_delta: Number(stampsToAdd),
        note: "إضافة أختام تراكمية من لوحة الإدارة",
      });
      setStatus(
        `تمت إضافة ${stampsToAdd} ختم لـ ${current.full_name} (الإجمالي: ${nextTotal}).`
      );
      await loadCards();
    }
  }

  async function handleAddCustomReward(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedCardId || !customRewardTitle.trim()) return;
    const { error } = await supabase.from("custom_rewards").insert({
      card_id: selectedCardId,
      target_stamps: Number(customTargetStamps),
      reward_title: customRewardTitle.trim(),
      is_claimed: false,
    });
    if (!error) {
      setCustomRewardTitle("");
      setStatus("تمت إضافة المكافأة المخصصة لما بعد 30 ختمًا.");
    }
  }

  async function handleUploadGallerySlot(e: React.FormEvent) {
    e.preventDefault();
    if (!galleryFile || !galleryTitle.trim()) return;

    const ext = galleryFile.name.split(".").pop() || "jpg";
    const filePath = `gallery/slot-${slotIndex + 1}-${Date.now()}.${ext}`;

    const { error: uploadError } = await supabase.storage
      .from("store-media")
      .upload(filePath, galleryFile, { upsert: true });

    if (uploadError) {
      setStatus("فشل رفع الصورة إلى store-media.");
      return;
    }

    const { data: urlData } = supabase.storage
      .from("store-media")
      .getPublicUrl(filePath);
    const existingSlot = gallery[slotIndex];

    if (existingSlot) {
      await supabase
        .from("store_content")
        .update({
          title: galleryTitle.trim(),
          image_url: urlData.publicUrl,
          is_active: true,
        })
        .eq("id", existingSlot.id);
    } else {
      await supabase.from("store_content").insert({
        content_type: "gallery",
        title: galleryTitle.trim(),
        image_url: urlData.publicUrl,
        is_active: true,
      });
    }

    setGalleryTitle("");
    setGalleryFile(null);
    setStatus(`تم تحديث خانة الصورة رقم ${slotIndex + 1}.`);
    await loadContent();
  }

  async function handleAddOffer(e: React.FormEvent) {
    e.preventDefault();
    if (!offerTitle.trim()) return;
    const { error } = await supabase.from("store_content").insert({
      content_type: "offer",
      title: offerTitle.trim(),
      description: offerDesc.trim() || null,
      is_active: true,
    });
    if (!error) {
      setOfferTitle("");
      setOfferDesc("");
      setStatus("تمت إضافة العرض.");
      await loadContent();
    }
  }

  if (!authorized) {
    return (
      <div
        dir="rtl"
        className="min-h-screen bg-[#07111f] text-slate-100 flex items-center justify-center p-4"
      >
        <form
          onSubmit={handleLogin}
          className="w-full max-w-sm space-y-3 p-5 rounded-2xl bg-slate-900 border border-amber-400/30"
        >
          <h1 className="text-lg font-bold text-amber-300">
            لوحة إدارة المعاوي للهاتف النقال
          </h1>
          <input
            type="password"
            placeholder="رمز الدخول"
            value={passcode}
            onChange={(e) => setPasscode(e.target.value)}
            className="w-full p-2.5 rounded-xl bg-slate-800 border border-slate-700"
          />
          <button className="w-full py-2.5 rounded-xl bg-amber-400 text-slate-950 font-bold">
            دخول
          </button>
          {status && <p className="text-xs text-rose-400">{status}</p>}
        </form>
      </div>
    );
  }

  return (
    <div
      dir="rtl"
      className="min-h-screen bg-[#07111f] text-slate-100 p-4 max-w-2xl mx-auto space-y-5"
    >
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-extrabold text-amber-300">
          إدارة الولاء والمحتوى
        </h1>
        <a
          href="/"
          className="text-xs px-3 py-1.5 rounded-lg bg-slate-800 text-emerald-300"
        >
          عرض بطاقة العميل
        </a>
      </div>

      {status && (
        <div className="p-3 rounded-xl bg-emerald-950/60 border border-emerald-500/40 text-xs text-emerald-200">
          {status}
        </div>
      )}

      <form
        onSubmit={handleAddStamps}
        className="p-4 rounded-2xl bg-slate-900 border border-slate-800 space-y-3"
      >
        <h2 className="font-bold text-amber-200">
          إضافة أختام تراكمية (بدون تصفير)
        </h2>
        <select
          value={selectedCardId}
          onChange={(e) => setSelectedCardId(e.target.value)}
          className="w-full p-2.5 rounded-xl bg-slate-800 border border-slate-700"
        >
          {cards.map((c) => (
            <option key={c.id} value={c.id}>
              {c.full_name} ({c.phone}) — {c.total_stamps} ختم
            </option>
          ))}
        </select>
        <div className="flex gap-2">
          <input
            type="number"
            min={1}
            value={stampsToAdd}
            onChange={(e) => setStampsToAdd(Number(e.target.value))}
            className="w-32 p-2.5 rounded-xl bg-slate-800 border border-slate-700"
          />
          <button className="flex-1 py-2.5 rounded-xl bg-amber-400 text-slate-950 font-bold">
            إضافة الأختام
          </button>
        </div>
      </form>

      <form
        onSubmit={handleAddCustomReward}
        className="p-4 rounded-2xl bg-slate-900 border border-slate-800 space-y-3"
      >
        <h2 className="font-bold text-amber-200">
          مكافأة مخصصة لما بعد 30 ختمًا
        </h2>
        <div className="grid grid-cols-3 gap-2">
          <input
            type="number"
            min={31}
            value={customTargetStamps}
            onChange={(e) => setCustomTargetStamps(Number(e.target.value))}
            className="p-2.5 rounded-xl bg-slate-800 border border-slate-700"
          />
          <input
            type="text"
            placeholder="عنوان المكافأة المخصصة"
            value={customRewardTitle}
            onChange={(e) => setCustomRewardTitle(e.target.value)}
            className="col-span-2 p-2.5 rounded-xl bg-slate-800 border border-slate-700"
          />
        </div>
        <button className="w-full py-2.5 rounded-xl bg-emerald-500 text-slate-950 font-bold">
          حفظ المكافأة المخصصة
        </button>
      </form>

      <form
        onSubmit={handleUploadGallerySlot}
        className="p-4 rounded-2xl bg-slate-900 border border-slate-800 space-y-3"
      >
        <h2 className="font-bold text-amber-200">معرض صور المحل (4 خانات)</h2>
        <select
          value={slotIndex}
          onChange={(e) => setSlotIndex(Number(e.target.value))}
          className="w-full p-2.5 rounded-xl bg-slate-800 border border-slate-700"
        >
          {[0, 1, 2, 3].map((i) => (
            <option key={i} value={i}>
              الخانة {i + 1}
            </option>
          ))}
        </select>
        <input
          type="text"
          placeholder="عنوان الصورة"
          value={galleryTitle}
          onChange={(e) => setGalleryTitle(e.target.value)}
          className="w-full p-2.5 rounded-xl bg-slate-800 border border-slate-700"
        />
        <input
          type="file"
          accept="image/*"
          onChange={(e) => setGalleryFile(e.target.files?.[0] || null)}
          className="w-full text-xs text-slate-300"
        />
        <button className="w-full py-2.5 rounded-xl bg-amber-400 text-slate-950 font-bold">
          رفع وتحديث الخانة
        </button>
      </form>

      <form
        onSubmit={handleAddOffer}
        className="p-4 rounded-2xl bg-slate-900 border border-slate-800 space-y-3"
      >
        <h2 className="font-bold text-emerald-300">إضافة عرض جديد</h2>
        <input
          type="text"
          placeholder="عنوان العرض"
          value={offerTitle}
          onChange={(e) => setOfferTitle(e.target.value)}
          className="w-full p-2.5 rounded-xl bg-slate-800 border border-slate-700"
        />
        <textarea
          placeholder="تفاصيل العرض"
          value={offerDesc}
          onChange={(e) => setOfferDesc(e.target.value)}
          className="w-full p-2.5 rounded-xl bg-slate-800 border border-slate-700"
        />
        <button className="w-full py-2.5 rounded-xl bg-emerald-500 text-slate-950 font-bold">
          نشر العرض
        </button>
        <div className="text-xs text-slate-400">
          العروض النشطة: {offers.length}
        </div>
      </form>
    </div>
  );
}
