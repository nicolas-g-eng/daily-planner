import { get, set, del } from "idb-keyval";
import { build, order, valid, type Op } from "./model";
import { puts, type InputType, type Put } from "./actions";
import * as gh from "./github";
import * as vault from "./files";
import type { planner } from "../helpers/planner";

type Status = { state: "off" | "ok" | "syncing" | "pending" | "error"; message: string; at: string | null };
type Snapshot = { data: planner.Data | undefined; error: Error | null; status: Status; remote: gh.Remote | null };

const ls = {
  get(k: string) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k: string, v: string | null) { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch {} },
};

let device = ls.get("dp.device");
if (!device) { device = `ap-${crypto.randomUUID().slice(0, 8)}`; ls.set("dp.device", device); }

const ops = new Map<string, Op>();
let shas: Record<string, string> = {};   // versão já lida de cada arquivo remoto
let dirty = new Set<string>();           // meus arquivos com operações ainda não enviadas
let pending = new Set<string>();        // anexos ainda não enviados
let last = 0;
let snapshot: Snapshot = { data: undefined, error: null, status: { state: "off", message: "Só neste aparelho", at: null }, remote: null };
const listeners = new Set<() => void>();
const emit = (patch: Partial<Snapshot>) => { snapshot = { ...snapshot, ...patch }; listeners.forEach((l) => l()); };
export const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
export const getSnapshot = () => snapshot;

const rebuild = () => emit({ data: build(ops.values()) });
const fileOf = (o: Op) => `ops/${o.d}/${o.t.slice(0, 7)}.jsonl`;
const remember = (o: Op) => { if (ops.has(o.i)) return false; ops.set(o.i, o); last = Math.max(last, Date.parse(o.t) || 0); return true; };

const channel = typeof BroadcastChannel === "undefined" ? null : new BroadcastChannel("daily-planner");
let queue: Promise<unknown> = Promise.resolve();
/** grava no aparelho sem perder o que outra aba gravou */
const persist = () => (queue = queue.catch(() => {}).then(async () => {
  for (const o of (await get<Op[]>("ops")) ?? []) remember(o);
  await set("ops", [...ops.values()]);
  await set("meta", { shas, dirty: [...dirty], pending: [...pending] });
  channel?.postMessage("changed");
}));

async function load() {
  for (const o of (await get<Op[]>("ops")) ?? []) remember(o);
  const meta = await get<{ shas: Record<string, string>; dirty: string[]; pending?: string[] }>("meta");
  shas = meta?.shas ?? {};
  dirty = new Set([...dirty, ...(meta?.dirty ?? [])]);
  pending = new Set([...pending, ...(meta?.pending ?? [])]);
}

export async function start() {
  try {
    await load();
    const remote = (await get<gh.Remote>("remote")) ?? null;
    emit({ remote, data: build(ops.values()) });
    if (remote) void sync();
    void updateRates(true);
    navigator.storage?.persist?.();
  } catch (e) {
    emit({ error: e instanceof Error ? e : new Error("Não foi possível abrir os dados neste aparelho.") });
  }
  channel?.addEventListener("message", () => void load().then(rebuild));
  addEventListener("online", () => void sync());
  document.addEventListener("visibilitychange", () => { if (!document.hidden || dirty.size) void sync(); });
  setInterval(() => { if (!document.hidden) void sync(); }, 5 * 60_000);
}

let timer: ReturnType<typeof setTimeout> | undefined;
const later = () => { clearTimeout(timer); timer = setTimeout(() => void sync(), 4000); };

async function commit(changes: Put[]) {
  for (const c of changes) {
    last = Math.max(Date.now(), last + 1); // sempre depois de tudo que este aparelho já viu
    const op: Op = { i: crypto.randomUUID(), t: new Date(last).toISOString(), d: device!, ...c };
    remember(op);
    dirty.add(fileOf(op));
  }
  rebuild();
  await persist();
  if (snapshot.remote) { emit({ status: { ...snapshot.status, state: "pending", message: "Enviando em instantes" } }); later(); }
}

export async function act(input: InputType): Promise<{ id?: string }> {
  if (!snapshot.data) throw new Error("Os dados ainda estão abrindo.");
  const out = puts(snapshot.data, input);
  await commit(out.puts);
  return { id: out.id };
}

/** importa arquivo do Wallet, backup ou extrato; o que já existe é mantido */
export async function importOps(incoming: Op[]) {
  let added = 0;
  for (const o of incoming) if (valid(o) && remember(o)) { added++; dirty.add(fileOf(o)); }
  rebuild();
  await persist();
  if (snapshot.remote) later();
  return added;
}

const lists = ["accounts", "categories", "records", "budgets", "planned"] as const;
export function fromFile(json: any): Op[] {
  if (Array.isArray(json?.ops)) return json.ops;
  if (!json || !lists.some((k) => Array.isArray(json[k]))) throw new SyntaxError("formato");
  // data antiga de propósito: qualquer edição sua depois da importação vale mais
  return lists.flatMap((e) => (json[e] ?? []).map((row: any) => {
    const { id, ...v } = row;
    return { i: `imp:${e}:${id}`, t: "2000-01-01T00:00:00.000Z", d: device!, e, k: String(id), v: e === "records" ? { source: "wallet", ...v } : v } as Op;
  }));
}
export const records = (rows: { id: string; values: Record<string, unknown> }[]) =>
  importOps(rows.map((r) => ({ i: `csv:${r.id}`, t: "2000-01-02T00:00:00.000Z", d: device!, e: "records", k: r.id, v: r.values })));
