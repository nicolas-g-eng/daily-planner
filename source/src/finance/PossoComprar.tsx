/* Coloca o valor, puxa os controles e vê na hora: quando dá, quanto guardar ou parcelar e quanto continua livre. */
import React, { useEffect, useState } from "react";
import { planner } from "../helpers/planner";
import { Lines } from "../components/Trend";
import MonthRange, { resolve, monthValue, monthOffset, type Range } from "../components/MonthRange";
import { type Api } from "../lib/forms";
import s from "../components/Shell.module.css";
import k from "./PossoComprar.module.css";

const names = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const MAX = 120;
const round = (v: number) => Math.round(v * 100) / 100;
const KEY = "nk-compra";
type State = { what: string; price: number; way: "juntar" | "parcelar"; by: "valor" | "prazo"; save: number; until: number; have: number; parts: number; start: number; juros: string; view: Range };
const initial: State = { what: "", price: 3000, way: "juntar", by: "valor", save: 500, until: 6, have: 0, parts: 10, start: 1, juros: "", view: { id: "12", a: 1, b: 12 } };
const load = (): State => { try { return { ...initial, ...JSON.parse(localStorage.getItem(KEY) ?? "{}") }; } catch { return initial; } };

/** livre em cada mês (1 = mês que vem): o que entra, menos contas, blocos e reservas ainda ativas */
export function freeMonths(data: planner.Data) {
  const first = planner.today().slice(0, 8) + "01";
  const reserves = data.moneyGoals.filter((g) => !g.closed && g.kind === "goal") as (planner.Data["moneyGoals"][number] & { perMonth?: number })[];
  return Array.from({ length: MAX + 1 }, (_, i) => {
    const ym = planner.addMonths(first, i).slice(0, 7);
    const held = reserves.reduce((t, g) => t + (!g.due || g.due.slice(0, 7) >= ym ? g.perMonth ?? 0 : 0), 0);
    const x = planner.surplus(data, Math.max(0, i - 1));
    return { ym, income: x.income, out: round(x.bills + x.envelopes + held), free: round(x.value - held) };
  });
}

const Slider = ({ label, value, set, min, max, step, show }: { label: string; value: number; set: (v: number) => void; min: number; max: number; step: number; show: string }) => (
  <label className={k.slider}><span>{label}<b>{show}</b></span><input type="range" min={min} max={max} step={step} value={Math.min(max, Math.max(min, value))} onChange={(e) => set(Number(e.target.value))} /></label>
);

