/* Confere o extrato com o que já existe. Nada é sobrescrito:
   o que bate só ganha a marca do banco; o que falta é acrescentado. */
import { planner } from "../helpers/planner";
import type { Line, Statement } from "./statement";
import type { Put } from "./actions";

export type Kind = "known" | "match" | "bill" | "new" | "maybe";
export type Row = { line: Line; ref: string; kind: Kind; record?: planner.Rec; bill?: planner.Planned; categoryId: string | null; use: boolean };

const cents = (v: number) => Math.round(v * 100);
const days = (a: string, b: string) => Math.abs((Date.parse(a) - Date.parse(b)) / 86_400_000);
const plain = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const stop = new Set(["pix", "ted", "doc", "compra", "cartao", "debito", "credito", "pagamento", "pagto", "enviado", "recebido", "transferencia", "para", "com", "boleto", "int", "qrs", "des", "rec"]);
const words = (s: string) => plain(s).split(/[^a-z]+/).filter((w) => w.length > 2 && !stop.has(w));

/** categoria aprendida do que você já classificou */
export function guess(data: planner.Data, line: Line) {
  const target = new Set(words(line.note));
  if (!target.size) return null;
  const score = new Map<string, number>();
  for (const r of data.records) {
    if (r.voided || !r.categoryId || Math.sign(r.amount) !== Math.sign(line.amount)) continue;
    const common = new Set(words(`${r.payee} ${r.note}`).filter((w) => target.has(w))).size;
    if (common) score.set(r.categoryId, (score.get(r.categoryId) ?? 0) + common * common);
  }
  return [...score].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
}

export function reconcile(data: planner.Data, accountId: string, statement: Statement): Row[] {
  const mine = data.records.filter((r) => r.accountId === accountId);
  const taken = new Set<string>();
  const seen = new Map<string, number>();
  const bills = new Set<string>();
  // identidade estável da linha do banco: serve para nunca importar duas vezes
  const rows: Row[] = statement.lines.map((line) => {
    const base = line.fitid ? `${accountId}|id:${line.fitid}|${cents(line.amount)}` : `${accountId}|${line.date}|${cents(line.amount)}|${words(line.note).join(" ")}`;
    const n = seen.get(base) ?? 0;
    seen.set(base, n + 1);
    return { line, ref: `${base}|${n}`, kind: "new", categoryId: null, use: true };
  });
  for (const row of rows) {
    const known = mine.find((r) => !taken.has(r.id) && r.bankRef.split("\n").includes(row.ref));
    if (known) { taken.add(known.id); Object.assign(row, { kind: "known", record: known, use: false }); }
  }
  // pares mais próximos primeiro, para dois gastos iguais não trocarem de lugar
  const pairs = rows.filter((r) => r.kind === "new").flatMap((row) =>
    mine.filter((r) => !r.voided && !taken.has(r.id) && !r.bankRef && cents(r.amount) === cents(row.line.amount) && days(r.date, row.line.date) <= 4)
      .map((record) => ({ row, record, d: days(record.date, row.line.date) })));
  pairs.sort((a, b) => a.d - b.d);
  for (const { row, record } of pairs) {
    if (row.kind !== "new" || taken.has(record.id)) continue;
    taken.add(record.id);
    Object.assign(row, { kind: "match", record });
  }
  for (const row of rows) {
    if (row.kind !== "new") continue;
    // já importado antes por outro formato de arquivo (PDF depois de OFX, por exemplo)
    const twin = mine.find((r) => !r.voided && !taken.has(r.id) && r.bankRef && cents(r.amount) === cents(row.line.amount) && r.date === row.line.date);
    if (twin) { taken.add(twin.id); Object.assign(row, { kind: "maybe", record: twin, use: false }); continue; }
    const bill = data.planned.find((p) => p.active && p.accountId === accountId && !bills.has(p.id) && cents(p.amount) === cents(row.line.amount) && days(p.nextDate, row.line.date) <= 10);
    if (bill) { bills.add(bill.id); Object.assign(row, { kind: "bill", bill, categoryId: bill.categoryId }); continue; }
    row.categoryId = guess(data, row.line);
  }
  return rows;
}

export function apply(data: planner.Data, accountId: string, file: string, rows: Row[], id: string): Put[] {
  const puts: Put[] = [];
  const log = { accountId, file, added: 0, matched: 0, paid: 0, records: [] as string[], links: [] as string[], planned: [] as unknown[], undone: false };
  const currency = planner.currencyOf(data, accountId);
  const rate = currency === "BRL" ? null : planner.rateOf(data, currency);
  for (const row of rows) {
    if (!row.use || row.kind === "known") continue;
    if (row.kind === "match") {
      puts.push({ e: "records", k: row.record!.id, v: { bankRef: row.ref } });
      log.links.push(row.record!.id); log.matched++;
      continue;
    }
    const key = `ext-${id}-${log.records.length}`;
    const { date, amount, note } = row.line;
    puts.push({ e: "records", k: key, v: { accountId, amount, date, note: row.bill?.name ?? note, payee: "", categoryId: row.categoryId, rate, bankRef: row.ref, source: "extrato" } });
    log.records.push(key);
    if (row.bill) {
      const p = row.bill;
      const remaining = p.remaining === null ? null : p.remaining - 1;
      log.planned.push({ id: p.id, nextDate: p.nextDate, remaining: p.remaining, active: p.active });
      puts.push({ e: "planned", k: p.id, v: { remaining, nextDate: planner.nextDue(p), active: p.frequency !== "once" && remaining !== 0 } });
      log.paid++;
    } else log.added++;
  }
  puts.push({ e: "imports", k: id, v: log });
  return puts;
}

/** desfaz uma importação: os novos ficam anulados (não somem) e as marcas saem */
export function undo(imp: planner.Import): Put[] {
  return [
    ...imp.records.map((k) => ({ e: "records" as const, k, v: { voided: true, bankRef: "" } })),
    ...imp.links.map((k) => ({ e: "records" as const, k, v: { bankRef: "" } })),
    ...imp.planned.map(({ id, ...v }) => ({ e: "planned" as const, k: id, v })),
    { e: "imports", k: imp.id, v: { undone: true } },
  ];
}
