"use client";
import { StarPicker, Stars } from "@/components/Stars";
import { useCallback, useEffect, useRef, useState } from "react";
import { NO_FOCUS, type Focus, type Hero, type PageContent, type Service, type Site } from "@/lib/content";
import { focusStyle, photoOfService } from "@/lib/photos";
import type { ProjectDTO, ReviewDTO } from "@/lib/data";

type Inquiry = { id: string; name: string; phone: string; lineId: string | null; service: string; location: string; details: string | null; status: string; createdAt: string };
type TabId = "home" | "inquiries" | "projects" | "reviews" | "hero" | "services" | "site" | "content" | "security";
type Say = (ok: boolean, t: string) => void;

const NAV: { group: string; items: { id: TabId; label: string; hint: string }[] }[] = [
  { group: "ภาพรวม", items: [{ id: "home", label: "หน้าหลัก", hint: "สรุปสิ่งที่ต้องทำวันนี้" }] },
  { group: "ลูกค้า", items: [
    { id: "inquiries", label: "ลูกค้าติดต่อ", hint: "คนที่กรอกฟอร์มนัดสำรวจ" },
    { id: "reviews", label: "รีวิวลูกค้า", hint: "อนุมัติหรือซ่อนรีวิว" },
  ] },
  { group: "เนื้อหาบนเว็บ", items: [
    { id: "projects", label: "ผลงาน", hint: "เพิ่ม แก้ไข ลบผลงาน" },
    { id: "hero", label: "หน้าแรก", hint: "พาดหัว ตัวเลขความน่าเชื่อถือ" },
    { id: "services", label: "บริการ", hint: "เพิ่ม แก้ไข ลบบริการ รูปภาพ และรายละเอียด" },
    { id: "content", label: "เนื้อหาเว็บไซต์", hint: "เกี่ยวกับเรา ขั้นตอน การันตี คำถามที่พบบ่อย พื้นที่บริการ แผนที่" },
    { id: "site", label: "ข้อมูลติดต่อ & ราคา", hint: "เบอร์โทร LINE เรทประเมินราคา" },
  ] },
  { group: "ระบบ", items: [{ id: "security", label: "รหัสผ่าน", hint: "เปลี่ยนรหัสเข้าหลังบ้าน" }] },
];
const TITLES = Object.fromEntries(NAV.flatMap((g) => g.items.map((i) => [i.id, i]))) as unknown as Record<TabId, { label: string; hint: string }>;

async function api<T = Record<string, unknown>>(url: string, method = "GET", body?: unknown): Promise<T & { success: boolean; error?: string }> {
  let r: Response;
  try {
    r = await fetch(url, { method, headers: body && !(body instanceof FormData) ? { "content-type": "application/json" } : undefined, body: body instanceof FormData ? body : body ? JSON.stringify(body) : undefined });
  } catch {
    return { success: false, error: "เชื่อมต่อไม่ได้ ตรวจสอบอินเทอร์เน็ตแล้วลองใหม่" } as never; // network error: callers always get a result, so "busy" states reset
  }
  // Session expired: tell the app so it shows the login screen instead of a generic error (a wrong password on login is also 401, so skip that call).
  if (r.status === 401 && !url.endsWith("/login")) window.dispatchEvent(new Event("pp-unauth"));
  return r.json().catch(() => ({ success: false, error: "เซิร์ฟเวอร์ไม่ตอบกลับ" }));
}

function useList<T>(url: string, say: Say) {
  const [items, setItems] = useState<T[]>([]);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let on = true;
    api<{ items: T[] }>(url).then((r) => { if (!on) return; if (r.success) setItems(r.items); else say(false, r.error ?? "โหลดไม่สำเร็จ"); });
    return () => { on = false; };
  }, [url, tick, say]);
  return { items, reload: () => setTick((n) => n + 1) };
}

type SaveState = { phase: "idle" | "saving" | "ok" | "err"; msg: string };
/** Result of the last save, shown on the save button itself: green on success, red on failure (message next to it), back to normal after a few seconds. */
export function useSaveState() {
  const [st, setSt] = useState<SaveState>({ phase: "idle", msg: "" });
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const run = async (fn: () => Promise<{ success: boolean; error?: string }>) => {
    clearTimeout(timer.current); setSt({ phase: "saving", msg: "" });
    let r: { success: boolean; error?: string };
    try { r = await fn(); } catch { r = { success: false, error: "เชื่อมต่อระบบไม่ได้" }; }
    setSt(r.success ? { phase: "ok", msg: "" } : { phase: "err", msg: r.error || "ไม่ทราบสาเหตุ" });
    timer.current = setTimeout(() => setSt({ phase: "idle", msg: "" }), r.success ? 4000 : 10000);
    return r.success;
  };
  useEffect(() => () => clearTimeout(timer.current), []);
  return [st, run] as const;
}
export function SaveButton({ label, st, type = "submit", onClick, disabled, className = "" }: { label: string; st: SaveState; type?: "submit" | "button"; onClick?: () => void; disabled?: boolean; className?: string }) {
  const tone = st.phase === "ok" ? "bg-emerald-600 text-white hover:bg-emerald-700" : st.phase === "err" ? "bg-red-600 text-white hover:bg-red-700" : "btn-accent";
  const text = st.phase === "saving" ? "กำลังบันทึก..." : st.phase === "ok" ? "บันทึกสำเร็จ ✓" : st.phase === "err" ? "บันทึกไม่สำเร็จ ✕" : label;
  return (
    <span className="inline-flex flex-wrap items-center gap-3" aria-live="polite">
      <button type={type} onClick={onClick} disabled={st.phase === "saving" || disabled} className={`btn ${tone} transition-colors disabled:opacity-60 ${className}`}>{text}</button>
      {st.phase === "err" && <span role="alert" className="text-sm font-semibold text-red-700">{st.msg}</span>}
    </span>
  );
}

/**
 * Frames a photo the way it will look on the site: drag (or tap) on the preview to choose which part to show,
 * use the sliders for fine control and zoom. `aspect` is the shape of the frame on the page.
 */
export function ImageAdjuster({ src, alt, value, onChange, aspect = "4 / 3" }: { src: string; alt: string; value: Focus; onChange: (f: Focus) => void; aspect?: string }) {
  const frame = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);
  const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
  const pick = (e: React.PointerEvent) => {
    const r = frame.current?.getBoundingClientRect(); if (!r || !r.width || !r.height) return;
    onChange({ ...value, x: Math.round(clamp(((e.clientX - r.left) / r.width) * 100, 0, 100)), y: Math.round(clamp(((e.clientY - r.top) / r.height) * 100, 0, 100)) });
  };
  const changed = value.x !== 50 || value.y !== 50 || value.zoom !== 1;
  return (
    <div>
      <div ref={frame} style={{ aspectRatio: aspect }} className="relative cursor-crosshair touch-none select-none overflow-hidden border border-line bg-panel2"
        onPointerDown={(e) => { dragging.current = true; e.currentTarget.setPointerCapture(e.pointerId); pick(e); }}
        onPointerMove={(e) => { if (dragging.current) pick(e); }}
        onPointerUp={() => { dragging.current = false; }} onPointerCancel={() => { dragging.current = false; }}>
        <img src={src} alt={alt} draggable={false} className="h-full w-full object-cover" style={focusStyle(value)} />
        <span aria-hidden className="pointer-events-none absolute h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-accent/40 shadow" style={{ left: `${value.x}%`, top: `${value.y}%` }} />
      </div>
      <p className="mt-2 text-xs text-muted">ลากหรือแตะบนรูปเพื่อเลือกส่วนที่อยากให้เห็น (กรอบนี้คือสัดส่วนเดียวกับที่แสดงบนเว็บ)</p>
      <div className="mt-3 space-y-2">
        {([["ซูม", "zoom", 1, 3, 0.05], ["ซ้าย–ขวา", "x", 0, 100, 1], ["บน–ล่าง", "y", 0, 100, 1]] as const).map(([label, k, min, max, step]) => (
          <label key={k} className="flex items-center gap-3 text-xs font-bold">
            <span className="w-16 shrink-0">{label}</span>
            <input type="range" min={min} max={max} step={step} value={value[k]} onChange={(e) => onChange({ ...value, [k]: Number(e.target.value) })} className="flex-1 accent-[var(--accent)]" aria-label={label} />
            <span className="w-10 text-right font-mono font-normal text-muted">{k === "zoom" ? `${value.zoom.toFixed(2)}×` : `${value[k]}%`}</span>
          </label>
        ))}
      </div>
      <button type="button" disabled={!changed} onClick={() => onChange({ ...NO_FOCUS })} className={`${btnSm} btn-ghost mt-3 disabled:opacity-30`}>รีเซ็ตการปรับรูป</button>
    </div>
  );
}

