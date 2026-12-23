import React, { useState } from "react";
import { planner } from "../helpers/planner";
import { Bars, Meter } from "../components/Charts";
import { Detail, counted, type DetailSpec } from "../components/Detail";
import { RecordSheet, type Entry } from "../components/RecordSheet";
import { type Api, catName } from "../lib/forms";
import s from "../components/Shell.module.css";
import c from "./finance.module.css";

const names = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

export default function Relatorios({ api }: { api: Api }) {
  const { data } = api;
  const [month, setMonth] = useState(planner.today().slice(0, 7));
  const [span, setSpan] = useState(6);
  const [detail, setDetail] = useState<DetailSpec>(null);
  const [entry, setEntry] = useState<Entry>(null);
  const ref = `${month || planner.today().slice(0, 7)}-01`;
  const period = planner.range("month", ref);
  const previous = planner.range("month", planner.addMonths(period.start, -1));
  const months = Array.from({ length: span }, (_, i) => planner.range("month", planner.addMonths(period.start, i - span + 1)));
  const flows = months.map((m) => planner.flow(data, m.start, m.end));
  const labels = months.map((m) => `${names[Number(m.start.slice(5, 7)) - 1]}`);
  const flow = flows[span - 1];
  const now = [...planner.byCategory(data, period.start, period.end)].sort((a, b) => b[1] - a[1]);
  const before = planner.byCategory(data, previous.start, previous.end);
  const groups = new Map<string, number>();
  const natures: Record<string, number> = { must: 0, need: 0, want: 0, none: 0 };
  for (const [id, v] of now) {
    const cat = data.categories.find((x) => x.id === id);
    groups.set(cat?.grp || "Outros", (groups.get(cat?.grp || "Outros") ?? 0) + v);
    natures[cat?.nature && cat.nature in natures ? cat.nature : "none"] += v;
  }
  // o que se tem menos o que se deve
  const money = planner.total(data);
  const installments = data.planned.filter((p) => p.active && p.amount < 0 && p.remaining !== null).reduce((t, p) => t - p.amount * p.remaining!, 0);
  const debts = data.moneyGoals.filter((g) => !g.closed && g.kind === "i_owe").reduce((t, g) => t + Math.max(0, g.target - g.current), 0);
  const owed = data.moneyGoals.filter((g) => !g.closed && g.kind === "owed_me").reduce((t, g) => t + Math.max(0, g.target - g.current), 0);
  const rate = flow.income > 0 ? Math.round(((flow.income - flow.expense) / flow.income) * 100) : null;
  const delta = (v: number, old: number) => (!old ? "sem gasto antes" : `${v >= old ? "▲" : "▼"} ${planner.money(Math.abs(v - old))} que no mês anterior`);
  const list = (title: string, entries: [string, number][]) => (
    <section className={s.card}>
      <h2>{title}</h2>
      {!entries.length && <div className={s.empty}>Sem despesas no mês.</div>}
      {entries.map(([name, v]) => <div key={name} className={c.env}><div className={c.envHead}><span>{name}</span><b>{planner.money(v)} <span className={s.muted}>{Math.round((v / flow.expense) * 100)}%</span></b></div><Meter value={v} max={Math.max(...entries.map((e) => e[1]))} over={false} /></div>)}
    </section>
  );

  return (
    <>
      <div className={s.tools} style={{ marginBottom: "var(--spacing-3)" }}>
        <input type="month" className={s.field} value={month} onChange={(e) => setMonth(e.target.value)} aria-label="Mês do relatório" />
        {[6, 12].map((n) => <button key={n} className={`${c.chip} ${span === n ? c.chipOn : ""}`} aria-pressed={span === n} onClick={() => setSpan(n)}>{n} meses</button>)}
      </div>
      <div className={s.stats}>
        <div><span className={s.eyebrow}>Entrou</span><b className={s.big}>{planner.money(flow.income)}</b></div>
        <div><span className={s.eyebrow}>Saiu</span><b className={s.big}>{planner.money(flow.expense)}</b></div>
        <div><span className={s.eyebrow}>Resultado</span><b className={`${s.big} ${flow.income >= flow.expense ? s.good : s.bad}`}>{flow.income >= flow.expense ? "▲ " : "▼ "}{planner.money(flow.income - flow.expense)}</b></div>
        <div><span className={s.eyebrow}>Guardado do que entrou</span><b className={s.big}>{rate === null ? "sem entrada" : `${rate}%`}</b></div>
      </div>
      <div className={s.grid}>
        <section className={s.card}><h2>Entrou e saiu</h2><Bars onSelect={(i) => setDetail({ title: `Lançamentos de ${labels[i]}`, records: counted(data).filter((r) => r.date >= months[i].start && r.date.slice(0, 10) <= months[i].end) })} labels={labels} series={[{ name: "Entrou", values: flows.map((f) => f.income) }, { name: "Saiu", values: flows.map((f) => f.expense) }]} /></section>
        <section className={s.card}>
          <h2>Categorias do mês</h2>
          {!now.length && <div className={s.empty}>Sem despesas no mês.</div>}
          {now.map(([id, v]) => <div key={id} className={`${c.env} ${c.tap}`} role="button" tabIndex={0} onClick={() => setDetail({ title: catName(data, id), records: counted(data).filter((r) => r.amount < 0 && (r.categoryId ?? "") === id && r.date >= period.start && r.date.slice(0, 10) <= period.end), note: delta(v, before.get(id) ?? 0) })}><div className={c.envHead}><span>{catName(data, id)}</span><b>{planner.money(v)}</b></div><Meter value={v} max={now[0][1]} over={false} /><div className={s.muted}>{delta(v, before.get(id) ?? 0)}</div></div>)}
        </section>
        {list("Por grupo", [...groups].sort((a, b) => b[1] - a[1]))}
        {list("Precisava ou queria?", ([["Obrigatório", natures.must], ["Necessário", natures.need], ["Desejo", natures.want], ["Sem classificação", natures.none]] as [string, number][]).filter((x) => x[1] > 0))}
        <section className={s.card}>
          <h2>Patrimônio hoje</h2>
          <b className={`${s.hero} ${money + owed - installments - debts < 0 ? s.bad : ""}`}>{planner.money(money + owed - installments - debts)}</b>
          <dl className={c.sum}>
            <div><dt>Contas, já sem o cartão</dt><dd>{planner.money(money)}</dd></div>
            <div><dt>Me devem</dt><dd>{planner.money(owed)}</dd></div>
            <div><dt>Parcelas que ainda faltam</dt><dd>− {planner.money(installments)}</dd></div>
            <div><dt>Outras dívidas</dt><dd>− {planner.money(debts)}</dd></div>
          </dl>
        </section>
      </div>
      <Detail data={data} spec={detail} close={() => setDetail(null)} edit={(record) => setEntry({ record })} />
      <RecordSheet api={api} entry={entry} close={() => setEntry(null)} />
    </>
  );
}
