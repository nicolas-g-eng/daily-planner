/* Traduz o que a tela pede em operações. */
import { planner } from "../helpers/planner";
import type { Entity } from "./model";

/** quem está usando este aparelho */
const device = () => { try { return localStorage.getItem("nk-eu") ?? "a"; } catch { return "a"; } };
export type SaveEntity = "accounts" | "categories" | "records" | "budgets" | "planned" | "moneyGoals" | "plans" | "maps" | "habits" | "rates" | "items" | "prefs" | "events" | "tasks";
export type InputType =
  | { op: "save"; entity: SaveEntity; id?: string; values: Record<string, unknown> }
  | { op: "transfer"; from: string; to: string; amount: number; received?: number; date: string; note: string }
  | { op: "pay"; id: string; date: string; amount?: number; attachments?: planner.Attachment[] }
  | { op: "batch"; puts: Put[] }
  | { op: "habit"; habitId: string; day: string; photo?: planner.Attachment }
  | { op: "task"; taskId: string; due: string; photo?: planner.Attachment }
  | { op: "review"; horizon: string; period: string; good: string; improve: string; next: string; wheel: Record<string, number> };

export type Put = { e: Entity; k: string; v: Record<string, unknown> };
const uid = () => crypto.randomUUID();
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** nós e ligações são gravados um a um, para edições em aparelhos diferentes se somarem */
function mapPuts(data: planner.Data, id: string, values: any): Put[] {
  const old = data.maps.find((m) => m.id === id);
  const puts: Put[] = [];
  const { nodes, links, updatedAt, ...rest } = values;
  if (!old || Object.keys(rest).length) puts.push({ e: "maps", k: id, v: rest });
  for (const n of (nodes ?? []) as planner.MapNode[]) {
    const before: any = old?.nodes.find((x) => x.id === n.id);
    const changed = Object.entries(n).filter(([k, v]) => k !== "id" && (!before || !same(before[k], v)));
    if (changed.length) puts.push({ e: "nodes", k: `${id}/${n.id}`, v: { ...Object.fromEntries(changed), mapId: id } });
  }
  if (links) {
    const key = (l: planner.MapLink) => `${l.from}>${l.to}`;
    const before = new Set((old?.links ?? []).map(key));
    const after = new Set((links as planner.MapLink[]).map(key));
    for (const l of links as planner.MapLink[]) if (!before.has(key(l))) puts.push({ e: "links", k: `${id}/${key(l)}`, v: { mapId: id, ...l, on: true } });
    for (const l of old?.links ?? []) if (!after.has(key(l))) puts.push({ e: "links", k: `${id}/${key(l)}`, v: { mapId: id, ...l, on: false } });
  }
  return puts;
}

/** cotação do dia, guardada no lançamento de conta em outra moeda */
const stamp = (data: planner.Data, accountId: string | null) => {
  const c = planner.currencyOf(data, accountId);
  return c === "BRL" ? null : planner.rateOf(data, c);
};

const nextRepeat = (due: string, repeat: string) =>
  repeat === "day" ? planner.addDays(due, 1) : repeat === "week" ? planner.addDays(due, 7) : repeat === "fortnight" ? planner.addDays(due, 14) : repeat === "year" ? planner.addMonths(due, 12) : planner.addMonths(due, 1);

export function puts(data: planner.Data, input: InputType): { puts: Put[]; id?: string } {
  if (input.op === "batch") return { puts: input.puts };
  if (input.op === "save") {
    const id = input.id ?? uid();
    if (input.entity === "maps") return { puts: mapPuts(data, id, input.values), id };
    for (const v of Object.values(input.values)) if (typeof v === "number" && !Number.isFinite(v)) throw new Error("Valor inválido.");
    let v = input.values;
    if (input.entity === "records" && typeof v.accountId === "string" && data.records.find((r) => r.id === id)?.accountId !== v.accountId) v = { ...v, rate: stamp(data, v.accountId) };
    const out: Put[] = [{ e: input.entity, k: id, v }];
    const plan = input.entity === "plans" ? data.plans.find((p) => p.id === id) : undefined;
    if (plan && plan.status === "open" && (v.status === "done" || v.status === "failed") && plan.repeat && !plan.nextId) {
      const next = `${plan.id.split("~")[0]}~${nextRepeat(plan.due, plan.repeat)}`;
      const { id: _, createdAt, reschedules, nextId, ...rest } = plan as planner.Plan & Record<string, unknown>;
      out[0].v = { ...v, nextId: next };
      out.push({ e: "plans", k: next, v: { ...rest, due: nextRepeat(plan.due, plan.repeat), status: "open", progress: 0, done: 0 } });
    }
    return { puts: out, id };
  }
  if (input.op === "transfer") {
    if (input.from === input.to) throw new Error("Escolha duas contas diferentes.");
    if (!(input.amount > 0)) throw new Error("Informe um valor maior que zero.");
    const t = uid();
    const base = { date: input.date, note: input.note, transferId: t };
    const same_currency = planner.currencyOf(data, input.from) === planner.currencyOf(data, input.to);
    const received = same_currency ? input.amount : input.received ?? 0;
    if (!(received > 0)) throw new Error("Moedas diferentes: informe quanto chegou na conta de destino.");
    return { puts: [{ e: "records", k: `${t}-a`, v: { ...base, accountId: input.from, amount: -input.amount, rate: stamp(data, input.from) } }, { e: "records", k: `${t}-b`, v: { ...base, accountId: input.to, amount: received, rate: stamp(data, input.to) } }] };
  }
  if (input.op === "pay") {
    const p = data.planned.find((x) => x.id === input.id && x.active);
    if (!p) throw new Error("Este agendamento já foi encerrado.");
    if (!p.accountId) throw new Error("Escolha uma conta para este agendamento.");
    const remaining = p.remaining === null ? null : p.remaining - 1;
    const step = planner.nextDue(p);
    return { puts: [
      // id fixo por vencimento: confirmar em dois aparelhos não duplica o lançamento
      { e: "records", k: `pay-${p.id}-${p.nextDate}`, v: { owner: p.owner ?? device(), accountId: p.accountId, categoryId: p.categoryId, amount: input.amount === undefined ? p.amount : Math.sign(p.amount) * Math.abs(input.amount), attachments: input.attachments ?? [], date: input.date, note: p.name, rate: stamp(data, p.accountId), voided: false } },
      { e: "planned", k: p.id, v: { remaining, nextDate: step, active: p.frequency !== "once" && remaining !== 0 } },
    ] };
  }
  if (input.op === "habit") {
    const on = data.habitLogs.some((l) => l.habitId === input.habitId && l.day === input.day);
    return { puts: [{ e: "habitLogs", k: `${input.habitId}|${input.day}`, v: { habitId: input.habitId, day: input.day, on: !on, ...(!on && input.photo ? { photo: input.photo } : {}) } }] };
  }
  if (input.op === "task") {
    const k = `${input.taskId}|${input.due}`;
    const on = !data.taskLogs.some((l) => l.id === k && l.on);
    // quem marca é o dono do aparelho, mesmo que a tarefa seja da outra pessoa
    return { puts: [{ e: "taskLogs", k, v: { taskId: input.taskId, due: input.due, on, by: device(), at: planner.today(), ...(on && input.photo ? { photo: input.photo } : {}) } }] };
  }
  const { op, ...row } = input;
  return { puts: [{ e: "reviews", k: `${row.horizon}|${row.period}`, v: row }] };
}
