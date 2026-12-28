import React, { useState } from "react";
import { planner } from "../helpers/planner";
import { usePlanner } from "../helpers/usePlanner";
import { useMe, ownerOf } from "../helpers/people";
import { Skeleton } from "../components/Skeleton";
import s from "../components/Shell.module.css";
import h from "./habitos.module.css";

const questions = [["good", "O que deu certo?"], ["improve", "O que não deu e por quê?"], ["next", "Foco do próximo período"]] as const;

export default function Habits() {
  const { data, error, act, save } = usePlanner();
  const { me } = useMe();
  const [name, setName] = useState("");
  const [horizon, setHorizon] = useState("week");
  if (error) return <div className={s.card}>{error.message}</div>;
  if (!data) return <Skeleton style={{ height: "20rem" }} />;
  const today = planner.today();
  const days = Array.from({ length: 14 }, (_, i) => planner.addDays(today, i - 13));
  const period = planner.range(horizon, today).start;
  // cada um tem a sua revisão; a primeira pessoa continua com a chave antiga
  const key = me === "a" ? period : `${period}|${me}`;
  const saved = data.reviews.find((r) => r.horizon === horizon && r.period === key);
  const streak = (id: string) => {
    const set = new Set(data.habitLogs.filter((l) => l.habitId === id).map((l) => l.day));
    let d = set.has(today) ? today : planner.addDays(today, -1);
    let n = 0;
    while (set.has(d)) { n++; d = planner.addDays(d, -1); }
    return n;
  };
  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const wheel = Object.fromEntries(planner.areas.map((a) => [a, Number(f.get(a))]));
    void act({ op: "review", horizon, period: key, good: String(f.get("good")), improve: String(f.get("improve")), next: String(f.get("next")), wheel }).catch(() => {});
  };
  return (
    <>
      <title>Hábitos e revisão | NK</title>
      <header className={s.head}><h1 className={s.title}>Hábitos e revisão</h1></header>
      <section className={s.card}>
        <h2>Últimos 14 dias</h2>
        <div className={h.scroll}>
          {data.habits.filter((x) => !x.archived && ownerOf(x) === me).map((x) => (
            <div key={x.id} className={h.line}>
              <div className={h.name}>{x.name}<div className={s.muted}>sequência: {streak(x.id)}</div></div>
              {days.map((d) => {
                const on = data.habitLogs.some((l) => l.habitId === x.id && l.day === d);
                return <button key={d} className={`${h.cell} ${on ? h.on : ""}`} aria-pressed={on} aria-label={`${x.name} em ${planner.br(d)}`} title={planner.br(d)} onClick={() => void act({ op: "habit", habitId: x.id, day: d }).catch(() => {})}>{on ? "✓" : d.slice(8)}</button>;
              })}
              <button className={s.btn} onClick={() => void save("habits", { archived: true }, x.id).catch(() => {})}>Arquivar</button>
            </div>
          ))}
        </div>
        <form className={s.tools} onSubmit={(e) => { e.preventDefault(); if (name.trim()) void save("habits", { name: name.trim(), archived: false, owner: me }).then(() => setName("")).catch(() => {}); }}>
          <input className={`${s.field} ${s.grow}`} value={name} onChange={(e) => setName(e.target.value)} placeholder="Novo hábito (ex.: ler 20 minutos)" aria-label="Novo hábito" />
          <button className={s.btn}>Adicionar</button>
        </form>
      </section>
      <section className={s.card} style={{ marginTop: "var(--spacing-4)" }}>
        <h2>Revisão
          <select className={s.field} value={horizon} onChange={(e) => setHorizon(e.target.value)} aria-label="Tipo de revisão"><option value="week">Da semana</option><option value="month">Do mês</option><option value="year">Do ano</option></select>
        </h2>
        <form key={`${horizon}-${period}-${saved ? 1 : 0}`} onSubmit={submit}>
          <div className={s.grid}>
            <div className={h.col}>
              {questions.map(([k, label]) => <label key={k} className={h.col}><span className={s.muted}>{label}</span><textarea name={k} className={s.field} rows={3} defaultValue={saved?.[k]} /></label>)}
            </div>
            <div className={h.col}>
              <span className={s.muted}>Roda da vida: nota de 0 a 10 para cada área</span>
              {planner.areas.map((a) => (
                <label key={a} className={h.wheel}><span>{a}</span><input type="range" name={a} min={0} max={10} defaultValue={saved?.wheel[a] ?? 5} onInput={(e) => { e.currentTarget.nextElementSibling!.textContent = e.currentTarget.value; }} /><b className={s.mono}>{saved?.wheel[a] ?? 5}</b></label>
              ))}
            </div>
          </div>
          <button className={`${s.btn} ${s.main_btn}`}>Salvar revisão</button>
        </form>
      </section>
    </>
  );
}
