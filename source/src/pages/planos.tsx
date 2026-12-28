import React, { useState } from "react";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { planner } from "../helpers/planner";
import { usePlanner } from "../helpers/usePlanner";
import { useMe, ownerOf, ownerOptions, personName, type Owner } from "../helpers/people";
import { PlanList, extraFields } from "../components/PlanList";
import { Calendar } from "../components/Calendar";
import { Focus } from "../components/Focus";
import { useSearchParams } from "react-router";
import { FormDialog, type FormSpec } from "../components/FormDialog";
import { Skeleton } from "../components/Skeleton";
import s from "../components/Shell.module.css";
import c from "./planos.module.css";

export default function Plans() {
  const { data: full, error, save } = usePlanner();
  const { me } = useMe();
  const [picked, setWho] = useState<Owner | null>(null);
  const [params] = useSearchParams();
  const [horizon, setHorizon] = useState(params.get("h") ?? (params.get("dia") ? "week" : "focus"));
  const [ref, setRef] = useState(params.get("dia") ?? planner.today());
  const [area, setArea] = useState("");
  const [status, setStatus] = useState("");
  const [form, setForm] = useState<FormSpec>(null);
  if (error) return <div className={s.card}>{error.message}</div>;
  if (!full) return <Skeleton style={{ height: "20rem" }} />;

  const linked = full.plans.find((p) => p.id === params.get("plano"));
  const who: Owner = picked ?? (linked ? ownerOf(linked) : me);
  const data = { ...full, plans: full.plans.filter((p) => ownerOf(p) === who) };
  const tabs: [Owner, string][] = [[me, "Meus"], [me === "a" ? "b" : "a", `De ${personName(full, me === "a" ? "b" : "a")}`], ["ab", "Do casal"]];
  const period = planner.range(horizon === "focus" ? "month" : horizon, ref);
  const inside = data.plans.filter((p) => p.due >= period.start && p.due <= period.end && (!area || p.area === area) && (!status || p.status === status));
  const own = inside.filter((p) => p.horizon === horizon);
  const smaller = inside.filter((p) => p.horizon !== horizon && planner.horizons.findIndex((h) => h.id === p.horizon) < planner.horizons.findIndex((h) => h.id === horizon));
  const all = [...own, ...smaller];
  // no ano, cada meta grande aparece com as metas e passos que fazem parte dela
  const below = (id: string): planner.Plan[] => inside.filter((p) => p.parentId === id).sort((a, b) => a.due.localeCompare(b.due)).flatMap((p) => [p, ...below(p.id)]);
  const groups = horizon === "year" ? own.filter((p) => !own.some((x) => x.id === p.parentId) && below(p.id).length > 0).sort((a, b) => a.title.localeCompare(b.title, "pt-BR")) : [];
  const grouped = new Set(groups.flatMap((p) => [p.id, ...below(p.id).map((x) => x.id)]));
  const done = all.filter((p) => p.status === "done").length;
  const failed = all.filter((p) => p.status === "failed").length;
  const firstYear = Number(planner.today().slice(0, 4));

  const create = (defaults: Record<string, unknown>) => setForm({
    title: "Novo plano ou meta",
    fields: [
      { name: "title", label: "O que você quer alcançar ou fazer" },
      { name: "owner", label: "De quem é", type: "select", options: ownerOptions(full) },
      { name: "horizon", label: "Horizonte", type: "select", options: planner.horizons.map((h) => [h.id, h.label]) },
      { name: "due", label: "Até quando", type: "date" },
      { name: "area", label: "Área da vida", type: "select", options: planner.areas.map((a) => [a, a]) },
      { name: "parentId", label: "Faz parte de uma meta maior?", type: "select", optional: true, options: data.plans.filter((p) => p.status === "open").map((p) => [p.id, p.title]) },
      ...extraFields,
      { name: "notes", label: "Anotações", type: "textarea", optional: true },
    ],
    initial: { owner: who, horizon: horizon === "focus" ? "month" : horizon, due: period.end, area: area || "Pessoal", ...defaults },
    onSubmit: (v) => save("plans", { ...v, goal: v.goal ?? 0, done: v.done ?? 0, repeat: v.repeat ?? "", status: "open", progress: 0 }),
  });

  return (
    <>
      <title>Planos e metas | NK</title>
      <header className={s.head}>
        <div><h1 className={s.title}>Planos e metas</h1><span className={s.eyebrow}>Nada se apaga: você cumpre, remaneja ou marca como não cumprido.</span></div>
        <button className={`${s.btn} ${s.main_btn}`} onClick={() => create({})}><Plus size={16} /> Novo plano</button>
      </header>
      <div className={c.who} role="group" aria-label="De quem são os planos">{tabs.map(([id, label]) => <button key={id} aria-pressed={who === id} className={who === id ? c.on : ""} onClick={() => setWho(id)}>{label}</button>)}</div>
      <div className={s.tools}>
        <button aria-pressed={horizon === "focus"} className={`${s.btn} ${horizon === "focus" ? s.on : ""}`} onClick={() => setHorizon("focus")}>Agora</button>
        {planner.horizons.map((h) => <button key={h.id} aria-pressed={horizon === h.id} className={`${s.btn} ${horizon === h.id ? s.on : ""}`} onClick={() => setHorizon(h.id)}>{h.label}</button>)}
        {horizon !== "focus" && <><select className={s.field} value={area} onChange={(e) => setArea(e.target.value)} aria-label="Filtrar por área"><option value="">Todas as áreas</option>{planner.areas.map((a) => <option key={a}>{a}</option>)}</select>
        <select className={s.field} value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Filtrar por situação"><option value="">Todas as situações</option><option value="open">Em aberto</option><option value="done">✓ Cumpridos</option><option value="failed">✗ Não cumpridos</option></select></>}
      </div>
      {horizon === "focus" ? (
        <Focus data={data} check={(p) => void save("plans", { status: "done" }, p.id).catch(() => {})} addStep={(p) => create({ parentId: p.id, horizon: "month", due: planner.range("month", planner.today()).end, area: p.area })} />
      ) : (<>
      <div className={c.nav}>
        <button className={s.icon} aria-label="Período anterior" onClick={() => setRef(planner.step(ref, horizon, -1))}><ChevronLeft /></button>
        <b>{period.label}</b>
        <button className={s.icon} aria-label="Próximo período" onClick={() => setRef(planner.step(ref, horizon, 1))}><ChevronRight /></button>
        <button className={s.btn} onClick={() => setRef(planner.today())}>Atual</button>
        <span className={s.muted}><span className={s.good}>✓ {done} cumpridos</span> · <span className={s.bad}>✗ {failed} não cumpridos</span> · {all.length - done - failed} em aberto</span>
      </div>
      {horizon === "decade" && (
        <section className={c.timeline} aria-label="Linha dos próximos dez anos">
          {Array.from({ length: 10 }, (_, i) => firstYear + i).map((y) => {
            const list = data.plans.filter((p) => p.due.startsWith(String(y)) && (p.horizon === "year" || p.horizon === "decade"));
            return (
              <div key={y} className={c.year}>
                <b>{y}</b>
                {list.map((p) => <span key={p.id} className={p.status === "done" ? s.good : p.status === "failed" ? s.bad : ""}>{p.status === "done" ? "✓" : p.status === "failed" ? "✗" : "○"} {p.title}</span>)}
                <button className={s.btn} onClick={() => create({ horizon: "year", due: `${y}-12-31` })}><Plus size={13} /> meta</button>
              </div>
            );
          })}
        </section>
      )}
      {horizon === "month" && <Calendar plans={data.plans.filter((p) => !area || p.area === area)} month={period.start} pick={(day) => { setHorizon("day"); setRef(day); }} />}
      {groups.map((p) => (
        <section key={p.id} className={`${s.card} ${c.group}`}>
          <PlanList plans={[p]} />
          <div className={c.inside}><PlanList plans={below(p.id)} compact /></div>
        </section>
      ))}
      <div className={s.grid}>
        {(!groups.length || own.some((p) => !grouped.has(p.id))) && <section className={s.card}><h2>{groups.length ? "Outras metas" : "Metas deste período"}</h2><PlanList plans={own.filter((p) => !grouped.has(p.id))} /></section>}
        {horizon !== "day" && (!groups.length || smaller.some((p) => !grouped.has(p.id))) && <section className={s.card}><h2>Passos menores dentro dele</h2><PlanList plans={smaller.filter((p) => !grouped.has(p.id))} empty="Sem passos menores neste período." /></section>}
      </div>
      </>)}
      <FormDialog spec={form} close={() => setForm(null)} />
    </>
  );
}
