import React, { useState } from "react";
import { Link } from "react-router";
import { Plus, ChevronLeft, ChevronRight } from "lucide-react";
import { planner } from "../helpers/planner";
import { usePlanner } from "../helpers/usePlanner";
import { personName, ownerOptions, type Owner } from "../helpers/people";
import { marks, kinds, between, type Kind, type Mark } from "../helpers/dates";
import { Skeleton } from "../components/Skeleton";
import { FormDialog, type FormSpec, type Values } from "../components/FormDialog";
import { Faces, Who3 } from "../components/Couple";
import { Contador, Festa, inDays } from "../components/Juntos";
import s from "../components/Shell.module.css";
import k from "./calendario.module.css";

const link: Partial<Record<Kind, string>> = { plano: "/planos", meta: "/metas", receber: "/financas?aba=pagar", pagar: "/financas?aba=pagar" };
const groups: [string, string, Kind[]][] = [["datas", "Aniversários e datas", ["namoro", "mes", "niver", "data"]], ["compromisso", "Compromissos", ["compromisso"]], ["plano", "Planos", ["plano"]], ["meta", "Metas e compras", ["meta"]], ["dinheiro", "Dinheiro", ["receber", "pagar"]], ["feriado", "Feriados", ["feriado"]]];
const saved = (): string[] => { try { return JSON.parse(localStorage.getItem("nk-cal") || "[]"); } catch { return []; } };

