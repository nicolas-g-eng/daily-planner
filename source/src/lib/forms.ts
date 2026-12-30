/* Formulários usados em mais de uma tela. */
import { toast } from "sonner";
import { planner } from "../helpers/planner";
import type { FormSpec, Field } from "../components/FormDialog";
import type { InputType } from "./actions";
import type { SaveEntity } from "./actions";
import { when, horizonFor } from "../helpers/when";
import { ownerOptions } from "../helpers/people";

export type Api = {
  data: planner.Data;
  act: (i: InputType) => Promise<unknown>;
  save: (entity: SaveEntity, values: Record<string, unknown>, id?: string) => Promise<unknown>;
};
export const run = (p: Promise<unknown>) => void p.catch(() => {});
const accounts = (d: planner.Data) => d.accounts.filter((a) => !a.archived);
export const accOptions = (d: planner.Data): [string, string][] => accounts(d).map((a) => [a.id, a.currency === "BRL" ? a.name : `${a.name} (${a.currency})`]);
export const catOptions = (d: planner.Data): [string, string][] => d.categories.filter((x) => !x.archived).map((x): [string, string] => [x.id, x.name]).sort((a, b) => a[1].localeCompare(b[1], "pt-BR"));
export const catName = (d: planner.Data, id: string | null) => d.categories.find((x) => x.id === id)?.name ?? "Sem categoria";
const eu = () => { try { return localStorage.getItem("nk-eu") ?? "a"; } catch { return "a"; } };
const main = (d: planner.Data) => accounts(d).filter((a) => (a.owner || "a") === eu()).find((a) => /ita[uú]/i.test(a.name) && a.type !== "cartao")?.id ?? accounts(d)[0]?.id;

export function recordForm({ data, save }: Api, record?: planner.Rec, preset: Record<string, unknown> = {}): FormSpec {
  const initial: Record<string, unknown> = record
    ? { ...record, kind: record.amount < 0 ? "out" : "in", amount: Math.abs(record.amount), labels: record.labels.join(", "), neutral: record.neutral ? "yes" : "no" }
    : { date: planner.today(), accountId: main(data), neutral: "no", ...preset };
  return {
    title: record ? "Editar lançamento" : "Novo lançamento",
    fields: [
      { name: "kind", label: "Tipo", type: "select", options: [["out", "Saiu (despesa)"], ["in", "Entrou (receita)"]] },
      { name: "amount", label: "Valor", type: "money" },
      { name: "accountId", label: "Conta", type: "select", options: accOptions(data) },
      { name: "categoryId", label: "Categoria", type: "select", optional: true, options: catOptions(data) },
      { name: "date", label: "Data", type: "date", date: "past" },
      { name: "payee", label: "Para quem ou de quem", optional: true },
      { name: "note", label: "Observação", optional: true },
      { name: "labels", label: "Rótulos, separados por vírgula", optional: true },
      { name: "neutral", label: "Entra nas contas de ganho e gasto?", type: "select", options: [["no", "Sim"], ["yes", "Não, é ajuste ou repasse"]] },
      { name: "attachments", label: "Comprovante", type: "files", optional: true },
    ],
    initial,
    onSubmit: async ({ kind, amount, labels, neutral, ...v }) => {
      const value = kind === "out" ? -Math.abs(amount) : Math.abs(amount);
      if (!(Math.abs(value) > 0)) { toast.error("Informe um valor maior que zero."); throw new Error(); }
      const twin = !record && data.records.find((r) => !r.voided && r.accountId === v.accountId && r.date === v.date && Math.abs(r.amount - value) < 0.005);
      if (twin && !confirm(`Já existe um lançamento de ${planner.money(value)} nessa data${twin.note || twin.payee ? ` (${twin.payee || twin.note})` : ""}. Lançar de novo?`)) throw new Error();
      await save("records", { ...v, amount: value, neutral: neutral === "yes", labels: String(labels).split(",").map((x) => x.trim()).filter(Boolean), voided: false }, record?.id);
    },
  };
}

export const frequencies: [string, string][] = [["month", "Todo mês"], ["fortnight", "A cada 15 dias"], ["week", "Toda semana"], ["year", "Todo ano"], ["once", "Uma vez só"]];

const nextDays = (): [string, string][] => [5, 10, 15, 20].map((d) => [planner.nextDay(d), `Dia ${d}`]);