const btnSm = "btn !px-4 !py-2 text-sm";
const btnDanger = "border border-red-300 px-4 py-2 text-sm font-bold text-red-700 transition hover:bg-red-50";
const Field = ({ l, hint, children }: { l: string; hint?: string; children: React.ReactNode }) => (
  <label className="block"><span className="text-sm font-bold">{l}</span>{hint && <span className="mt-0.5 block text-xs text-muted">{hint}</span>}<div className="mt-1.5 font-normal">{children}</div></label>
);
const Card = ({ title, hint, children, className = "" }: { title?: string; hint?: string; children: React.ReactNode; className?: string }) => (
  <section className={`border border-line bg-white p-4 sm:p-6 ${className}`}>{title && <header className="mb-5 border-b border-line pb-4"><h2 className="font-display text-lg font-extrabold">{title}</h2>{hint && <p className="mt-1 text-sm text-muted">{hint}</p>}</header>}{children}</section>
);
const inp = "field";

export default function AdminApp({ initialAuthed, preview, resetToken = "" }: { initialAuthed: boolean; preview: boolean; resetToken?: string }) {
  const [authed, setAuthed] = useState(initialAuthed);
  const [tab, setTab] = useState<TabId>("home");
  const [menu, setMenu] = useState(false);
  const [flash, setFlash] = useState<{ ok: boolean; t: string } | null>(null);
  const [counts, setCounts] = useState({ newInq: 0, projects: 0, pending: 0 });
  const flashTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const say = useCallback<Say>((ok, t) => {
    setFlash({ ok, t });
    clearTimeout(flashTimer.current); // an older message's timer must not hide a newer one early
    flashTimer.current = setTimeout(() => setFlash(null), 4500);
  }, []);
  useEffect(() => {
    const out = () => setAuthed(false);
    window.addEventListener("pp-unauth", out);
    return () => { window.removeEventListener("pp-unauth", out); clearTimeout(flashTimer.current); };
  }, []);

  useEffect(() => {
    if (!authed) return;
    let on = true;
    Promise.all([api<{ items: Inquiry[] }>("/api/admin/inquiries"), api<{ items: ProjectDTO[] }>("/api/admin/projects"), api<{ items: ReviewDTO[] }>("/api/admin/reviews")]).then(([a, b, c]) => {
      if (on) setCounts({ newInq: a.success ? a.items.filter((i) => i.status === "new").length : 0, projects: b.success ? b.items.length : 0, pending: c.success ? c.items.filter((r) => !r.approved).length : 0 });
    });
    return () => { on = false; };
  }, [authed, tab]);

  if (!authed) return <Login onDone={() => setAuthed(true)} resetToken={resetToken} />;
  const badge = (id: TabId) => (id === "inquiries" ? counts.newInq : id === "reviews" ? counts.pending : 0);
  const go = (id: TabId) => { setTab(id); setMenu(false); window.scrollTo({ top: 0 }); };

  return (
    <div className="min-h-screen bg-bg lg:grid lg:grid-cols-[272px_1fr]">
      <aside className={`${menu ? "fixed inset-x-0 bottom-0 top-[57px] z-40 block overflow-y-auto" : "hidden"} bg-ink text-white lg:sticky lg:top-0 lg:z-auto lg:block lg:h-screen lg:overflow-y-auto`}>
        <div className="hidden p-6 lg:block"><img src="/logo-light.png" alt="โลโก้ เพิ่มพูน คอนทรัคชั่น จำกัด" className="h-10 w-auto object-contain" /><p className="mt-3 font-mono text-[11px] tracking-[.2em] text-sky-300">ระบบจัดการหลังบ้าน</p></div>
        <nav className="space-y-6 px-3 pb-6 pt-2">
          {NAV.map((g) => (
            <div key={g.group}>
              <p className="px-3 pb-2 font-mono text-[10px] font-bold tracking-[.25em] text-white/40">{g.group.toUpperCase()}</p>
              {g.items.map((it) => (
                <button key={it.id} onClick={() => go(it.id)} className={`relative mb-1 flex w-full items-center justify-between gap-3 px-3 py-3 text-left transition ${tab === it.id ? "bg-white/10" : "hover:bg-white/5"}`}>
                  <span className={`absolute inset-y-0 left-0 w-[3px] bg-sky-400 transition-transform ${tab === it.id ? "scale-y-100" : "scale-y-0"}`} />
                  <span><span className="block text-[15px] font-bold">{it.label}</span><span className="block text-xs text-white/50">{it.hint}</span></span>
                  {badge(it.id) > 0 && <span className="grid h-6 min-w-6 place-items-center bg-sky-400 px-1.5 font-mono text-xs font-bold text-ink">{badge(it.id)}</span>}
                </button>
              ))}
            </div>
          ))}
        </nav>
      </aside>

      <div className="min-w-0">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-4 border-b border-line bg-white px-4 py-3 sm:px-5 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button className="btn btn-ghost !px-3 !py-1.5 text-sm lg:!hidden" onClick={() => setMenu(!menu)}>{menu ? "ปิดเมนู" : "เมนู"}</button>
            <div className="min-w-0"><h1 className="truncate font-display text-lg font-black leading-[1.4] sm:text-xl">{TITLES[tab].label}</h1><p className="hidden text-xs text-muted sm:block">{TITLES[tab].hint}</p></div>
          </div>
          <div className="flex items-center gap-3 text-sm">
            {/* hard navigation on purpose: the public page must be fetched fresh after admin edits */}
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a href="/" target="_blank" rel="noopener" className={`${btnSm} btn-ghost hidden sm:inline-flex`}>ดูหน้าเว็บ</a>
            <button onClick={async () => { await api("/api/admin/logout", "POST"); setAuthed(false); }} className="font-bold text-muted transition hover:text-accent">ออกจากระบบ</button>
          </div>
        </header>
        {preview && <p className="border-b border-amber-300 bg-amber-50 px-5 py-2.5 text-center text-sm font-semibold text-amber-900">โหมดพรีวิว: ยังไม่ได้ต่อฐานข้อมูล ดูหน้าจอได้ แต่ยังบันทึกข้อมูลไม่ได้</p>}
        <main className="p-4 sm:p-5 lg:p-8 2xl:mx-auto 2xl:max-w-[1500px]">
          {flash && <p role="status" className={`mb-5 border-l-4 p-4 text-sm font-bold ${flash.ok ? "border-emerald-600 bg-emerald-50 text-emerald-900" : "border-red-600 bg-red-50 text-red-800"}`}>{flash.t}</p>}
          {tab === "home" && <Home counts={counts} go={go} />}
          {tab === "inquiries" && <Inquiries say={say} />}
          {tab === "projects" && <Projects say={say} />}
          {tab === "reviews" && <Reviews say={say} />}
          {tab === "site" && <SiteForm say={say} />}
          {tab === "hero" && <HeroForm say={say} />}
          {tab === "services" && <ServicesForm say={say} />}
          {tab === "content" && <ContentForm say={say} />}
          {tab === "security" && <Security say={say} />}
        </main>
      </div>
    </div>
  );
}

