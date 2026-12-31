import { TIERS } from "../lib/rewards";
import { Shell, Icon, btn } from "./ui";
import { useEffect, useState } from "react";
import { shrink } from "../lib/image";
import { AdminRepairs, Stats } from "./Extras";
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

export function AdminPanel() {
  const [authorized, setAuthorized] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [search, setSearch] = useState("");
  const [editName, setEditName] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [cards, setCards] = useState<LoyaltyCardRow[]>([]);
  const [selectedCardId, setSelectedCardId] = useState("");
  const [stampsToAdd, setStampsToAdd] = useState(1);
  const [customTargetStamps, setCustomTargetStamps] = useState(40);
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

  async function checkAdmin() {
    const { data } = await supabase.rpc("is_admin");
    setAuthorized(data === true);
    return data === true;
  }

  useEffect(() => {
    checkAdmin();
  }, []);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setErrorStatus("");
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (error) return setErrorStatus("البريد أو كلمة المرور غير صحيحة.");
    if (!(await checkAdmin())) {
      await supabase.auth.signOut();
      setErrorStatus("هذا الحساب ليس له صلاحية الإدارة.");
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
      const scan = new URLSearchParams(window.location.search).get("scan");
      const scanned = data.find((c) => c.customer_code === scan);
      if (scanned && !preferredId && !selectedCardId) {
        setSelectedCardId(scanned.id);
      } else if (preferredId) {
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

  async function handleAddStamps(e: React.FormEvent, count = stampsToAdd) {
    e.preventDefault();
    const current = cards.find((c) => c.id === selectedCardId);
    if (!current) return;

    setStampLoading(true);
    setStatus("");
    setErrorStatus("");

    const delta = Math.min(50, Math.max(1, Math.floor(count) || 1));

    const { data: total, error } = await supabase.rpc("add_stamps", { p_card_id: current.id, p_count: delta });
    setStampLoading(false);
    if (error) {
      setErrorStatus(error.message);
      return;
    }

    setStatus(
      `تمت إضافة ${delta} ختم لـ ${current.full_name} (الإجمالي: ${total}).`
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

  async function handleRedeem() {
    const c = cards.find((x) => x.id === selectedCardId);
    if (!c) return;
    setStatus("");
    setErrorStatus("");
    const claimed = c.claimed_tiers || [];
    const tier = [10, 20, 30].find((t) => c.total_stamps >= t && !claimed.includes(t));
    let title = tier ? TIERS[tier] : "";
    let rewardId = "";
    if (!tier) {
      const { data, error } = await supabase.from("custom_rewards").select("id,reward_title")
        .eq("card_id", c.id).eq("is_claimed", false).lte("target_stamps", c.total_stamps)
        .order("target_stamps").limit(1);
      if (error) return setErrorStatus(error.message);
      if (!data?.[0]) return setErrorStatus("لا توجد مكافأة مستحقة لهذا العميل.");
      rewardId = data[0].id;
      title = data[0].reward_title;
    }
    if (!window.confirm(`تسليم "${title}" إلى ${c.full_name}؟`)) return;
    const { error } = tier
      ? await supabase.from("loyalty_cards").update({ claimed_tiers: [...claimed, tier] }).eq("id", c.id)
      : await supabase.from("custom_rewards").update({ is_claimed: true }).eq("id", rewardId);
    if (error) return setErrorStatus(error.message);
    const { error: txError } = await supabase.from("loyalty_transactions")
      .insert({ card_id: c.id, action_type: tier ? "redeem_tier" : "redeem_custom", note: title });
    if (txError) return setErrorStatus(txError.message);
    setStatus(`تم تسليم ${title}.`);
    await loadCards(c.id);
  }

  useEffect(() => {
    const c = cards.find((x) => x.id === selectedCardId);
    setEditName(c?.full_name ?? "");
    setEditPhone(c?.phone ?? "");
  }, [selectedCardId, cards]);

  function handleSearchCustomers(value: string) {
    setSearch(value);
    setSelectedCardId(matches(value)[0]?.id ?? "");
  }

  function matches(value: string) {
    const q = value.trim();
    const d = digits(q);
    return cards.filter((c) => !q || c.full_name.includes(q) || (d !== "" && (c.phone.includes(d) || c.customer_code.includes(d))));
  }

  async function handleEditCustomer() {
    const name = editName.trim();
    const phone = digits(editPhone);
    setStatus("");
    if (name.length < 2 || !/^09\d{8}$/.test(phone)) return setErrorStatus("اكتب اسماً صحيحاً ورقماً من 10 أرقام يبدأ بـ 09.");
    setErrorStatus("");
    const { error } = await supabase.from("loyalty_cards").update({ full_name: name, phone }).eq("id", selectedCardId);
    if (error) return setErrorStatus(error.code === "23505" ? "هذا الرقم مسجل لعميل آخر." : error.message);
    setStatus("تم حفظ بيانات العميل.");
    await loadCards(selectedCardId);
  }

  async function handleDeleteCustomer() {
    const c = cards.find((x) => x.id === selectedCardId);
    if (!c || !window.confirm(`حذف ${c.full_name} وكل أختامه نهائياً؟`)) return;
    setStatus("");
    setErrorStatus("");
    const { error } = await supabase.rpc("delete_customer", { p_card_id: c.id });
    if (error) return setErrorStatus(error.message);
    setSearch("");
    setSelectedCardId(cards.find((x) => x.id !== c.id)?.id ?? "");
    setCards((prev) => prev.filter((x) => x.id !== c.id));
    setStatus("تم حذف العميل.");
  }

  function exportCustomers() {
    const cell = (v: unknown) => `"${String(v).replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`;
    const rows = [["رقم البطاقة", "الاسم", "الهاتف", "الأختام", "المكافآت المستلمة"],
      ...cards.map((c) => [c.customer_code, c.full_name, c.phone, c.total_stamps, (c.claimed_tiers || []).join(" ")])];
    const url = URL.createObjectURL(new Blob(["\ufeff" + rows.map((r) => r.map(cell).join(",")).join("\n")], { type: "text/csv" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `customers-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleDeleteContent(item: StoreContentRow) {
    if (!window.confirm(`حذف "${item.title}"؟`)) return;
    setStatus("");
    setErrorStatus("");
    const { error } = await supabase.from("store_content").delete().eq("id", item.id);
    if (error) return setErrorStatus(error.message);
    setStatus("تم الحذف.");
    await loadContent();
  }

  async function handleAddCustomReward(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedCardId || !customRewardTitle.trim()) return;
    if (customTargetStamps < 40 || customTargetStamps % 10 !== 0) return setErrorStatus("مكافآتك الخاصة تكون عند 40 أو 50 أو 60 ختماً وهكذا.");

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
    setStatus("تمت إضافة المكافأة المخصصة كل 10 أختام بعد الـ30.");
  }

  async function handleUploadGallerySlot(e: React.FormEvent) {
    e.preventDefault();
    if (!galleryFile || !galleryTitle.trim()) return;

    setUploadLoading(true);
    setErrorStatus("");

    const photo = await shrink(galleryFile);
    const ext = photo.name.split(".").pop() || "jpg";
    const filePath = `gallery/${crypto.randomUUID()}.${ext}`;

    const { error: uploadError } = await supabase.storage
      .from("store-media")
      .upload(filePath, photo);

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
      const photo = await shrink(offerFile);
      const ext = photo.name.split(".").pop() || "jpg";
      const path = `offers/${crypto.randomUUID()}.${ext}`;
      const media = supabase.storage.from("store-media");
      const { error: uploadError } = await media.upload(path, photo);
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
        className="min-h-screen bg-[#F8FAFC] text-[#1E293B] flex items-center justify-center p-4"
      >
        <form
          onSubmit={handleLogin}
          className="w-full max-w-sm space-y-3 p-5 rounded-2xl bg-white border border-[#DCE3F0]"
        >
          <h1 className="text-lg font-bold text-[#1D3B8B]">
            لوحة إدارة المعاوي للهاتف النقال
          </h1>
          <input type="email" required aria-label="البريد الإلكتروني" placeholder="البريد الإلكتروني" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full p-2.5 rounded-xl bg-[#F1F5FB] border border-[#C5CFE3]" />
          <input type="password" required aria-label="كلمة المرور" placeholder="كلمة المرور" value={password} onChange={(e) => setPassword(e.target.value)} className="w-full p-2.5 rounded-xl bg-[#F1F5FB] border border-[#C5CFE3]" />
          <button className="w-full py-2.5 rounded-xl bg-[#2563EB] text-white font-bold">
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
    <Shell subtitle="لوحة الإدارة">
      {selectedCard && new URLSearchParams(window.location.search).get("scan") === selectedCard.customer_code && (
        <div className="rounded-[22px] p-5 text-center text-white bg-gradient-to-br from-[#0F172A] to-[#1D3B8B] border border-[#E8C36A]">
          <p className="text-[#E8C36A]">تم مسح البطاقة</p>
          <b className="text-xl">{selectedCard.full_name}</b>
          <p className="mb-3">{selectedCard.total_stamps} ختم</p>
          <button type="button" disabled={isBusy} className={btn.primary} onClick={(e) => { setStampsToAdd(1); handleAddStamps(e, 1); }}>إضافة ختم الآن</button>
        </div>
      )}
      <button type="button" disabled={registerLoading} onClick={() => { setRegisterError(""); setShowRegisterModal(true); }} className={btn.navy}>
        <Icon n="add" />تسجيل عميل جديد
      </button>

      {status && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-500/40 text-xs text-emerald-800">
          {status}
        </div>
      )}

      {errorStatus && (
        <div className="p-3 rounded-xl bg-[#FDECEC] border border-rose-500/40 text-xs text-[#9B1C1C]">
          {errorStatus}
        </div>
      )}

      <form
        onSubmit={(e) => handleAddStamps(e)}
        className="p-4 rounded-2xl bg-white border border-[#DCE3F0] space-y-3"
      >
        <h2 className="font-bold text-[#1D3B8B]">
          إضافة أختام تراكمية (بدون تصفير)
        </h2>
        <input type="search" aria-label="ابحث عن عميل" placeholder="ابحث بالاسم أو الهاتف أو الكود" value={search} onChange={(e) => handleSearchCustomers(e.target.value)} className="w-full p-2.5 rounded-xl bg-[#F1F5FB] border border-[#C5CFE3]" />
        <select
          value={selectedCardId}
          onChange={(e) => setSelectedCardId(e.target.value)}
          className="w-full p-2.5 rounded-xl bg-[#F1F5FB] border border-[#C5CFE3]"
        >
          {matches(search).map((c) => (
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
            className="w-full sm:w-32 p-2.5 rounded-xl bg-[#F1F5FB] border border-[#C5CFE3]"
          />
          <button
            type="submit"
            disabled={isBusy || !selectedCard}
            className="flex-1 py-2.5 px-4 rounded-xl bg-[#2563EB] text-white font-bold disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {stampLoading ? "جاري الإضافة..." : "إضافة الأختام"}
          </button>
          <button
            type="button"
            disabled={
              isBusy || !selectedCard || (selectedCard?.total_stamps ?? 0) === 0
            }
            onClick={handleUndoLastStamp}
            className="py-2.5 px-4 rounded-xl bg-[#FDECEC] text-[#9B1C1C] font-bold disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {undoLoading ? "جاري التراجع..." : "تراجع عن آخر ختم"}
          </button>
        </div>
      </form>

      {selectedCard && <AdminRepairs cardId={selectedCard.id} name={selectedCard.full_name} phone={selectedCard.phone} />}
      <Stats refresh={cards} />

      {selectedCard && (
        <div className="p-4 rounded-2xl bg-white border border-[#DCE3F0] space-y-3">
          <h2 className="font-bold text-[#1D3B8B]">تعديل بيانات العميل</h2>
          <input aria-label="اسم العميل" value={editName} onChange={(e) => setEditName(e.target.value)} className="w-full p-2.5 rounded-xl bg-[#F1F5FB] border border-[#C5CFE3]" />
          <input aria-label="هاتف العميل" type="tel" value={editPhone} onChange={(e) => setEditPhone(e.target.value)} className="w-full p-2.5 rounded-xl bg-[#F1F5FB] border border-[#C5CFE3]" />
          <div className="flex gap-2">
            <button type="button" onClick={handleEditCustomer} className={btn.navy}>حفظ التعديل</button>
            <button type="button" onClick={handleDeleteCustomer} className={btn.danger}>حذف العميل</button>
          </div>
        </div>
      )}

      <form
        onSubmit={handleAddCustomReward}
        className="p-4 rounded-2xl bg-white border border-[#DCE3F0] space-y-3"
      >
        <h2 className="font-bold text-[#1D3B8B]">
          مكافأة مخصصة كل 10 أختام بعد الـ30
        </h2>
        <div className="grid grid-cols-3 gap-2">
          <input
            type="number"
            min={40}
            step={10}
            value={customTargetStamps}
            onChange={(e) => setCustomTargetStamps(Number(e.target.value))}
            className="p-2.5 rounded-xl bg-[#F1F5FB] border border-[#C5CFE3]"
          />
          <input
            type="text"
            placeholder="عنوان المكافأة المخصصة"
            value={customRewardTitle}
            onChange={(e) => setCustomRewardTitle(e.target.value)}
            className="col-span-2 p-2.5 rounded-xl bg-[#F1F5FB] border border-[#C5CFE3]"
          />
        </div>
        <button
          type="submit"
          disabled={rewardLoading}
          className="w-full py-2.5 rounded-xl bg-[#1D3B8B] text-white font-bold disabled:opacity-50"
        >
          {rewardLoading ? "جاري الحفظ..." : "حفظ المكافأة المخصصة"}
        </button>
      </form>

      <form
        onSubmit={handleUploadGallerySlot}
        className="p-4 rounded-2xl bg-white border border-[#DCE3F0] space-y-3"
      >
        <h2 className="font-bold text-[#1D3B8B]">معرض صور المحل (4 خانات)</h2>
        <select
          value={slotIndex}
          onChange={(e) => setSlotIndex(Number(e.target.value))}
          className="w-full p-2.5 rounded-xl bg-[#F1F5FB] border border-[#C5CFE3]"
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
          className="w-full p-2.5 rounded-xl bg-[#F1F5FB] border border-[#C5CFE3]"
        />
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={(e) => setGalleryFile(e.target.files?.[0] || null)}
          className="w-full text-xs text-slate-600"
        />
        <button
          type="submit"
          disabled={uploadLoading}
          className="w-full py-2.5 rounded-xl bg-[#2563EB] text-white font-bold disabled:opacity-50"
        >
          {uploadLoading ? "جاري الرفع..." : "رفع وتحديث الخانة"}
        </button>
      </form>

      <form
        onSubmit={handleAddOffer}
        className="p-4 rounded-2xl bg-white border border-[#DCE3F0] space-y-3"
      >
        <h2 className="font-bold text-[#1D3B8B]">إضافة عرض جديد</h2>
        <input
          type="text"
          placeholder="عنوان العرض"
          value={offerTitle}
          onChange={(e) => setOfferTitle(e.target.value)}
          className="w-full p-2.5 rounded-xl bg-[#F1F5FB] border border-[#C5CFE3]"
        />
        <textarea
          placeholder="تفاصيل العرض"
          value={offerDesc}
          onChange={(e) => setOfferDesc(e.target.value)}
          className="w-full p-2.5 rounded-xl bg-[#F1F5FB] border border-[#C5CFE3]"
        />
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          aria-label="صورة العرض (اختيارية)"
          onChange={(e) => setOfferFile(e.target.files?.[0] || null)}
          className="w-full text-xs text-slate-600"
        />
        <button
          type="submit"
          disabled={offerLoading}
          className="w-full py-2.5 rounded-xl bg-[#1D3B8B] text-white font-bold disabled:opacity-50"
        >
          {offerLoading ? "جاري النشر..." : "نشر العرض"}
        </button>
        <div className="text-xs text-slate-600">
          العروض النشطة: {offers.length}
        </div>
      </form>

      {[...gallery, ...offers].map((item) => (
        <div key={item.id} className="flex items-center justify-between gap-2 p-3 rounded-xl bg-white border border-[#DCE3F0] text-sm">
          <span>{item.content_type === "offer" ? "عرض" : "صورة"}: {item.title}</span>
          <button type="button" onClick={() => handleDeleteContent(item)} className="px-3 py-2 rounded-lg bg-[#FDECEC] text-[#9B1C1C]">حذف</button>
        </div>
      ))}

      {showRegisterModal && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div
            dir="rtl"
            className="w-full max-w-md rounded-2xl bg-white border border-[#DCE3F0] p-5 space-y-4"
          >
            <h2 className="text-lg font-bold text-[#1D3B8B]">تسجيل عميل جديد</h2>
            <form onSubmit={handleAdminRegister} className="space-y-3">
              <input
                type="text"
                required
                placeholder="الاسم الكامل"
                value={newFullName}
                onChange={(e) => setNewFullName(e.target.value)}
                className="w-full p-2.5 rounded-xl bg-[#F1F5FB] border border-[#C5CFE3]"
              />
              <input
                type="tel"
                required
                placeholder="رقم الهاتف"
                value={newPhone}
                onChange={(e) => setNewPhone(e.target.value)}
                className="w-full p-2.5 rounded-xl bg-[#F1F5FB] border border-[#C5CFE3]"
              />
              {registerError && (
                <div className="p-2.5 rounded-xl bg-[#FDECEC] border border-rose-500/40 text-xs text-[#9B1C1C]">
                  {registerError}
                </div>
              )}
              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={registerLoading}
                  className="flex-1 py-2.5 rounded-xl bg-[#2563EB] text-white font-bold disabled:opacity-50"
                >
                  {registerLoading ? "جاري التسجيل..." : "تسجيل"}
                </button>
                <button
                  type="button"
                  disabled={registerLoading}
                  onClick={() => setShowRegisterModal(false)}
                  className="px-4 py-2.5 rounded-xl bg-[#F1F5FB] text-[#1E293B] disabled:opacity-50"
                >
                  إلغاء
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      <button type="button" onClick={handleRedeem} disabled={isBusy || !selectedCard} className={btn.soft}>
        <Icon n="gift" />تسليم المكافأة
      </button>
      <button type="button" onClick={exportCustomers} className={btn.soft}>تنزيل نسخة من قائمة العملاء</button>
      <button type="button" onClick={async () => { await supabase.auth.signOut(); window.location.href = "/"; }} className={btn.dark}>
        <Icon n="lock" />خروج
      </button>
    </Shell>
  );
}
