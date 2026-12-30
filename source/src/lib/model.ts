/* Modelo de dados: um diário de operações que só cresce. O estado é a soma delas.
   Não existe operação de apagar: por isso nada de um plano se perde. */
import type { planner } from "../helpers/planner";

export type Entity = "accounts" | "categories" | "records" | "budgets" | "planned" | "moneyGoals" | "plans" | "maps" | "nodes" | "links" | "habits" | "habitLogs" | "reviews" | "rates" | "imports" | "items" | "prefs" | "events" | "tasks" | "taskLogs";
/** i: id único · t: hora ISO (UTC) · d: aparelho que gravou · e: tipo · k: id do item · v: campos */
export type Op = { i: string; t: string; d: string; e: Entity; k: string; v: Record<string, any> };

const defaults: Record<Entity, Record<string, unknown>> = {
  accounts: { name: "Conta", type: "conta", currency: "BRL", dueDay: null, initial: 0, color: "#1fc16f", archived: false },
  categories: { name: "Categoria", grp: "", nature: "none", color: "#9c99b3", archived: false },
  records: { accountId: "", categoryId: null, amount: 0, date: "1970-01-01", payee: "", note: "", labels: [], transferId: null, source: "app", voided: false, rate: null, attachments: [], bankRef: "", neutral: false },
  rates: { rate: 0, date: "" },
  items: { kind: "shop", name: "Item", note: "", price: 0, until: null, done: false, archived: false, attachments: [] },
  prefs: { cushion: 0 },
  imports: { accountId: "", file: "", added: 0, matched: 0, paid: 0, records: [], links: [], planned: [], undone: false },
  budgets: { name: "Orçamento", period: "month", amount: 0, categoryIds: [], accountIds: [], labels: [], archived: false },
  planned: { name: "Agendamento", amount: 0, accountId: null, categoryId: null, nextDate: "1970-01-01", frequency: "once", remaining: null, active: true, note: "", check: false },
  moneyGoals: { kind: "goal", name: "Meta", target: 0, current: 0, due: null, note: "", closed: false },
  plans: { parentId: null, title: "Plano", horizon: "day", due: "1970-01-01", area: "Pessoal", status: "open", progress: 0, notes: "", repeat: "", priority: "normal", time: "", goal: 0, done: 0, unit: "", nextId: "" },
  maps: { title: "Mapa", archived: false },
  nodes: { mapId: "", parent: null, x: 0, y: 0, text: "", kind: "ideia", status: "open", note: "", discarded: false, collapsed: false, chance: null, planId: null },
  links: { mapId: "", from: "", to: "", on: true },
  habits: { name: "Hábito", archived: false },
  events: { title: "Data", date: "1970-01-01", time: "", kind: "compromisso", owner: "ab", yearly: false, note: "", archived: false },
  habitLogs: { habitId: "", day: "", on: false },
  tasks: { title: "Tarefa", owner: "ab", due: "", repeat: "", area: "Casa", priority: "normal", note: "", archived: false },
  taskLogs: { taskId: "", due: "", on: false, by: "a", at: "" },
  reviews: { horizon: "week", period: "", good: "", improve: "", next: "", wheel: {} },
};

export const order = (a: Op, b: Op) => (a.t < b.t ? -1 : a.t > b.t ? 1 : a.d < b.d ? -1 : a.d > b.d ? 1 : a.i < b.i ? -1 : a.i > b.i ? 1 : 0);
export const valid = (o: any): o is Op => !!o && typeof o.i === "string" && typeof o.t === "string" && typeof o.d === "string" && typeof o.k === "string" && Object.hasOwn(defaults, o.e) && !!o.v && typeof o.v === "object";

export function build(ops: Iterable<Op>): planner.Data {
  const tables = Object.fromEntries(Object.keys(defaults).map((e) => [e, new Map<string, any>()])) as Record<Entity, Map<string, any>>;
  const planLog: planner.PlanLog[] = [];
  for (const op of [...ops].sort(order)) {
    const table = tables[op.e];
    const old = table.get(op.k);
    const row = { ...(old ?? { ...defaults[op.e], id: op.k, createdAt: op.t }), ...op.v, id: op.k };
    row.createdAt = old?.createdAt ?? op.t;
    if (op.e === "plans") {
      const log = (event: string) => planLog.push({ planId: op.k, at: op.t, event });
      row.reschedules = old?.reschedules ?? 0;
      if (!old) log(`Criado para ${row.due}`);
      else {
        if (row.due !== old.due) { row.reschedules++; log(`Remanejado de ${old.due} para ${row.due}`); }
        if (row.status !== old.status) log(row.status === "done" ? "Cumprido" : row.status === "failed" ? "Não cumprido" : "Reaberto");
        if (row.title !== old.title) log(`Título anterior: ${old.title}`);
        if (row.notes !== old.notes && old.notes) log(`Nota anterior: ${old.notes}`);
      }
      if (row.status === "done") row.progress = 100;
    }
    if (op.e === "nodes" || op.e === "links") { const m = tables.maps.get(row.mapId); if (m) m.updatedAt = op.t; }
    if (op.e === "maps") row.updatedAt = op.t;
    table.set(op.k, row);
  }
  const all = <T,>(e: Entity) => [...tables[e].values()] as T[];
  const nodes = all<any>("nodes");
  const links = all<any>("links").filter((l) => l.on);
  return {
    accounts: all("accounts"), categories: all<planner.Category>("categories").sort((a, b) => a.name.localeCompare(b.name, "pt-BR")),
    records: all<any>("records").sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)),
    budgets: all("budgets"), planned: all<planner.Planned>("planned").sort((a, b) => a.nextDate.localeCompare(b.nextDate)),
    // arquivado some de todas as telas, mas continua guardado no histórico
    moneyGoals: all<any>("moneyGoals").filter((g) => !g.archived),
    plans: all<planner.Plan & { archived?: boolean }>("plans").filter((p) => !p.archived).sort((a, b) => a.due.localeCompare(b.due) || a.createdAt.localeCompare(b.createdAt)),
    planLog,
    maps: all<any>("maps").map((m) => ({
      ...m,
      nodes: nodes.filter((n) => n.mapId === m.id).map(({ mapId, createdAt, id, ...n }) => ({ ...n, id: id.slice(mapId.length + 1) })),
      links: links.filter((l) => l.mapId === m.id).map((l) => ({ from: l.from, to: l.to })),
    })),
    habits: all("habits"),
    events: all<planner.Event & { archived?: boolean }>("events").filter((e) => !e.archived),
    habitLogs: all<any>("habitLogs").filter((l) => l.on).map((l) => ({ habitId: l.habitId, day: l.day, photo: l.photo })),
    reviews: all("reviews"),
    tasks: all("tasks"),
    taskLogs: all("taskLogs"),
    rates: all("rates"),
    items: all("items"),
    prefs: (tables.prefs.get("main") ?? { cushion: 0 }) as planner.Prefs,
    imports: all<any>("imports").sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
  };
}