function Login({ onDone, resetToken }: { onDone: () => void; resetToken: string }) {
  const [pw, setPw] = useState(""); const [err, setErr] = useState(""); const [note, setNote] = useState("");
  const [mode, setMode] = useState<"login" | "reset">(resetToken ? "reset" : "login");
  const [token, setToken] = useState(resetToken); const [pw2, setPw2] = useState(""); const [busy, setBusy] = useState(false);
  const forgot = async () => {
    setErr(""); setNote(""); setBusy(true);
    const r = await api<{ message?: string }>("/api/admin/recover/request", "POST", {});
    setBusy(false);
    r.success ? setNote(r.message ?? "ส่งคำขอแล้ว") : setErr(r.error ?? "ส่งคำขอไม่สำเร็จ");
  };
  const reset = async (e: React.FormEvent) => {
    e.preventDefault(); setErr("");
    if (pw.length < 12) return setErr("รหัสผ่านใหม่ต้องยาวอย่างน้อย 12 ตัว");
    if (pw !== pw2) return setErr("รหัสผ่านสองช่องไม่ตรงกัน");
    setBusy(true);
    const r = await api("/api/admin/recover/confirm", "POST", { token, next: pw });
    setBusy(false);
    if (!r.success) return setErr(r.error ?? "ตั้งรหัสผ่านไม่สำเร็จ");
    window.history.replaceState(null, "", "/admin");
    setPw(""); setPw2(""); setToken(""); setMode("login"); setNote("ตั้งรหัสผ่านใหม่แล้ว เข้าสู่ระบบด้วยรหัสใหม่ได้เลย");
  };
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="blueprint-fine relative hidden flex-col justify-between bg-ink p-12 text-white lg:flex">
        <img src="/logo-light.png" alt="โลโก้ เพิ่มพูน คอนทรัคชั่น จำกัด" className="h-14 w-auto object-contain" />
        <div><p className="font-mono text-xs tracking-[.3em] text-sky-300">PERMPOON / BACK OFFICE</p><h1 className="mt-4 font-display text-5xl font-black leading-[1.4]">จัดการผลงาน<br />และลูกค้า<br />ในที่เดียว</h1><p className="mt-5 max-w-sm text-white/65">เพิ่มผลงานใหม่ ตอบลูกค้าที่ติดต่อเข้ามา และแก้ข้อมูลบนหน้าเว็บได้เอง ไม่ต้องแก้โค้ด</p></div>
        <p className="font-mono text-xs text-white/40">เฉพาะทีมงานเพิ่มพูน</p>
      </div>
      <div className="grid place-items-center p-6">
        {mode === "login" ? (
          <form onSubmit={async (e) => { e.preventDefault(); setNote(""); const r = await api("/api/admin/login", "POST", { password: pw }); r.success ? onDone() : setErr(r.error ?? "เข้าสู่ระบบไม่สำเร็จ"); }} className="w-full max-w-sm">
            <img src="/logo.png" alt="โลโก้ เพิ่มพูน คอนทรัคชั่น จำกัด" className="mb-8 h-11 w-auto object-contain lg:hidden" />
            <h2 className="font-display text-3xl font-black">เข้าสู่ระบบหลังบ้าน</h2>
            <p className="mt-2 text-muted">กรอกรหัสผ่านของทีมงานเพื่อเข้าจัดการเว็บไซต์</p>
            <div className="mt-8"><Field l="รหัสผ่าน"><input type="password" autoFocus value={pw} onChange={(e) => setPw(e.target.value)} className={inp} autoComplete="current-password" /></Field></div>
            {err && <p className="mt-3 border-l-4 border-red-600 bg-red-50 p-3 text-sm font-semibold text-red-800">{err}</p>}
            {note && <p className="mt-3 border-l-4 border-emerald-600 bg-emerald-50 p-3 text-sm font-semibold text-emerald-800">{note}</p>}
            <button className="btn btn-accent mt-6 w-full">เข้าสู่ระบบ</button>
            <button type="button" onClick={forgot} disabled={busy} className="mt-4 block w-full text-center text-sm font-semibold text-muted transition hover:text-accent disabled:opacity-60">{busy ? "กำลังส่งคำขอ…" : "ลืมรหัสผ่าน?"}</button>
            {/* hard navigation on purpose: the public page must be fetched fresh after admin edits */}
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a href="/" className="mt-3 block text-center text-sm font-semibold text-muted transition hover:text-accent">กลับหน้าเว็บไซต์</a>
          </form>
        ) : (
          <form onSubmit={reset} className="w-full max-w-sm">
            <h2 className="font-display text-3xl font-black">ตั้งรหัสผ่านใหม่</h2>
            <p className="mt-2 text-muted">รหัสผ่านใหม่ต้องยาวอย่างน้อย 12 ตัวอักษร ลิงก์นี้ใช้ได้ครั้งเดียว</p>
            <div className="mt-8 space-y-4">
              <Field l="รหัสผ่านใหม่"><input type="password" autoFocus value={pw} onChange={(e) => setPw(e.target.value)} className={inp} autoComplete="new-password" /></Field>
              <Field l="พิมพ์รหัสผ่านใหม่อีกครั้ง"><input type="password" value={pw2} onChange={(e) => setPw2(e.target.value)} className={inp} autoComplete="new-password" /></Field>
            </div>
            {err && <p className="mt-3 border-l-4 border-red-600 bg-red-50 p-3 text-sm font-semibold text-red-800">{err}</p>}
            <button disabled={busy} className="btn btn-accent mt-6 w-full disabled:opacity-60">{busy ? "กำลังบันทึก…" : "ตั้งรหัสผ่านใหม่"}</button>
            <button type="button" onClick={() => { window.history.replaceState(null, "", "/admin"); setMode("login"); setErr(""); }} className="mt-4 block w-full text-center text-sm font-semibold text-muted transition hover:text-accent">กลับไปหน้าเข้าสู่ระบบ</button>
          </form>
        )}
      </div>
    </div>
  );
}

function Home({ counts, go }: { counts: { newInq: number; projects: number; pending: number }; go: (t: TabId) => void }) {
  const cards: { id: TabId; n: number; label: string; hint: string; action: string; alert?: boolean }[] = [
    { id: "inquiries", n: counts.newInq, label: "ลูกค้าใหม่ที่ยังไม่ได้ติดต่อ", hint: "รีบโทรหรือทักไลน์กลับภายใน 24 ชั่วโมง", action: "ไปดูรายชื่อ", alert: counts.newInq > 0 },
    { id: "reviews", n: counts.pending, label: "รีวิวที่รออนุมัติ", hint: "รีวิวจากลูกค้าจะขึ้นเว็บเมื่ออนุมัติแล้วเท่านั้น", action: "ไปตรวจรีวิว", alert: counts.pending > 0 },
    { id: "projects", n: counts.projects, label: "ผลงานที่แสดงบนเว็บ", hint: "เพิ่มผลงานใหม่เพื่อให้ลูกค้าเห็นงานล่าสุด", action: "จัดการผลงาน" },
  ];
  return (
    <div className="space-y-8">
      <div className="grid gap-5 md:grid-cols-3">
        {cards.map((c) => (
          <section key={c.id} className={`border bg-white p-6 ${c.alert ? "border-accent2 shadow-[0_14px_30px_-20px_rgba(12,60,122,.6)]" : "border-line"}`}>
            <p className="font-display text-6xl font-black text-accent">{c.n}</p>
            <h2 className="mt-2 font-bold">{c.label}</h2>
            <p className="mt-1 text-sm text-muted">{c.hint}</p>
            <button onClick={() => go(c.id)} className={`${btnSm} ${c.alert ? "btn-accent" : "btn-ghost"} mt-5`}>{c.action}</button>
          </section>
        ))}
      </div>
      <Card title="ทำอะไรได้บ้าง" hint="เลือกงานที่ต้องการได้จากปุ่มด้านล่าง">
        <div className="grid gap-3 md:grid-cols-2">
          {([["projects", "เพิ่มผลงานใหม่", "อัปโหลดรูปงานล่าสุด พร้อมเล่าสภาพก่อนทำ ขั้นตอน และผลลัพธ์"], ["hero", "แก้พาดหัวและตัวเลขหน้าแรก", "เช่น จำนวนโครงการ ปีประสบการณ์ ข้อความต้อนรับ"], ["site", "เปลี่ยนเบอร์โทรและราคาประเมิน", "แก้แล้วขึ้นหน้าเว็บทันที"], ["security", "เปลี่ยนรหัสผ่าน", "ควรเปลี่ยนเป็นรหัสที่เดายาก"]] as [TabId, string, string][]).map(([id, t, d]) => (
            <button key={id} onClick={() => go(id)} className="group border border-line p-4 text-left transition hover:border-accent hover:bg-panel2/60"><span className="block font-bold text-accent">{t}</span><span className="mt-1 block text-sm text-muted">{d}</span></button>
          ))}
        </div>
      </Card>
    </div>
  );
}

