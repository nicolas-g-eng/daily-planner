/* Formulários usados em mais de uma tela. */
import { toast } from "sonner";
import { planner } from "../helpers/planner";
import type { FormSpec, Field } from "../components/FormDialog";
import type { InputType } from "./actions";
import type { SaveEntity } from "./actions";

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
      { name: "date", label: "Data", type: "date" },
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

export function plannedForm({ data, save }: Api, p?: planner.Planned, income = false): FormSpec {
  const fields: Field[] = [
    { name: "kind", label: "Tipo", type: "select", options: [["out", "Conta a pagar"], ["in", "Dinheiro a receber"]] },
    { name: "name", label: "Nome" },
    { name: "amount", label: "Valor de cada vez", type: "money" },
    { name: "accountId", label: "Sai ou entra em qual conta", type: "select", options: accOptions(data) },
    { name: "categoryId", label: "Categoria", type: "select", optional: true, options: catOptions(data) },
    { name: "nextDate", label: "Próximo vencimento", type: "date" },
    { name: "frequency", label: "Repete", type: "select", options: frequencies },
    { name: "remaining", label: "Quantas parcelas faltam (vazio = sem fim)", type: "number", optional: true },
    { name: "note", label: "Observação", optional: true },
  ];
  return {
    title: p ? "Editar conta" : income ? "Novo recebimento" : "Nova conta fixa ou parcela",
    fields,
    initial: p ? { ...p, kind: p.amount < 0 ? "out" : "in", amount: Math.abs(p.amount) } : { kind: income ? "in" : "out", nextDate: planner.today(), accountId: main(data) },
    onSubmit: ({ kind, amount, ...v }) => save("planned", { ...v, amount: kind === "out" ? -Math.abs(amount) : Math.abs(amount), active: true, check: false }, p?.id),
  };
}

export function payForm({ data, act }: Api, p: planner.Planned): FormSpec {
  const income = p.amount > 0;
  return {
    title: `${income ? "Recebi" : "Paguei"}: ${p.name}`,
    fields: [
      { name: "amount", label: "Valor", type: "money" },
      { name: "date", label: "Data", type: "date" },
      { name: "attachments", label: "Comprovante", type: "files", optional: true },
    ],
    initial: { amount: Math.abs(p.amount), date: planner.today() },
    onSubmit: (v) => act({ op: "pay", id: p.id, ...(v as { amount: number; date: string; attachments: planner.Attachment[] }) }),
  };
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
      { name: "date", label: "Data", type: "date" },
      { name: "note", label: "Observação", optional: true },
    ],
    initial: { date: planner.today(), from: main(data), to: list.find((a) => a.id !== main(data))?.id },
    onSubmit: (v) => act({ op: "transfer", ...(v as { from: string; to: string; amount: number; received?: number; date: string; note: string }) }),
  };
}
