/* O resumo que se entende de cara: quanto tem, se dá para gastar, o mês e o que vem. */
import React from "react";
import { Link } from "react-router";
import { planner } from "../helpers/planner";
import { Accounts } from "../components/Money";
import { Meter } from "../components/Charts";
import { catName } from "../lib/forms";
import { Livre } from "./Resumo";
import s from "../components/Shell.module.css";

export default function Simples({ data, more }: { data: planner.Data; more: () => void }) {
  const today = planner.today();
  const month = planner.range("month", today);
  const flow = planner.flow(data, month.start, today);
  const left = flow.income - flow.expense;
  const next = planner.dues(data, planner.addDays(today, 30)).filter((d) => d.amount < 0).slice(0, 5);
  const top = [...planner.byCategory(data, month.start, month.end)].sort((a, b) => b[1] - a[1]).slice(0, 4);
  return (
    <>
      <Accounts data={data} />
      <div className={s.flow}>
        <Livre data={data} />
        <section className={s.card}>
          <h2>Este mês</h2>
          <div className={s.row}><span className={s.grow}>Entrou</span><b className={s.good}>{planner.money(flow.income)}</b></div>
          <div className={s.row}><span className={s.grow}>Saiu</span><b>{planner.money(flow.expense)}</b></div>
          <div className={s.row}><span className={s.grow}>{left >= 0 ? "Sobrou" : "Saiu a mais do que entrou"}</span><b className={left < 0 ? s.bad : s.good}>{planner.money(Math.abs(left))}</b></div>
        </section>
        <section className={s.card}>
          <h2>Próximas contas <Link to="/financas?aba=pagar">ver todas</Link></h2>
          {!next.length && <div className={s.empty}>Nada a pagar em 30 dias.</div>}
          {next.map((d, i) => <div key={i} className={s.row}><span className={s.grow}>{d.name}<div className={s.muted}>{d.date < today ? "⚠ atrasada, " : ""}{planner.br(d.date).slice(0, 5)}</div></span><b>{planner.money(-d.amount, d.card?.currency ?? planner.currencyOf(data, d.plan?.accountId ?? null))}</b></div>)}
        </section>
        <section className={s.card}>
          <h2>Onde mais gastamos no mês <Link to="/financas?aba=extrato">ver gastos</Link></h2>
          {!top.length && <div className={s.empty}>Nenhum gasto neste mês.</div>}
          {top.map(([id, v]) => <div key={id}><div className={s.row} style={{ borderBottom: 0, paddingBottom: 0 }}><span className={s.grow}>{catName(data, id)}</span><b>{planner.money(v)}</b></div><Meter value={v} max={top[0][1]} over={false} /></div>)}
        </section>
      </div>
      <button className={s.btn} onClick={more}>Ver todos os gráficos e a comparação de nós dois</button>
    </>
  );
}