const STATUS: Record<string, { l: string; c: string }> = {
  new: { l: "ใหม่ ยังไม่ติดต่อ", c: "bg-sky-100 text-sky-900 border-sky-300" },
  contacted: { l: "ติดต่อแล้ว", c: "bg-amber-100 text-amber-900 border-amber-300" },
  done: { l: "ปิดงานสำเร็จ", c: "bg-emerald-100 text-emerald-900 border-emerald-300" },
};

function Inquiries({ say }: { say: Say }) {
  const { items, reload: load } = useList<Inquiry>("/api/admin/inquiries", say); const [f, setF] = useState("all");
  const shown = items.filter((i) => f === "all" || i.status === f);
  const csv = () => {
    const rows = [["วันที่", "ชื่อ", "โทร", "LINE", "บริการ", "สถานที่", "รายละเอียด", "สถานะ"], ...shown.map((i) => [i.createdAt, i.name, i.phone, i.lineId ?? "", i.service, i.location, i.details ?? "", i.status])];
    // Cells come from the public form: prefix anything a spreadsheet would run as a formula (=, +, -, @, tab, CR) so it opens as plain text.
    const safe = (c: unknown) => { const t = String(c); return /^[=+\-@\t\r]/.test(t) ? `'${t}` : t; };
    const body = rows.map((r) => r.map((c) => `"${safe(c).replace(/"/g, '""')}"`).join(",")).join("\n");
    const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(new Blob(["﻿" + body], { type: "text/csv;charset=utf-8" })), download: "inquiries.csv" }); a.click();
  };
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        {([["all", "ทั้งหมด"], ["new", "ใหม่"], ["contacted", "ติดต่อแล้ว"], ["done", "ปิดงานแล้ว"]] as const).map(([k, l]) => (
          <button key={k} onClick={() => setF(k)} className={`px-4 py-2 text-sm font-bold transition ${f === k ? "bg-accent text-white" : "border border-line bg-white hover:border-accent"}`}>{l}<span className="ml-1.5 font-mono text-xs opacity-70">{k === "all" ? items.length : items.filter((i) => i.status === k).length}</span></button>
        ))}
        <span className="flex-1" />
        <button onClick={load} className={`${btnSm} btn-ghost`}>รีเฟรช</button><button onClick={csv} className={`${btnSm} btn-ghost`}>ดาวน์โหลดเป็น Excel (CSV)</button>
      </div>
      <div className="space-y-3">
        {shown.map((i) => (
          <article key={i.id} className="grid gap-4 border border-line bg-white p-4 sm:p-5 lg:grid-cols-[1.2fr_1.4fr_auto]">
            <div>
              <h3 className="text-lg font-bold">{i.name}</h3>
              <p className="mt-1 font-mono text-sm"><a href={`tel:${i.phone}`} className="text-accent underline-offset-2 hover:underline">{i.phone}</a>{i.lineId && <span className="ml-3 text-muted">LINE {i.lineId}</span>}</p>
              <p className="mt-2 font-mono text-xs text-muted">{new Date(i.createdAt).toLocaleString("th-TH")}</p>
            </div>
            <div className="text-sm"><p><span className="font-bold">บริการ:</span> {i.service}</p><p className="mt-1"><span className="font-bold">หน้างาน:</span> {i.location}</p>{i.details && <p className="mt-2 text-muted">{i.details}</p>}</div>
            <div className="flex flex-col gap-2 lg:items-end">
              <select value={i.status} onChange={async (e) => { const r = await api("/api/admin/inquiries", "PATCH", { id: i.id, status: e.target.value }); r.success ? load() : say(false, r.error ?? "ไม่สำเร็จ"); }} className={`border px-3 py-2 text-sm font-bold ${STATUS[i.status]?.c ?? ""}`} aria-label="สถานะ">{Object.entries(STATUS).map(([k, s]) => <option key={k} value={k}>{s.l}</option>)}</select>
              <button className="text-sm font-semibold text-red-700 hover:underline" onClick={async () => { if (confirm("ลบรายการนี้?")) { await api(`/api/admin/inquiries?id=${i.id}`, "DELETE"); load(); } }}>ลบรายการนี้</button>
            </div>
          </article>
        ))}
        {!shown.length && <p className="border border-dashed border-line bg-white p-10 text-center text-muted">ยังไม่มีรายการ</p>}
      </div>
    </div>
  );
}

const CATS = [["build", "สร้างบ้าน"], ["renovation", "รีโนเวท"], ["interior", "ตกแต่งภายใน"], ["extension", "งานต่อเติม"]];
const blank = { title: "", category: "renovation", badge: "รีโนเวท", location: "-", desc: "", area: "-", duration: "-", status: "", images: [] as string[], cover: { ...NO_FOCUS } as Focus };
const TEMPLATE = "ก่อนทำ: \nสิ่งที่ดำเนินการ: \nหลังทำ: ";

