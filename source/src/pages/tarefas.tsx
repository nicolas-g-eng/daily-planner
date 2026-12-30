/* Tarefas dos dois: o que falta, o que venceu, o que já foi feito e quem fez. */
import React, { useRef, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { planner } from "../helpers/planner";
import { usePlanner } from "../helpers/usePlanner";
import { celebrate, calm } from "../helpers/celebrate";
import { useMe, personName, type Owner, type Person } from "../helpers/people";
import { read, days, areas, repeats, type Row, type State } from "../helpers/tasks";
import { taskForm } from "../lib/taskForm";
import { FormDialog, type FormSpec } from "../components/FormDialog";
import { PeriodPick, span, back, type Span } from "../components/Period";
import { Bars, Meter } from "../components/Charts";
import { Pic } from "../components/Photo";
import { Faces } from "../components/Couple";
import { useProof, ProofThumb } from "../components/Proof";
import { Skeleton } from "../components/Skeleton";
import { type Api, run } from "../lib/forms";
import s from "../components/Shell.module.css";
import c from "../finance/finance.module.css";
import t from "./tarefas.module.css";

const br = (iso: string) => `${iso.slice(8)}/${iso.slice(5, 7)}`;
const groups: [State, string][] = [["late", "Atrasadas"], ["today", "Para hoje"], ["week", "Próximos 7 dias"], ["later", "Mais para frente"], ["nodate", "Sem prazo"]];

function Item({ row, api, edit }: { row: Row; api: Api; edit: (r: Row) => void }) {
  const today = planner.today();
  const { task, due, log } = row;
  const name = (p: Owner) => personName(api.data, p);
  const late = !log && !!due && due < today;
  const when = log ? `Feita por ${name(log.by)} em ${br(log.at)}${due && log.at > due ? `, ${days(due, log.at)} d atrasada` : ""}`
    : !due ? "Sem prazo" : late ? `Atrasada ${days(due, today)} ${days(due, today) === 1 ? "dia" : "dias"} (${br(due)})` : due === today ? "Vence hoje" : `Até ${br(due)}`;
  const rep = repeats.find((r) => r[0] === task.repeat && r[0])?.[1];
  // a linha fica no lugar enquanto a comemoração toca, só depois vai para "Feitas"
  const [finishing, setFinishing] = useState(false);
  const busy = useRef(false);
  const mark = useRef<HTMLButtonElement>(null);
  const commit = (photo?: planner.Attachment) => run(api.act({ op: "task", taskId: task.id, due, photo }));
  // foto enviada: comemora com a linha parada e só então grava
  const proof = useProof(task.title, (photo) => {
    if (calm()) return void commit(photo);
    busy.current = true;
    setFinishing(true);
    if (mark.current) celebrate(mark.current);
    setTimeout(async () => { await commit(photo); busy.current = false; setFinishing(false); }, 950);
  });
  const toggle = () => { if (!busy.current) log ? void commit() : proof.open(); };
  const checked = !!log || finishing;
  return (
    <div className={`${t.row} ${log ? t.done : ""} ${finishing ? t.finishing : ""}`}>
      <button ref={mark} type="button" className={`${t.check} ${checked ? t.checked : ""}`} aria-pressed={checked} aria-label={`${log ? "Desmarcar" : "Marcar como feita"}: ${task.title}`} onClick={toggle}>{checked && <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path pathLength={1} d="M4 12.5 9.5 18 20 6.5" /></svg>}</button>
      <button type="button" className={t.text} onClick={() => edit(row)}>
        <b><span>{task.priority === "high" && !log ? "Urgente: " : ""}{task.title}</span></b>
        <small className={late ? t.late : ""}>{when}</small>
        <small>{[`De ${name(row.owner)}`, task.area, rep].filter(Boolean).join(", ")}</small>
      </button>
      {task.image && <Pic src={task.image} />}
      {log?.photo && <ProofThumb photo={log.photo} label={task.title} />}
      {proof.element}
      <Faces who={log ? log.by : row.owner} />
    </div>
  );
}

/** resumo na tela inicial */
export function TodayTasks({ api }: { api: Api }) {
  const [form, setForm] = useState<FormSpec>(null);
  const { open } = read(api.data.tasks, api.data.taskLogs);
  const now = open.filter((r) => r.state === "late" || r.state === "today");
  return (
    <section className={s.card} style={{ marginBottom: "var(--spacing-4)" }}>
      <h2>Tarefas de hoje <Link to="/tarefas">ver todas</Link></h2>
      {!now.length && <div className={s.empty}>{open.length ? "Nada vencendo hoje." : "Nenhuma tarefa ainda."}</div>}
      {now.slice(0, 5).map((r) => <Item key={r.task.id + r.due} row={r} api={api} edit={(x) => setForm(taskForm(api, x.task))} />)}
      <button className={`${s.btn} ${s.main_btn}`} onClick={() => setForm(taskForm(api))}>Nova tarefa</button>
      <FormDialog spec={form} close={() => setForm(null)} />
    </section>
  );
}

export default function Tasks() {
  const { data, error, act, save } = usePlanner();
  const { me } = useMe();
  const [params, setParams] = useSearchParams();
  const tab = params.get("aba") ?? "fazer";
  const [who, setWho] = useState<"all" | Owner>("all");
  const [only, setOnly] = useState<State | "">("");
  const [period, setPeriod] = useState<Span>(() => span("month"));
  const [form, setForm] = useState<FormSpec>(null);
  if (error) return <div className={s.card}>{error.message}</div>;
  if (!data) return <Skeleton style={{ height: "20rem" }} />;
  const api: Api = { data, act, save };
  const today = planner.today();
  const all = read(data.tasks, data.taskLogs, today);
  const name = (p: Owner) => personName(data, p);
  const people: Person[] = ["a", "b"];
  // "de quem": as do casal valem para os dois
  const mine = (r: Row) => who === "all" || r.owner === who || (who !== "ab" && r.owner === "ab");
  const open = all.open.filter(mine);
  const edit = (r: Row) => setForm(taskForm(api, r.task));
  const count = (st: State) => open.filter((r) => r.state === st).length;
  const inPeriod = (d: string) => d >= period.from && d <= period.to;
  const done = all.finished.filter((r) => inPeriod(r.log!.at));
  const missed = all.missed.filter((r) => inPeriod(r.due));
  const dated = done.filter((r) => r.due);
  const onTime = dated.filter((r) => r.log!.at <= r.due).length;
  const perPerson = people.map((p) => {
    const theirs = (r: Row) => r.owner === p || r.owner === "ab";
    const by = done.filter((r) => r.log!.by === p);
    return { p, pending: all.open.filter(theirs).length, late: all.open.filter((r) => theirs(r) && r.state === "late").length, did: by.length, helped: by.filter((r) => r.owner !== p && r.owner !== "ab").length, got: done.filter((r) => r.owner === p && r.log!.by !== p).length, missed: missed.filter(theirs).length };
  });
  // últimas 8 semanas
  const monday = planner.range("week", today).start;
  const weeks = Array.from({ length: 8 }, (_, i) => planner.addDays(monday, -7 * (7 - i)));
  const byArea = areas.map((a) => ({ a, open: open.filter((r) => r.task.area === a).length, late: open.filter((r) => r.task.area === a && r.state === "late").length, done: done.filter((r) => mine(r) && r.task.area === a).length })).filter((x) => x.open || x.done);
  const tile = (label: string, n: number, st: State | "", bad = false) => (
    <button type="button" aria-pressed={only === st && !!st} className={only === st && st ? c.chipOn : ""} onClick={() => { setOnly(only === st ? "" : st); setParams({}); }}><b className={bad && n ? s.bad : ""}>{n}</b><span>{label}</span></button>
  );
  const row = (label: string, values: (string | number)[]) => <tr><td>{label}</td>{values.map((v, i) => <td key={i}>{v}</td>)}</tr>;
  return (
    <>
      <header className={s.head}>
        <h1>Tarefas</h1>
        <button className={`${s.btn} ${s.main_btn}`} onClick={() => setForm(taskForm(api, undefined, { owner: me }))}>Nova tarefa</button>
      </header>
      <div className={t.tiles}>
        {tile("Atrasadas", count("late"), "late", true)}
        {tile("Para hoje", count("today"), "today")}
        {tile("Em 7 dias", count("week"), "week")}
        {tile("Mais para frente", count("later"), "later")}
        {tile("Sem prazo", count("nodate"), "nodate")}
        {tile("Faltam ao todo", open.length, "")}
      </div>
      <nav className={c.tabs} aria-label="Seções das tarefas">
        {[["fazer", "A fazer"], ["feitas", "Feitas"], ["numeros", "Indicadores"]].map(([id, label]) => <Link key={id} to={id === "fazer" ? "/tarefas" : `/tarefas?aba=${id}`} replace aria-current={tab === id ? "page" : undefined}>{label}</Link>)}
      </nav>
      {tab !== "numeros" && <div role="group" aria-label="De quem" style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: "var(--spacing-3)" }}>
        {(["all", "a", "b", "ab"] as const).map((o) => <button key={o} aria-pressed={who === o} className={`${c.chip} ${who === o ? c.chipOn : ""}`} onClick={() => setWho(o)}>{o === "all" ? "Todas" : <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}><Faces who={o} size={18} />{name(o)}</span>}</button>)}
      </div>}
      {tab === "fazer" && <>
        {!open.length && <section className={s.card}><div className={s.empty}>Nada para fazer. Anote a primeira em "Nova tarefa".</div></section>}
        {groups.filter(([st]) => !only || only === st).map(([st, label]) => {
          const list = open.filter((r) => r.state === st);
          return list.length ? <section key={st} className={s.card} style={{ marginBottom: "var(--spacing-3)" }}><h2 className={t.group}>{label} ({list.length})</h2>{list.map((r) => <Item key={r.task.id + r.due} row={r} api={api} edit={edit} />)}</section> : null;
        })}
      </>}
      {tab === "feitas" && <>
        <PeriodPick value={period} onChange={setPeriod} options={back} mode="past" />
        <section className={s.card}>
          <h2>{done.filter(mine).length} feitas de {br(period.from)} a {br(period.to)}</h2>
          {!done.filter(mine).length && <div className={s.empty}>Nada marcado nesse período.</div>}
          {done.filter(mine).slice(0, 150).map((r) => <Item key={r.log!.id} row={r} api={api} edit={edit} />)}
        </section>
      </>}
      {tab === "numeros" && <>
        <PeriodPick value={period} onChange={setPeriod} options={back} mode="past" />
        <section className={s.card} style={{ marginBottom: "var(--spacing-3)" }}>
          <h2>Como estamos</h2>
          <p><b>{done.length}</b> feitas, <b className={missed.length ? s.bad : ""}>{missed.length}</b> repetidas que passaram sem fazer, <b>{all.open.length}</b> ainda faltando.</p>
          <p className={s.muted}>No prazo: {dated.length ? `${onTime} de ${dated.length} (${Math.round((100 * onTime) / dated.length)}%)` : "nenhuma feita com prazo nesse período"}</p>
          <Meter value={onTime} max={dated.length || 1} over={false} />
        </section>
        <section className={s.card} style={{ marginBottom: "var(--spacing-3)" }}>
          <h2>Quem fez o quê</h2>
          <table className={t.table}>
            <thead><tr><th></th>{people.map((p) => <th key={p}><span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}><Faces who={p} size={18} />{name(p)}</span></th>)}</tr></thead>
            <tbody>
              {row("Fez no período", perPerson.map((x) => x.did))}
              {row("Dessas, eram do outro", perPerson.map((x) => x.helped))}
              {row("As suas que o outro fez", perPerson.map((x) => x.got))}
              {row("Deixou passar", perPerson.map((x) => x.missed))}
              {row("Faltam agora", perPerson.map((x) => x.pending))}
              {row("Atrasadas agora", perPerson.map((x) => x.late))}
            </tbody>
          </table>
        </section>
        <section className={s.card} style={{ marginBottom: "var(--spacing-3)" }}>
          <h2>Feitas por semana</h2>
          <Bars count labels={weeks.map(br)} series={people.map((p) => ({ name: name(p), color: p === "a" ? "var(--person-a, var(--chart-color-1))" : "var(--person-b, var(--chart-color-2))", values: weeks.map((w) => all.finished.filter((r) => r.log!.by === p && r.log!.at >= w && r.log!.at <= planner.addDays(w, 6)).length) }))} />
        </section>
        <section className={s.card}>
          <h2>Por área</h2>
          {!byArea.length ? <div className={s.empty}>Sem tarefas ainda.</div> : <table className={t.table}>
            <thead><tr><th></th><th>Faltam</th><th>Atrasadas</th><th>Feitas</th></tr></thead>
            <tbody>{byArea.map((x) => <React.Fragment key={x.a}>{row(x.a, [x.open, x.late, x.done])}</React.Fragment>)}</tbody>
          </table>}
        </section>
      </>}
      <FormDialog spec={form} close={() => setForm(null)} />
    </>
  );
}
