/* Tarefas do casal. O que foi feito é um registro à parte: guarda quem marcou e quando. */
import { planner } from "./planner";
import { ownerOf, type Owner, type Person } from "./people";

export type Task = { id: string; title: string; owner?: string; due: string; repeat: string; area: string; priority: string; note: string; image?: string; archived?: boolean; createdAt: string };
export type TaskLog = { id: string; taskId: string; due: string; on: boolean; by: Person; at: string; photo?: import("./planner").planner.Attachment };
export type State = "late" | "today" | "week" | "later" | "nodate" | "done";
export type Row = { task: Task; due: string; state: State; log?: TaskLog; owner: Owner };

export const areas = ["Casa", "Compras", "Carro", "Trabalho", "Estudo", "Saúde", "Nós", "Outra"];
export const repeats: [string, string][] = [["", "Não repete"], ["day", "Todo dia"], ["week", "Toda semana"], ["fortnight", "A cada 15 dias"], ["month", "Todo mês"], ["year", "Todo ano"]];
export const days = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);

const step = (first: string, repeat: string, n: number) =>
  repeat === "day" ? planner.addDays(first, n) : repeat === "week" ? planner.addDays(first, 7 * n) : repeat === "fortnight" ? planner.addDays(first, 14 * n) : planner.addMonths(first, (repeat === "year" ? 12 : 1) * n);

/** vencimentos de uma tarefa que repete, até a data pedida */
const until = (t: Task, to: string) => {
  const out: string[] = [];
  for (let n = 0; n < 1500; n++) { const d = step(t.due, t.repeat, n); if (d > to) break; out.push(d); }
  return out;
};

export function read(tasks: Task[], logs: TaskLog[], today = planner.today()) {
  const done = new Map(logs.filter((l) => l.on).map((l) => [`${l.taskId}|${l.due}`, l]));
  const byId = new Map(tasks.map((t) => [t.id, t]));
  const state = (due: string): State => !due ? "nodate" : due < today ? "late" : due === today ? "today" : days(today, due) <= 7 ? "week" : "later";
  const open: Row[] = [];
  const missed: Row[] = [];
  for (const task of tasks.filter((t) => !t.archived)) {
    const has = (d: string) => done.has(`${task.id}|${d}`);
    const push = (due: string) => open.push({ task, due, state: state(due), owner: ownerOf(task) });
    if (!task.repeat || !task.due) { if (!has(task.due)) push(task.due); continue; }
    // repetida: cobra a vez atual; as anteriores que ninguém fez contam como perdidas
    const past = until(task, today);
    const now = past[past.length - 1];
    for (const d of past.slice(0, -1)) if (!has(d)) missed.push({ task, due: d, state: "late", owner: ownerOf(task) });
    if (now && !has(now)) push(now);
    else { let n = past.length; while (has(step(task.due, task.repeat, n))) n++; push(step(task.due, task.repeat, n)); }
  }
  const finished: Row[] = [...done.values()].flatMap((log) => { const task = byId.get(log.taskId); return task ? [{ task, due: log.due, state: "done" as State, log, owner: ownerOf(task) }] : []; })
    .sort((a, b) => b.log!.at.localeCompare(a.log!.at) || a.task.title.localeCompare(b.task.title));
  const weight = (r: Row) => (r.task.priority === "high" ? 0 : 1);
  open.sort((a, b) => (a.due || "9999").localeCompare(b.due || "9999") || weight(a) - weight(b) || a.task.title.localeCompare(b.task.title));
  return { open, missed, finished };
}