function Projects({ say }: { say: Say }) {
  const [st, run] = useSaveState();
  const { items, reload: load } = useList<ProjectDTO>("/api/admin/projects", say); const [edit, setEdit] = useState<(typeof blank & { id?: string }) | null>(null); const [busy, setBusy] = useState(false);
  async function upload(files: FileList | null) {
    if (!files?.length || !edit) return; setBusy(true);
    const fd = new FormData(); [...files].forEach((f) => fd.append("files", f));
    const r = await api<{ keys: string[] }>("/api/admin/upload", "POST", fd); setBusy(false);
    r.success ? setEdit((e) => e && { ...e, images: [...e.images, ...r.keys] }) : say(false, r.error ?? "อัปโหลดไม่สำเร็จ"); // functional update: keep text typed while uploading
  }
  async function save() {
    if (!edit) return;
    const { id, ...b } = edit;
    const ok = await run(async () => {
      const r = await api("/api/admin/projects", id ? "PUT" : "POST", id ? { id, ...b, status: b.status || null } : { ...b, status: b.status || null });
      say(r.success, r.success ? "บันทึกผลงานแล้ว" : r.error ?? "บันทึกไม่สำเร็จ");
      return r;
    });
    if (ok) setTimeout(() => { setEdit(null); load(); }, 1200); // leave the green "success" visible for a moment before closing the editor
  }
  if (edit) return (
    <div className="max-w-4xl space-y-6">
      <button onClick={() => setEdit(null)} className="text-sm font-bold text-muted transition hover:text-accent">กลับไปรายการผลงาน</button>
      <Card title={edit.id ? "แก้ไขผลงาน" : "เพิ่มผลงานใหม่"} hint="กรอกเท่าที่มี ช่องที่ไม่รู้ปล่อยเป็นขีด (-) ได้ ระบบจะซ่อนให้เอง">
        <div className="space-y-5">
          <Field l="ชื่อโครงการ *" hint="เช่น เปลี่ยนท่อเมนน้ำเสีย อาคาร A"><input className={inp} value={edit.title} onChange={(e) => setEdit({ ...edit, title: e.target.value })} /></Field>
          <div className="grid gap-5 md:grid-cols-2">
            <Field l="หมวดหมู่" hint="ใช้แยกแท็บบนหน้าเว็บ"><select className={inp} value={edit.category} onChange={(e) => setEdit({ ...edit, category: e.target.value, badge: CATS.find((c) => c[0] === e.target.value)![1] })}>{CATS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field>
            <Field l="ป้ายกำกับบนรูป"><input className={inp} value={edit.badge} onChange={(e) => setEdit({ ...edit, badge: e.target.value })} /></Field>
            <Field l="สถานที่"><input className={inp} value={edit.location} onChange={(e) => setEdit({ ...edit, location: e.target.value })} /></Field>
            <Field l="ขนาดพื้นที่ / ปริมาณงาน"><input className={inp} value={edit.area} onChange={(e) => setEdit({ ...edit, area: e.target.value })} /></Field>
            <Field l="ระยะเวลาก่อสร้าง"><input className={inp} value={edit.duration} onChange={(e) => setEdit({ ...edit, duration: e.target.value })} /></Field>
            <Field l="สถานะงาน" hint="เช่น ส่งมอบแล้ว"><input className={inp} value={edit.status ?? ""} onChange={(e) => setEdit({ ...edit, status: e.target.value })} /></Field>
          </div>
        </div>
      </Card>
      <Card title="รายละเอียดงาน" hint="เขียนเป็น 3 ช่วง บรรทัดละช่วง ขึ้นต้นด้วยคำว่า ก่อนทำ: / สิ่งที่ดำเนินการ: / หลังทำ: หน้าเว็บจะจัดเป็นขั้นตอนให้อัตโนมัติ">
        <textarea rows={9} className={inp} value={edit.desc} onChange={(e) => setEdit({ ...edit, desc: e.target.value })} />
        {!edit.desc && <button type="button" onClick={() => setEdit({ ...edit, desc: TEMPLATE })} className={`${btnSm} btn-ghost mt-3`}>ใส่แบบฟอร์ม 3 ช่วงให้</button>}
      </Card>
      <Card title="รูปภาพ" hint="รูปแรกคือรูปปกของงาน ใช้ปุ่มเลื่อนเพื่อสลับลำดับ">
        <div className="flex flex-wrap gap-4">{edit.images.map((k, i) => (
          <div key={k} className="w-40 border border-line bg-white">
            <div className="relative"><img src={`/media/${k}`} alt="" className="h-28 w-full object-cover" />{i === 0 && <span className="tag absolute left-1.5 top-1.5">รูปปก</span>}</div>
            <div className="flex divide-x divide-line border-t border-line text-xs font-bold">
              <button disabled={!i} className="flex-1 py-2 transition hover:bg-panel2 disabled:opacity-30" onClick={() => { const a = [...edit.images]; [a[i - 1], a[i]] = [a[i], a[i - 1]]; setEdit({ ...edit, images: a }); }}>เลื่อนซ้าย</button>
              <button className="flex-1 py-2 text-red-700 transition hover:bg-red-50" onClick={() => setEdit({ ...edit, images: edit.images.filter((x) => x !== k) })}>ลบ</button>
            </div>
          </div>))}
          <label className="grid h-[8.5rem] w-40 cursor-pointer place-items-center border-2 border-dashed border-line text-center text-sm font-bold text-accent transition hover:border-accent hover:bg-panel2/60">
            <span>เพิ่มรูปภาพ<span className="mt-1 block text-xs font-normal text-muted">เลือกได้หลายรูป (JPG, PNG, WebP)</span></span>
            <input type="file" multiple accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => { upload(e.target.files); e.target.value = ""; }} />
          </label>
        </div>
      </Card>
      {edit.images[0] && (
        <Card title="ปรับกรอบรูปปก" hint="เลือกส่วนของรูปที่อยากให้เห็นในการ์ดผลงาน (ตัวอย่างนี้ตรงกับการ์ดบนหน้าเว็บ)">
          <div className="max-w-sm"><ImageAdjuster src={`/media/${edit.images[0]}`} alt="รูปปกผลงาน" value={edit.cover ?? NO_FOCUS} onChange={(cover) => setEdit({ ...edit, cover })} aspect="4 / 3" /></div>
        </Card>
      )}
      <div className="sticky bottom-0 -mx-4 flex flex-wrap items-center gap-3 border-t border-line bg-white/95 px-4 py-3 backdrop-blur sm:-mx-5 sm:px-5 lg:-mx-8 lg:px-8">
        <SaveButton type="button" label="บันทึกผลงาน" st={st} onClick={save} disabled={busy || !edit.title} />
        <button onClick={() => setEdit(null)} className="btn btn-ghost">ยกเลิก</button>
        {!edit.title && <span className="text-sm text-muted">กรอกชื่อโครงการก่อนบันทึก</span>}
      </div>
    </div>
  );
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3"><p className="text-muted">ผลงานทั้งหมด {items.length} รายการ แสดงบนหน้าเว็บตามลำดับนี้</p><button onClick={() => setEdit({ ...blank, desc: TEMPLATE })} className="btn btn-accent">เพิ่มผลงานใหม่</button></div>
      <div className="grid gap-5 sm:grid-cols-2 2xl:grid-cols-3">{items.map((p) => (
        <article key={p.id} className="flex flex-col border border-line bg-white">
          <div className="relative">{p.images[0] ? <img src={`/media/${p.images[0]}`} alt="" className="aspect-[4/3] w-full object-cover" /> : <div className="aspect-[4/3] bg-panel2" />}<span className="tag absolute left-3 top-3">{p.badge}</span></div>
          <div className="flex flex-1 flex-col p-5"><h3 className="flex-1 font-bold leading-snug">{p.title}</h3><p className="mt-1 font-mono text-xs text-muted">{p.images.length} ภาพ{p.location !== "-" ? ` / ${p.location}` : ""}</p>
            <div className="mt-4 flex gap-2"><button className={`${btnSm} btn-accent`} onClick={() => setEdit({ ...p, status: p.status ?? "", cover: p.cover ?? { ...NO_FOCUS } })}>แก้ไข</button><button className={btnDanger} onClick={async () => { if (confirm(`ลบ "${p.title}"?`)) { const r = await api(`/api/admin/projects?id=${p.id}`, "DELETE"); r.success ? load() : say(false, r.error ?? "ลบไม่สำเร็จ"); } }}>ลบ</button></div></div>
        </article>))}</div>
      {!items.length && <p className="border border-dashed border-line bg-white p-10 text-center text-muted">ยังไม่มีผลงาน กดปุ่ม &quot;เพิ่มผลงานใหม่&quot; เพื่อเริ่ม</p>}
    </div>
  );
}