export async function backup() {
  const attached: Record<string, { type: string; data: string }> = {};
  for (const id of await vault.localIds()) {
    const blob = await vault.local(id);
    if (blob) attached[id] = { type: blob.type, data: await vault.toBase64(blob) };
  }
  return JSON.stringify({ app: "daily-planner", ops: [...ops.values()].sort(order), files: attached });
}
export async function restoreFiles(json: any) {
  for (const [id, f] of Object.entries<any>(json?.files ?? {})) {
    if (!vault.safeId(id) || (await vault.local(id))) continue;
    await vault.cache(id, vault.asType(vault.fromBase64(f.data, f.type), f.type));
    pending.add(id);
  }
  await persist();
}

export async function attach(file: File) {
  const a = await vault.keep(file);
  pending.add(a.id);
  await persist();
  return a;
}
export async function openAttachment(a: planner.Attachment) {
  if (!vault.safeId(a.id)) throw new Error("Anexo inválido.");
  let blob = await vault.local(a.id);
  if (!blob) {
    if (!snapshot.remote) throw new Error("Este anexo está em outro aparelho. Conecte a sincronização em Ajustes.");
    blob = await gh.getFile(snapshot.remote, a.id);
    await vault.cache(a.id, blob);
  }
  return vault.asType(blob, a.type);
}

/** cotações do dia (Frankfurter, fontes oficiais). Sem internet, vale a última. */
export async function updateRates(onlyStale = false) {
  const data = snapshot.data;
  if (!data) return 0;
  const today = new Date().toLocaleDateString("sv-SE");
  const used = [...new Set(data.accounts.filter((a) => !a.archived && a.currency !== "BRL").map((a) => a.currency))];
  let done = 0;
  for (const c of used) {
    if (onlyStale && data.rates.find((r) => r.id === c)?.date === today) continue;
    try { await commit([{ e: "rates", k: c, v: { rate: await fetchRate(c), date: today } }]); done++; } catch { /* fica a anterior */ }
  }
  return done;
}
export async function fetchRate(currency: string) {
  if (!/^[A-Z]{3}$/.test(currency)) throw new Error("Moeda inválida.");
  const res = await fetch(`https://api.frankfurter.dev/v2/rate/${currency}/BRL`, { signal: AbortSignal.timeout(8000) });
  const rate = res.ok ? Number((await res.json()).rate) : 0;
  if (!(rate > 0)) throw new Error("Não consegui a cotação agora.");
  return rate;
}

let running = false;
let again = false;
export async function sync() {
  const remote = snapshot.remote;
  if (!remote) return;
  if (running) { again = true; return; }
  running = true;
  emit({ status: { ...snapshot.status, state: "syncing", message: "Sincronizando" } });
  try {
    if (!navigator.onLine) throw new gh.SyncError("Sem internet. Tudo fica guardado e vai quando voltar.");
    for (let attempt = 0; ; attempt++) {
      const files = await gh.list(remote);
      let added = false;
      for (const [path, sha] of files) {
        if (shas[path] === sha) continue;
        for (const o of await gh.read(remote, sha)) added = remember(o) || added;
        shas[path] = sha;
      }
      if (added) rebuild();
      let clash = false;
      // anexos primeiro: ninguém recebe um lançamento apontando para arquivo que não chegou
      for (const id of [...pending]) {
        const blob = await vault.local(id);
        if (!blob) { pending.delete(id); continue; }
        if (await gh.putFile(remote, id, await vault.toBase64(blob))) pending.delete(id);
        else clash = true;
      }
      for (const path of [...dirty]) {
        const mine = [...ops.values()].filter((o) => fileOf(o) === path).sort(order);
        dirty.delete(path); // o que chegar durante o envio marca de novo
        try {
          if (!(await gh.write(remote, path, mine, files.get(path)))) { dirty.add(path); clash = true; }
          else delete shas[path];
        } catch (e) { dirty.add(path); throw e; }
      }
      await persist();
      if (!clash) break;
      if (attempt >= 3) throw new gh.SyncError("O GitHub está ocupado. Vou tentar de novo em instantes.");
      await new Promise((r) => setTimeout(r, 800 * (attempt + 1)));
    }
    emit({ status: { state: "ok", message: "Sincronizado", at: new Date().toISOString() } });
  } catch (e) {
    emit({ status: { ...snapshot.status, state: "error", message: e instanceof gh.SyncError ? e.message : "Não deu para sincronizar agora. Vou tentar de novo." } });
  } finally {
    running = false;
    if (again || ((dirty.size || pending.size) && snapshot.status.state === "ok")) { again = false; later(); }
  }
}

export async function connect(remote: gh.Remote) {
  await gh.check(remote);
  await set("remote", remote);
  shas = {};
  pending = new Set(await vault.localIds());
  // ao conectar, tudo que este aparelho tem segue para o repositório
  for (const o of ops.values()) if (o.d === device) dirty.add(fileOf(o));
  emit({ remote });
  await sync();
}
export async function disconnect() {
  await del("remote");
  emit({ remote: null, status: { state: "off", message: "Só neste aparelho", at: null } });
}
