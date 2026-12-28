/* O contador do namoro, a festa nos dias especiais e o que vem pela frente. */
import React from "react";
import { Link } from "react-router";
import { planner } from "../helpers/planner";
import { personName } from "../helpers/people";
import { marks, couple, together, span, between, kinds, plural } from "../helpers/dates";
import s from "./Shell.module.css";
import j from "./Juntos.module.css";

export const inDays = (n: number) => (n === 0 ? "hoje" : n === 1 ? "amanhã" : `em ${n} dias`);

/** só aparece em aniversário (de alguém ou de namoro) e no mesversário */
export const Festa = ({ data }: { data: planner.Data }) => {
  const today = planner.today();
  const list = marks(data, today, today).filter((m) => m.kind === "niver" || m.kind === "namoro" || m.kind === "mes");
  const main = list.find((m) => m.kind === "namoro") ?? list.find((m) => m.kind === "niver") ?? list[0];
  if (!main) return null;
  const big = main.kind !== "mes";
  const title = main.kind === "niver" ? `Feliz aniversário, ${personName(data, main.owner)}!` : main.kind === "namoro" ? "Feliz aniversário de namoro!" : "Feliz mesversário!";
  return (
    <section className={`${j.party} ${main.kind === "niver" ? j.cake : j.love}`}>
      {big && <div className={j.confetti} aria-hidden="true">{Array.from({ length: 24 }, (_, i) => <i key={i} style={{ left: `${(i * 37) % 100}%`, animationDelay: `${(i % 8) * 0.35}s`, animationDuration: `${2.6 + (i % 5) * 0.4}s` }}>{main.kind === "niver" ? ["🎉", "🎈", "✨", "🎂"][i % 4] : ["❤", "💚", "💜", "✨"][i % 4]}</i>)}</div>}
      <span className={j.emoji} aria-hidden="true">{main.kind === "niver" ? "🎂" : "💞"}</span>
      <div><b>{title}</b><p>{main.sub}{main.kind === "namoro" ? ". Hoje é dia de vocês." : ""}</p></div>
    </section>
  );
};

/** o contador */
export const Contador = ({ data }: { data: planner.Data }) => {
  const love = couple(data);
  if (!love) return null;
  const t = together(love.date, planner.today());
  return (
    <div className={j.count}>
      <span>Juntos há</span>
      <b>{span(t)}</b>
      <small>{plural(t.total, "dia", "dias")} desde {planner.br(love.date)}</small>
    </div>
  );
};

export default function Juntos({ data }: { data: planner.Data }) {
  const today = planner.today();
  const next = marks(data, planner.addDays(today, 1), planner.addDays(today, 370));
  const pick = ["namoro", "niver", "mes", "compromisso", "data"];
  // uma de cada aniversário e só o próximo mesversário
  const seen = new Set<string>();
  const soon = next.filter((m) => { if (!pick.includes(m.kind)) return false; const key = m.kind === "mes" ? "mes" : `${m.id}`; if (seen.has(key)) return false; seen.add(key); return true; }).slice(0, 4);
  return (
    <section className={`${s.card} ${j.together}`}>
      <h2>Nós dois <Link to="/calendario">calendário</Link></h2>
      <div className={j.body}>
      <Contador data={data} />
      <div>
      {soon.map((m) => (
        <div key={`${m.kind}${m.id}${m.day}`} className={s.row}>
          <span className={j.symbol} aria-hidden="true">{kinds[m.kind][1]}</span>
          <div className={s.grow}>{m.kind === "niver" || m.kind === "namoro" || m.kind === "mes" ? `${m.kind === "niver" ? m.title : kinds[m.kind][0]}` : m.title}<div className={s.muted}>{planner.br(m.day).slice(0, 5)}{m.sub && `, ${m.sub}`}</div></div>
          <b className={j.when}>{inDays(between(today, m.day))}</b>
        </div>
      ))}
      </div>
      </div>
    </section>
  );
}
