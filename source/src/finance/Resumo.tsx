import React, { useState } from "react";
import { Link } from "react-router";
import { planner } from "../helpers/planner";
import { Meter } from "../components/Charts";
import { Lines, Spark, Daily, Donut } from "../components/Trend";
import d from "../components/Dash.module.css";
import { Accounts, CatDot } from "../components/Money";
import { RecordSheet, type Entry } from "../components/RecordSheet";
import { Detail, type DetailSpec } from "../components/Detail";
import { FormDialog, type FormSpec } from "../components/FormDialog";
import { plannedForm } from "../lib/forms";
import { type Api, catName } from "../lib/forms";
import s from "../components/Shell.module.css";
import c from "./finance.module.css";

/** a conta que explica quanto dá para gastar */
export const Livre = ({ data }: { data: planner.Data }) => {
  const f = planner.free(data);
  const perDay = f.value / Math.max(1, f.days);
  const until = planner.br(f.until).slice(0, 5);
  const no = f.value < 0;
  const lines: [string, number][] = [
    ["Temos nas contas", f.cash],
    ["Vai entrar antes disso", f.toGet],
    ["Contas e faturas para pagar", -f.bills],
    ["Guardado para os limites de gasto", -f.envelopes],
    ["Dinheiro que não queremos tocar", -f.cushion],
  ];
  return (
    <section className={s.card}>
      <h2>Dá para gastar?</h2>
      <b className={`${s.big} ${no ? s.bad : s.good}`}>{no ? `Não. Faltam ${planner.money(-f.value)}` : `Sim, até ${planner.money(f.value)}`}</b>
      <p className={s.muted}>{no
        ? (f.limit > 0 ? `⚠ Até ${until}, quando entra dinheiro, gastem no máximo ${planner.money(f.limit)}.` : `⚠ Até ${until} falta dinheiro para as contas. Vejam o que dá para adiar.`)
        : `Até ${until}, quando entra dinheiro. Dá uns ${planner.money(perDay)} por dia.`}</p>
      <details>
        <summary className={s.muted} style={{ cursor: "pointer" }}>Como essa conta é feita</summary>
        <dl className={c.sum}>
          {lines.filter(([, v], i) => i === 0 || Math.abs(v) > 0.004).map(([label, v]) => <div key={label}><dt>{label}</dt><dd>{v < 0 ? "− " : ""}{planner.money(Math.abs(v))}</dd></div>)}
        </dl>
      </details>
    </section>
  );
};

const sum = (l: number[]) => l.reduce((a, b) => a + b, 0);
const months = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const dm = (day: string) => `${day.slice(8, 10)}/${day.slice(5, 7)}`;
const week = ["seg", "ter", "qua", "qui", "sex", "sáb", "dom"];

/** variação contra um período igual; "bom" diz se subir é boa notícia */
const Delta = ({ now, old, good = "up", text = "vs mês passado" }: { now: number; old: number; good?: "up" | "down"; text?: string }) => {
  if (!old) return null;
  const pct = Math.round(((now - old) / Math.abs(old)) * 100);
  const ok = good === "up" ? now >= old : now <= old;
  return <i className={ok ? d.chipUp : d.chipDown}>{now >= old ? "▲" : "▼"} {Math.abs(pct)}% {text}</i>;
};

