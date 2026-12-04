// File-backed stand-in for the Prisma client, used ONLY when DATABASE_URL is missing (local dev / demo).
// It implements just the calls this app makes, so the public site and the admin share one saved data set (.data/db.json).
// First run copies the original content from seed/*.json. Production must use PostgreSQL (see lib/db.ts).
import { randomUUID } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";

type Row = Record<string, unknown>;
type Tables = { setting: Row[]; project: Row[]; review: Row[]; inquiry: Row[] };
type Name = keyof Tables;

/** DATA_DIR (optional) moves the local dev store, uploads and outbox elsewhere, e.g. so automated tests never touch the data being edited by hand. */
export const DATA_DIR = process.env.DATA_DIR || path.join(process.cwd(), ".data");
const FILE = path.join(DATA_DIR, "db.json");
const SEED = path.join(process.cwd(), "seed");

const DEFAULTS: Record<Name, () => Row> = {
  setting: () => ({}),
  project: () => ({ id: randomUUID(), location: "-", desc: "", area: "-", duration: "-", status: null, images: [], cover: { x: 50, y: 50, zoom: 1 }, sortOrder: 0, createdAt: new Date().toISOString() }),
  review: () => ({ id: randomUUID(), role: "", approved: false, createdAt: new Date().toISOString() }),
  inquiry: () => ({ id: randomUUID(), lineId: null, details: null, status: "new", createdAt: new Date().toISOString() }),
};

const g = globalThis as unknown as { __localdb?: { tables?: Tables; chain: Promise<unknown> } };
const state = (g.__localdb ??= { chain: Promise.resolve() });

const readSeed = async <T,>(f: string): Promise<T> => JSON.parse(await fs.readFile(path.join(SEED, f), "utf8"));

async function load(): Promise<Tables> {
  if (state.tables) return state.tables;
  try {
    state.tables = JSON.parse(await fs.readFile(FILE, "utf8")) as Tables;
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== "ENOENT") throw e; // unreadable / corrupt file: never overwrite the data
    const now = Date.now();
    const projects = await readSeed<Row[]>("portfolio.json");
    const reviews = await readSeed<Row[]>("reviews.json");
    state.tables = {
      setting: [{ key: "site", value: await readSeed<object>("settings.json") }],
      project: projects.map((p, i) => ({ ...DEFAULTS.project(), ...p, sortOrder: i, createdAt: new Date(now - (projects.length - i) * 1000).toISOString() })),
      review: reviews.map((r, i) => ({ ...DEFAULTS.review(), ...r, approved: true, createdAt: new Date(now - (reviews.length - i) * 1000).toISOString() })),
      inquiry: [],
    };
    await save();
  }
  return state.tables!;
}
async function save() {
  await fs.mkdir(path.dirname(FILE), { recursive: true });
  const tmp = FILE + ".tmp";
  await fs.writeFile(tmp, JSON.stringify(state.tables, null, 2));
  await fs.rename(tmp, FILE);
}
/** Serialise every operation so concurrent requests never interleave reads and writes. */
function run<T>(fn: (t: Tables) => T | Promise<T>): Promise<T> {
  const p = state.chain.then(async () => fn(await load()));
  state.chain = p.catch(() => undefined);
  return p;
}

const match = (row: Row, where?: Row) => !where || Object.entries(where).every(([k, v]) => row[k] === v);
const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v));
function sorted(rows: Row[], orderBy?: Row | Row[]) {
  const keys = (Array.isArray(orderBy) ? orderBy : orderBy ? [orderBy] : []).flatMap((o) => Object.entries(o) as [string, "asc" | "desc"][]);
  return [...rows].sort((a, b) => {
    for (const [k, dir] of keys) {
      const x = a[k] as string | number, y = b[k] as string | number;
      if (x === y) continue;
      return (x > y ? 1 : -1) * (dir === "desc" ? -1 : 1);
    }
    return 0;
  });
}
const pk = (name: Name) => (name === "setting" ? "key" : "id");

function model(name: Name) {
  const key = pk(name);
  const find = (t: Tables, where: Row) => t[name].find((r) => match(r, where));
  return {
    findMany: ({ where, orderBy }: { where?: Row; orderBy?: Row | Row[] } = {}) => run((t) => clone(sorted(t[name].filter((r) => match(r, where)), orderBy))),
    findUnique: ({ where }: { where: Row }) => run((t) => { const r = find(t, where); return r ? clone(r) : null; }),
    count: () => run((t) => t[name].length),
    create: ({ data }: { data: Row }) => run(async (t) => { const r = { ...DEFAULTS[name](), ...clone(data) }; t[name].push(r); await save(); return clone(r); }),
    createMany: ({ data }: { data: Row[] }) => run(async (t) => { for (const d of data) t[name].push({ ...DEFAULTS[name](), ...clone(d) }); await save(); return { count: data.length }; }),
    update: ({ where, data }: { where: Row; data: Row }) => run(async (t) => {
      const r = find(t, where);
      if (!r) throw new Error("record not found");
      Object.assign(r, clone(data)); await save(); return clone(r);
    }),
    delete: ({ where }: { where: Row }) => run(async (t) => {
      const i = t[name].findIndex((r) => match(r, where));
      if (i < 0) throw new Error("record not found");
      const [r] = t[name].splice(i, 1); await save(); return clone(r);
    }),
    upsert: ({ where, create, update }: { where: Row; create: Row; update: Row }) => run(async (t) => {
      const r = find(t, where);
      if (r) Object.assign(r, clone(update)); else t[name].push({ ...DEFAULTS[name](), ...clone(create), [key]: (create as Row)[key] });
      await save(); return clone(r ?? find(t, where)!);
    }),
  };
}

export const localDb = { setting: model("setting"), project: model("project"), review: model("review"), inquiry: model("inquiry") };
