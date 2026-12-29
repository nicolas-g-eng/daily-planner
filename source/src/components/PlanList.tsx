import { Pic } from "./Photo";
import React, { useState } from "react";
import { Check, X, CalendarClock, Trash2, Pencil, History, GitBranchPlus, Circle, RotateCcw } from "lucide-react";
import { planner } from "../helpers/planner";
import { usePlanner } from "../helpers/usePlanner";
import { ownerOf, ownerOptions } from "../helpers/people";
import { FormDialog, type FormSpec, type Field } from "./FormDialog";
import s from "./Shell.module.css";
import p from "./PlanList.module.css";

export const extraFields: Field[] = [
  { name: "priority", label: "Prioridade", type: "select", options: [["normal", "Normal"], ["high", "Alta"], ["low", "Baixa"]] },
  { name: "time", label: "Horário, se tiver (ex.: 14:30)", optional: true },
  { name: "repeat", label: "Repete depois de fechado", type: "select", optional: true, options: [["day", "Todo dia"], ["week", "Toda semana"], ["fortnight", "A cada 15 dias"], ["month", "Todo mês"], ["year", "Todo ano"]] },
  { name: "goal", label: "Meta em número (ex.: 12 livros)", type: "number", optional: true },
  { name: "done", label: "Quanto já fez", type: "number", optional: true },
  { name: "unit", label: "Unidade (livros, km, reais...)", optional: true },
];

