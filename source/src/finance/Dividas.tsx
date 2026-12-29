/* Tudo que ainda falta pagar e tem fim: pra quem, quanto, em que datas e quando acaba. */
import React from "react";
import { planner } from "../helpers/planner";
import { Bars, Meter } from "../components/Charts";
import { Lines } from "../components/Trend";
import s from "../components/Shell.module.css";
import k from "./Dividas.module.css";

const months = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const mes = (ym: string) => `${months[Number(ym.slice(5, 7)) - 1]}/${ym.slice(2, 4)}`;
const dia = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(2, 4)}`;
const round = (v: number) => Math.round(v * 100) / 100;

type Pay = { date: string; value: number };
type Debt = { key: string; name: string; to: string; split: Record<string, number> | null; total: number; note: string; pays: Pay[] };

/** contas com fim marcado (parcelas e pagamentos únicos) e a fatura aberta do cartão */
export function debts(data: planner.Data): Debt[] {
  const found = new Map<string, Debt>();
  for (const p of data.planned) {
    if (!p.active || p.amount >= 0 || (p.frequency !== "once" && !p.remaining)) continue;
    const x = p as planner.Planned & { to?: string; debtTotal?: number; split?: Record<string, number> };
    const rate = planner.rateOf(data, planner.currencyOf(data, p.accountId));
    const d = found.get(p.name) ?? { key: p.id, name: p.name, to: x.to || /\((Pai|Mãe|Pais)\)\s*$/i.exec(p.name)?.[1] || "Outros", split: x.split ?? null, total: 0, note: p.note ?? "", pays: [] as Pay[] };
    const times = p.frequency === "once" ? 1 : p.remaining!;
    for (let n = 0; n < times; n++) d.pays.push({ date: n ? planner.nextDue(p, n) : p.nextDate, value: round(-p.amount * rate) });
    d.total = Math.max(d.total, x.debtTotal ?? 0);
    found.set(p.name, d);
  }
  for (const a of data.accounts) {
    const owed = a.type === "cartao" && !a.archived ? planner.balance(data, a) : 0;
    if (owed < 0) found.set(a.id, { key: a.id, name: "Fatura do cartão", to: a.name.replace(/\s*(Cartão de Crédito)?\s*\(fatura\)/i, ""), split: null, total: 0, note: "", pays: [{ date: planner.nextDay(a.dueDay ?? 10), value: -owed }] });
  }
  const out = [...found.values()];
  for (const d of out) d.pays.sort((a, b) => a.date.localeCompare(b.date));
  return out.sort((a, b) => a.pays[0].date.localeCompare(b.pays[0].date));
}
const left = (d: Debt) => round(d.pays.reduce((t, p) => t + p.value, 0));
const last = (d: Debt) => d.pays[d.pays.length - 1].date;

export default function Dividas({ data }: { data: planner.Data }) {
  const list = debts(data);
  if (!list.length) return null;
  const today = planner.today();
  const owed = round(list.reduce((t, d) => t + left(d), 0));
  const all = list.flatMap((d) => d.pays.map((p) => ({ ...p, name: d.name }))).sort((a, b) => a.date.localeCompare(b.date));
  const late = all.filter((p) => p.date < today);
  const next = all.find((p) => p.date >= today);
  const end = all[all.length - 1].date;
  // o primeiro mês com pagamento daqui para frente
  const first = (next?.date ?? today).slice(0, 7);
  const inMonth = (ym: string) => round(all.filter((p) => p.date.slice(0, 7) === ym).reduce((t, p) => t + p.value, 0));
  const span: string[] = [];
  for (let d = first + "-01"; d.slice(0, 7) <= end.slice(0, 7) && span.length < 120; d = planner.addMonths(d, 1)) span.push(d.slice(0, 7));
  const remaining = span.map((ym) => round(all.filter((p) => p.date.slice(0, 7) > ym).reduce((t, p) => t + p.value, 0)));
  const who = new Map<string, { value: number; end: string }>();
  for (const d of list) {
    const parts = d.split ? Object.entries(d.split) : [[d.to, 1] as [string, number]];
    const sum = parts.reduce((t, [, v]) => t + v, 0);
    for (const [name, v] of parts) {
      const w = who.get(name) ?? { value: 0, end: "" };
      w.value = round(w.value + (left(d) * v) / sum);
      if (last(d) > w.end) w.end = last(d);
      who.set(name, w);
    }
  }
  const relief = list.filter((d) => d.pays.length > 1).sort((a, b) => last(a).localeCompare(last(b)));
  const tile = (label: string, value: React.ReactNode, hint: string) => <div><span>{label}</span><b>{value}</b><small>{hint}</small></div>;

  return (
    <section className={`${s.card} ${k.box}`}>
      <h2>Dívidas</h2>
      <div className={k.tiles}>
        {tile("Falta pagar", planner.money(owed), `${all.length} pagamentos`)}
        {tile(`Em ${mes(first + "-01")}`, planner.money(inMonth(first)), "só dívidas")}
        {tile("Quita tudo em", mes(end), `último em ${dia(end)}`)}
        {tile(late.length ? "Atrasado" : "Próximo", late.length ? planner.money(late.reduce((t, p) => t + p.value, 0)) : next ? dia(next.date).slice(0, 5) : "nenhum", late.length ? `${late.length} em atraso` : next ? `${next.name}, ${planner.money(next.value)}` : "")}
      </div>

      <h3>Pra quem</h3>
      {[...who].sort((a, b) => b[1].value - a[1].value).map(([name, w]) => (
        <div key={name} className={k.who}>
          <div><b>{name}</b><span>{planner.money(w.value)} <small>até {mes(w.end)}</small></span></div>
          <Meter value={w.value} max={owed} over={false} />
        </div>
      ))}

      <h3>Cada dívida</h3>
      {list.map((d) => (
        <details key={d.key} className={k.debt}>
          <summary>
            <div><b>{d.name}</b><span>{planner.money(left(d))}</span></div>
            <small>Pra {d.to}. {d.pays.length === 1 ? `Um pagamento em ${dia(d.pays[0].date)}` : `${d.pays.length} pagamentos, próximo em ${dia(d.pays[0].date)}, acaba em ${mes(last(d))}`}</small>
            {d.total > 0 && <><Meter value={d.total - left(d)} max={d.total} over={false} /><small>Pago {planner.money(Math.max(0, d.total - left(d)))} de {planner.money(d.total)}</small></>}
          </summary>
          {d.note && <p className={s.muted}>{d.note}</p>}
          <ol>{d.pays.map((p, i) => <li key={i}><span>{dia(p.date)}</span><span>{planner.money(p.value)}</span></li>)}</ol>
        </details>
      ))}

      <h3>Quanto sai por mês</h3>
      <Bars labels={span.slice(0, 6).map(mes)} series={[{ name: "Dívidas", color: "var(--error)", values: span.slice(0, 6).map(inMonth) }]} />

      {span.length > 1 && <><h3>A dívida caindo</h3>
        <Lines labels={span.map(mes)} start={0} series={[{ name: "Sobra depois do mês", values: remaining, color: "var(--primary)", area: true }]} /></>}

      {relief.length > 0 && <><h3>Quando alivia</h3>
        <ul className={k.relief}>{relief.map((d) => <li key={d.key}><b>{mes(last(d))}</b><span>acaba {d.name}, libera {planner.money(d.pays[0].value)} por mês</span></li>)}</ul></>}
    </section>
  );
}