function Reviews({ say }: { say: Say }) {
  const { items, reload: load } = useList<ReviewDTO>("/api/admin/reviews", say); const [n, setN] = useState({ name: "", role: "", rating: 5, comment: "" }); const [st, run] = useSaveState();
  return (
    <div className="grid items-start gap-8 xl:grid-cols-[1fr_380px]">
      <div className="space-y-4">{items.map((r) => (
        <article key={r.id} className="border border-line bg-white p-5">
          <div className="flex flex-wrap items-start justify-between gap-2"><div><h3 className="font-bold">{r.name}</h3><p className="text-sm text-muted">{r.role}</p></div>
            <span className={`border px-2.5 py-1 text-xs font-bold ${r.approved ? "border-emerald-300 bg-emerald-100 text-emerald-900" : "border-amber-300 bg-amber-100 text-amber-900"}`}>{r.approved ? "แสดงบนเว็บอยู่" : "รออนุมัติ ยังไม่แสดง"}</span></div>
          <div className="mt-2"><Stars n={r.rating} size={18} /></div>
          <p className="mt-3 leading-relaxed">{r.comment}</p>
          <div className="mt-4 flex gap-2"><button className={`${btnSm} ${r.approved ? "btn-ghost" : "btn-accent"}`} onClick={async () => { await api("/api/admin/reviews", "PATCH", { id: r.id, approved: !r.approved }); load(); }}>{r.approved ? "ซ่อนจากหน้าเว็บ" : "อนุมัติให้แสดง"}</button><button className={btnDanger} onClick={async () => { if (confirm("ลบรีวิวนี้?")) { await api(`/api/admin/reviews?id=${r.id}`, "DELETE"); load(); } }}>ลบ</button></div>
        </article>))}{!items.length && <p className="border border-dashed border-line bg-white p-10 text-center text-muted">ยังไม่มีรีวิว</p>}</div>
      <form onSubmit={(e) => { e.preventDefault(); run(async () => { const r = await api("/api/admin/reviews", "POST", n); if (r.success) { setN({ name: "", role: "", rating: 5, comment: "" }); load(); say(true, "เพิ่มรีวิวแล้ว"); } else say(false, r.error ?? "ไม่สำเร็จ"); return r; }); }}>
        <Card title="เพิ่มรีวิวเอง" hint="ใช้เมื่อลูกค้าส่งรีวิวมาทางไลน์หรือโทรศัพท์" className="space-y-4">
          <div className="space-y-4">
            <Field l="ชื่อลูกค้า *"><input required className={inp} value={n.name} onChange={(e) => setN({ ...n, name: e.target.value })} /></Field>
            <Field l="โครงการ / สถานที่"><input className={inp} value={n.role} onChange={(e) => setN({ ...n, role: e.target.value })} /></Field>
            <Field l="คะแนน (เต็ม 5)"><StarPicker value={n.rating} onChange={(x) => setN({ ...n, rating: x })} /></Field>
            <Field l="ข้อความรีวิว *"><textarea required rows={4} className={inp} value={n.comment} onChange={(e) => setN({ ...n, comment: e.target.value })} /></Field>
            <SaveButton label="เพิ่มรีวิว" st={st} className="w-full justify-center" />
          </div>
        </Card>
      </form>
    </div>
  );
}

function useSettings(say: Say) {
  const [d, setD] = useState<{ site: Site; hero: Hero; services: Service[]; content: PageContent } | null>(null);
  useEffect(() => { api<{ site: Site; hero: Hero; services: Service[]; content: PageContent }>("/api/admin/settings").then((r) => r.success ? setD(r) : say(false, r.error ?? "โหลดไม่สำเร็จ")); }, [say]);
  const save = async (part: object) => { const r = await api("/api/admin/settings", "PUT", part); say(r.success, r.success ? "บันทึกแล้ว แสดงบนหน้าเว็บทันที" : r.error ?? "บันทึกไม่สำเร็จ"); return r; };
  return { d, setD, save };
}

function SiteForm({ say }: { say: Say }) {
  const { d, setD, save } = useSettings(say);
  const [st, run] = useSaveState();
  if (!d) return <p className="text-muted">กำลังโหลด...</p>;
  const s = d.site; const set = (k: keyof Site, v: string) => setD({ ...d, site: { ...s, [k]: k.startsWith("rate") ? Number(v) : v } });
  const T = (k: keyof Site, l: string, hint?: string, num = false) => <Field l={l} hint={hint} key={k}><input type={num ? "number" : "text"} className={inp} value={String(s[k])} onChange={(e) => set(k, e.target.value)} /></Field>;
  return (
    <form className="max-w-4xl space-y-6" onSubmit={(e) => { e.preventDefault(); run(() => save({ site: s })); }}>
      <Card title="ข้อมูลบริษัท" hint="แสดงที่ส่วนหัว ส่วนติดต่อ และท้ายเว็บ">
        <div className="grid gap-5 md:grid-cols-2">{T("companyName", "ชื่อบริษัท")}{T("tagline", "สโลแกน")}{T("phone", "เบอร์โทรหลัก")}{T("phone2", "เบอร์สำรอง")}{T("lineId", "LINE ID", "ใส่ @ นำหน้า")}{T("email", "อีเมล")}{T("workDays", "เวลาทำการ")}{T("regNo", "เลขทะเบียนนิติบุคคล", "แสดงในส่วนความน่าเชื่อถือ ถ้าเว้นว่างจะไม่แสดง")}{T("license", "เลขใบอนุญาต / ใบประกอบวิชาชีพ", "เช่น วิศวกรควบคุม — เว้นว่างจะไม่แสดง")}</div>
        <div className="mt-5">{T("address", "ที่ตั้งสำนักงาน")}</div>
      </Card>
      <Card title="เรทราคาต่อตารางเมตร" hint="ใช้คำนวณในเครื่องมือประเมินราคาบนหน้าเว็บ หน่วยเป็นบาท">
        <div className="grid gap-5 md:grid-cols-4">{T("rateBuild", "สร้างบ้านใหม่", undefined, true)}{T("rateRenovate", "รีโนเวท", undefined, true)}{T("rateInterior", "ตกแต่งภายใน", undefined, true)}{T("rateExtension", "ต่อเติม", undefined, true)}</div>
      </Card>
      <SaveButton label="บันทึกข้อมูล" st={st} />
    </form>
  );
}

function HeroForm({ say }: { say: Say }) {
  const { d, setD, save } = useSettings(say);
  const [stHero, runHero] = useSaveState();
  if (!d) return <p className="text-muted">กำลังโหลด...</p>;
  const h = d.hero;
  const setLine = (i: number, v: string) => { const l = [...h.lines] as Hero["lines"]; l[i] = v; setD({ ...d, hero: { ...h, lines: l } }); };
  const setStat = (i: number, k: "label" | "value" | "caption", v: string) => setD({ ...d, hero: { ...h, stats: h.stats.map((x, j) => j === i ? { ...x, [k]: v } : x) } });
  return (
    <div className="max-w-4xl space-y-10">
      <form className="space-y-6" onSubmit={(e) => { e.preventDefault(); runHero(() => save({ hero: h })); }}>
        <Card title="พาดหัวหน้าแรก" hint="ข้อความใหญ่ที่ลูกค้าเห็นเป็นอย่างแรก">
          <div className="space-y-5">
            <Field l="ข้อความเล็กด้านบน"><input className={inp} value={h.eyebrow} onChange={(e) => setD({ ...d, hero: { ...h, eyebrow: e.target.value } })} /></Field>
            {[0, 1, 2].map((i) => <Field key={i} l={`พาดหัวบรรทัดที่ ${i + 1}`} hint={i === 2 ? "บรรทัดนี้จะเป็นตัวสีน้ำเงินไล่เฉด" : undefined}><input className={inp} value={h.lines[i]} onChange={(e) => setLine(i, e.target.value)} /></Field>)}
            <Field l="คำบรรยายใต้พาดหัว"><textarea rows={4} className={inp} value={h.subtitle} onChange={(e) => setD({ ...d, hero: { ...h, subtitle: e.target.value } })} /></Field>
          </div>
        </Card>
        <Card title="ตัวเลขความน่าเชื่อถือ" hint="4 ช่องในแถบสีน้ำเงินเข้ม ตัวเลขจะนับขึ้นตอนเลื่อนมาถึง">
          <div className="grid gap-4 md:grid-cols-2">{h.stats.map((s, i) => (
            <div key={i} className="space-y-3 border border-line p-4">
              <Field l="หัวข้อเล็ก"><input className={inp} value={s.label} onChange={(e) => setStat(i, "label", e.target.value)} /></Field>
              <Field l="ตัวเลข" hint="เช่น 15+ ปี หรือ 1,200+"><input className={inp} value={s.value} onChange={(e) => setStat(i, "value", e.target.value)} /></Field>
              <Field l="คำอธิบาย"><input className={inp} value={s.caption} onChange={(e) => setStat(i, "caption", e.target.value)} /></Field>
            </div>))}</div>
        </Card>
        <SaveButton label="บันทึกหน้าแรก" st={stHero} />
      </form>
    </div>
  );
}