export function plannedForm({ data, save }: Api, p?: planner.Planned, income = false): FormSpec {
  const cat = (re: RegExp) => data.categories.find((c) => !c.archived && re.test(c.name))?.id ?? "";
  const names: [string, RegExp][] = [["Salário", /sal[aá]rio/i], ["Vale", /vale|alimenta/i], ["Aluguel", /aluguel/i], ["Internet", /internet/i], ["Celular", /celular|telefon/i], ["Luz", /energia|luz/i], ["Água", /[aá]gua/i], ["Academia", /academia|esporte/i], ["Faculdade", /faculdade|educa/i], ["Streaming", /assinatura|streaming/i]];
  const repeat = !p ? "month" : p.frequency === "once" ? "once" : p.frequency !== "month" ? "other" : p.remaining ? "parcel" : "month";
  const fields: Field[] = [
    { name: "kind", label: "É o quê?", type: "select", options: [["out", "Vou pagar"], ["in", "Vou receber"]] },
    { name: "owner", label: "Quem", type: "hidden" },
    { name: "amount", label: "Quanto?", type: "money", optional: true },
    { name: "name", label: "De quê?", suggest: names.map(([label, re]) => ({ label, set: { categoryId: cat(re), ...(label === "Salário" || label === "Vale" ? { kind: "in" } : {}) } })) },
    { name: "nextDate", label: "Quando é a próxima?", type: "date", quick: nextDays() },
    { name: "repeat", label: "Quantas vezes?", type: "select", options: [["once", "Uma vez"], ["month", "Todo mês"], ["parcel", "Parcelado"], ["other", "Outro"]] },
    { name: "frequency", label: "De quanto em quanto tempo?", type: "select", options: frequencies.filter(([v]) => v !== "month" && v !== "once"), show: (v) => v.repeat === "other" },
    { name: "remaining", label: "Quantas parcelas faltam?", type: "number", optional: true, show: (v) => v.repeat === "parcel" || v.repeat === "other" },
    { name: "accountId", label: "Conta", type: "select", more: true, options: accOptions(data) },
    { name: "categoryId", label: "Categoria", type: "select", more: true, options: catOptions(data) },
    { name: "to", label: "Pra quem?", optional: true, suggest: [...new Set([...data.planned.map((x) => (x as { to?: string }).to).filter((x): x is string => !!x), "Banco"])].slice(0, 6).map((label) => ({ label })), show: (v) => v.kind === "out" },
    { name: "debtTotal", label: "Valor total da dívida (se souber, mostra quanto já foi pago)", type: "money", optional: true, show: (v) => v.kind === "out" && (v.repeat === "parcel" || v.repeat === "once") },
    { name: "note", label: "Observação", more: true },
    { name: "total", label: "Valor total à vista (para calcular a parcela)", type: "money", optional: true, show: (v) => v.repeat === "parcel" },
    { name: "juros", label: "Juros ao mês, em % (vazio = sem juros)", optional: true, show: (v) => v.repeat === "parcel" },
    { name: "image", label: "Foto", type: "image", optional: true },
  ];
  /** parcela com juros (tabela Price); sem total informado vale o valor digitado */
  const part = (total: number, juros: unknown, times: number) => Math.round(planner.pmt(total, planner.num(String(juros || "0")) / 100, times) * 100) / 100;
  return {
    remove: p ? () => save("planned", { active: false }, p.id) : undefined,
    title: p ? "Editar" : income ? "Vou receber" : "Vou pagar",
    fields,
    again: !p,
    initial: p ? { ...p, owner: p.owner || "a", kind: p.amount < 0 ? "out" : "in", amount: Math.abs(p.amount), repeat, frequency: repeat === "other" ? p.frequency : "week" } : { kind: income ? "in" : "out", owner: eu(), nextDate: planner.today(), repeat, frequency: "week", accountId: main(data) },
    info: (v) => {
      const times = Number(v.remaining);
      const total = v.repeat === "parcel" ? planner.num(String(v.total || "0")) : 0;
      const n = total > 0 && times > 0 ? part(total, v.juros, times) : planner.num(String(v.amount || "0"));
      if (!n || !v.name || !v.nextDate) return null;
      const extra = total > 0 && times > 0 ? ` Total ${planner.money(n * times)}, ${planner.money(Math.max(0, n * times - total))} de juros.` : "";
      const tail = v.repeat === "once" ? ", uma vez só" : v.repeat === "month" ? ", e depois todo mês" : v.repeat === "parcel" && times > 0 ? `, ${times} ${times === 1 ? "parcela" : "parcelas"}, a última em ${planner.br(planner.addMonths(v.nextDate, times - 1))}` : "";
      return `${v.kind === "in" ? "Vai receber" : "Vai pagar"} ${planner.money(n)} de ${v.name} em ${planner.br(v.nextDate)}${tail}.${extra}`;
    },
    onSubmit: ({ kind, amount: typed, repeat: how, frequency, remaining, total, juros, ...v }) => {
      const amount = how === "parcel" && total > 0 && remaining > 0 ? part(total, juros, remaining) : typed;
      if (!(Math.abs(amount) > 0)) { toast.error("Informe um valor maior que zero."); return Promise.reject(new Error()); }
      if (how === "parcel" && !(remaining > 0)) { toast.error("Diga quantas parcelas faltam."); return Promise.reject(new Error()); }
      return save("planned", { ...v, frequency: how === "once" ? "once" : how === "other" ? frequency : "month", remaining: how === "parcel" || how === "other" ? remaining : null, amount: kind === "out" ? -Math.abs(amount) : Math.abs(amount), active: true, check: false }, p?.id);
    },
  };
}

