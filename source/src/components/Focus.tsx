/* Primeira tela dos planos: o que importa agora, o próximo passo de cada prioridade e nada além. */
import React, { useState } from "react";
import { Check, ChevronDown, Plus } from "lucide-react";
import { planner } from "../helpers/planner";
import { PlanList } from "./PlanList";
import s from "./Shell.module.css";
import f from "./Focus.module.css";

export const Focus = ({ data, check, addStep }: { data: planner.Data; check: (p: planner.Plan) => void; addStep: (parent: planner.Plan) => void }) => {
  const [open, setOpen] = useState<string | null>(null);
  const today = planner.today();
  const kids = (id: string) => data.plans.filter((p) => p.parentId === id).sort((a, b) => a.due.localeCompare(b.due));
  const tree = (id: string): planner.Plan[] => kids(id).flatMap((p) => [p, ...tree(p.id)]);
  const candidates = data.plans.filter((p) => p.horizon === "year" && p.status === "open" && p.priority !== "low" && p.due >= today && kids(p.id).length > 0);
  const year = candidates.map((p) => p.due.slice(0, 4)).sort()[0];
  const inYear = candidates.filter((p) => p.due.startsWith(year ?? "-"));
  // só as metas de topo: as que estão dentro de outra aparecem junto dela
  const pillars = inYear.filter((p) => !inYear.some((x) => x.id === p.parentId)).sort((a, b) => a.title.localeCompare(b.title, "pt-BR", { numeric: true }));
  const late = data.plans.filter((p) => p.status === "open" && p.due < today).sort((a, b) => a.due.localeCompare(b.due));

  // metas abertas que ainda não têm passos nem fazem parte de outra
  const inside = new Set(pillars.flatMap((p) => [p.id, ...tree(p.id).map((x) => x.id)]));
  const loose = data.plans.filter((p) => p.status === "open" && p.due >= today && !inside.has(p.id) && !data.plans.some((x) => x.id === p.parentId) && (!year || p.due <= `${year}-12-31`)).sort((a, b) => a.due.localeCompare(b.due));

  if (!pillars.length && !late.length && !loose.length) return <div className={s.card}><div className={s.empty}>Nenhuma meta aqui ainda. Toque em Novo plano para criar a primeira.</div></div>;
  return (
    <div className={f.list}>
      {pillars.map((p) => {
        const all = tree(p.id);
        const leaves = all.filter((x) => kids(x.id).every((c) => c.status !== "open"));
        const next = leaves.filter((x) => x.status === "open" && x.due >= today).sort((a, b) => a.due.localeCompare(b.due))[0];
        const done = all.filter((x) => x.status === "done").length;
        // valor em dinheiro só quando a meta é toda de juntar dinheiro
        const direct = kids(p.id);
        const money = direct.every((x) => x.unit === "reais" && x.goal > 0) ? direct : [];
        const goal = money.reduce((t, x) => t + x.goal, 0);
        const saved = money.reduce((t, x) => t + x.done, 0);
        const pct = goal ? (saved / goal) * 100 : all.length ? (done / all.length) * 100 : 0;
        return (
          <section key={p.id} className={`${s.card} ${f.card}`}>
            <h2>{p.title}</h2>
            <div className={s.bar}><i style={{ width: `${Math.min(100, pct)}%` }} /></div>
            <div className={s.muted}>{goal ? `${planner.money(saved)} de ${planner.money(goal)}` : `${done} de ${all.length} passos feitos`}</div>
            {next && (
              <div className={f.next}>
                <div><span>Próximo passo, até {planner.br(next.due)}</span><b>{next.title}</b></div>
                <button type="button" aria-label={`Marcar como cumprido: ${next.title}`} onClick={() => check(next)}><Check size={18} /></button>
              </div>
            )}
            <div className={f.foot}>
              <button type="button" aria-expanded={open === p.id} onClick={() => setOpen(open === p.id ? null : p.id)}><ChevronDown size={16} className={open === p.id ? f.up : ""} />{open === p.id ? "Fechar" : "Ver tudo"}</button>
              <button type="button" onClick={() => addStep(p)}><Plus size={16} />Passo</button>
            </div>
            {open === p.id && <PlanList plans={[p, ...all]} compact />}
          </section>
        );
      })}
      {loose.length > 0 && <section className={s.card}><h2>{pillars.length ? "Outras metas" : "Metas"}</h2><PlanList plans={loose} compact /></section>}
      {late.length > 0 && <section className={s.card}><h2>Ficou para trás</h2><p className={s.muted}>Marque o que você fez. Toque no plano para mudar a data.</p><PlanList plans={late} compact /></section>}
    </div>
  );
};
