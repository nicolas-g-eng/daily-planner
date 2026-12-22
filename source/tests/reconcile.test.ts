import * as sim from "../src/helpers/sim";
import assert from "node:assert";
import { build, type Op } from "../src/lib/model";
import { puts } from "../src/lib/actions";
import { ofx, fromText, receipt } from "../src/lib/statement";
import { reconcile, apply, undo } from "../src/lib/reconcile";
import { planner } from "../src/helpers/planner";

let n = 0;
const ops: Op[] = [];
const push = (list: { e: any; k: string; v: any }[]) => list.forEach((p) => ops.push({ i: String(++n), t: new Date(1.8e12 + n).toISOString(), d: "t", ...p }));
const data = () => build(ops);
push([
  { e: "accounts", k: "it", v: { name: "Itaú", initial: 1000 } },
  { e: "records", k: "r1", v: { accountId: "it", amount: -50, date: "2026-12-10", payee: "Mercado Bom", categoryId: "food" } },
  { e: "records", k: "r2", v: { accountId: "it", amount: -20, date: "2026-12-11" } },
  { e: "records", k: "r3", v: { accountId: "it", amount: -20, date: "2026-12-12" } },
  { e: "planned", k: "car", v: { name: "Parcela do carro", amount: -1100, accountId: "it", nextDate: "2027-01-05", frequency: "month", remaining: 10 } },
]);
const trn = (id: string, date: string, v: string, memo: string) => `<STMTTRN><TRNTYPE>DEBIT<DTPOSTED>${date}120000[-3:BRT]<TRNAMT>${v}<FITID>${id}<MEMO>${memo}</STMTTRN>`;
const file = `OFXHEADER:100\n<OFX><BANKID>341<ACCTID>123<BANKTRANLIST>` +
  trn("a", "20261210", "-50.00", "COMPRA MERCADO BOM") + trn("b", "20261212", "-20.00", "PIX") + trn("c", "20261211", "-20.00", "PIX") +
  trn("d", "20270104", "-1100.00", "FINANCIAMENTO") + trn("e", "20261215", "-33.90", "COMPRA CARTAO MERCADO BOM") +
  `</BANKTRANLIST><LEDGERBAL><BALAMT>-223.90<DTASOF>20270104</LEDGERBAL></OFX>`;
const st = ofx(file);
assert.equal(st.lines.length, 5);
assert.equal(st.balance, -223.9);
const rows = reconcile(data(), "it", st);
assert.deepEqual(rows.map((r) => r.kind), ["match", "match", "match", "bill", "new"]);
assert.equal(rows[1].record!.id, "r3", "par mais próximo na data");
assert.equal(rows[2].record!.id, "r2");
assert.equal(rows[4].categoryId, "food", "categoria aprendida");
const before = planner.balance(data(), data().accounts[0]);
push(apply(data(), "it", "x.ofx", rows, "imp1"));
assert.equal(planner.balance(data(), data().accounts[0]), before - 1100 - 33.9);
assert.equal(data().records.find((r) => r.id === "r1")!.payee, "Mercado Bom", "não sobrescreve");
assert.equal(data().planned[0].nextDate, "2027-02-05");
assert.equal(data().planned[0].remaining, 9);
// reimportar o mesmo arquivo não faz nada
assert.ok(reconcile(data(), "it", st).every((r) => r.kind === "known"));
// o mesmo período em outro formato (sem identificador) não duplica
const other = reconcile(data(), "it", { ...st, lines: st.lines.map(({ fitid, ...l }) => l) });
assert.ok(other.every((r) => !r.use), "outro formato: " + other.map((r) => r.kind));
push(undo(data().imports[0]));
assert.equal(planner.balance(data(), data().accounts[0]), before);
assert.equal(data().planned[0].nextDate, "2027-01-05");
assert.equal(data().planned[0].remaining, 10);
assert.equal(data().records.filter((r) => r.voided).length, 2, "desfeitos ficam anulados, não somem");
// previsão
const f = planner.forecast(data(), 60, { start: "2026-12-22", daily: false });
assert.equal(f.toPay, 2200);
assert.equal(Math.round(f.left * 100), Math.round((910 - 2200) * 100));
assert.throws(() => puts(data(), { op: "transfer", from: "it", to: "it", amount: 1, date: "2026-12-22", note: "" }));
// PDF
const pdf = fromText(["Extrato 01/12/2026 a 22/12/2026", "02/12 PIX TRANSF JOAO -150,00 850,00", "03/12/2026 SALDO DO DIA 850,00", "05/12 REND PAGO APLIC 0,12", "06/12/2026 TARIFA 12,90 D"]);
assert.deepEqual(pdf.lines.map((l) => [l.date, l.amount]), [["2026-12-02", -150], ["2026-12-05", 0.12], ["2026-12-06", -12.9]]);
assert.equal(pdf.balance, 850);
assert.deepEqual(receipt(["Comprovante Pix", "Valor R$ 1.234,56", "Data 05/12/2026", "Favorecido: Oficina do Zé"]), { amount: 1234.56, date: "2026-12-05", payee: "Oficina do Zé" });
console.log("conciliação e previsão: OK");

