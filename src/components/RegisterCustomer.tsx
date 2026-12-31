import { Shell, Icon, box, input, btn } from "./ui";
import React, { useState } from "react";
import { supabase } from "../lib/supabase";
import { digits } from "../lib/digits";

export function RegisterCustomer() {
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [registeredCard, setRegisteredCard] = useState<{
    customer_code: string;
    full_name: string;
    phone: string;
  } | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmedName = fullName.trim();
    const trimmedPhone = digits(phone);
    if (!trimmedName || !trimmedPhone) return;

    setLoading(true);
    setErrorMsg("");

    const { data, error } = await supabase.rpc("register_customer", {
      p_full_name: trimmedName,
      p_phone: trimmedPhone,
      p_ref: new URLSearchParams(window.location.search).get("ref"),
    });

    setLoading(false);

    if (error) {
      setErrorMsg(error.message);
      return;
    }

    const cardData = Array.isArray(data) ? data[0] : data;
    if (cardData) {
      setRegisteredCard({
        customer_code: cardData.customer_code,
        full_name: cardData.full_name ?? trimmedName,
        phone: cardData.phone ?? trimmedPhone,
      });
    } else {
      setErrorMsg("تم التسجيل ولكن لم يتم إرجاع بيانات البطاقة.");
    }
  }

  return (
    <Shell subtitle="تسجيل عميل جديد" active="home">
      <div className={box + " self-center text-[#2563EB] !rounded-full"}><Icon n="user" s={56} /></div>
      {registeredCard ? (
        <>
          <div className={box + " text-center"}>
            <p>تم تسجيل بطاقتك بنجاح</p>
            <b className="text-lg">{registeredCard.full_name}</b>
            <p className="text-sm mt-2">كود البطاقة</p>
            <b className="text-3xl text-[#1D3B8B]">{registeredCard.customer_code}</b>
          </div>
          <a href={`/?code=${encodeURIComponent(registeredCard.customer_code)}`} className={btn.primary}>عرض بطاقتي الآن</a>
        </>
      ) : (
        <form onSubmit={handleSubmit} className="flex flex-col gap-3">
          <label htmlFor="n" className="text-sm">الاسم الكامل</label>
          <input id="n" required value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="اكتب اسمك" className={input} />
          <label htmlFor="p" className="text-sm">رقم الهاتف</label>
          <input id="p" type="tel" required value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="09XXXXXXXX" className={input} />
          {errorMsg && <p role="alert" className="rounded-[14px] bg-[#FDECEC] text-[#9B1C1C] p-3 text-sm">{errorMsg}</p>}
          <button disabled={loading} className={btn.primary}><Icon n="stamp" />{loading ? "جاري التسجيل..." : "تسجيل"}</button>
          <p className="text-sm text-center">بعد التسجيل يظهر لك رقم بطاقتك مباشرة، فاحفظه.<br />نستخدم اسمك ورقمك لبطاقة الولاء فقط.</p>
        </form>
      )}
    </Shell>
  );
}
