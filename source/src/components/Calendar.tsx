import React from "react";
import { planner } from "../helpers/planner";
import s from "./Calendar.module.css";

export const Calendar = ({ plans, month, pick }: { plans: planner.Plan[]; month: string; pick: (day: string) => void }) => {
  const first = planner.range("week", month).start;
  const end = planner.range("month", month).end;
  const days: string[] = [];
  for (let d = first; d <= end || days.length % 7; d = planner.addDays(d, 1)) days.push(d);
  return (
    <section className={s.cal} aria-label="Calendário do mês">
      {["seg", "ter", "qua", "qui", "sex", "sáb", "dom"].map((d) => <span key={d} className={s.head}>{d}</span>)}
      {days.map((day) => {
        const list = plans.filter((p) => p.due === day);
        const count = (st: string) => list.filter((p) => p.status === st).length;
        return (
          <button key={day} className={`${s.day} ${day.slice(0, 7) !== month.slice(0, 7) ? s.out : ""} ${day === planner.today() ? s.today : ""}`} onClick={() => pick(day)} aria-label={`${planner.br(day)}: ${count("open")} em aberto, ${count("done")} cumpridos, ${count("failed")} não cumpridos`}>
            <b>{Number(day.slice(8))}</b>
            {list.slice(0, 3).map((p) => <span key={p.id} className={p.status === "done" ? s.done : p.status === "failed" ? s.failed : ""}>{p.status === "done" ? "✓ " : p.status === "failed" ? "✗ " : ""}{p.title}</span>)}
            {list.length > 3 && <small>mais {list.length - 3}</small>}
            {list.length > 0 && <i>{list.length}</i>}
          </button>
        );
      })}
    </section>
  );
};
