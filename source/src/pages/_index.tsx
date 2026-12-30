import React from "react";
import { Link } from "react-router";
import { planner } from "../helpers/planner";
import { usePlanner } from "../helpers/usePlanner";
import { useMe, scope, ownerOf, personName } from "../helpers/people";
import { PlanList } from "../components/PlanList";
import { Skeleton } from "../components/Skeleton";
import { FormDialog, type FormSpec } from "../components/FormDialog";
import { Livre } from "../finance/Resumo";
import { Accounts } from "../components/Money";
import { Lead, when, Settle } from "../finance/Pagar";
import { type Api, plannedForm, planForm } from "../lib/forms";
import s from "../components/Shell.module.css";
import c from "../finance/finance.module.css";
import Receber from "../finance/Receber";
import { Avatar, Faces } from "../components/Couple";
import { counted } from "../components/Detail";
import h from "./home.module.css";
import Juntos, { Festa } from "../components/Juntos";
import { TodayTasks } from "./tarefas";
import { HabitCheck } from "../components/HabitCheck";
import { useConfig, type Section } from "../lib/config";
import { PeriodPick, span, type Span } from "../components/Period";
import { Meter } from "../components/Charts";

export default function Today() {
  const { data, error, act, save } = usePlanner();
  const [form, setForm] = React.useState<FormSpec>(null);
  const { me } = useMe();
  const cfg = useConfig();
  const [toPay, setToPay] = React.useState<Span>(() => span(cfg.receive));
  const today = planner.today();
  if (error) return <div className={s.card}>{error.message}</div>;
  if (!data) return <Skeleton style={{ height: "20rem" }} />;
  const api: Api = { data, act, save };
  const mine = scope(data, me);
  const plans = data.plans.filter((p) => ownerOf(p) === me || ownerOf(p) === "ab");
  const week = planner.range("week", today);
  const weekPlans = plans.filter((p) => p.due >= week.start && p.due <= week.end);
  const done = weekPlans.filter((p) => p.status === "done").length;
  const weight: Record<string, number> = { high: 0, normal: 1, low: 2 };
  const focus = plans.filter((p) => p.status === "open" && p.due <= today).sort((a, b) => (weight[a.priority] ?? 1) - (weight[b.priority] ?? 1) || (a.time || "99").localeCompare(b.time || "99"));
  const doneToday = plans.filter((p) => p.horizon === "day" && p.due === today && p.status !== "open");
  const upcoming = planner.dues(mine, toPay.to).filter((d) => d.amount < 0 && (toPay.from <= today || d.date >= toPay.from));
  const habits = data.habits.filter((h) => !h.archived && ownerOf(h) === me);
  const hour = new Date().getHours();
  const month = planner.range("month", today);
  const side = (["a", "b"] as const).map((p) => {
    const flow = planner.flow(scope(data, p), month.start, today);
    return { p, name: personName(data, p), ...flow };
  });
  const income = side[0].income + side[1].income;
  const spent = side[0].expense + side[1].expense;
  const ours = data.plans.filter((p) => ownerOf(p) === "ab" && p.status === "open").slice(0, 4);
  const goals = data.moneyGoals.filter((g) => !g.closed && (g.kind === "goal" || g.kind === "buy") && g.target > 0).slice(0, 4);
  const monthName = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"][Number(today.slice(5, 7)) - 1];

  const blocks: Record<Section, React.ReactNode> = {
    juntos: <Juntos data={data} />,
    mes: (
<section className={`${s.card} ${h.month}`}>
        <h2>Nosso {monthName}<Link to="/financas">ver tudo</Link></h2>
        <div className={h.nums}>
          <div><span>Entrou</span><b className={s.good}>{planner.money(income)}</b></div>
          <div><span>Saiu</span><b>{planner.money(spent)}</b></div>
          <div><span>{income >= spent ? "Sobrou" : "Faltou"}</span><b className={income < spent ? s.bad : ""}>{planner.money(Math.abs(income - spent))}</b></div>
        </div>
        <div className={h.split} role="img" aria-label={side.map((x) => `${x.name} gastou ${planner.money(x.expense)}`).join(", ")}>
          {side.map((x) => <i key={x.p} className={x.p === "a" ? h.a : h.b} style={{ flexGrow: spent ? x.expense : 1 }} />)}
        </div>
        <div className={h.legend}>{side.map((x) => <span key={x.p}><Avatar who={x.p} size={22} /><span>{x.name} gastou <b>{planner.money(x.expense)}</b></span></span>)}</div>
      </section>
),
    planos: (
<section className={`${s.card} ${h.month}`}>
        <h2>Nossos planos <Link to="/planos">abrir</Link></h2>
        {!ours.length && <div className={h.empty}><p>Ainda não tem nada de vocês dois aqui.</p><button className={`${s.btn} ${s.main_btn}`} onClick={() => setForm(planForm(api, { owner: "ab", due: planner.range("year", today).end }))}>Criar o primeiro plano juntos</button></div>}
        {ours.length > 0 && <PlanList plans={ours} compact />}
      </section>
),
    metas: (
<section className={s.card}>
          <h2>Nossas metas <Link to="/metas">abrir</Link></h2>
          {!goals.length && <div className={s.empty}>Cadastre a primeira em Metas.</div>}
          {goals.map((g) => <Link key={g.id} to="/metas" className={h.goal}><Faces who={ownerOf(g)} size={20} /><span><span>{g.name}<small>{planner.money(g.current)} de {planner.money(g.target)}</small></span><Meter value={g.current} max={g.target} over={false} /></span></Link>)}
        </section>
),
    hoje: (
<section className={s.card}>
          <h2>Para resolver hoje <Link to="/planos">ver planos</Link></h2>
          <PlanList plans={[...focus, ...doneToday]} empty="Dia livre. Use o botão + para anotar uma tarefa." />
        </section>
),
    receber: (
<Receber api={api} />
),
    contas: mine.accounts.length > 0 ? <div><Accounts data={mine} /><Livre data={mine} /></div> : null,
    pagar: (
<section className={s.card}>
          <h2>A pagar <Link to="/financas?aba=pagar">ver tudo</Link></h2>
          <PeriodPick value={toPay} onChange={setToPay} compact />
          {!upcoming.length && <div className={s.empty}>Nada vencendo.</div>}
          {upcoming.map((d, i) => (
            <div key={i} className={`${c.item} ${d.plan ? c.tap : ""}`} onClick={(e) => { if (d.plan && !(e.target as HTMLElement).closest("button, a")) setForm(plannedForm(api, d.plan)); }}>
              <Lead data={mine} due={d} />
              <div className={c.body}>{d.name}<div className={s.muted}>{when(d.date)}{d.date < today && <span className={c.late}> · ⚠ atrasada</span>}</div></div>
              <span className={`${c.value} ${d.amount > 0 ? s.good : s.bad}`}>{d.amount > 0 ? "+" : ""}{planner.money(d.amount, d.card?.currency ?? planner.currencyOf(data, d.plan?.accountId ?? null))}</span>
              <Settle api={api} due={d} open={setForm} />
            </div>
          ))}
        </section>
),
    habitos: cfg.habits ? (
<section className={s.card}>
          <h2>Hábitos de hoje <Link to="/habitos">abrir</Link></h2>
          {!habits.length && <div className={s.empty}>Cadastre seus hábitos em Hábitos.</div>}
          <div className={s.tools}>
            {habits.map((h) => {
              const on = data.habitLogs.some((l) => l.habitId === h.id && l.day === today);
              return <HabitCheck key={h.id} name={h.name} on={on} toggle={(photo) => act({ op: "habit", habitId: h.id, day: today, photo })} className={(marked) => `${s.btn} ${marked ? s.on : ""}`}>{(marked) => <>{marked ? "✓ " : "○ "}{h.name}</>}</HabitCheck>;
            })}
          </div>
        </section>
) : null,
  };

  const groups: { wide: boolean; keys: Section[] }[] = [];
  for (const k of cfg.order.filter((k) => !cfg.off.includes(k) && blocks[k])) {
    const wide = k === "juntos" || k === "mes" || k === "planos";
    const last = groups[groups.length - 1];
    if (!wide && last && !last.wide) last.keys.push(k); else groups.push({ wide, keys: [k] });
  }

  return (
    <>
      <title>Nós | NK</title>
      <header className={h.head}>
        <Faces who="ab" size={52} />
        <div>
          <h1 className={s.title}>{hour < 12 ? "Bom dia" : hour < 18 ? "Boa tarde" : "Boa noite"}, {personName(data, me)}</h1>
          <span className={s.eyebrow}>{planner.range("day", today).label}{weekPlans.length > 0 && `. ${done} de ${weekPlans.length} planos da semana cumpridos.`}</span>
        </div>
      </header>
      <Festa data={data} />
      <TodayTasks api={api} />
      {groups.map((g) => g.wide
        ? <React.Fragment key={g.keys[0]}>{blocks[g.keys[0]]}</React.Fragment>
        // poucos quadros esticam na largura toda; muitos se encaixam em colunas
        : <div key={g.keys[0]} className={g.keys.length < 3 ? s.grid : s.flow}>{g.keys.map((k) => <React.Fragment key={k}>{blocks[k]}</React.Fragment>)}</div>)}
      <FormDialog spec={form} close={() => setForm(null)} />
    </>
  );
}