/** Editable list of rows with add / remove / move-up controls. */
function Rows<T>({ items, onChange, blank, addLabel, min = 0, children }: { items: T[]; onChange: (n: T[]) => void; blank: T; addLabel: string; min?: number; children: (it: T, set: (p: Partial<T>) => void, i: number) => React.ReactNode }) {
  const put = (i: number, p: Partial<T>) => onChange(items.map((x, j) => (j === i ? { ...x, ...p } : x)));
  const swap = (i: number) => { const a = [...items]; [a[i - 1], a[i]] = [a[i], a[i - 1]]; onChange(a); };
  return (
    <div className="space-y-4">
      {items.map((it, i) => (
        <div key={i} className="space-y-3 border border-line p-4">
          {children(it, (p) => put(i, p), i)}
          <div className="flex gap-2">
            <button type="button" disabled={!i} onClick={() => swap(i)} className={`${btnSm} btn-ghost disabled:opacity-30`}>เลื่อนขึ้น</button>
            <button type="button" disabled={items.length <= min} onClick={() => onChange(items.filter((_, j) => j !== i))} className={`${btnDanger} disabled:opacity-30`}>ลบ</button>
          </div>
        </div>
      ))}
      <button type="button" className="btn btn-ghost" onClick={() => onChange([...items, blank])}>{addLabel}</button>
    </div>
  );
}

function ContentForm({ say }: { say: Say }) {
  const { d, setD, save } = useSettings(say);
  const [ll, setLl] = useState<{ lat: string; lng: string } | null>(null);
  const [st, run] = useSaveState();
  if (!d) return <p className="text-muted">กำลังโหลด...</p>;
  const c = d.content; const set = (p: Partial<PageContent>) => setD({ ...d, content: { ...c, ...p } });
  const map = ll ?? { lat: String(c.officeMap.lat), lng: String(c.officeMap.lng) };
  const lines = (t: string) => t.split("\n");
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const trim = (xs: string[]) => xs.map((x) => x.trim()).filter(Boolean);
    const lat = Number(map.lat), lng = Number(map.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return void run(async () => ({ success: false, error: "พิกัดแผนที่ต้องเป็นตัวเลข" }));
    run(() => save({ content: {
      ...c,
      about: { ...c.about, body: trim(c.about.body) },
      areas: c.areas.map((a) => ({ ...a, places: trim(a.places) })),
      heroBullets: trim(c.heroBullets), topBar: trim(c.topBar), officeMap: { lat, lng },
    } }));
  };
  return (
    <form className="max-w-4xl space-y-6" onSubmit={submit}>
      <Card title="ข้อความเด่น" hint="ข้อความสั้นที่แสดงในแถบด้านบนสุดของเว็บ และรายการติ๊กใต้พาดหัวหน้าปก (บรรทัดละข้อ)">
        <div className="space-y-5">
          <Field l="แถบด้านบนสุด" hint="บรรทัดละข้อ คั่นด้วยเครื่องหมาย /"><textarea rows={2} className={inp} value={c.topBar.join("\n")} onChange={(e) => set({ topBar: lines(e.target.value) })} /></Field>
          <Field l="จุดเด่นใต้พาดหัวหน้าปก" hint="บรรทัดละข้อ"><textarea rows={4} className={inp} value={c.heroBullets.join("\n")} onChange={(e) => set({ heroBullets: lines(e.target.value) })} /></Field>
        </div>
      </Card>
      <Card title="เกี่ยวกับเรา" hint="ส่วน ABOUT US บนหน้าแรก">
        <div className="space-y-5">
          <div className="grid gap-5 md:grid-cols-2">
            <Field l="ป้ายปีก่อตั้ง" hint="เช่น EST. 2008"><input className={inp} value={c.about.established} onChange={(e) => set({ about: { ...c.about, established: e.target.value } })} /></Field>
            <Field l="หัวข้อ"><input className={inp} value={c.about.title} onChange={(e) => set({ about: { ...c.about, title: e.target.value } })} /></Field>
          </div>
          <Rows items={c.about.body} onChange={(body) => set({ about: { ...c.about, body } })} blank="" addLabel="เพิ่มย่อหน้า">
            {(t, _s, i) => <Field l={`ย่อหน้าที่ ${i + 1}`}><textarea rows={4} className={inp} value={t} onChange={(e) => set({ about: { ...c.about, body: c.about.body.map((x, j) => (j === i ? e.target.value : x)) } })} /></Field>}
          </Rows>
          <Field l="วิสัยทัศน์"><textarea rows={2} className={inp} value={c.about.vision} onChange={(e) => set({ about: { ...c.about, vision: e.target.value } })} /></Field>
          <Field l="พันธกิจ"><textarea rows={2} className={inp} value={c.about.mission} onChange={(e) => set({ about: { ...c.about, mission: e.target.value } })} /></Field>
        </div>
      </Card>
      <Card title="ขั้นตอนการทำงาน" hint="แสดงเป็นลำดับขั้นใต้ส่วนบริการ (อย่างน้อย 1 ขั้น)">
        <Rows items={c.steps} onChange={(steps) => set({ steps })} blank={{ t: "ขั้นตอนใหม่", d: "" }} addLabel="เพิ่มขั้นตอน" min={1}>
          {(x, p, i) => (<>
            <p className="font-mono text-xs font-bold text-accent2">ขั้นที่ {i + 1}</p>
            <Field l="ชื่อขั้นตอน"><input className={inp} value={x.t} onChange={(e) => p({ t: e.target.value })} /></Field>
            <Field l="คำอธิบาย"><textarea rows={2} className={inp} value={x.d} onChange={(e) => p({ d: e.target.value })} /></Field>
          </>)}
        </Rows>
      </Card>
      <Card title="จุดเด่นและการรับประกัน" hint="การ์ดในส่วนความน่าเชื่อถือ">
        <Rows items={c.guarantees} onChange={(guarantees) => set({ guarantees })} blank={{ t: "หัวข้อใหม่", d: "" }} addLabel="เพิ่มรายการ">
          {(x, p) => (<>
            <Field l="หัวข้อ"><input className={inp} value={x.t} onChange={(e) => p({ t: e.target.value })} /></Field>
            <Field l="คำอธิบาย"><textarea rows={2} className={inp} value={x.d} onChange={(e) => p({ d: e.target.value })} /></Field>
          </>)}
        </Rows>
      </Card>
      <Card title="คำถามที่พบบ่อย (FAQ)" hint="แสดงที่ส่วน FAQ และเป็นข้อมูลให้ Google ด้วย">
        <Rows items={c.faqs} onChange={(faqs) => set({ faqs })} blank={{ q: "คำถามใหม่", a: "" }} addLabel="เพิ่มคำถาม">
          {(x, p) => (<>
            <Field l="คำถาม"><input className={inp} value={x.q} onChange={(e) => p({ q: e.target.value })} /></Field>
            <Field l="คำตอบ"><textarea rows={3} className={inp} value={x.a} onChange={(e) => p({ a: e.target.value })} /></Field>
          </>)}
        </Rows>
      </Card>
      <Card title="พื้นที่ให้บริการ" hint="กลุ่มพื้นที่และรายชื่อจังหวัด/เขต (บรรทัดละแห่ง)">
        <Rows items={c.areas} onChange={(areas) => set({ areas })} blank={{ title: "กลุ่มพื้นที่ใหม่", tag: "", places: [] }} addLabel="เพิ่มกลุ่มพื้นที่">
          {(x, p) => (<>
            <Field l="ชื่อกลุ่ม"><input className={inp} value={x.title} onChange={(e) => p({ title: e.target.value })} /></Field>
            <Field l="ป้ายกำกับ" hint="เช่น สำรวจฟรี"><input className={inp} value={x.tag} onChange={(e) => p({ tag: e.target.value })} /></Field>
            <Field l="รายชื่อพื้นที่" hint="บรรทัดละแห่ง"><textarea rows={5} className={inp} value={x.places.join("\n")} onChange={(e) => p({ places: lines(e.target.value) })} /></Field>
          </>)}
        </Rows>
      </Card>
      <Card title="พิกัดแผนที่สำนักงาน" hint="ละติจูด/ลองจิจูดจาก Google Maps (คลิกขวาที่จุด แล้วคัดลอกตัวเลขคู่แรก)">
        <div className="grid gap-5 md:grid-cols-2">
          <Field l="ละติจูด (Lat)"><input className={inp} inputMode="decimal" value={map.lat} onChange={(e) => setLl({ ...map, lat: e.target.value })} /></Field>
          <Field l="ลองจิจูด (Lng)"><input className={inp} inputMode="decimal" value={map.lng} onChange={(e) => setLl({ ...map, lng: e.target.value })} /></Field>
        </div>
      </Card>
      <SaveButton label="บันทึกเนื้อหา" st={st} />
    </form>
  );
}

