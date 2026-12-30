/* A pergunta é sempre a mesma: nesse período, quanto entra, quanto sai e quanto fica na conta. */
import React, { useState } from "react";
import { planner } from "../helpers/planner";
import { PeriodPick, span, type Span } from "../components/Period";
import { Lines } from "../components/Trend";
import { type Api } from "../lib/forms";
import s from "../components/Shell.module.css";
import c from "./finance.module.css";

const br = (iso: string) => `${iso.slice(8)}/${iso.slice(5, 7)}`;
const days = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000);

export default function Previsao({ api }: { api: Api }) {
  const { data } = api;
  const today = planner.today();
  const [period, setPeriod] = useState<Span>(() => span("30"));
  const [budgets, setBudgets] = useState(true);
  // o saldo sempre anda desde hoje; o período só escolhe o pedaço mostrado
  const to = period.to < today ? today : period.to;
  const from = period.from < today ? today : period.from;
  const f = planner.forecast(data, Math.min(days(today, to), 1100), { daily: budgets });
  const series = f.series.filter((p) => p.day >= from);
  const items = series.flatMap((p) => p.items);
  const income = items.reduce((t, x) => t + Math.max(0, x.brl), 0);
  const bills = -items.reduce((t, x) => t + Math.min(0, x.brl), 0);
  const end = series[series.length - 1]?.value ?? f.cash;
  // começando hoje, o ponto de partida é o que está na conta agora
  const begin = from === today || !series[0] ? f.cash : series[0].value - series[0].items.reduce((t, x) => t + x.brl, 0);
  const spending = Math.max(0, Math.round((begin + income - bills - end) * 100) / 100);
  const low = series.reduce((m, x) => (x.value < m.value ? x : m), series[0]);
  const line = (label: string, value: number, strong = false) => (
    <div className={c.item} style={{ display: "flex", justifyContent: "space-between", gap: 12 }}>{strong ? <b>{label}</b> : <span>{label}</span>}<b className={`${c.value} ${value < 0 ? s.bad : ""}`}>{planner.money(value)}</b></div>
  );
  return (
    <>
      <PeriodPick value={period} onChange={setPeriod} />
      <section className={s.card} style={{ marginBottom: "var(--spacing-4)" }}>
        <h2>De {br(from)} a {br(to)}</h2>
        {line("Saldo no começo", begin)}
        {line("Entra", income)}
        {line("Contas a pagar", 0 - bills)}
        {budgets && line("Combustível, comida e outros blocos", 0 - spending)}
        {line(`Fica na conta em ${br(to)}`, end, true)}
        {low && low.value < 0 && <p className={s.bad}>Menor saldo: {planner.money(low.value)} em {br(low.day)}.</p>}
        <label className={s.muted} style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 8 }}><input type="checkbox" checked={budgets} onChange={(e) => setBudgets(e.target.checked)} /> Contar os gastos dos blocos</label>
      </section>
      {series.length > 1 && <section className={s.card} style={{ marginBottom: "var(--spacing-4)" }}>
        <h2>Saldo dia a dia</h2>
        <Lines describe={(i) => { const p = series[i]; return <><b>{br(p.day)}</b><span>Saldo {planner.money(p.value)}. {p.items.map((x) => `${x.name} ${planner.money(x.brl)}`).join(", ") || "Sem conta nesse dia."}</span></>; }} labels={series.map((p) => br(p.day))} start={series.indexOf(low)} series={[{ name: "Previsto", values: series.map((p) => p.value), color: "var(--chart-color-1)", area: true }]} />
      </section>}
      <section className={s.card}>
        <h2>O que entra e o que vence</h2>
        {!items.length && <div className={s.empty}>Nada nesse período.</div>}
        {series.filter((p) => p.items.length).map((p) => p.items.map((x, i) => (
          <div key={p.day + i} className={c.item} style={{ display: "flex", gap: 10 }}>
            <span className={s.muted}>{br(p.day)}</span><span style={{ flex: 1 }}>{x.name}</span><b className={`${c.value} ${x.brl < 0 ? s.bad : s.good}`}>{x.brl > 0 ? "+" : ""}{planner.money(x.brl)}</b>
          </div>
        )))}
      </section>
    </>
  );
}
