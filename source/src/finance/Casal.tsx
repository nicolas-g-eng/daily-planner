/* Os dois lado a lado: quanto entrou, quanto saiu, no que cada um gastou e como vão as metas. */
import React, { useState } from "react";
import { Link } from "react-router";
import { planner } from "../helpers/planner";
import { Avatar, Faces } from "../components/Couple";
import { scope, personName, type Person, type Owner } from "../helpers/people";
import { Bars, Meter } from "../components/Charts";
import { Detail, counted, type DetailSpec } from "../components/Detail";
import { RecordSheet, type Entry } from "../components/RecordSheet";
import { usePlanner } from "../helpers/usePlanner";
import s from "../components/Shell.module.css";
import k from "./Casal.module.css";

const people: Person[] = ["a", "b"];
const aimed = (g: planner.MoneyGoal) => !g.closed && (g.kind === "goal" || g.kind === "buy") && g.target > 0;

export default function Casal({ data }: { data: planner.Data }) {
  const { act, save } = usePlanner();
  const [detail, setDetail] = useState<DetailSpec>(null);
  const [entry, setEntry] = useState<Entry>(null);
  const today = planner.today();
  const month = planner.range("month", today);
  const side = people.map((p) => {
    const d = scope(data, p);
    const flow = planner.flow(d, month.start, today);
    const rows = counted(d).filter((r) => r.date.slice(0, 10) >= month.start && r.date.slice(0, 10) <= today);
    return { p, d, name: personName(data, p), flow, rows };
  });
  const spent = side.reduce((t, x) => t + x.flow.expense, 0);
  const got = side.reduce((t, x) => t + x.flow.income, 0);
  const months = Array.from({ length: 6 }, (_, i) => planner.range("month", planner.addMonths(month.start, i - 5)));
  const label = (iso: string) => ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"][Number(iso.slice(5, 7)) - 1];
  const byMonth = side.map((x) => ({ name: x.name, color: `var(--person-${x.p})`, values: months.map((m) => planner.flow(x.d, m.start, m.end).expense) }));

  const cats = new Map<string, number[]>();
  side.forEach((x, i) => x.rows.filter((r) => r.amount < 0).forEach((r) => {
    const row = cats.get(r.categoryId ?? "") ?? [0, 0];
    row[i] -= planner.inBRL(data, r);
    cats.set(r.categoryId ?? "", row);
  }));
  const top = [...cats].sort((a, b) => b[1][0] + b[1][1] - a[1][0] - a[1][1]).slice(0, 6);
  const most = Math.max(1, ...top.flatMap(([, v]) => v));
  const catName = (id: string) => data.categories.find((c) => c.id === id)?.name ?? "Sem categoria";

  return (
    <div className={k.wrap}>
        <div className={k.col}>
      <section className={s.card}>
        <h2>Este mês, lado a lado</h2>
        <div className={k.totals}>
          <div><span>Entrou</span><b className={s.good}>{planner.money(got)}</b></div>
          <div><span>Saiu</span><b>{planner.money(spent)}</b></div>
          <div><span>{got - spent >= 0 ? "Sobrou" : "Faltou"}</span><b className={got - spent < 0 ? s.bad : ""}>{planner.money(Math.abs(got - spent))}</b></div>
        </div>
        <div className={k.sides}>
          {side.map((x) => (
            <button key={x.p} type="button" className={k.side} onClick={() => setDetail({ title: `${x.name} neste mês`, records: x.rows })}>
              <b style={{ display: "flex", alignItems: "center", gap: 6 }}><Avatar who={x.p} size={22} />{x.name}</b>
              <dl>
                <dt>Entrou</dt><dd>{planner.money(x.flow.income)}</dd>
                <dt>Saiu</dt><dd>{planner.money(x.flow.expense)}</dd>
                <dt>Parte dos gastos</dt><dd>{spent ? Math.round((x.flow.expense / spent) * 100) : 0}%</dd>
                <dt>{x.flow.income >= x.flow.expense ? "Sobrou do que entrou" : "Gastou além do que entrou"}</dt><dd>{x.flow.income ? `${Math.round((Math.abs(x.flow.income - x.flow.expense) / x.flow.income) * 100)}%` : "sem entradas"}</dd>
              </dl>
            </button>
          ))}
        </div>
      </section>
      <section className={s.card}>
        <h2>Gastos de cada um em 6 meses</h2>
        <Bars labels={months.map((m) => label(m.start))} series={byMonth} />
      </section>
        </div>
        <div className={k.col}>
      <section className={s.card}>
        <h2>No que cada um gastou</h2>
        {!top.length && <div className={s.empty}>Nenhum gasto neste mês.</div>}
        {top.map(([id, values]) => (
          <button key={id} type="button" className={k.cat} onClick={() => setDetail({ title: catName(id), records: side.flatMap((x) => x.rows.filter((r) => r.amount < 0 && (r.categoryId ?? "") === id)) })}>
            <span>{catName(id)}</span>
            {side.map((x, i) => <span key={x.p} className={k.line}><small><Avatar who={x.p} size={16} /> {x.name}</small><i><em style={{ width: `${(values[i] / most) * 100}%`, background: `var(--person-${x.p})` }} /></i><b>{planner.money(values[i])}</b></span>)}
          </button>
        ))}
      </section>
      <section className={s.card}>
        <h2>Metas e compras<Link to="/metas">abrir</Link></h2>
        {!data.moneyGoals.some(aimed) && <div className={s.muted}>Nenhuma meta ainda. Quando cadastrarem, aparece aqui separado por dono.</div>}
        {(["ab", "a", "b"] as Owner[]).map((o) => {
          const goals = data.moneyGoals.filter((g) => aimed(g) && (g.owner || "a") === o);
          return !goals.length ? null : (
            <div key={o} className={k.goals}>
              <b style={{ display: "flex", alignItems: "center", gap: 6 }}><Faces who={o} size={20} />{personName(data, o)}</b>
              {goals.map((g) => <div key={g.id}><div className={k.goal}><span>{g.name}</span><small>{planner.money(g.current)} de {planner.money(g.target)}</small></div><Meter value={g.current} max={g.target} over={false} /></div>)}
            </div>
          );
        })}
      </section>
        </div>
      <Detail data={data} spec={detail} close={() => setDetail(null)} edit={(record) => setEntry({ record })} />
      <RecordSheet api={{ data, act, save }} entry={entry} close={() => setEntry(null)} />
    </div>
  );
}