// cartão, envelopes e "posso comprar"
push([
  { e: "accounts", k: "cc", v: { name: "Cartão", type: "cartao", dueDay: 10 } },
  { e: "records", k: "c1", v: { accountId: "cc", amount: -300, date: "2026-12-20" } },
]);
const g = planner.forecast(data(), 30, { start: "2026-12-22", daily: false });
assert.equal(g.cash, 910); assert.equal(g.list.find((x) => x.card)!.date, "2027-01-10");
assert.equal(g.left, 910 - 1100 - 300);
push([{ e: "budgets", k: "food", v: { name: "Comida", amount: 310, period: "month", categoryIds: ["mercado"] } }]);
const h = planner.forecast(data(), 9, { start: "2026-12-22" });
assert.ok(Math.abs(h.everyday - 310) < 0.01, "resto do envelope de dezembro: " + h.everyday);
push([{ e: "plans", k: "p1", v: { title: "Academia", due: "2026-12-22", repeat: "week", horizon: "day" } }]);
push(puts(data(), { op: "save", entity: "plans", id: "p1", values: { status: "failed" } }).puts);
assert.equal(data().plans.length, 2); assert.equal(data().plans.find((p) => p.id === "p1~2026-12-29")!.status, "open");
push(puts(data(), { op: "save", entity: "plans", id: "p1", values: { status: "open" } }).puts);
push(puts(data(), { op: "save", entity: "plans", id: "p1", values: { status: "done" } }).puts);
assert.equal(data().plans.length, 2, "reabrir e fechar não duplica");
const buy = planner.canBuy(data(), { amount: 5000, parts: 10, date: "2026-12-22", accountId: "it" });
assert.equal(buy.part, 500); assert.equal(buy.verdict, "no");
console.log("cartão, envelopes, repetição e compra: OK");

// financiamento
assert.ok(Math.abs(planner.pmt(1000, 0.02, 12) - 94.56) < 0.01);
const sac = planner.loan(120000, 0.01, 120, "sac");
assert.equal(sac.first, 2200); assert.equal(sac.interest, 72600);
for (const sys of ["sac", "price"] as const) assert.ok(Math.abs(planner.loan(planner.maxLoan(1500, 0.009, 360, sys), 0.009, 360, sys).first - 1500) < 0.001);
assert.equal(planner.monthsToSave(1000, 300), 4); assert.equal(planner.monthsToSave(1000, 0), null);
console.log("financiamento: OK");

// laboratório de cenários
{
  const d: any = { accounts: [{ id: "c", name: "Conta", type: "corrente", currency: "BRL", initial: 1000, archived: false }], records: [], planned: [], budgets: [], rates: [], items: [], prefs: { cushion: 0 }, categories: [] };
  const base = sim.baseline(d, { months: 12, envelopes: true, drift: 0 });
  const buy = sim.block("gasto", { value: 400, account: "c" });
  assert.equal(sim.judge(d, base, [buy], 0).low.value, 600);
  assert.equal(sim.most(d, base, [buy], buy.id, 0), 1000);
  assert.equal(sim.judge(d, base, [{ ...buy, value: 1500 }], 0).verdict, "no");
  const pay = sim.block("renda", { value: 100 });
  assert.equal(sim.judge(d, base, [pay], 0).final, 1000 + 100 * 13);
  const car = sim.block("financiamento", { value: 10000, down: 0, months: 10, rate: 0, account: "c" });
  assert.equal(sim.judge(d, base, [car], 0).final, -9000);
  assert.ok(sim.fitsFrom(d, base, [{ ...buy, value: 1200 }, pay], 0));
  console.log("cenários: OK");
}