export default function Resumo({ api }: { api: Api }) {
  const { data } = api;
  const [back, setBack] = useState(30);
  const [days, setDays] = useState(60);
  const [entry, setEntry] = useState<Entry>(null);
  const [detail, setDetail] = useState<DetailSpec>(null);
  const [form, setForm] = useState<FormSpec>(null);
  const today = planner.today();
  const month = planner.range("month", today);
  const dayN = Number(today.slice(8, 10));
  const monthLen = Number(month.end.slice(8, 10));
  const prevStart = planner.addMonths(month.start, -1);
  const prev = planner.range("month", prevStart);
  const flow = planner.flow(data, month.start, today);
  const prevSame = planner.flow(data, prev.start, planner.addDays(prev.start, Math.min(dayN, Number(prev.end.slice(8, 10))) - 1));
  const prevFull = planner.flow(data, prev.start, prev.end);
  const f = planner.forecast(data, days);

  // saldo de cada dia passado = saldo de hoje menos o que aconteceu depois
  const active = new Set(data.accounts.filter((a) => !a.archived).map((a) => a.id));
  const moves = planner.live(data).filter((r) => active.has(r.accountId));
  const nowTotal = planner.total(data);
  const balanceAt = (day: string) => nowTotal - sum(moves.filter((r) => r.date.slice(0, 10) > day).map((r) => planner.inBRL(data, r)));
  const pastDays = Array.from({ length: back + 1 }, (_, i) => planner.addDays(today, i - back));
  const history = pastDays.map(balanceAt);
  const ahead = planner.forecast(data, Math.round(back / 2)).series;
  // a previsão começa do saldo líquido de hoje (contas menos cartão)
  const gap = nowTotal - f.cash;
  const trendLabels = [...pastDays, ...ahead.slice(1).map((p) => p.day)].map(dm);
  const real = [...history, ...ahead.slice(1).map(() => null)];
  const plan = [...history.slice(0, -1).map(() => null), nowTotal, ...ahead.slice(1).map((p) => p.value + gap)];

  const counted = planner.live(data).filter((r) => !r.transferId && !r.neutral);
  const spentOn = (day: string) => sum(counted.filter((r) => r.amount < 0 && r.date.slice(0, 10) === day).map((r) => -planner.inBRL(data, r)));
  const gotOn = (day: string) => sum(counted.filter((r) => r.amount > 0 && r.date.slice(0, 10) === day).map((r) => planner.inBRL(data, r)));
  const last30 = Array.from({ length: 30 }, (_, i) => planner.addDays(today, i - 29));
  const daily = last30.map(spentOn);
  const cumulate = (start: string, n: number) => { let t = 0; return Array.from({ length: n }, (_, i) => (t += spentOn(planner.addDays(start, i)))); };
  const prevLen = Number(prev.end.slice(8, 10));
  const curve = cumulate(month.start, dayN);
  const prevCurve = cumulate(prev.start, prevLen);
  const axis = Math.max(monthLen, prevLen);
  const inCurve = (() => { let t = 0; return Array.from({ length: dayN }, (_, i) => (t += gotOn(planner.addDays(month.start, i)))); })();

  const six = Array.from({ length: 6 }, (_, i) => planner.range("month", planner.addMonths(month.start, i - 5)));
  const sixFlows = six.map((m) => planner.flow(data, m.start, m.end));

  const cats = [...planner.byCategory(data, month.start, month.end)].sort((a, b) => b[1] - a[1]).map(([id, v]) => [catName(data, id), v] as [string, number]);
  const slices = cats.length > 6 ? [...cats.slice(0, 5), ["Outras", sum(cats.slice(5).map((x) => x[1]))] as [string, number]] : cats;

  const byWeek = week.map((_, i) => sum(counted.filter((r) => r.amount < 0 && r.date.slice(0, 10) >= planner.addDays(today, -89) && r.date.slice(0, 10) <= today && (new Date(`${r.date.slice(0, 10)}T12:00:00`).getDay() + 6) % 7 === i).map((r) => -planner.inBRL(data, r))));

  const monthly = (sign: number) => sum(data.planned.filter((p) => p.active && p.amount * sign > 0).map((p) => Math.abs(planner.perMonth(p)) * planner.rateOf(data, planner.currencyOf(data, p.accountId))));
  const fixed = monthly(-1), income = monthly(1);
  const installments = sum(data.planned.filter((p) => p.active && p.amount < 0 && p.remaining !== null).map((p) => -p.amount * p.remaining!));
  const past = [1, 2, 3].map((n) => { const r = planner.range("month", planner.addMonths(month.start, -n)); return planner.flow(data, r.start, r.end).expense; }).filter((v) => v > 0);
  const average = past.length ? sum(past) / past.length : 0;
  const reserveDays = average ? Math.max(0, Math.round((f.cash / average) * 30)) : null;
  const perDay = flow.expense / dayN;
  const result = flow.income - flow.expense;

  const pending = data.records.filter((r) => planner.unsorted(data, r)).length;
  const checks = data.planned.filter((p) => p.active && p.check);
  const envelopes = data.budgets.filter((b) => !b.archived);
  const next = f.list.slice(0, 6);
  const recent = planner.live(data).filter((r) => !r.neutral).slice(0, 6);
  const trendDelta = nowTotal - history[0];
  const chips = (values: number[], value: number, set: (n: number) => void, unit: string) => <span className={s.tools}>{values.map((n) => <button key={n} className={`${c.chip} ${value === n ? c.chipOn : ""}`} aria-pressed={value === n} onClick={() => set(n)}>{n}{unit}</button>)}</span>;
  const Head = ({ title, sub, children }: { title: string; sub: string; children?: React.ReactNode }) => <div className={d.head}><div><h2>{title}</h2><p>{sub}</p></div>{children}</div>;
  const Bar = ({ label, value, pct, color, mark, onClick }: { label: string; value: string; pct: number; color: string; mark?: number; onClick?: () => void }) => { const Tag = onClick ? "button" : "div"; return <Tag className={d.hbar} onClick={onClick}><div><span>{label}</span><b>{value}</b></div><div className={d.track}><i style={{ width: `${Math.max(0, Math.min(100, pct))}%`, background: color }} />{mark !== undefined && <span className={d.pace} style={{ left: `${mark}%` }} />}</div></Tag>; };

  const day = (x: planner.Rec) => x.date.slice(0, 10);
  const between = (start: string, end: string, sign = 0) => counted.filter((r) => day(r) >= start && day(r) <= end && (!sign || r.amount * sign > 0));
  const show = (title: string, records: planner.Rec[], note?: string) => setDetail({ title, records, note });
  const spentMonth = between(month.start, today, -1);
  const gotMonth = between(month.start, today, 1);
  const weekday = (x: planner.Rec) => (new Date(`${day(x)}T12:00:00`).getDay() + 6) % 7;
  const full = (iso: string) => planner.range("day", iso).label;
  /** explica o ponto tocado no gráfico de saldo */
  const trendDays = [...pastDays, ...ahead.slice(1).map((p) => p.day)];
  const describeTrend = (i: number) => {
    const iso = trendDays[i];
    if (iso <= today) {
      const list = planner.live(data).filter((r) => day(r) === iso && active.has(r.accountId));
      const change = sum(list.map((r) => planner.inBRL(data, r)));
      return <><b>{full(iso)}</b><span>Saldo no fim do dia: {planner.money(history[i])}. {list.length ? `${list.length} ${list.length === 1 ? "lançamento" : "lançamentos"}, ${change >= 0 ? "subiu" : "desceu"} ${planner.money(Math.abs(change))}.` : "Nada foi lançado."}</span>{list.length > 0 && <button type="button" className={d.more} onClick={() => show(full(iso), list)}>Ver lançamentos</button>}</>;
    }
    const due = planner.forecast(data, Math.round(back / 2)).series.find((p) => p.day === iso);
    return <><b>{full(iso)} (previsão)</b><span>Saldo esperado: {planner.money(plan[i] ?? 0)}. {due?.items.length ? due.items.map((x) => `${x.name} ${x.brl > 0 ? "+" : "−"}${planner.money(Math.abs(x.brl))}`).join(", ") : "Só o gasto diário dos envelopes."}</span></>;
  };
  const maxFlow = Math.max(flow.income, flow.expense, 1);

  return (
    <>
      <Accounts data={data} />
      <div className={d.kpis}>
        <button type="button" className={d.kpi} onClick={() => show(`O que mexeu no saldo em ${back} dias`, planner.live(data).filter((r) => active.has(r.accountId) && day(r) > pastDays[0] && day(r) <= today))}><span>Saldo líquido (já sem o cartão)</span><b className={nowTotal < 0 ? d.neg : ""}>{planner.money(nowTotal)}</b><i className={trendDelta >= 0 ? d.chipUp : d.chipDown}>{trendDelta >= 0 ? "▲ +" : "▼ −"}{planner.money(Math.abs(trendDelta))} em {back} dias</i><Spark values={history} color="var(--chart-color-1)" /></button>
        <button type="button" className={d.kpi} onClick={() => show("O que entrou neste mês", gotMonth)}><span>Entrou em {months[Number(today.slice(5, 7)) - 1]}</span><b>{planner.money(flow.income)}</b><Delta now={flow.income} old={prevSame.income} /><Spark values={sixFlows.map((x) => x.income)} color="var(--chart-color-1)" /></button>
        <button type="button" className={d.kpi} onClick={() => show("O que saiu neste mês", spentMonth)}><span>Saiu em {months[Number(today.slice(5, 7)) - 1]}</span><b>{planner.money(flow.expense)}</b><Delta now={flow.expense} old={prevSame.expense} good="down" /><Spark values={sixFlows.map((x) => x.expense)} color="var(--chart-color-2)" /></button>
        <button type="button" className={d.kpi} onClick={() => show("Gastos deste mês", spentMonth, `${planner.money(perDay)} por dia em ${dayN} dias.`)}><span>Gasto médio por dia no mês</span><b>{planner.money(perDay)}</b><Delta now={perDay} old={prevSame.expense / dayN} good="down" /><Spark values={daily} color="var(--chart-color-2)" /></button>
      </div>

      {(pending > 0 || checks.length > 0) && (
        <section className={`${s.card} ${c.todo}`}>
          <h2>Para os números ficarem certos</h2>
          {pending > 0 && <div className={s.row}><span className={s.grow}>{pending} lançamentos sem categoria</span><Link className={s.btn} to="/financas?aba=extrato&f=sem">Classificar</Link></div>}
          {checks.length > 0 && <div className={s.row}><span className={s.grow}>{checks.length} contas com data ou valor a confirmar</span><Link className={s.btn} to="/financas?aba=pagar">Conferir</Link></div>}
        </section>
      )}

      <div className={d.board}>
        <section className={`${d.card} ${d.w4}`}>
          <Head title="Tendência do saldo" sub="O que você teve, e para onde vai (tracejado)">{chips([30, 90, 180], back, setBack, " dias")}</Head>
          <div className={`${d.big} ${nowTotal < 0 ? d.neg : ""}`}>{planner.money(nowTotal)}</div>
          <Lines describe={describeTrend} labels={trendLabels} today={back} start={back} series={[{ name: "Saldo", values: real, color: "var(--chart-color-1)", area: true }, { name: "Previsto", values: plan, color: "var(--chart-color-2)", dashed: true }]} />
        </section>
        <div className={d.w2} style={{ display: "grid", minWidth: 0 }}><Livre data={data} /></div>

        <section className={`${d.card} ${d.w3}`}>
          <Head title="Fluxo de caixa" sub="Entrou menos saiu neste mês" />
          <div className={`${d.big} ${result < 0 ? d.neg : d.pos}`}>{result < 0 ? "▼ " : "▲ +"}{planner.money(result)}</div>
          <Bar onClick={() => show("O que entrou neste mês", gotMonth)} label="Entrou" value={planner.money(flow.income)} pct={(flow.income / maxFlow) * 100} color="var(--chart-color-1)" />
          <Bar onClick={() => show("O que saiu neste mês", spentMonth)} label="Saiu" value={planner.money(flow.expense)} pct={(flow.expense / maxFlow) * 100} color="var(--chart-color-2)" />
          <p className={d.note}>Mês passado inteiro: entrou {planner.money(prevFull.income)}, saiu {planner.money(prevFull.expense)}.</p>
          <Lines describe={(i) => <><b>Até o dia {i + 1}</b><span>Entrou {planner.money(inCurve[i])} e saiu {planner.money(curve[i])}: {inCurve[i] >= curve[i] ? "sobrou" : "faltou"} {planner.money(Math.abs(inCurve[i] - curve[i]))}.</span><button type="button" className={d.more} onClick={() => show(`O que aconteceu no dia ${i + 1}`, between(planner.addDays(month.start, i), planner.addDays(month.start, i)))}>Ver o dia {i + 1}</button></>} height={170} labels={curve.map((_, i) => `dia ${i + 1}`)} series={[{ name: "Entrou", values: inCurve, color: "var(--chart-color-1)", area: true }, { name: "Saiu", values: curve, color: "var(--chart-color-2)" }]} />
        </section>
        <section className={`${d.card} ${d.w3}`}>
          <Head title="Para onde foi o dinheiro" sub="Gastos do mês por categoria"><Link to="/financas?aba=relatorios">relatórios</Link></Head>
          {slices.length ? <Donut items={slices} label="Gastos do mês por categoria" onSelect={(i) => { const named = slices.length === cats.length ? slices : slices.slice(0, 5); const rest = i >= named.length; const names = new Set(named.map((x) => x[0])); show(slices[i][0], spentMonth.filter((r) => rest ? !names.has(catName(data, r.categoryId ?? "")) : catName(data, r.categoryId ?? "") === slices[i][0]), `${Math.round((slices[i][1] / flow.expense) * 100)}% do que saiu neste mês.`); }} /> : <div className={s.empty}>Sem despesas neste mês.</div>}
        </section>

        <section className={`${d.card} ${d.w3}`}>
          <Head title="Ritmo de gastos" sub="Acumulado deste mês contra o mês passado" />
          <div className={d.big}>{planner.money(flow.expense)}</div>
          <div><Delta now={flow.expense} old={prevSame.expense} good="down" text="no mesmo dia do mês passado" /></div>
          <Lines describe={(i) => <><b>Dia {i + 1} de cada mês</b><span>{i < dayN ? `Neste mês, até aqui: ${planner.money(curve[i])}. ` : ""}No mês passado: {planner.money(prevCurve[Math.min(i, prevLen - 1)] ?? 0)}.{i < dayN && prevCurve[i] !== undefined ? ` Você está ${planner.money(Math.abs(curve[i] - prevCurve[i]))} ${curve[i] > prevCurve[i] ? "acima" : "abaixo"}.` : ""}</span></>} labels={Array.from({ length: axis }, (_, i) => `dia ${i + 1}`)} start={dayN - 1} series={[{ name: "Este mês", values: Array.from({ length: axis }, (_, i) => curve[i] ?? null), color: "var(--chart-color-1)", area: true }, { name: "Mês passado", values: Array.from({ length: axis }, (_, i) => prevCurve[i] ?? null), color: "var(--chart-color-2)", dashed: true }]} />
        </section>
        <section className={`${d.card} ${d.w3}`}>
          <Head title="Gasto por dia" sub="Últimos 30 dias. Linha tracejada: média" />
          <div className={d.big}>{planner.money(sum(daily))}</div>
          <Daily days={last30} values={daily} onSelect={(i) => show(`Gastos de ${full(last30[i])}`, between(last30[i], last30[i], -1))} />
        </section>

        <section id="previsao" className={`${d.card} ${d.w4}`}>
          <Head title="Saldo previsto nas contas" sub="Com contas, recebimentos e os limites de gasto">{chips([30, 60, 180, 365], days, setDays, " dias")}</Head>
          <div className={`${d.big} ${f.low.value < 0 ? d.neg : ""}`}>{planner.money(f.low.value)}</div>
          <span className={d.note}>menor saldo, em {dm(f.low.day)}. No fim do período: {planner.money(f.left)}</span>
          <Lines describe={(i) => { const p = f.series[i]; return <><b>{full(p.day)}</b><span>Saldo previsto: {planner.money(p.value)}. {p.items.length ? p.items.map((x) => `${x.name} ${x.brl > 0 ? "+" : "−"}${planner.money(Math.abs(x.brl))}`).join(", ") : "Sem conta nesse dia."}</span></>; }} labels={f.series.map((p) => dm(p.day))} start={f.series.findIndex((p) => p.day === f.low.day)} series={[{ name: "Previsto", values: f.series.map((p) => p.value), color: "var(--chart-color-1)", area: true }]} />
        </section>
        <section className={`${d.card} ${d.w2}`}>
          <Head title="Próximas contas" sub="O que entra e o que vence"><Link to="/financas?aba=pagar">todas</Link></Head>
          <ul className={d.list}>{next.map((x, i) => <li key={i} className={x.plan ? d.tap : ""} onClick={() => x.plan && setForm(plannedForm(api, x.plan))}><div>{x.name}<small>{dm(x.date)}</small></div><b className={x.brl > 0 ? d.pos : ""}>{x.brl > 0 ? "+" : "−"}{planner.money(Math.abs(x.brl))}</b></li>)}</ul>
          {!next.length && <div className={s.empty}>Nada agendado.</div>}
        </section>

        <section className={`${d.card} ${d.w2}`}>
          <Head title="Saúde financeira" sub="Quatro sinais para acompanhar" />
          <Bar label="Renda presa em contas fixas" value={income ? `${Math.round((fixed / income) * 100)}%` : "sem renda"} pct={income ? (fixed / income) * 100 : 0} color="var(--chart-color-2)" />
          <Bar label="Guardado do que entrou" value={flow.income ? `${Math.round((result / flow.income) * 100)}%` : "sem entrada"} pct={flow.income ? (result / flow.income) * 100 : 0} color="var(--chart-color-1)" />
          <Bar label="Reserva (meta: 3 meses)" value={reserveDays === null ? "sem histórico" : `${reserveDays} ${reserveDays === 1 ? "dia" : "dias"}`} pct={((reserveDays ?? 0) / 90) * 100} color="var(--chart-color-1)" />
          <Bar label="Mês já passado" value={`dia ${dayN} de ${monthLen}`} pct={(dayN / monthLen) * 100} color="var(--muted-foreground)" />
          <p className={d.note}>Contas fixas: {planner.money(fixed)} por mês. Parcelas que ainda faltam: {planner.money(installments)}.</p>
        </section>
        <section className={`${d.card} ${d.w2}`}>
          <Head title="Limites de gasto" sub="O risco marca onde o mês está"><Link to="/financas?aba=envelopes">ver todos</Link></Head>
          {!envelopes.length && <div className={s.empty}>Criem limites para comida, gasolina, lazer.</div>}
          {envelopes.map((b) => { const used = planner.spent(data, b); const rest = b.amount - used; const range = planner.range(b.period, today); return <Bar key={b.id} onClick={() => show(`Limite: ${b.name}`, between(range.start, range.end).filter((r) => (!b.categoryIds.length || (r.categoryId && b.categoryIds.includes(r.categoryId))) && (!b.accountIds.length || b.accountIds.includes(r.accountId)) && (!b.labels.length || r.labels.some((l) => b.labels.includes(l)))), `${planner.money(used)} gastos de ${planner.money(b.amount)}.`)} label={b.name} value={rest < 0 ? `⚠ passou ${planner.money(-rest)}` : `restam ${planner.money(rest)}`} pct={b.amount ? (used / b.amount) * 100 : 0} color={rest < 0 ? "var(--error)" : "var(--chart-color-1)"} mark={b.period === "month" ? (dayN / monthLen) * 100 : undefined} />; })}
        </section>
        <section className={`${d.card} ${d.w2}`}>
          <Head title="Dia da semana" sub="Onde você mais gasta, nos últimos 90 dias" />
          {week.map((name, i) => <Bar key={name} onClick={() => show(`Gastos de ${name} nos últimos 90 dias`, between(planner.addDays(today, -89), today, -1).filter((r) => weekday(r) === i))} label={name} value={planner.money(byWeek[i])} pct={(byWeek[i] / Math.max(1, ...byWeek)) * 100} color="var(--chart-color-2)" />)}
        </section>

        <section className={`${d.card} ${d.w6}`}>
          <Head title="Últimos lançamentos" sub="Os seis mais recentes"><Link to="/financas?aba=extrato">extrato</Link></Head>
          <ul className={d.list}>{recent.map((r) => <li key={r.id} className={d.tap} role="button" tabIndex={0} onClick={() => setEntry({ record: r })} onKeyDown={(e) => e.key === "Enter" && setEntry({ record: r })}><CatDot data={data} category={r.categoryId} name={r.payee ?? r.note} transfer={!!r.transferId} /><div>{r.payee || r.note || catName(data, r.categoryId ?? "")}<small>{dm(r.date)}, {catName(data, r.categoryId ?? "")}</small></div><b className={r.amount > 0 ? d.pos : ""}>{r.amount > 0 ? "+" : "−"}{planner.money(Math.abs(r.amount), planner.currencyOf(data, r.accountId))}</b></li>)}</ul>
        </section>
      </div>
      <Detail data={data} spec={detail} close={() => setDetail(null)} edit={(record) => setEntry({ record })} />
      <RecordSheet api={api} entry={entry} close={() => setEntry(null)} />
      <FormDialog spec={form} close={() => setForm(null)} />
    </>
  );
}
