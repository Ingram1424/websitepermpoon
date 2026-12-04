"use client";
import { useEffect, useRef, useState } from "react";
import { serviceOptions } from "@/lib/content";
import { StarPicker } from "./Stars";
import { PREFILL_EVENT, PREFILL_KEY, type Prefill } from "@/lib/contact";

async function send(url: string, body: Record<string, unknown>) {
  let r: Response;
  try {
    r = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  } catch {
    return { ok: false as const, message: "เชื่อมต่อไม่ได้ ตรวจสอบอินเทอร์เน็ตแล้วลองใหม่อีกครั้ง" }; // network error: never leave the button stuck on "กำลังส่ง..."
  }
  const j = await r.json().catch(() => ({}));
  return r.ok ? { ok: true as const, message: j.message as string | undefined } : { ok: false as const, message: (j.error as string) || "ส่งข้อมูลไม่สำเร็จ ลองใหม่อีกครั้ง" };
}

function useSubmit(url: string) {
  const [state, setState] = useState<{ busy: boolean; msg?: string; ok?: boolean }>({ busy: false });
  return {
    state,
    submit: async (e: React.FormEvent<HTMLFormElement>) => {
      e.preventDefault();
      const form = e.currentTarget;
      setState({ busy: true });
      const res = await send(url, Object.fromEntries(new FormData(form)));
      setState({ busy: false, ok: res.ok, msg: res.ok ? res.message ?? "ส่งข้อมูลสำเร็จ! ทีมงานจะติดต่อกลับโดยเร็ว" : res.message });
      if (res.ok) form.reset();
    },
  };
}

const Label = ({ t, children }: { t: string; children: React.ReactNode }) => <label className="block font-mono text-xs font-bold uppercase tracking-wider text-accent">{t}<div className="mt-1.5 font-sans text-base font-normal normal-case tracking-normal text-fg">{children}</div></label>;
const Status = ({ s }: { s: { msg?: string; ok?: boolean } }) => s.msg ? <p role="status" className={`mt-3 text-sm font-bold ${s.ok ? "text-accent" : "text-red-600"}`}>{s.msg}</p> : null;
const Honeypot = () => <input name="website" tabIndex={-1} autoComplete="off" aria-hidden className="hidden" />;

export function InquiryForm() {
  const { state, submit } = useSubmit("/api/inquiries");
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    const apply = ({ service, details }: Prefill) => {
      const f = ref.current;
      if (!f) return;
      if (service) { const sel = f.elements.namedItem("service") as HTMLSelectElement | null; if (sel && [...sel.options].some((o) => o.value === service)) sel.value = service; }
      if (details) ((f.elements.namedItem("details") as HTMLTextAreaElement).value = details);
    };
    try { const saved = sessionStorage.getItem(PREFILL_KEY); if (saved) { sessionStorage.removeItem(PREFILL_KEY); apply(JSON.parse(saved) as Prefill); } } catch { /* ignore */ }
    const on = (e: Event) => apply((e as CustomEvent<Prefill>).detail ?? {});
    window.addEventListener(PREFILL_EVENT, on);
    return () => window.removeEventListener(PREFILL_EVENT, on);
  }, []);
  return (
    <form ref={ref} onSubmit={submit} className="sheet space-y-4 p-5 sm:p-7 md:p-9">
      <h3 className="font-display text-xl font-extrabold">ลงทะเบียนขอนัดหมายสำรวจหน้างาน</h3>
      <p className="text-sm text-muted">กรอกแค่ชื่อ เบอร์โทร และพื้นที่ วิศวกรจะโทรกลับภายใน 24 ชม. <b className="text-accent">ฟรี ไม่มีข้อผูกมัด</b></p>
      <Honeypot />
      <div className="grid gap-4 md:grid-cols-2">
        <Label t="ชื่อ - นามสกุล *"><input name="name" required maxLength={120} className="field" /></Label>
        <Label t="เบอร์โทรศัพท์ *"><input name="phone" required type="tel" minLength={6} maxLength={30} className="field" /></Label>
        <Label t="LINE ID"><input name="lineId" maxLength={60} className="field" /></Label>
        <Label t="บริการที่สนใจ *"><select name="service" required className="field">{serviceOptions.map((o) => <option key={o}>{o}</option>)}</select></Label>
      </div>
      <Label t="สถานที่ตั้งหน้างาน (เขต / จังหวัด) *"><input name="location" required maxLength={200} className="field" /></Label>
      <Label t="รายละเอียดเพิ่มเติม"><textarea name="details" rows={4} maxLength={2000} className="field" /></Label>
      <button disabled={state.busy} className="btn btn-accent w-full disabled:opacity-60">{state.busy ? "กำลังส่ง..." : "ส่งข้อมูลขอนัดสำรวจฟรี"}</button>
      <Status s={state} />
      <p className="text-xs text-muted">เราใช้ข้อมูลนี้เพื่อติดต่อกลับเรื่องงานของคุณเท่านั้น ไม่เปิดเผยหรือส่งต่อให้บุคคลอื่น</p>
    </form>
  );
}

export function ReviewForm() {
  const { state, submit } = useSubmit("/api/reviews");
  return (
    <form onSubmit={submit} className="sheet space-y-4 p-5 sm:p-7 md:p-9">
      <h3 className="font-display text-xl font-extrabold">เขียนรีวิวผลงาน</h3>
      <Honeypot />
      <div className="grid gap-4 md:grid-cols-2">
        <Label t="ชื่อ - นามสกุลของคุณ *"><input name="name" required maxLength={120} className="field" /></Label>
        <Label t="โครงการ / บริการที่ใช้"><input name="role" maxLength={160} className="field" /></Label>
      </div>
      <Label t="คะแนนความพึงพอใจ"><StarPicker labels={{ 5: "5 ดาว (ยอดเยี่ยม ประทับใจมาก)", 4: "4 ดาว (ดีมาก ส่งงานตรงเวลา)", 3: "3 ดาว (ปานกลาง)" }} /></Label>
      <Label t="ข้อความรีวิว *"><textarea name="comment" required minLength={5} maxLength={1500} rows={4} className="field" /></Label>
      <button disabled={state.busy} className="btn btn-accent w-full disabled:opacity-60">{state.busy ? "กำลังส่ง..." : "ส่งรีวิว"}</button>
      <Status s={state} />
    </form>
  );
}