export const PlanList = ({ plans, empty, compact }: { plans: planner.Plan[]; empty?: string; compact?: boolean }) => {
  const { data, save } = usePlanner();
  const [form, setForm] = useState<FormSpec>(null);
  const [log, setLog] = useState<string | null>(null);
  const today = planner.today();
  const set = (plan: planner.Plan, values: Record<string, unknown>) => void save("plans", values, plan.id).catch(() => {});
  const areaField = { name: "area", label: "Área da vida", type: "select" as const, options: planner.areas.map((a) => [a, a] as [string, string]) };
  const horizonField = { name: "horizon", label: "Horizonte", type: "select" as const, options: planner.horizons.map((h) => [h.id, h.label] as [string, string]) };

  if (!plans.length) return <div className={s.empty}>{empty ?? "Nada planejado aqui ainda."}</div>;
  return (
    <div>
      {plans.map((plan) => {
        const late = plan.status === "open" && plan.due < today;
        const children = data?.plans.filter((c) => c.parentId === plan.id) ?? [];
        const closed = children.filter((c) => c.status === "done").length;
        const parent = data?.plans.find((x) => x.id === plan.parentId);
        const state = plan.status === "done" ? "Cumprido" : plan.status === "failed" ? "Não cumprido" : late ? "Atrasado" : "Em aberto";
        return (
          <div key={plan.id} style={{ cursor: "pointer" }} onClick={(e) => { if (!(e.target as HTMLElement).closest("button, a, ul")) setForm({ title: "Editar plano", fields: [{ name: "title", label: "Título" }, { name: "due", label: "Até quando", type: "date" }, { name: "status", label: "Situação", type: "select", options: [["open", "Em aberto"], ["done", "Cumprido"], ["failed", "Não cumprido"]] }, { name: "owner", label: "De quem é", type: "select", options: data ? ownerOptions(data) : [] }, areaField, ...extraFields, { name: "notes", label: "Anotações", type: "textarea", optional: true }, { name: "image", label: "Foto", type: "image", optional: true }], initial: { ...plan, owner: ownerOf(plan) }, onSubmit: (v) => save("plans", { ...v, goal: v.goal ?? 0, done: v.done ?? 0, repeat: v.repeat ?? "" }, plan.id) }); }} className={`${p.item} ${compact ? p.compact : ""} ${plan.status === "done" ? p.done : plan.status === "failed" ? p.failed : late ? p.late : ""}`}>
            <span className={p.mark} aria-hidden="true">{plan.status === "done" ? <Check size={16} /> : plan.status === "failed" ? <X size={16} /> : <Circle size={14} />}</span>
            <div className={s.grow}>
              <Pic src={plan.image} />
              <b>{plan.title}</b>
              <div className={s.muted}>
                <span className={p.state}>{state}</span>{compact ? "" : ` · ${plan.area}`} · {planner.br(plan.due)}
                {plan.time && ` às ${plan.time}`}
                {!compact && plan.priority === "high" && " · ▲ prioridade alta"}
                {plan.repeat && " · repete"}
                {plan.goal > 0 && ` · ${plan.done} de ${plan.goal} ${plan.unit}`}
                {!compact && plan.reschedules > 0 && ` · remanejado ${plan.reschedules}x`}
                {children.length > 0 && ` · ${closed}/${children.length} passos`}
                {!compact && parent && ` · parte de "${parent.title}"`}
              </div>
              {!compact && plan.notes && <div className={s.muted}>{plan.notes}</div>}
              {!compact && plan.goal > 0 && <div className={s.bar}><i style={{ width: `${Math.min(100, (plan.done / plan.goal) * 100)}%` }} /></div>}
              {!compact && children.length > 0 && <div className={s.bar}><i style={{ width: `${(closed / children.length) * 100}%` }} /></div>}
              {log === plan.id && (
                <ul className={p.log}>
                  {data?.planLog.filter((l) => l.planId === plan.id).map((l, i) => <li key={i}>{new Date(l.at).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })} · {l.event.replace(/\d{4}-\d{2}-\d{2}/g, (d) => planner.br(d))}</li>)}
                </ul>
              )}
            </div>
            <div className={p.actions}>
              {plan.status === "open" ? (
                <>
                  <button className={`${s.icon} ${s.good}`} title="Cumprido" aria-label="Marcar como cumprido" onClick={() => set(plan, { status: "done" })}><Check size={17} /></button>
                  {!compact && <button className={`${s.icon} ${s.bad}`} title="Não cumprido" aria-label="Marcar como não cumprido" onClick={() => set(plan, { status: "failed" })}><X size={17} /></button>}
                </>
              ) : (
                <button className={s.icon} title="Reabrir" aria-label="Reabrir" onClick={() => set(plan, { status: "open" })}><RotateCcw size={15} /></button>
              )}
              {!compact && <button className={s.icon} title="Remanejar" aria-label="Remanejar" onClick={() => setForm({ title: "Remanejar", fields: [{ name: "due", label: "Nova data", type: "date" }, horizonField], initial: { due: plan.due, horizon: plan.horizon }, onSubmit: (v) => save("plans", { ...v, status: "open" }, plan.id) })}><CalendarClock size={15} /></button>}
              {!compact && <button className={s.icon} title="Desdobrar em passo" aria-label="Desdobrar em um passo menor" onClick={() => setForm({ title: `Passo de "${plan.title}"`, fields: [{ name: "title", label: "O que fazer" }, horizonField, { name: "due", label: "Até quando", type: "date" }], initial: { horizon: plan.horizon === "decade" ? "year" : plan.horizon === "year" ? "month" : plan.horizon === "month" ? "week" : "day", due: today }, onSubmit: (v) => save("plans", { ...v, owner: ownerOf(plan), parentId: plan.id, area: plan.area, status: "open", progress: 0, notes: "" }) })}><GitBranchPlus size={15} /></button>}
              {!compact && <button className={s.icon} title="Editar" aria-label="Editar" onClick={() => setForm({ title: "Editar plano", fields: [{ name: "title", label: "Título" }, { name: "due", label: "Até quando", type: "date" }, { name: "status", label: "Situação", type: "select", options: [["open", "Em aberto"], ["done", "Cumprido"], ["failed", "Não cumprido"]] }, { name: "owner", label: "De quem é", type: "select", options: data ? ownerOptions(data) : [] }, areaField, ...extraFields, { name: "notes", label: "Anotações", type: "textarea", optional: true }, { name: "image", label: "Foto", type: "image", optional: true }], initial: { ...plan, owner: ownerOf(plan) }, onSubmit: (v) => save("plans", { ...v, goal: v.goal ?? 0, done: v.done ?? 0, repeat: v.repeat ?? "" }, plan.id) })}><Pencil size={14} /></button>}
              {!compact && <button className={`${s.icon} ${s.bad}`} title="Excluir" aria-label="Excluir" onClick={() => void save("plans", { archived: true }, plan.id).catch(() => {})}><Trash2 size={15} /></button>}
              {!compact && <button className={s.icon} title="Histórico" aria-label="Ver histórico" aria-expanded={log === plan.id} onClick={() => setLog(log === plan.id ? null : plan.id)}><History size={15} /></button>}
            </div>
          </div>
        );
      })}
      <FormDialog spec={form} close={() => setForm(null)} />
    </div>
  );
};
