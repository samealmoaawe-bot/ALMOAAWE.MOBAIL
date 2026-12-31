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
    <div dir="rtl" className="min-h-screen bg-[#07111f] text-white flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md bg-slate-900 border border-amber-400/30 rounded-2xl p-6 shadow-xl">
        <div className="text-center mb-6">
          <h1 className="text-2xl font-bold text-amber-400">المعاوي للهاتف النقال</h1>
          <p className="text-sm text-slate-300 mt-1">تسجيل بطاقة ولاء جديدة</p>
        </div>

        {registeredCard ? (
          <div className="space-y-4 text-center">
            <div className="bg-emerald-900/40 border border-emerald-500/50 rounded-xl p-4">
              <p className="text-emerald-300 font-semibold">تم تسجيل بطاقتك بنجاح!</p>
              <p className="text-lg font-bold mt-2">{registeredCard.full_name}</p>
              <p className="text-sm text-slate-300">{registeredCard.phone}</p>
              <div className="mt-3 py-2 px-4 bg-slate-900 rounded-lg border border-amber-400/50 inline-block">
                <span className="text-xs text-slate-400 block">كود البطاقة الخاص بك</span>
                <span className="text-2xl font-extrabold text-amber-400 tracking-wider">
                  {registeredCard.customer_code}
                </span>
              </div>
            </div>

            <a
              href={`/?code=${encodeURIComponent(registeredCard.customer_code)}`}
              className="block w-full py-3 rounded-xl bg-amber-400 text-slate-900 font-bold hover:bg-amber-300 transition"
            >
              عرض بطاقتي الآن
            </a>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm text-slate-300 mb-1">الاسم الكامل</label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="مثال: سامي سعيد"
                className="w-full px-4 py-3 rounded-xl bg-slate-800 border border-slate-700 text-white focus:outline-none focus:border-amber-400"
              />
            </div>

            <div>
              <label className="block text-sm text-slate-300 mb-1">رقم الهاتف</label>
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="09XXXXXXXX"
                className="w-full px-4 py-3 rounded-xl bg-slate-800 border border-slate-700 text-white focus:outline-none focus:border-amber-400"
              />
            </div>

            {errorMsg && (
              <div className="p-3 rounded-xl bg-red-900/40 border border-red-500/50 text-red-200 text-sm">
                {errorMsg}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-xl bg-amber-400 text-slate-900 font-bold hover:bg-amber-300 disabled:opacity-50 disabled:cursor-not-allowed transition"
            >
              {loading ? "جاري التسجيل..." : "تسجيل"}
            </button>

            <div className="text-center pt-2">
              <a href="/" className="text-sm text-slate-300 hover:text-amber-400 underline">
                رجوع
              </a>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