const MAX_SERVICES = 12;
function ServicesForm({ say }: { say: Say }) {
  const { d, setD, save } = useSettings(say);
  const [st, run] = useSaveState();
  const [busy, setBusy] = useState(-1);
  if (!d) return <p className="text-muted">กำลังโหลด...</p>;
  const sv = d.services;
  const put = (i: number, p: Partial<Service>) => setD({ ...d, services: sv.map((x, j) => (j === i ? { ...x, ...p } : x)) });
  const move = (i: number, to: number) => { const a = [...sv]; [a[i], a[to]] = [a[to], a[i]]; setD({ ...d, services: a }); };
  const upload = async (i: number, files: FileList | null) => {
    if (!files?.length) return; setBusy(i);
    const fd = new FormData(); fd.append("files", files[0]);
    const r = await api<{ keys: string[] }>("/api/admin/upload", "POST", fd); setBusy(-1);
    r.success ? put(i, { image: r.keys[0], focus: { ...NO_FOCUS } }) : say(false, r.error ?? "อัปโหลดรูปไม่สำเร็จ");
  };
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    run(() => save({ services: sv.map((x) => ({ ...x, title: x.title.trim(), points: x.points.map((t) => t.trim()).filter(Boolean) })) }));
  };
  return (
    <form className="max-w-4xl space-y-6" onSubmit={submit}>
      <p className="text-muted">บริการที่แสดงบนหน้าแรก เพิ่มได้สูงสุด {MAX_SERVICES} รายการ เปลี่ยนรูป แก้ข้อความ เลื่อนลำดับ หรือลบได้ แล้วกดปุ่ม บันทึกบริการ ที่ท้ายหน้า</p>
      {sv.map((s, i) => (
        <Card key={i} title={`บริการที่ ${i + 1}${s.title ? ` — ${s.title}` : ""}`}>
          <div className="grid gap-6 md:grid-cols-[240px_1fr]">
            <div>
              <div className="relative">
                <ImageAdjuster src={photoOfService(s, i)} alt={s.title ? `รูปบริการ ${s.title}` : "รูปบริการ"} value={s.focus ?? NO_FOCUS} onChange={(focus) => put(i, { focus })} aspect="4 / 5" />
                {busy === i && <div className="absolute inset-0 grid place-items-center bg-white/70 text-sm font-bold">กำลังอัปโหลด...</div>}
              </div>
              <p className="mt-2 text-xs text-muted">{s.image ? "รูปที่คุณอัปโหลด" : "รูปเริ่มต้นของระบบ (ยังไม่ได้อัปโหลดรูปเอง)"}</p>
              <div className="mt-2 flex flex-wrap gap-2">
                <label className={`${btnSm} btn-ghost cursor-pointer`}>
                  {s.image ? "เปลี่ยนรูป" : "อัปโหลดรูป"}
                  <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" disabled={busy === i} onChange={(e) => { upload(i, e.target.files); e.target.value = ""; }} />
                </label>
                {s.image && <button type="button" className={btnDanger} onClick={() => put(i, { image: "", focus: { ...NO_FOCUS } })}>ใช้รูปเริ่มต้น</button>}
              </div>
              <p className="mt-2 text-xs text-muted">JPG / PNG / WebP ไม่เกิน 6 MB ระบบย่อรูปให้อัตโนมัติ</p>
            </div>
            <div className="space-y-4">
              <Field l="ชื่อบริการ"><input required className={inp} value={s.title} onChange={(e) => put(i, { title: e.target.value })} /></Field>
              <Field l="คำอธิบาย"><textarea rows={3} className={inp} value={s.desc} onChange={(e) => put(i, { desc: e.target.value })} /></Field>
              <Field l="จุดเด่น" hint="บรรทัดละข้อ (สูงสุด 6 ข้อ)"><textarea rows={4} className={inp} value={s.points.join("\n")} onChange={(e) => put(i, { points: e.target.value.split("\n") })} /></Field>
            </div>
          </div>
          <div className="mt-5 flex flex-wrap gap-2 border-t border-line pt-4">
            <button type="button" disabled={!i} onClick={() => move(i, i - 1)} className={`${btnSm} btn-ghost disabled:opacity-30`}>เลื่อนขึ้น</button>
            <button type="button" disabled={i === sv.length - 1} onClick={() => move(i, i + 1)} className={`${btnSm} btn-ghost disabled:opacity-30`}>เลื่อนลง</button>
            <button type="button" disabled={sv.length <= 1} className={`${btnDanger} disabled:opacity-30`} onClick={() => { if (confirm(`ลบบริการ "${s.title || i + 1}"?`)) setD({ ...d, services: sv.filter((_, j) => j !== i) }); }}>ลบบริการนี้</button>
          </div>
        </Card>
      ))}
      <div className="sticky bottom-0 -mx-4 flex flex-wrap items-center gap-3 border-t border-line bg-white/95 px-4 py-3 backdrop-blur sm:-mx-5 sm:px-5 lg:-mx-8 lg:px-8">
        <button type="button" disabled={sv.length >= MAX_SERVICES} className="btn btn-ghost disabled:opacity-40" onClick={() => setD({ ...d, services: [...sv, { title: "", desc: "", points: [] }] })}>เพิ่มบริการ</button>
        <SaveButton label="บันทึกบริการ" st={st} />
      </div>
    </form>
  );
}

function Security({ say }: { say: Say }) {
  const [c, setC] = useState(""); const [n, setN] = useState(""); const [st, run] = useSaveState();
  return (
    <form className="max-w-md" onSubmit={(e) => { e.preventDefault(); run(async () => { const r = await api("/api/admin/password", "POST", { current: c, next: n }); say(r.success, r.success ? "เปลี่ยนรหัสผ่านแล้ว" : r.error ?? "ไม่สำเร็จ"); if (r.success) { setC(""); setN(""); } return r; }); }}>
      <Card title="เปลี่ยนรหัสผ่านแอดมิน" hint="ควรใช้รหัสที่เดายาก และไม่บอกคนนอกทีม">
        <div className="space-y-5">
          <Field l="รหัสผ่านปัจจุบัน"><input type="password" required className={inp} value={c} onChange={(e) => setC(e.target.value)} autoComplete="current-password" /></Field>
          <Field l="รหัสผ่านใหม่" hint="อย่างน้อย 12 ตัวอักษร"><input type="password" required minLength={12} className={inp} value={n} onChange={(e) => setN(e.target.value)} autoComplete="new-password" /></Field>
          <SaveButton label="เปลี่ยนรหัสผ่าน" st={st} />
        </div>
      </Card>
    </form>
  );
}