export default function PossoComprar({ api }: { api: Api }) {
  const [v, setV] = useState<State>(load);
  const [typed, setTyped] = useState(() => String(load().price));
  const set = (p: Partial<State>) => setV((x) => ({ ...x, ...p }));
  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* só lembra o rascunho */ } }, [v]);
  const months = freeMonths(api.data);
  const mes = (i: number) => `${names[Number(months[i].ym.slice(5)) - 1]}/${months[i].ym.slice(2, 4)}`;
  const top = Math.max(20000, Math.ceil((planner.num(typed || "0") || 0) / 10000) * 10000);
  const price = v.price;
  const need = Math.max(0, round(price - v.have));
  const juntar = v.way === "juntar";

  // juntando: "tudo que sobra" acumulado, sem deixar o cofre ficar negativo
  const pile = months.reduce<number[]>((list, m, i) => [...list, i === 0 ? 0 : Math.max(0, round(list[i - 1] + m.free))], []);
  const soonest = need === 0 ? 0 : pile.findIndex((x) => x >= need);

  let perMonth = 0, end = 0, begin = 1, ok = true, headline = "", detail = "";
  if (juntar && v.by === "valor") {
    perMonth = v.save;
    end = perMonth > 0 ? Math.ceil(need / perMonth) : Infinity;
    if (end > MAX) { ok = false; headline = "Assim não chega"; detail = "Guardando esse valor passaria de 10 anos. Aumente quanto guardar."; end = MAX; }
    else headline = `Dá para comprar em ${mes(end)}`;
  } else if (juntar) {
    end = v.until;
    perMonth = Math.ceil(need / end);
    ok = pile[end] >= need;
    headline = ok ? `Guardando ${planner.money(perMonth)} por mês, compra em ${mes(end)}` : `Até ${mes(end)} não dá`;
    if (!ok) detail = `Juntando tudo que sobra, até lá tu teria ${planner.money(pile[end] + v.have)}. ${soonest >= 0 ? `O mais cedo é ${mes(soonest)}.` : "Nem em 10 anos cabe."}`;
  } else {
    const rate = (planner.num(v.juros || "0") || 0) / 100;
    perMonth = round(planner.pmt(price, rate, v.parts));
    begin = v.start;
    end = Math.min(MAX, v.start + v.parts - 1);
    headline = `${v.parts}x de ${planner.money(perMonth)}`;
    detail = `De ${mes(begin)} até ${mes(end)}${rate > 0 ? `, total ${planner.money(perMonth * v.parts)}` : ""}.`;
  }
  const active = (i: number) => i >= begin && i <= end;
  const after = (i: number) => round(months[i].free - (active(i) ? perMonth : 0));
  const tight = months.map((_, i) => i).filter((i) => i > 0 && active(i) && after(i) < 0);
  const worst = tight.reduce((a, i) => (after(i) < after(a) ? i : a), tight[0]);
  if (ok && tight.length) {
    ok = false;
    headline = juntar ? `${planner.money(perMonth)} por mês não cabe em todos os meses` : `${v.parts}x de ${planner.money(perMonth)} não cabe assim`;
    detail += ` Falta dinheiro em ${tight.length} ${tight.length === 1 ? "mês" : "meses"}; o pior é ${mes(worst)}, faltando ${planner.money(-after(worst))}.`;
    if (juntar && soonest >= 0 && soonest <= end) detail += ` Juntando o que sobra em cada mês (menos nos apertados e mais nos folgados), ainda chega em ${mes(soonest)}.`;
  }
  // primeira opção de parcelamento que cabe
  let fix: { label: string; go: () => void } | null = null;
  if (!ok && !juntar) {
    const fits = (n: number, st: number) => { const p = planner.pmt(price, (planner.num(v.juros || "0") || 0) / 100, n); return months.slice(st, st + n).every((m) => m.free >= p); };
    for (let st = v.start; st <= 24 && !fix; st++) if (fits(v.parts, st)) fix = { label: `Começar em ${mes(st)}`, go: () => set({ start: st }) };
    for (let n = v.parts + 1; n <= 48 && !fix; n++) if (fits(n, v.start)) fix = { label: `Parcelar em ${n}x`, go: () => set({ parts: n }) };
  } else if (!ok && soonest > 0) {
    fix = { label: `Ver o mais cedo: ${mes(soonest)}`, go: () => set({ by: "prazo", until: soonest }) };
  }

  const [a, b] = resolve(v.view, 1, MAX, end);
  const rows = months.slice(a, b + 1).map((m, j) => ({ ...m, i: a + j, after: after(a + j) }));
  const sum = (f: (r: (typeof rows)[number]) => number) => round(rows.reduce((t, r) => t + f(r), 0));
  const title = a === b ? mes(a) : `${mes(a)} a ${mes(b)}`;
  const most = Math.max(1, ...rows.map((r) => Math.max(Math.abs(r.free), Math.abs(r.after))));
  const next = months[1];
  const during = months.map((_, i) => i).filter((i) => i > 0 && active(i));
  const average = during.length ? round(during.reduce((t, i) => t + after(i), 0) / during.length) : next.free;
  const line = months.slice(0, Math.min(MAX, Math.max(end, 6)) + 1);
  const pick = (label: string, i: number, go: (n: number) => void) => <input type="month" className={`${s.field} ${k.pick}`} aria-label={label} min={monthValue(1)} max={monthValue(MAX)} value={monthValue(Math.max(1, Math.min(MAX, i)))} onChange={(e) => e.target.value && go(Math.max(1, Math.min(MAX, monthOffset(e.target.value))))} />;
  const tile = (label: string, value: number) => <div><span>{label}</span><b className={value < 0 ? s.bad : ""}>{planner.money(value)}</b></div>;
  const bar = (value: number, cls: string) => <i><em className={value < 0 ? k.neg : cls} style={{ width: `${(Math.abs(value) / most) * 100}%` }} /></i>;

  return (
    <div className={k.wrap}>
      <section className={s.card}>
        <input className={s.field} value={v.what} onChange={(e) => set({ what: e.target.value })} placeholder="O que tu quer comprar? (opcional)" aria-label="O que é" />
        <label className={k.value}>Quanto custa (R$)
          <input className={`${s.field} ${k.price}`} inputMode="decimal" value={typed} onChange={(e) => { setTyped(e.target.value); set({ price: planner.num(e.target.value || "0") || 0 }); }} />
        </label>
        <input type="range" className={k.range} aria-label="Valor" min={0} max={top} step={100} value={Math.min(top, price)} onChange={(e) => { setTyped(e.target.value); set({ price: Number(e.target.value) }); }} />
        <div className={k.chips}>
          <button type="button" className={`${s.btn} ${juntar ? s.on : ""}`} aria-pressed={juntar} onClick={() => set({ way: "juntar" })}>Guardar e pagar à vista</button>
          <button type="button" className={`${s.btn} ${juntar ? "" : s.on}`} aria-pressed={!juntar} onClick={() => set({ way: "parcelar" })}>Parcelar</button>
        </div>
        {juntar ? <>
          <Slider label="Guardar por mês" value={v.by === "valor" ? v.save : perMonth} set={(x) => set({ save: x, by: "valor" })} min={50} max={Math.max(5000, Math.ceil(price / 1000) * 100)} step={50} show={planner.money(v.by === "valor" ? v.save : perMonth)} />
          <Slider label="Quero até" value={v.by === "prazo" ? v.until : end} set={(x) => set({ until: x, by: "prazo" })} min={1} max={MAX} step={1} show={`${mes(Math.max(1, Math.min(MAX, end)))} (${end} ${end === 1 ? "mês" : "meses"})`} />
          {pick("Quero até o mês", end, (n) => set({ until: n, by: "prazo" }))}
          <label className={k.value}>Já tenho guardado para isso (R$)<input className={s.field} inputMode="decimal" defaultValue={v.have || ""} placeholder="0" onChange={(e) => set({ have: planner.num(e.target.value || "0") || 0 })} /></label>
        </> : <>
          <Slider label="Parcelas" value={v.parts} set={(x) => set({ parts: x })} min={2} max={48} step={1} show={`${v.parts}x`} />
          <Slider label="Primeira parcela" value={v.start} set={(x) => set({ start: x })} min={1} max={24} step={1} show={mes(v.start)} />
          {pick("Mês da primeira parcela", v.start, (n) => set({ start: n }))}
          <label className={k.value}>Juros ao mês (%)<input className={s.field} inputMode="decimal" value={v.juros} placeholder="sem juros" onChange={(e) => set({ juros: e.target.value })} /></label>
        </>}
      </section>

      <div className={k.right}>
        <section className={s.card} aria-live="polite">
          <div className={`${k.verdict} ${ok ? k.yes : k.no}`}><b>{ok ? "✓" : "✗"} {headline}</b>{detail && <p>{detail}</p>}</div>
          {fix && <button type="button" className={`${s.btn} ${k.fix}`} onClick={fix.go}>{fix.label}</button>}
          <div className={k.tiles}>
            {tile(`Entra em ${mes(1)}`, next.income)}
            {tile("Contas, blocos e reservas", -next.out)}
            {tile(`Livre em ${mes(1)}, sem a compra`, next.free)}
            {tile("Livre por mês com a compra (média)", average)}
          </div>
        </section>

        <section className={s.card}>
          <h2>Quanto fica livre em cada mês</h2>
          <MonthRange value={v.view} onChange={(view) => set({ view })} max={MAX} end={end} />
          <p className={s.muted}>No período: {title}</p>
          <div className={k.tiles}>
            {tile("Entra", sum((r) => r.income))}
            {tile("Sai, sem a compra", -sum((r) => r.out))}
            {tile("Livre somado, sem a compra", sum((r) => r.free))}
            {tile("Livre somado, com a compra", sum((r) => r.after))}
          </div>
          <p className={k.key}><span><i className={k.a} />sem a compra</span><span><i className={k.b} />com a compra</span></p>
          <ul className={`${k.months} ${k.scroll}`}>
            {rows.map((r) => <li key={r.ym}><span>{mes(r.i)}</span><div>{bar(r.free, k.a)}{bar(r.after, k.b)}</div><p><small>{planner.money(r.free)}</small><b className={r.after < 0 ? s.bad : ""}>{planner.money(r.after)}</b></p></li>)}
          </ul>
        </section>

        {juntar && ok && <section className={s.card}>
          <h2>Juntando até o valor</h2>
          <Lines labels={line.map((_, i) => mes(i))} start={line.length - 1} series={[{ name: "Guardado", values: line.map((_, i) => Math.min(price, round(v.have + perMonth * Math.min(i, end)))), color: "var(--primary)", area: true }, { name: "Preço", values: line.map(() => price), color: "var(--warning)", dashed: true }]} />
        </section>}
        <p className={s.muted}>Usa o salário e as contas cadastradas. Nada aqui muda suas contas.</p>
      </div>
    </div>
  );
}