export default function CalendarPage() {
  const { data, error, save } = usePlanner();
  const today = planner.today();
  const [month, setMonth] = useState(today.slice(0, 7) + "-01");
  const [day, setDay] = useState(today);
  const [off, setOff] = useState<string[]>(saved);
  const [who, setWho] = useState<Owner>("ab");
  const [view, setView] = useState<"mes" | "lista">("mes");
  const [query, setQuery] = useState("");
  const [form, setForm] = useState<FormSpec>(null);
  if (error) return <div className={s.card}>{error.message}</div>;
  if (!data) return <Skeleton style={{ height: "24rem" }} />;

  const toggle = (id: string) => { const next = off.includes(id) ? off.filter((x) => x !== id) : [...off, id]; setOff(next); try { localStorage.setItem("nk-cal", JSON.stringify(next)); } catch { /* só não lembra */ } };
  const hidden = new Set(groups.filter(([id]) => off.includes(id)).flatMap(([, , list]) => list));
  const text = query.trim().toLowerCase();
  const keep = (m: Mark) => !hidden.has(m.kind) && (who === "ab" || m.owner === who || m.owner === "ab") && (!text || `${m.title} ${kinds[m.kind][0]} ${m.sub}`.toLowerCase().includes(text));

  const range = planner.range("month", month);
  const first = planner.range("week", month).start;
  const days: string[] = [];
  for (let d = first; d <= range.end || days.length % 7; d = planner.addDays(d, 1)) days.push(d);
  const shown = marks(data, first, days[days.length - 1]).filter(keep);
  const of = (d: string) => shown.filter((m) => m.day === d);
  // a lista olha para a frente; com busca, pega também o último ano
  const listed = view === "lista" ? marks(data, text ? planner.addMonths(today, -12) : today, planner.addMonths(today, 12)).filter(keep).slice(0, 120) : [];

  const open = (m?: Mark, preset: Values = {}) => {
    const e = m?.id ? data.events.find((x) => x.id === m.id) : undefined;
    setForm({
      title: e ? "Editar data" : "Marcar no calendário",
      initial: e ? { ...e, yearly: e.yearly ? "yes" : "no" } : { date: day, kind: "compromisso", owner: "ab", yearly: "no", ...preset },
      smart: (v, name) => (name === "kind" ? { yearly: v.kind === "niver" || v.kind === "namoro" ? "yes" : "no" } : undefined),
      fields: [
        { name: "title", label: "O que é", placeholder: "Ex.: Jantar, consulta, show" },
        { name: "kind", label: "Tipo", type: "select", options: (["compromisso", "data", "niver", "namoro"] as Kind[]).map((x): [string, string] => [x, kinds[x][0]]) },
        { name: "date", label: "Dia", type: "date" },
        { name: "time", label: "Hora", optional: true, placeholder: "Ex.: 19:30" },
        { name: "owner", label: "De quem", type: "select", options: ownerOptions(data) },
        { name: "yearly", label: "Repete todo ano", type: "select", options: [["no", "Não"], ["yes", "Sim"]] },
        { name: "note", label: "Observação", type: "textarea", optional: true },
        ...(e ? [{ name: "remove", label: "Apagar do calendário", type: "select" as const, options: [["no", "Manter"], ["yes", "Apagar"]] as [string, string][], more: true }] : []),
      ],
      onSubmit: ({ remove, ...v }) => save("events", { ...v, yearly: v.yearly === "yes", archived: remove === "yes" }, e?.id),
    });
  };

  const row = (m: Mark, i: number, date = false) => {
    const own = !!m.id && data.events.some((e) => e.id === m.id) && m.kind !== "mes";
    const body = <>
      <span className={`${k.symbol} ${k[m.kind]}`} aria-hidden="true">{kinds[m.kind][1]}</span>
      <span className={s.grow}><b>{m.title}</b><small>{date && `${planner.br(m.day)}${m.day >= today ? ` · ${inDays(between(today, m.day))}` : ""} · `}{kinds[m.kind][0]}{m.sub && ` · ${m.sub}`}</small></span>
      {m.kind !== "feriado" && <Faces who={m.owner} size={20} />}
    </>;
    if (own) return <button key={i} type="button" className={k.item} onClick={() => open(m)}>{body}</button>;
    const to = link[m.kind];
    return to ? <Link key={i} to={to} className={k.item}>{body}</Link> : <div key={i} className={k.item}>{body}</div>;
  };
  const picked = of(day);

  return (
    <>
      <title>Calendário | NK</title>
      <header className={s.head}>
        <h1 className={s.title}>Calendário</h1>
        <button className={`${s.btn} ${s.main_btn}`} onClick={() => open()}><Plus size={14} /> Marcar</button>
      </header>
      <Festa data={data} />
      <Contador data={data} />
      <div className={k.filters}>
        <Who3 label="De quem" value={who} onChange={setWho} names={{ ab: "Tudo" }} />
        <div className={k.chips} role="group" aria-label="O que aparece">
          {groups.map(([id, label, list]) => <button key={id} type="button" aria-pressed={!off.includes(id)} className={`${k.chip} ${off.includes(id) ? "" : k.on}`} onClick={() => toggle(id)}><span aria-hidden="true">{kinds[list[0]][1]}</span> {label}</button>)}
        </div>
        <div className={s.tools}>
          <input type="search" className={`${s.field} ${s.grow}`} value={query} onChange={(e) => { setQuery(e.target.value); if (e.target.value) setView("lista"); }} placeholder="Buscar no calendário" aria-label="Buscar no calendário" />
          {([["mes", "Mês"], ["lista", "Lista"]] as const).map(([v, label]) => <button key={v} type="button" aria-pressed={view === v} className={`${s.btn} ${view === v ? s.on : ""}`} onClick={() => setView(v)}>{label}</button>)}
        </div>
      </div>
      {view === "lista" ? (
        <section className={s.card}>
          <h2>{text ? "Resultados" : "O que vem pela frente"}</h2>
          {!listed.length && <div className={s.empty}>Nada por aqui.</div>}
          {listed.map((m, i) => row(m, i, true))}
        </section>
      ) : (
        <div className={k.layout}>
          <section className={s.card}>
            <div className={k.nav}>
              <button className={s.icon} onClick={() => setMonth(planner.addMonths(month, -1))} aria-label="Mês anterior"><ChevronLeft size={18} /></button>
              <b>{range.label}</b>
              <button className={s.icon} onClick={() => setMonth(planner.addMonths(month, 1))} aria-label="Próximo mês"><ChevronRight size={18} /></button>
              <button className={s.btn} onClick={() => { setMonth(today.slice(0, 7) + "-01"); setDay(today); }}>Hoje</button>
            </div>
            <div className={k.grid}>
              {["seg", "ter", "qua", "qui", "sex", "sáb", "dom"].map((d) => <span key={d} className={k.weekday}>{d}</span>)}
              {days.map((d) => {
                const list = of(d);
                const special = list.find((m) => m.kind === "namoro") ?? list.find((m) => m.kind === "niver");
                return (
                  <button key={d} type="button" aria-pressed={d === day} aria-label={`${planner.br(d)}${list.length ? `: ${list.map((m) => m.title).join(", ")}` : ""}`}
                    className={`${k.day} ${d.slice(0, 7) !== month.slice(0, 7) ? k.out : ""} ${d === today ? k.today : ""} ${d === day ? k.picked : ""} ${special ? (special.kind === "namoro" ? k.loveDay : k.cakeDay) : ""}`} onClick={() => setDay(d)}>
                    <b>{Number(d.slice(8))}</b>
                    <span className={k.marks}>{list.slice(0, 4).map((m, i) => <i key={i} className={k[m.kind]}>{kinds[m.kind][1]}</i>)}{list.length > 4 && <small>+{list.length - 4}</small>}</span>
                    {list.filter((m) => m.kind !== "feriado").slice(0, 2).map((m, i) => <em key={i}>{m.title}</em>)}
                  </button>
                );
              })}
            </div>
          </section>
          <section className={s.card}>
            <h2>{planner.range("day", day).label}<span>{day === today ? "hoje" : day > today ? inDays(between(today, day)) : ""}</span></h2>
            {!picked.length && <div className={s.empty}>Nada marcado.</div>}
            {picked.map((m, i) => row(m, i))}
            <div className={s.tools} style={{ marginTop: "var(--spacing-3)" }}>
              <button className={s.btn} onClick={() => open()}><Plus size={14} /> Marcar neste dia</button>
              <Link className={s.btn} to="/metas">Nova meta</Link>
            </div>
          </section>
        </div>
      )}
      <FormDialog spec={form} close={() => setForm(null)} />
      <p className={s.muted}>Marcas: ❤ namoro, ♡ mesversário, 🎂 aniversário de {personName(data, "a")} e {personName(data, "b")}, ● compromisso, ◎ plano, ◆ meta, ↓ entra, ↑ sai, ⚑ feriado.</p>
    </>
  );
}
