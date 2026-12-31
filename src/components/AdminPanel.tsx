import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import { digits } from "../lib/digits";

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
  const [offerFile, setOfferFile] = useState<File | null>(null);
  const [status, setStatus] = useState("");
  const [errorStatus, setErrorStatus] = useState("");

  // نافذة تسجيل عميل جديد
  const [showRegisterModal, setShowRegisterModal] = useState(false);
  const [newFullName, setNewFullName] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [registerLoading, setRegisterLoading] = useState(false);
  const [registerError, setRegisterError] = useState("");

  // حالات تعطيل الأزرار أثناء التنفيذ
  const [stampLoading, setStampLoading] = useState(false);
  const [undoLoading, setUndoLoading] = useState(false);
  const [rewardLoading, setRewardLoading] = useState(false);
  const [uploadLoading, setUploadLoading] = useState(false);
  const [offerLoading, setOfferLoading] = useState(false);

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
      setErrorStatus("");
    } else {
      setErrorStatus("رمز الدخول غير صحيح.");
    }
  }

  async function loadCards(preferredId?: string) {
    const { data, error } = await supabase
      .from("loyalty_cards")
      .select("id,customer_code,full_name,phone,total_stamps,claimed_tiers")
      .order("created_at", { ascending: false });

    if (error) {
      setErrorStatus(error.message);
      return;
    }

    if (data) {
      setCards(data);
      if (preferredId) {
        setSelectedCardId(preferredId);
      } else if (!selectedCardId && data[0]) {
        setSelectedCardId(data[0].id);
      }
    }
  }

  async function loadContent() {
    const { data, error } = await supabase
      .from("store_content")
      .select("id,content_type,title,description,image_url,is_active")
      .order("created_at", { ascending: false });

    if (error) {
      setErrorStatus(error.message);
      return;
    }

    if (data) {
      setGallery(data.filter((r) => r.content_type === "gallery").reverse().slice(0, 4));
      setOffers(data.filter((r) => r.content_type === "offer"));
    }
  }

  async function handleAdminRegister(e: React.FormEvent) {
    e.preventDefault();
    const trimmedName = newFullName.trim();
    const trimmedPhone = digits(newPhone);
    if (!trimmedName || !trimmedPhone) return;

    setRegisterLoading(true);
    setRegisterError("");
    setErrorStatus("");

    const { data, error } = await supabase.rpc("register_customer", {
      p_full_name: trimmedName,
      p_phone: trimmedPhone,
    });

    setRegisterLoading(false);

    if (error) {
      setRegisterError(error.message);
      return;
    }

    const created = Array.isArray(data) ? data[0] : data;
    const createdCode =
      typeof created === "object" && created !== null
        ? created.customer_code || created.code || ""
        : String(created || "");
    const createdId =
      typeof created === "object" && created !== null ? created.id : undefined;

    setShowRegisterModal(false);
    setNewFullName("");
    setNewPhone("");
    await loadCards(createdId);
    setStatus(
      createdCode
        ? `تم تسجيل العميل بنجاح — كود البطاقة: ${createdCode}`
        : "تم تسجيل العميل بنجاح."
    );
  }

  async function handleAddStamps(e: React.FormEvent) {
    e.preventDefault();
    const current = cards.find((c) => c.id === selectedCardId);
    if (!current) return;

    setStampLoading(true);
    setStatus("");
    setErrorStatus("");

    const delta = Math.min(50, Math.max(1, Math.floor(stampsToAdd) || 1));
    const nextTotal = current.total_stamps + delta;

    const { error } = await supabase
      .from("loyalty_cards")
      .update({ total_stamps: nextTotal })
      .eq("id", current.id);

    if (error) {
      setStampLoading(false);
      setErrorStatus(error.message);
      return;
    }

    const { error: txError } = await supabase.from("loyalty_transactions").insert(
      // صف لكل ختم حتى يطابق "التراجع عن آخر ختم"
      Array.from({ length: delta }, () => ({
        card_id: current.id,
        action_type: "stamp",
        note: "إضافة ختم من لوحة الإدارة",
      }))
    );

    setStampLoading(false);

    if (txError) {
      setErrorStatus(txError.message);
      return;
    }

    setStatus(
      `تمت إضافة ${delta} ختم لـ ${current.full_name} (الإجمالي: ${nextTotal}).`
    );
    await loadCards(current.id);
  }

  async function handleUndoLastStamp() {
    const current = cards.find((c) => c.id === selectedCardId);
    if (!current || current.total_stamps <= 0) return;

    const confirmed = window.confirm("هل تريد إلغاء آخر ختم لهذا العميل؟");
    if (!confirmed) return;

    setUndoLoading(true);
    setStatus("");
    setErrorStatus("");

    const { data, error } = await supabase.rpc("undo_last_stamp", {
      p_card_id: current.id,
    });

    setUndoLoading(false);

    if (error) {
      setErrorStatus(error.message);
      return;
    }

    const updated = Array.isArray(data) ? data[0] : data;
    if (updated && typeof updated === "object") {
      setCards((prev) =>
        prev.map((c) =>
          c.id === current.id
            ? {
                ...c,
                ...updated,
                id: c.id,
                total_stamps:
                  typeof updated.total_stamps === "number"
                    ? updated.total_stamps
                    : c.total_stamps,
              }
            : c
        )
      );
      setStatus(
        `تم التراجع عن آخر ختم لـ ${current.full_name} (الإجمالي الحالي: ${
          typeof updated.total_stamps === "number"
            ? updated.total_stamps
            : current.total_stamps
        }).`
      );
    } else {
      await loadCards(current.id);
      setStatus(`تم التراجع عن آخر ختم لـ ${current.full_name}.`);
    }
  }

  async function handleAddCustomReward(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedCardId || !customRewardTitle.trim()) return;

    setRewardLoading(true);
    setErrorStatus("");

    const { error } = await supabase.from("custom_rewards").insert({
      card_id: selectedCardId,
      target_stamps: Number(customTargetStamps),
      reward_title: customRewardTitle.trim(),
      is_claimed: false,
    });

    setRewardLoading(false);

    if (error) {
      setErrorStatus(error.message);
      return;
    }

    setCustomRewardTitle("");
    setStatus("تمت إضافة المكافأة المخصصة لما بعد 30 ختمًا.");
  }

  async function handleUploadGallerySlot(e: React.FormEvent) {
    e.preventDefault();
    if (!galleryFile || !galleryTitle.trim()) return;

    setUploadLoading(true);
    setErrorStatus("");

    const ext = galleryFile.name.split(".").pop() || "jpg";
    const filePath = `gallery/${crypto.randomUUID()}.${ext}`;

    const { error: uploadError } = await supabase.storage
      .from("store-media")
      .upload(filePath, galleryFile);

    if (uploadError) {
      setUploadLoading(false);
      setErrorStatus(uploadError.message);
      return;
    }

    const { data: urlData } = supabase.storage
      .from("store-media")
      .getPublicUrl(filePath);
    const existingSlot = gallery[slotIndex];

    const dbRes = existingSlot
      ? await supabase
          .from("store_content")
          .update({
            title: galleryTitle.trim(),
            image_url: urlData.publicUrl,
            is_active: true,
          })
          .eq("id", existingSlot.id)
      : await supabase.from("store_content").insert({
          content_type: "gallery",
          title: galleryTitle.trim(),
          image_url: urlData.publicUrl,
          is_active: true,
        });

    setUploadLoading(false);

    if (dbRes.error) {
      setErrorStatus(dbRes.error.message);
      return;
    }

    setGalleryTitle("");
    setGalleryFile(null);
    setStatus(`تم تحديث خانة الصورة رقم ${Math.min(slotIndex, gallery.length) + 1}.`);
    await loadContent();
  }

  async function handleAddOffer(e: React.FormEvent) {
    e.preventDefault();
    const form = e.target as HTMLFormElement;
    if (!offerTitle.trim()) return;

    setOfferLoading(true);
    setErrorStatus("");

    let imageUrl: string | null = null;
    if (offerFile) {
      const ext = offerFile.name.split(".").pop() || "jpg";
      const path = `offers/${crypto.randomUUID()}.${ext}`;
      const media = supabase.storage.from("store-media");
      const { error: uploadError } = await media.upload(path, offerFile);
      if (uploadError) {
        setOfferLoading(false);
        setErrorStatus(uploadError.message);
        return;
      }
      imageUrl = media.getPublicUrl(path).data.publicUrl;
    }

    const { error } = await supabase.from("store_content").insert({
      image_url: imageUrl,
      content_type: "offer",
      title: offerTitle.trim(),
      description: offerDesc.trim() || null,
      is_active: true,
    });

    setOfferLoading(false);

    if (error) {
      setErrorStatus(error.message);
      return;
    }

    setOfferTitle("");
    setOfferDesc("");
    setOfferFile(null);
    form.reset();
    setStatus("تمت إضافة العرض.");
    await loadContent();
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
          {errorStatus && (
            <p className="text-xs text-rose-400">{errorStatus}</p>
          )}
        </form>
      </div>
    );
  }

  const selectedCard = cards.find((c) => c.id === selectedCardId) || null;
  const isBusy = stampLoading || undoLoading || registerLoading;

  return (
    <div
      dir="rtl"
      className="min-h-screen bg-[#07111f] text-slate-100 p-4 max-w-2xl mx-auto space-y-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-xl font-extrabold text-amber-300">
          إدارة الولاء والمحتوى
        </h1>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={registerLoading}
            onClick={() => {
              setRegisterError("");
              setShowRegisterModal(true);
            }}
            className="text-xs px-3 py-2 rounded-lg bg-amber-400 text-slate-950 font-bold hover:bg-amber-300 disabled:opacity-50"
          >
            + تسجيل عميل جديد
          </button>
          <a
            href="/"
            className="text-xs px-3 py-2 rounded-lg bg-slate-800 text-emerald-300"
          >
            عرض بطاقة العميل
          </a>
        </div>
      </div>

      {status && (
        <div className="p-3 rounded-xl bg-emerald-950/60 border border-emerald-500/40 text-xs text-emerald-200">
          {status}
        </div>
      )}

      {errorStatus && (
        <div className="p-3 rounded-xl bg-rose-950/60 border border-rose-500/40 text-xs text-rose-200">
          {errorStatus}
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
              {c.full_name} ({c.phone}) — كود: {c.customer_code} — {c.total_stamps} ختم
            </option>
          ))}
        </select>
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="number"
            min={1}
            value={stampsToAdd}
            onChange={(e) => setStampsToAdd(Number(e.target.value))}
            className="w-full sm:w-32 p-2.5 rounded-xl bg-slate-800 border border-slate-700"
          />
          <button
            type="submit"
            disabled={isBusy || !selectedCard}
            className="flex-1 py-2.5 px-4 rounded-xl bg-amber-400 text-slate-950 font-bold disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {stampLoading ? "جاري الإضافة..." : "إضافة الأختام"}
          </button>
          <button
            type="button"
            disabled={
              isBusy || !selectedCard || (selectedCard?.total_stamps ?? 0) === 0
            }
            onClick={handleUndoLastStamp}
            className="py-2.5 px-4 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {undoLoading ? "جاري التراجع..." : "تراجع عن آخر ختم"}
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
        <button
          type="submit"
          disabled={rewardLoading}
          className="w-full py-2.5 rounded-xl bg-emerald-500 text-slate-950 font-bold disabled:opacity-50"
        >
          {rewardLoading ? "جاري الحفظ..." : "حفظ المكافأة المخصصة"}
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
          accept="image/jpeg,image/png,image/webp"
          onChange={(e) => setGalleryFile(e.target.files?.[0] || null)}
          className="w-full text-xs text-slate-300"
        />
        <button
          type="submit"
          disabled={uploadLoading}
          className="w-full py-2.5 rounded-xl bg-amber-400 text-slate-950 font-bold disabled:opacity-50"
        >
          {uploadLoading ? "جاري الرفع..." : "رفع وتحديث الخانة"}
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
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          aria-label="صورة العرض (اختيارية)"
          onChange={(e) => setOfferFile(e.target.files?.[0] || null)}
          className="w-full text-xs text-slate-300"
        />
        <button
          type="submit"
          disabled={offerLoading}
          className="w-full py-2.5 rounded-xl bg-emerald-500 text-slate-950 font-bold disabled:opacity-50"
        >
          {offerLoading ? "جاري النشر..." : "نشر العرض"}
        </button>
        <div className="text-xs text-slate-400">
          العروض النشطة: {offers.length}
        </div>
      </form>

      {showRegisterModal && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div
            dir="rtl"
            className="w-full max-w-md rounded-2xl bg-slate-900 border border-amber-400/40 p-5 space-y-4"
          >
            <h2 className="text-lg font-bold text-amber-300">تسجيل عميل جديد</h2>
            <form onSubmit={handleAdminRegister} className="space-y-3">
              <input
                type="text"
                required
                placeholder="الاسم الكامل"
                value={newFullName}
                onChange={(e) => setNewFullName(e.target.value)}
                className="w-full p-2.5 rounded-xl bg-slate-800 border border-slate-700"
              />
              <input
                type="tel"
                required
                placeholder="رقم الهاتف"
                value={newPhone}
                onChange={(e) => setNewPhone(e.target.value)}
                className="w-full p-2.5 rounded-xl bg-slate-800 border border-slate-700"
              />
              {registerError && (
                <div className="p-2.5 rounded-xl bg-rose-950/60 border border-rose-500/40 text-xs text-rose-200">
                  {registerError}
                </div>
              )}
              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={registerLoading}
                  className="flex-1 py-2.5 rounded-xl bg-amber-400 text-slate-950 font-bold disabled:opacity-50"
                >
                  {registerLoading ? "جاري التسجيل..." : "تسجيل"}
                </button>
                <button
                  type="button"
                  disabled={registerLoading}
                  onClick={() => setShowRegisterModal(false)}
                  className="px-4 py-2.5 rounded-xl bg-slate-800 text-slate-200 disabled:opacity-50"
                >
                  إلغاء
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
