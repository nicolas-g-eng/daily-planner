/* Laboratório de cenários: soma "blocos" hipotéticos à previsão real, sem gravar nada no financeiro. */
import { planner } from "./planner";

export type Kind = "gasto" | "parcelado" | "financiamento" | "mensal" | "renda" | "ganho" | "ajuste";
export type Block = {
  id: string; kind: Kind; name: string; on: boolean; date: string;
  value: number;      // preço, valor único ou valor por mês
  months: number;     // parcelas / prazo / duração (0 = sem fim)
  rate: number;       // juros em % (ao mês, ou ao ano se yearly)
  yearly: boolean; system: "sac" | "price";
  down: number;       // entrada em %
  fees: number;       // documentos e taxas em %
  extra: number;      // custo novo por mês que vem junto
  outside: number;    // dinheiro de fora usado na entrada (FGTS, reserva)
  account: string; plan: string;
};
export type Flow = { date: string; brl: number; name: string };

export const kinds: Record<Kind, string> = {
  gasto: "Compra à vista", parcelado: "Compra parcelada", financiamento: "Financiamento", mensal: "Gasto por mês", renda: "Renda por mês", ganho: "Dinheiro que entra", ajuste: "Mudar uma conta atual",
};

export const block = (kind: Kind, over: Partial<Block> = {}): Block => ({
  id: Math.random().toString(36).slice(2, 9), kind, name: kinds[kind], on: true, date: planner.today(), value: 0, months: kind === "parcelado" ? 10 : kind === "financiamento" ? 48 : 0,
  rate: 0, yearly: false, system: "price", down: 20, fees: 0, extra: 0, outside: 0, account: "", plan: "", ...over,
});

export const financed = (b: Block) => {
  const principal = Math.max(0, b.value * (1 - b.down / 100));
  const i = b.yearly ? planner.monthlyRate(b.rate) : b.rate / 100;
  const n = Math.max(1, b.months);
  return { principal, i, n, entry: b.value - principal, costs: (b.value * b.fees) / 100, ...planner.loan(principal, i, n, b.system) };
};

/** o que o bloco tira (negativo) ou põe (positivo) em cada data até o fim da simulação */
export function flows(d: planner.Data, b: Block, end: string, base: planner.Due[]): Flow[] {
  if (!b.on) return [];
  const out: Flow[] = [];
  const account = d.accounts.find((a) => a.id === b.account);
  const push = (date: string, brl: number) => {
    // no cartão o dinheiro só sai quando a fatura vence
    const when = brl < 0 && account?.type === "cartao" ? planner.nextDay(account.dueDay ?? 10, planner.addDays(date, 1)) : date;
    if (when <= end && Math.abs(brl) > 0.004) out.push({ date: when, brl, name: b.name });
  };
  const every = (value: number, first: number, count: number) => {
    for (let n = first; n < first + (count || 1200); n++) {
      const date = planner.addMonths(b.date, n);
      if (date > end) break;
      push(date, value);
    }
  };
  if (b.kind === "gasto") push(b.date, -b.value);
  if (b.kind === "ganho") push(b.date, b.value);
  if (b.kind === "mensal") every(-b.value, 0, b.months);
  if (b.kind === "renda") every(b.value, 0, b.months);
  if (b.kind === "parcelado") every(-planner.pmt(b.value, b.rate / 100, Math.max(1, b.months)), 0, Math.max(1, b.months));
  if (b.kind === "financiamento" && b.value > 0) {
    const f = financed(b);
    push(b.date, -Math.max(0, f.entry + f.costs - b.outside));
    const amort = f.principal / f.n;
    for (let n = 1; n <= f.n; n++) {
      const date = planner.addMonths(b.date, n);
      if (date > end) break;
      push(date, -(b.system === "sac" ? amort + (f.principal - amort * (n - 1)) * f.i : f.first));
    }
    if (b.extra) every(-b.extra, 1, 0);
  }
  if (b.kind === "ajuste") {
    for (const x of base) {
      if (x.plan?.id !== b.plan || x.date < b.date) continue;
      const delta = Math.sign(x.amount) * b.value * (x.brl / x.amount) - x.brl;
      if (Math.abs(delta) > 0.004) out.push({ date: x.date, brl: delta, name: b.name });
    }
  }
  return out;
}

export type Options = { months: number; envelopes: boolean; drift: number };
/** a parte que não muda enquanto se mexe nos controles */
export function baseline(d: planner.Data, o: Options) {
  const start = planner.today();
  const end = planner.addMonths(start, o.months);
  const days = Math.round((Date.parse(end) - Date.parse(start)) / 86_400_000);
  const f = planner.forecast(d, days, { daily: o.envelopes });
  const values = f.series.map((p, i) => p.value + (o.drift * i) / 30.44);
  return { start, end, days, list: f.list, dates: f.series.map((p) => p.day), values };
}
export type Base = ReturnType<typeof baseline>;

