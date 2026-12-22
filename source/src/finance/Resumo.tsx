import React, { useState } from "react";
import { Link } from "react-router";
import { planner } from "../helpers/planner";
import { Route, Meter } from "../components/Charts";
import { Accounts } from "../components/Money";
import { type Api, catName } from "../lib/forms";
import s from "../components/Shell.module.css";
import c from "./finance.module.css";

/** a conta que explica quanto dá para gastar */
export const Livre = ({ data }: { data: planner.Data }) => {
  const f = planner.free(data);
  const perDay = f.value / Math.max(1, f.days);
  const lines: [string, number][] = [
    ["Dinheiro nas contas", f.cash],
    ["A receber antes disso", f.toGet],
    ["Contas e faturas que vencem", -f.bills],
    ["Separado para os envelopes", -f.envelopes],
    ["Colchão que você não quer tocar", -f.cushion],
  ];
  return (
    <section className={s.card}>
      <span className={s.eyebrow}>Livre para gastar até {planner.br(f.until).slice(0, 5)}, quando entra dinheiro</span>
      <b className={`${s.hero} ${f.value < 0 ? s.bad : ""}`}>{planner.money(f.value)}</b>
      <p className={s.muted}>{f.value < 0 && f.limit >= 0 ? `⚠ Os envelopes ainda permitem mais do que há em conta. Até lá, gaste no máximo ${planner.money(f.limit)} no total.` : f.value < 0 ? "▼ Falta dinheiro para as contas que vêm. Veja o que dá para adiar." : `Além do que já está separado, dá ${planner.money(perDay)} por dia.`}</p>
      <dl className={c.sum}>
        {lines.filter(([, v], i) => i === 0 || Math.abs(v) > 0.004).map(([label, v]) => <div key={label}><dt>{label}</dt><dd>{v < 0 ? "− " : ""}{planner.money(Math.abs(v))}</dd></div>)}
      </dl>
    </section>
  );
};

export default function Resumo({ api }: { api: Api }) {
  const { data } = api;
  const [days, setDays] = useState(60);
  const today = planner.today();
  const month = planner.range("month", today);
  const flow = planner.flow(data, month.start, month.end);
  const f = planner.forecast(data, days);
  const fixed = -data.planned.filter((p) => p.active && p.amount < 0).reduce((t, p) => t + planner.perMonth(p) * planner.rateOf(data, planner.currencyOf(data, p.accountId)), 0);
  const income = data.planned.filter((p) => p.active && p.amount > 0).reduce((t, p) => t + planner.perMonth(p) * planner.rateOf(data, planner.currencyOf(data, p.accountId)), 0);
  const past = [1, 2, 3].map((n) => { const r = planner.range("month", planner.addMonths(month.start, -n)); return planner.flow(data, r.start, r.end).expense; }).filter((v) => v > 0);
  const average = past.length ? past.reduce((a, b) => a + b, 0) / past.length : 0;
  const pending = data.records.filter((r) => planner.unsorted(data, r)).length;
  const checks = data.planned.filter((p) => p.active && p.check);
  const envelopes = data.budgets.filter((b) => !b.archived);
  const top = [...planner.byCategory(data, month.start, month.end)].sort((a, b) => b[1] - a[1]).slice(0, 5);

  return (
    <>
      <Accounts data={data} />
      <div className={c.split}>
        <Livre data={data} />
        <section className={s.card}>
          <h2>Saldo previsto
            <span className={s.tools}>{[30, 60, 180].map((n) => <button key={n} className={`${c.chip} ${days === n ? c.chipOn : ""}`} aria-pressed={days === n} onClick={() => setDays(n)}>{n} dias</button>)}</span>
          </h2>
          <Route series={f.series} />
          <p className={s.muted}>Já considera contas, recebimentos e o gasto dos envelopes. Círculo cheio: entra dinheiro. Vazado: conta.</p>
        </section>
      </div>
      <div className={s.stats}>
        <div><span className={s.eyebrow}>Saldo hoje, já sem o cartão</span><b className={`${s.big} ${planner.total(data) < 0 ? s.bad : ""}`}>{planner.money(planner.total(data))}</b></div>
        <div><span className={s.eyebrow}>Entrou neste mês</span><b className={s.big}>{planner.money(flow.income)}</b></div>
        <div><span className={s.eyebrow}>Saiu neste mês</span><b className={s.big}>{planner.money(flow.expense)}</b></div>
        <div><span className={s.eyebrow}>Contas fixas por mês</span><b className={s.big}>{planner.money(fixed)}</b>{income > 0 && <span className={s.muted}>{Math.round((fixed / income) * 100)}% do que entra</span>}</div>
        <div><span className={s.eyebrow}>Reserva dura</span><b className={s.big}>{!average ? "sem histórico" : f.cash / average < 1 ? `${Math.max(0, Math.round((f.cash / average) * 30))} ${Math.round((f.cash / average) * 30) === 1 ? "dia" : "dias"}` : `${(f.cash / average).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} meses`}</b></div>
      </div>
      {(pending > 0 || checks.length > 0) && (
        <section className={`${s.card} ${c.todo}`}>
          <h2>Para os números ficarem certos</h2>
          {pending > 0 && <div className={s.row}><span className={s.grow}>{pending} lançamentos sem categoria</span><Link className={s.btn} to="/financas?aba=extrato&f=sem">Classificar</Link></div>}
          {checks.map((p) => <div key={p.id} className={s.row}><div className={s.grow}>Confirmar: {p.name}<div className={s.muted}>{p.note}</div></div><Link className={s.btn} to="/financas?aba=pagar">Conferir</Link></div>)}
        </section>
      )}
      <div className={s.grid}>
        <section className={s.card}>
          <h2>Envelopes <Link to="/financas?aba=envelopes">ver todos</Link></h2>
          {!envelopes.length && <div className={s.empty}>Crie envelopes para comida, combustível, lazer.</div>}
          {envelopes.map((b) => { const used = planner.spent(data, b); const rest = b.amount - used; return (
            <div key={b.id} className={c.env}><div className={c.envHead}><span>{b.name}</span><b className={rest < 0 ? s.bad : ""}>{rest < 0 ? `passou ${planner.money(-rest)}` : `restam ${planner.money(rest)}`}</b></div><Meter value={used} max={b.amount} /></div>
          ); })}
        </section>
        <section className={s.card}>
          <h2>Maiores gastos do mês <Link to="/financas?aba=relatorios">relatórios</Link></h2>
          {!top.length && <div className={s.empty}>Sem despesas neste mês.</div>}
          {top.map(([id, v]) => <div key={id} className={c.env}><div className={c.envHead}><span>{catName(data, id)}</span><b>{planner.money(v)}</b></div><Meter value={v} max={top[0][1]} over={false} /></div>)}
        </section>
      </div>
    </>
  );
}