/** plano novo: uma frase basta, o resto já vem sugerido */
export function planForm({ data, save }: Api, defaults: Record<string, unknown> = {}, extra: Field[] = []): FormSpec {
  const today = planner.today();
  const end = (h: string) => planner.range(h, today).end;
  return {
    title: "Coisa pra fazer",
    again: true,
    info: (v) => (v.title && v.due ? `${when(String(v.title))?.title ?? v.title}, até ${planner.br(v.due)}.` : null),
    fields: [
      { name: "title", label: "O que é", placeholder: "Ex.: pagar a multa sexta" },
      { name: "due", label: "Até quando", type: "date", quick: [[today, "Hoje"], [planner.addDays(today, 1), "Amanhã"], [end("week"), "Semana"], [end("month"), "Mês"], [end("year"), "Ano"]] },
      { name: "owner", label: "De quem", type: "select", options: ownerOptions(data) },
      { name: "horizon", label: "Horizonte (automático se ficar vazio)", type: "select", more: true, options: planner.horizons.map((h) => [h.id, h.label]) },
      { name: "area", label: "Área da vida", type: "select", more: true, options: planner.areas.map((a) => [a, a]) },
      { name: "parentId", label: "Faz parte de uma meta maior", type: "select", more: true, options: data.plans.filter((p) => p.status === "open").map((p) => [p.id, p.title]) },
      ...extra.map((x) => ({ ...x, more: true })),
      { name: "notes", label: "Anotações", type: "textarea", more: true },
      { name: "image", label: "Foto", type: "image", optional: true },
    ],
    initial: { due: today, area: "Pessoal", ...defaults },
    smart: (v, name, touched) => {
      if (name !== "title" || touched.has("due")) return;
      const found = when(String(v.title));
      return { due: found?.date ?? defaults.due ?? today };
    },
    onSubmit: (v) => {
      const title = when(String(v.title))?.title ?? String(v.title).trim();
      const due = v.due || today;
      return save("plans", { ...v, title, due, area: v.area || "Pessoal", horizon: v.horizon || horizonFor(due), parentId: v.parentId || null, notes: v.notes ?? "", goal: v.goal ?? 0, done: v.done ?? 0, repeat: v.repeat ?? "", status: "open", progress: 0 });
    },
  };
}

export function payForm({ data, act, save }: Api, p: planner.Planned): FormSpec {
  const income = p.amount > 0;
  return {
    title: `${income ? "Recebi" : "Paguei"}: ${p.name}`,
    fields: [
      { name: "amount", label: "Valor", type: "money" },
      { name: "date", label: "Data", type: "date", date: "past" },
      { name: "attachments", label: "Comprovante", type: "files", optional: true },
    ],
    initial: { amount: Math.abs(p.amount), date: planner.today() },
    // dá para desfazer: anula o lançamento e a conta volta para onde estava
    onSubmit: (v) => act({ op: "pay", id: p.id, ...(v as { amount: number; date: string; attachments: planner.Attachment[] }) }).then(() => undoPay({ save }, p, income ? "Recebido" : "Pago")),
  };
}
export function undoPay({ save }: Pick<Api, "save">, p: planner.Planned, word: string) {
  const before = { nextDate: p.nextDate, remaining: p.remaining, active: true };
  const id = `pay-${p.id}-${p.nextDate}`;
  toast.success(`${word}: ${p.name}.`, { duration: 8000, action: { label: "Desfazer", onClick: () => run(save("records", { voided: true }, id).then(() => save("planned", before, p.id))) } });
}

export function transferForm({ data, act }: Api): FormSpec {
  const list = accounts(data);
  return {
    title: "Transferir entre contas",
    fields: [
      { name: "from", label: "De", type: "select", options: accOptions(data) },
      { name: "to", label: "Para", type: "select", options: accOptions(data) },
      { name: "amount", label: "Valor que saiu", type: "money" },
      ...(new Set(list.map((a) => a.currency)).size > 1 ? [{ name: "received", label: "Valor que chegou (só se a moeda for outra)", type: "money" as const, optional: true }] : []),
      { name: "date", label: "Data", type: "date", date: "past" },
      { name: "note", label: "Observação", optional: true },
    ],
    initial: { date: planner.today(), from: main(data), to: list.find((a) => a.id !== main(data))?.id },
    onSubmit: (v) => act({ op: "transfer", ...(v as { from: string; to: string; amount: number; received?: number; date: string; note: string }) }),
  };
}
