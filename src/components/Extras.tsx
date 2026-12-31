import { useEffect, useState } from "react";
import qrcode from "qrcode-generator";
import { supabase } from "../lib/supabase";
import { box, input, btn, Icon } from "./ui";

export interface Repair { id: string; device: string; note: string | null; status: number }
const STEPS = ["استلمنا الجهاز", "قيد الفحص", "قيد الإصلاح", "جاهز للاستلام", "تم التسليم"];
const wa = (phone: string, text: string) => `https://wa.me/218${phone.slice(1)}?text=${encodeURIComponent(text)}`;
const lux = "rounded-[22px] p-5 text-white bg-gradient-to-br from-[#0F172A] via-[#1D3B8B] to-[#0F172A] border border-[#E8C36A]/60 shadow-xl";

export function MemberCard({ name, code, stamps }: { name: string; code: string; stamps: number }) {
  const qr = qrcode(0, "M");
  qr.addData(`${window.location.origin}/admin?scan=${code}`);
  qr.make();
  return (
    <div className={lux}>
      <div className="flex justify-between items-center text-[#E8C36A] text-sm">
        <span>بطاقة عضوية المعاوي</span><Icon n="phone" />
      </div>
      <div className="flex items-center justify-between gap-3 mt-4">
        <div>
          <h2 className="text-xl font-bold">{name}</h2>
          <p className="text-3xl font-bold tracking-[0.25em] text-[#E8C36A] my-2" dir="ltr">{code}</p>
          <p className="text-sm">رصيدك {stamps} ختم</p>
        </div>
        <img src={qr.createDataURL(5, 8)} alt="رمز بطاقتك" className="w-28 h-28 rounded-xl bg-white" />
      </div>
      <p className="text-xs text-slate-300 mt-3">أظهر الرمز للموظف ليضيف ختمك</p>
    </div>
  );
}

export function RepairTracker({ repairs }: { repairs: Repair[] }) {
  return (
    <>
      {repairs.map((r) => (
        <div key={r.id} className={lux}>
          <div className="flex justify-between"><b>{r.device}</b><span className="text-[#E8C36A] text-sm">{STEPS[r.status]}</span></div>
          <ol className="grid grid-cols-4 mt-4">
            {STEPS.slice(0, 4).map((s, i) => (
              <li key={s} className="flex flex-col items-center gap-1 text-[10px] text-center">
                <span className={`w-9 h-9 rounded-full flex items-center justify-center ${i <= r.status ? "bg-[#E8C36A] text-[#0F172A]" : "border border-slate-500"} ${i === r.status ? "ring-4 ring-[#E8C36A]/30 motion-safe:animate-pulse" : ""}`}>
                  {i <= r.status ? <Icon n="stamp" s={18} /> : i + 1}
                </span>
                {s}
              </li>
            ))}
          </ol>
          {r.note && <p className="text-sm mt-3">{r.note}</p>}
        </div>
      ))}
    </>
  );
}

export function Invite({ code }: { code: string }) {
  const text = `سجّل في بطاقة ولاء المعاوي للهاتف النقال من هنا: ${window.location.origin}/register?ref=${code}`;
  return (
    <div className={box + " border-[#E8C36A]"}>
      <b>ادعُ صديقاً واكسب ختماً</b>
      <p className="text-sm mb-3">يصلك الختم عند أول شراء أو صيانة لصديقك.</p>
      <a href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noopener noreferrer" className={btn.navy}><Icon n="chat" />أرسل الدعوة</a>
    </div>
  );
}

export function AdminRepairs({ cardId, name, phone }: { cardId: string; name: string; phone: string }) {
  const [list, setList] = useState<Repair[]>([]);
  const [device, setDevice] = useState("");
  const [error, setError] = useState("");

  async function load() {
    const { data, error } = await supabase.from("repairs").select("id,device,note,status").eq("card_id", cardId).lt("status", 4).order("created_at", { ascending: false });
    if (error) setError(error.message);
    else setList(data);
  }
  useEffect(() => { setList([]); setError(""); load(); }, [cardId]);

  async function run(q: PromiseLike<{ error: { message: string } | null }>) {
    setError("");
    const { error } = await q;
    if (error) return setError(error.message);
    await load();
  }

  return (
    <div className={box + " space-y-3"}>
      <h2 className="font-bold text-[#1D3B8B]">صيانة {name}</h2>
      {list.map((r) => (
        <div key={r.id} className="space-y-2 border-t border-[#DCE3F0] pt-2">
          <b>{r.device}</b>
          <select aria-label="حالة الجهاز" value={r.status} className={input}
            onChange={(e) => run(supabase.from("repairs").update({ status: Number(e.target.value), updated_at: new Date().toISOString() }).eq("id", r.id))}>
            {STEPS.map((s, i) => <option key={s} value={i}>{s}</option>)}
          </select>
          {r.status === 3 && (
            <a href={wa(phone, `السلام عليكم ${name}، جهازك ${r.device} جاهز للاستلام من المعاوي للهاتف النقال.`)} target="_blank" rel="noopener noreferrer" className={btn.whatsapp}>أبلغ العميل بالواتساب</a>
          )}
        </div>
      ))}
      <input aria-label="نوع الجهاز والعطل" placeholder="الجهاز والعطل، مثل: آيفون 13، شاشة" value={device} onChange={(e) => setDevice(e.target.value)} className={input} />
      <button type="button" className={btn.navy} disabled={!device.trim()}
        onClick={() => { run(supabase.from("repairs").insert({ card_id: cardId, device: device.trim() })); setDevice(""); }}>استلام جهاز للصيانة</button>
      {error && <p role="alert" className="text-sm text-[#9B1C1C]">{error}</p>}
    </div>
  );
}

interface S { total: number; new30: number; stamps30: number; redeemed30: number; repairs: number; referrals: number; inactive: { full_name: string; phone: string }[] }
export function Stats({ refresh }: { refresh: unknown }) {
  const [s, setS] = useState<S | null>(null);
  useEffect(() => { supabase.rpc("admin_stats").then(({ data }) => setS(data)); }, [refresh]);
  if (!s) return null;
  const tiles: [string, number][] = [["إجمالي العملاء", s.total], ["جدد خلال 30 يوماً", s.new30], ["أختام خلال 30 يوماً", s.stamps30], ["مكافآت مسلمة", s.redeemed30], ["أجهزة في الصيانة", s.repairs], ["عملاء بدعوة", s.referrals]];
  return (
    <div className={lux}>
      <b className="text-[#E8C36A]">لوحة الأرقام</b>
      <div className="grid grid-cols-3 gap-2 mt-3">
        {tiles.map(([t, v]) => (
          <div key={t} className="rounded-xl bg-white/10 p-3 text-center"><div className="text-2xl font-bold">{v}</div><div className="text-[11px]">{t}</div></div>
        ))}
      </div>
      <details className="mt-3 text-sm">
        <summary>لم يزوروك منذ 60 يوماً ({s.inactive.length})</summary>
        {s.inactive.map((c) => (
          <a key={c.phone} href={wa(c.phone, `السلام عليكم ${c.full_name}، اشتقنا لزيارتك في المعاوي للهاتف النقال.`)} target="_blank" rel="noopener noreferrer" className="block underline py-1">{c.full_name}: راسله</a>
        ))}
      </details>
    </div>
  );
}
