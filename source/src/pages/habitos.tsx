import React, { useState } from "react";
import { planner } from "../helpers/planner";
import { usePlanner } from "../helpers/usePlanner";
import { useMe, ownerOf } from "../helpers/people";
import { HabitCheck } from "../components/HabitCheck";
import { ProofThumb } from "../components/Proof";
import { Skeleton } from "../components/Skeleton";
import s from "../components/Shell.module.css";
import h from "./habitos.module.css";

const ideas = ["Beber água", "Academia", "Ler 20 minutos", "Estudar", "Dormir antes das 23h", "Guitarra"];
const questions = [["good", "O que deu certo?"], ["improve", "O que não deu e por quê?"], ["next", "No que focar agora?"]] as const;

export default function Habits() {
  const { data, error, act, save } = usePlanner();
  const { me } = useMe();
  const [name, setName] = useState("");
  const [horizon, setHorizon] = useState("week");
  const [grade, setGrade] = useState(false);
  if (error) return <div className={s.card}>{error.message}</div>;
  if (!data) return <Skeleton style={{ height: "20rem" }} />;
  const today = planner.today();
  const days = Array.from({ length: 7 }, (_, i) => planner.addDays(today, i - 6));
  const period = planner.range(horizon, today).start;
  // cada um tem o seu balanço; a primeira pessoa continua com a chave antiga
  const key = me === "a" ? period : `${period}|${me}`;
  const saved = data.reviews.find((r) => r.horizon === horizon && r.period === key);
  const graded = grade || Object.keys(saved?.wheel ?? {}).length > 0;
  const mine = data.habits.filter((x) => !x.archived && ownerOf(x) === me);
  const marked = (id: string, day: string) => data.habitLogs.some((l) => l.habitId === id && l.day === day);
  const streak = (id: string) => {
    let d = marked(id, today) ? today : planner.addDays(today, -1);
    let n = 0;
    while (marked(id, d)) { n++; d = planner.addDays(d, -1); }
    return n;
  };
  const toggle = (id: string, day: string) => (photo?: planner.Attachment) => act({ op: "habit", habitId: id, day, photo });
  const shots = (id: string) => data.habitLogs.filter((l) => l.habitId === id && l.photo && days.includes(l.day)).sort((a, b) => b.day.localeCompare(a.day));
  const add = (text: string) => { if (text.trim()) void save("habits", { name: text.trim(), archived: false, owner: me }).then(() => setName("")).catch(() => {}); };
  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const wheel = graded ? Object.fromEntries(planner.areas.map((a) => [a, Number(f.get(a))])) : {};
    void act({ op: "review", horizon, period: key, good: String(f.get("good")), improve: String(f.get("improve")), next: String(f.get("next")), wheel }).catch(() => {});
  };
  return (
    <>
      <title>Hábitos | NK</title>
      <header className={s.head}><div><h1 className={s.title}>Hábitos</h1><span className={s.eyebrow}>Coisas que tu quer repetir sempre. Toca quando fizer.</span></div></header>
      <section className={s.card}>
        <h2>Hoje {mine.length > 0 && <span>{mine.filter((x) => marked(x.id, today)).length} de {mine.length} feitos</span>}</h2>
        {mine.map((x) => (
          <div key={x.id} className={h.habit}>
            <HabitCheck name={x.name} on={marked(x.id, today)} toggle={toggle(x.id, today)} className={(on, popping) => `${h.check} ${on ? h.on : ""} ${popping ? h.pop : ""}`}>{(on) => <>{on ? "✓" : ""}<span className={h.sr}>Fiz hoje: {x.name}</span></>}</HabitCheck>
            <div className={h.text}><b>{x.name}</b><small>{streak(x.id) === 1 ? "1 dia seguido" : `${streak(x.id)} dias seguidos`}</small></div>
            <div className={h.week}>{days.map((d) => <HabitCheck key={d} name={`${x.name} em ${planner.br(d)}`} label={`${x.name} em ${planner.br(d)}`} on={marked(x.id, d)} toggle={toggle(x.id, d)} className={(on, popping) => `${h.cell} ${on ? h.on : ""} ${popping ? h.pop : ""}`}>{() => <><small>{"DSTQQSS"[new Date(`${d}T12:00:00`).getDay()]}</small>{d.slice(8)}</>}</HabitCheck>)}</div>
            <button className={s.icon} aria-label={`Remover ${x.name}`} title="Remover" onClick={() => void save("habits", { archived: true }, x.id).catch(() => {})}>✕</button>
            {shots(x.id).length > 0 && <div className={h.shots}>{shots(x.id).map((l) => <ProofThumb key={l.day} photo={l.photo!} label={`${x.name} em ${planner.br(l.day)}`} />)}</div>}
          </div>
        ))}
        {!mine.length && <div className={s.empty}>Nenhum hábito ainda. Toca numa ideia ou escreve o teu.</div>}
        <form className={s.tools} style={{ marginTop: "var(--spacing-3)" }} onSubmit={(e) => { e.preventDefault(); add(name); }}>
          <input className={`${s.field} ${s.grow}`} value={name} onChange={(e) => setName(e.target.value)} placeholder="Novo hábito" aria-label="Novo hábito" />
          <button className={s.btn}>Adicionar</button>
        </form>
        <div className={s.tools} style={{ marginTop: "var(--spacing-2)" }}>{ideas.filter((i) => !mine.some((x) => x.name === i)).map((i) => <button key={i} type="button" className={s.btn} onClick={() => add(i)}>+ {i}</button>)}</div>
      </section>
      <details className={`${s.card} ${h.review}`}>
        <summary>Balanço (opcional)<span className={s.muted}>Umas linhas sobre como foi a semana, o mês ou o ano, para reler depois.</span></summary>
        <div className={s.tools}>{([["week", "Da semana"], ["month", "Do mês"], ["year", "Do ano"]] as const).map(([v, label]) => <button key={v} type="button" aria-pressed={horizon === v} className={`${s.btn} ${horizon === v ? s.on : ""}`} onClick={() => setHorizon(v)}>{label}</button>)}</div>
        <form key={`${horizon}-${period}-${saved ? 1 : 0}`} onSubmit={submit} className={h.col}>
          {questions.map(([k, label]) => <label key={k} className={h.col}><span className={s.muted}>{label}</span><textarea name={k} className={s.field} rows={2} defaultValue={saved?.[k]} /></label>)}
          {!graded ? <button type="button" className={s.btn} style={{ alignSelf: "start" }} onClick={() => setGrade(true)}>Dar nota para cada área da vida</button> : <>
            <span className={s.muted}>De 0 a 10, quão satisfeito tu está com cada área agora?</span>
            {planner.areas.map((a) => <label key={a} className={h.wheel}><span>{a}</span><input type="range" name={a} min={0} max={10} defaultValue={saved?.wheel[a] ?? 5} onInput={(e) => { e.currentTarget.nextElementSibling!.textContent = e.currentTarget.value; }} /><b className={s.mono}>{saved?.wheel[a] ?? 5}</b></label>)}
          </>}
          <button className={`${s.btn} ${s.main_btn}`} style={{ alignSelf: "start" }}>Salvar balanço</button>
        </form>
      </details>
    </>
  );
}
