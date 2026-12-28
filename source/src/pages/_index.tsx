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
import { type Api, plannedForm } from "../lib/forms";
import s from "../components/Shell.module.css";
import c from "../finance/finance.module.css";

export default function Today() {
  const { data, error, act, save } = usePlanner();
  const [form, setForm] = React.useState<FormSpec>(null);
  const { me } = useMe();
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
  const upcoming = planner.dues(mine, planner.addDays(today, 15));
  const habits = data.habits.filter((h) => !h.archived && ownerOf(h) === me);
  const hour = new Date().getHours();

  return (
    <>
      <title>Hoje | NK</title>
      <header className={s.head}>
        <div>
          <h1 className={s.title}>{hour < 12 ? "Bom dia" : hour < 18 ? "Boa tarde" : "Boa noite"}, {personName(data, me)}</h1>
          <span className={s.eyebrow}>{planner.range("day", today).label}{weekPlans.length > 0 && `. ${done} de ${weekPlans.length} planos da semana cumpridos.`}</span>
        </div>
      </header>
      <div className={s.grid}>
        <section className={s.card}>
          <h2>Para resolver hoje <Link to="/planos">ver planos</Link></h2>
          <PlanList plans={[...focus, ...doneToday]} empty="Dia livre. Use o botão + para anotar uma tarefa." />
        </section>
        {mine.accounts.length > 0 && <div><Accounts data={mine} /><Livre data={mine} /></div>}
        <section className={s.card}>
          <h2>Vence em 15 dias <Link to="/financas?aba=pagar">a pagar</Link></h2>
          {!upcoming.length && <div className={s.empty}>Nada vencendo.</div>}
          {upcoming.map((d, i) => (
            <div key={i} className={`${c.item} ${d.plan ? c.tap : ""}`} onClick={(e) => { if (d.plan && !(e.target as HTMLElement).closest("button, a")) setForm(plannedForm(api, d.plan)); }}>
              <Lead data={mine} due={d} />
              <div className={c.body}>{d.name}<div className={s.muted}>{when(d.date)}{d.date < today && <span className={c.late}> · ⚠ atrasada</span>}</div></div>
              <span className={`${c.value} ${d.amount > 0 ? s.good : ""}`}>{d.amount > 0 ? "+" : ""}{planner.money(d.amount, d.card?.currency ?? planner.currencyOf(data, d.plan?.accountId ?? null))}</span>
              <Settle api={api} due={d} open={setForm} />
            </div>
          ))}
        </section>
        <section className={s.card}>
          <h2>Hábitos de hoje <Link to="/habitos">abrir</Link></h2>
          {!habits.length && <div className={s.empty}>Cadastre seus hábitos em Hábitos.</div>}
          <div className={s.tools}>
            {habits.map((h) => {
              const on = data.habitLogs.some((l) => l.habitId === h.id && l.day === today);
              return <button key={h.id} aria-pressed={on} className={`${s.btn} ${on ? s.on : ""}`} onClick={() => void act({ op: "habit", habitId: h.id, day: today }).catch(() => {})}>{on ? "✓ " : "○ "}{h.name}</button>;
            })}
          </div>
        </section>
      </div>
      <FormDialog spec={form} close={() => setForm(null)} />
    </>
  );
}