export function run(d: planner.Data, base: Base, blocks: Block[]) {
  const delta = new Array<number>(base.days + 1).fill(0);
  const events: Flow[] = [];
  for (const b of blocks) for (const x of flows(d, b, base.end, base.list)) {
    const i = Math.max(0, Math.round((Date.parse(x.date) - Date.parse(base.start)) / 86_400_000));
    if (i > base.days) continue;
    delta[i] += x.brl;
    events.push(x);
  }
  let acc = 0;
  const values = base.values.map((v, i) => Math.round((v + (acc += delta[i])) * 100) / 100);
  return { values, events };
}

const lowFrom = (values: number[], from: number) => { let at = from; for (let i = from; i < values.length; i++) if (values[i] < values[at]) at = i; return at; };
const startIndex = (base: Base, blocks: Block[]) => {
  const first = blocks.filter((b) => b.on).map((b) => b.date).sort()[0] ?? base.start;
  return Math.max(0, Math.min(base.days, Math.round((Date.parse(first) - Date.parse(base.start)) / 86_400_000)));
};

/** dá ou não dá, quando quebra e o que faltaria */
export function judge(d: planner.Data, base: Base, blocks: Block[], cushion: number) {
  const { values, events } = run(d, base, blocks);
  // julga do começo do cenário em diante: um aperto anterior não é culpa dele
  const from = startIndex(base, blocks);
  const low = lowFrom(values, from);
  const baseLow = lowFrom(base.values, 0);
  const broke = values.findIndex((v, i) => i >= from && v < 0);
  const verdict: "yes" | "tight" | "no" = values[low] >= cushion ? "yes" : values[low] >= 0 ? "tight" : "no";
  // quanto a mais, de uma vez ou por mês, para nunca ficar abaixo do mínimo
  const upfront = Math.max(0, cushion - values[low]);
  // "por mês" só faz sentido se houver tempo para juntar até o aperto
  let monthly: number | null = 0;
  for (let i = from; i < values.length && monthly !== null; i++) {
    const need = cushion - values[i];
    if (need <= 0) continue;
    const time = (i - from) / 30.44;
    monthly = time < 1 ? null : Math.max(monthly, need / time);
  }
  return { values, events, verdict, upfront, monthly, low: { day: base.dates[low], value: values[low] }, baseLow: { day: base.dates[baseLow], value: base.values[baseLow] }, broke: broke < 0 ? null : base.dates[broke], final: values[base.days], baseFinal: base.values[base.days] };
}

/** primeiro mês em que o mesmo cenário, adiado, passa a caber */
export function fitsFrom(d: planner.Data, base: Base, blocks: Block[], cushion: number) {
  const limit = Math.floor((base.days / 30.44) * 0.75);
  // só os gastos são adiados; renda e cortes continuam nas datas deles
  const costs = (b: Block) => b.on && b.kind !== "renda" && b.kind !== "ganho" && b.kind !== "ajuste";
  const first = blocks.filter(costs).map((b) => b.date).sort()[0];
  if (!first) return null;
  for (let k = 0; k <= limit; k++) {
    const moved = blocks.map((b) => (costs(b) ? { ...b, date: planner.addMonths(b.date, k) } : b));
    const { values } = run(d, base, moved);
    if (values[lowFrom(values, startIndex(base, moved.filter(costs)))] >= cushion) return planner.addMonths(first, k);
  }
  return null;
}

/** maior valor deste bloco que ainda cabe, com os outros como estão */
export function most(d: planner.Data, base: Base, blocks: Block[], id: string, cushion: number) {
  const target = blocks.find((b) => b.id === id);
  if (!target || !target.on || target.kind === "renda" || target.kind === "ganho" || target.kind === "ajuste") return null;
  const ok = (value: number) => {
    const trial = blocks.map((b) => (b.id === id ? { ...b, value, outside: b.outside } : b));
    const { values } = run(d, base, trial);
    return values[lowFrom(values, startIndex(base, [target]))] >= cushion;
  };
  if (!ok(0.01)) return 0;
  let lo = 0.01, hi = 100;
  while (ok(hi) && hi < 1e8) { lo = hi; hi *= 2; }
  for (let k = 0; k < 30; k++) { const mid = (lo + hi) / 2; if (ok(mid)) lo = mid; else hi = mid; }
  return Math.floor(lo);
}

/** um ponto por mês (o pior saldo do mês) para prazos longos; dia a dia nos curtos */
export function points(base: Base, values: number[], events: Flow[]) {
  const item = (x: Flow) => ({ name: x.name, brl: x.brl });
  if (base.days <= 200) return base.dates.map((day, i) => ({ day, value: values[i], items: events.filter((e) => e.date === day).map(item) }));
  const out: { day: string; value: number; items: { name: string; brl: number }[] }[] = [];
  base.dates.forEach((day, i) => {
    const last = out[out.length - 1];
    if (!last || last.day.slice(0, 7) !== day.slice(0, 7)) out.push({ day, value: values[i], items: [] });
    else if (values[i] < last.value) { last.value = values[i]; last.day = day; }
  });
  for (const p of out) {
    const sum = new Map<string, number>();
    for (const e of events) if (e.date.slice(0, 7) === p.day.slice(0, 7)) sum.set(e.name, (sum.get(e.name) ?? 0) + e.brl);
    p.items = [...sum].map(([name, brl]) => ({ name, brl }));
  }
  return out;
}
