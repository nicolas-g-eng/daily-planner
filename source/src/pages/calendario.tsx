import React, { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { toast } from "sonner";
import { Pic } from "../components/Photo";
import pc from "../components/Photo.module.css";
import { Plus, ChevronLeft, ChevronRight } from "lucide-react";
import { planner } from "../helpers/planner";
import { usePlanner } from "../helpers/usePlanner";
import { personName, ownerOptions, useMe, type Owner } from "../helpers/people";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "../components/Dialog";
import { longDay, NO_YEAR } from "../components/DateField";
import { planForm } from "../lib/forms";
import { marks, kinds, between, type Kind, type Mark } from "../helpers/dates";
import { Skeleton } from "../components/Skeleton";
import { FormDialog, type FormSpec, type Field } from "../components/FormDialog";
import { Faces, Who3 } from "../components/Couple";
import { PeriodPick, span, type Span } from "../components/Period";
import { Contador, Festa, inDays } from "../components/Juntos";
import s from "../components/Shell.module.css";
import k from "./calendario.module.css";

const link: Partial<Record<Kind, string>> = { plano: "/planos", meta: "/metas", receber: "/financas?aba=pagar", pagar: "/financas?aba=pagar" };
const groups: [string, string, Kind[]][] = [["datas", "Aniversários e datas", ["namoro", "mes", "niver", "data"]], ["compromisso", "Compromissos", ["compromisso"]], ["plano", "Planos", ["plano"]], ["meta", "Metas e compras", ["meta"]], ["dinheiro", "Dinheiro", ["receber", "pagar"]], ["feriado", "Feriados", ["feriado"]]];
type Type = "niver" | "data" | "compromisso" | "task";
const types: [Type, string, string, string][] = [["niver", "🎂", "Aniversário", "de alguém, todo ano"], ["data", "★", "Data nossa", "encontro, passeio, viagem"], ["compromisso", "●", "Compromisso", "consulta, trabalho, evento"], ["task", "◎", "Coisa pra fazer", "com prazo"]];
const saved = (): string[] => { try { return JSON.parse(localStorage.getItem("nk-cal") || "[]"); } catch { return []; } };

export default function CalendarPage() {
  const { data, error, save, act } = usePlanner();
  const { me } = useMe();
  const [choose, setChoose] = useState<{ day?: string } | null>(null);
  const today = planner.today();
  const [month, setMonth] = useState(today.slice(0, 7) + "-01");
  const [day, setDay] = useState(today);
  const [off, setOff] = useState<string[]>(saved);
  const [who, setWho] = useState<Owner>("ab");
  const [view, setView] = useState<"mes" | "lista">(() => (localStorage.getItem("nk-cal-view") === "lista" ? "lista" : "mes"));
  const [query, setQuery] = useState("");
  const [period, setPeriod] = useState<Span>(() => span("30"));
  const [form, setForm] = useState<FormSpec>(null);
  const [params, setParams] = useSearchParams();
  // vindo do botão +: já abre o formulário
  useEffect(() => { if (data && params.has("novo")) { setParams({}, { replace: true }); setChoose({}); } }, [!!data, params]);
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
  const listed = view === "lista" ? marks(data, text ? planner.addMonths(today, -12) : period.from, text ? planner.addMonths(today, 12) : period.to).filter(keep).slice(0, 200) : [];

  /** cada tipo pergunta só o que faz sentido para ele */
  const mark = (kind: string, m?: Mark, on?: string) => {
    const e = m?.id ? data.events.find((x) => x.id === m.id) : undefined;
    const birth = kind === "niver", ours = kind === "data" || kind === "namoro", agenda = kind === "data" || kind === "compromisso";
    const note: Field = { name: "note", label: "Observação", type: "textarea", optional: true, more: true };
    setForm({
      title: e ? "Editar" : types.find(([id]) => id === kind)?.[2] ?? "Editar",
      initial: e ? { ...e, yearly: e.yearly ? "yes" : "no", span: e.days?.length ? "multi" : e.end ? "range" : "one" } : { span: "one", kind, owner: ours || birth ? "ab" : me, yearly: birth ? "yes" : "no", date: birth ? (on ? NO_YEAR + on.slice(4) : "") : on ?? today },
      fields: [
        { name: "kind", label: "Tipo", type: "hidden" },
        { name: "title", label: birth ? "De quem é o aniversário?" : kind === "data" ? "O que vocês vão fazer?" : "O que é?", placeholder: birth ? "Ex.: Mãe" : undefined, suggest: kind === "data" ? ["Encontro", "Jantar", "Cinema", "Passeio", "Viagem"].map((label) => ({ label })) : undefined },
        { name: "span", label: "Quanto tempo?", type: agenda ? "select" : "hidden", options: [["one", "Um dia"], ["range", "Período"], ["multi", "Dias soltos"]] },
        { name: "date", label: birth ? "Que dia? (o ano é opcional)" : "Quando?", type: "date", date: birth || kind === "namoro" ? "birthday" : "future", show: (v) => v.span !== "multi" },
        ...(agenda ? [{ name: "end", label: "Até quando?", type: "date" as const, show: (v: Record<string, any>) => v.span === "range" }, { name: "days", label: "Quais dias?", type: "dates" as const, show: (v: Record<string, any>) => v.span === "multi" }] : []),
        ...(agenda ? [{ name: "time", label: "Que horas? (opcional)", type: "time" as const, optional: true }] : [{ name: "time", label: "Hora", type: "hidden" as const }]),
        { name: "owner", label: "De quem?", type: kind === "compromisso" ? "select" : "hidden", options: ownerOptions(data) },
        { name: "yearly", label: "Repete todo ano?", type: kind === "data" || kind === "compromisso" ? "select" : "hidden", options: [["no", "Não"], ["yes", "Sim"]], more: true },
        note,
        { name: "image", label: "Foto", type: "image", optional: true },
      ],
      remove: e ? () => save("events", { archived: true }, e.id) : undefined,
      info: (v) => (v.title && v.date ? <p className={s.muted}>{birth ? `Aniversário de ${v.title}, todo ${longDay(NO_YEAR + v.date.slice(4))}.` : `${v.title}, ${longDay(v.date)}${v.time ? ` às ${v.time}` : ""}.`}</p> : null),
      onSubmit: ({ span, ...v }) => {
        const days: string[] = span === "multi" ? v.days ?? [] : [];
        if (span === "multi" && !days.length) { toast.error("Escolha pelo menos um dia."); return Promise.reject(new Error()); }
        const end = span === "range" && v.end > v.date ? v.end : "";
        return save("events", { ...v, date: days[0] ?? v.date, days, end, time: v.time ?? "", note: v.note ?? "", yearly: span === "one" && v.yearly === "yes", archived: false }, e?.id);
      },
    });
  };
  const pick = (type: Type) => {
    const on = choose?.day;
    setChoose(null);
    if (type === "task") setForm(planForm({ data, save, act }, { due: on ?? today, owner: me }));
    else mark(type, undefined, on);
  };

  const row = (m: Mark, i: number, date = false) => {
    const own = !!m.id && data.events.some((e) => e.id === m.id) && m.kind !== "mes";
    const body = <>
      <span className={`${k.symbol} ${k[m.kind]}`} aria-hidden="true">{kinds[m.kind][1]}</span>
      <span className={s.grow}><b>{m.title}</b><small>{date && `${planner.br(m.day)}${m.day >= today ? ` · ${inDays(between(today, m.day))}` : ""} · `}{kinds[m.kind][0]}{m.sub && ` · ${m.sub}`}</small></span>
      <Pic src={data.events.find((e) => e.id === m.id)?.image} className={pc.small} />
      {m.kind !== "feriado" && <Faces who={m.owner} size={20} />}
    </>;
    if (own) return <button key={i} type="button" className={k.item} onClick={() => mark(data.events.find((e) => e.id === m.id)!.kind, m)}>{body}</button>;
    const to = link[m.kind];
    return to ? <Link key={i} to={to} className={k.item}>{body}</Link> : <div key={i} className={k.item}>{body}</div>;
  };
  const picked = of(day);

  return (
    <>
      <title>Calendário | NK</title>
      <header className={s.head}>
        <h1 className={s.title}>Calendário</h1>
        <button className={`${s.btn} ${s.main_btn}`} onClick={() => setChoose({})}><Plus size={14} /> Marcar</button>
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
          {([["mes", "Mês"], ["lista", "Período"]] as const).map(([v, label]) => <button key={v} type="button" aria-pressed={view === v} className={`${s.btn} ${view === v ? s.on : ""}`} onClick={() => { setView(v); try { localStorage.setItem("nk-cal-view", v); } catch { /* só não lembra */ } }}>{label}</button>)}
        </div>
      </div>
      {view === "lista" ? (
        <section className={s.card}>
          <h2>{text ? "Resultados" : `De ${planner.br(period.from)} a ${planner.br(period.to)}`}</h2>
          {!text && <PeriodPick value={period} onChange={setPeriod} />}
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
              <button className={s.btn} onClick={() => setChoose({ day })}><Plus size={14} /> Marcar neste dia</button>
              <Link className={s.btn} to="/metas">Nova meta</Link>
            </div>
          </section>
        </div>
      )}
      <Dialog open={!!choose} onOpenChange={(o) => !o && setChoose(null)}>
        {choose && <DialogContent>
          <DialogHeader><DialogTitle>O que vai marcar?</DialogTitle></DialogHeader>
          <div className={k.types}>{types.map(([id, icon, label, hint]) => <button key={id} type="button" aria-label={label} onClick={() => pick(id)}><span aria-hidden="true">{icon}</span><b>{label}</b><small>{hint}</small></button>)}</div>
        </DialogContent>}
      </Dialog>
      <FormDialog spec={form} close={() => setForm(null)} />
      <p className={s.muted}>Marcas: ❤ namoro, ♡ mesversário, 🎂 aniversário de {personName(data, "a")} e {personName(data, "b")}, ● compromisso, ◎ plano, ◆ meta, ↓ entra, ↑ sai, ⚑ feriado.</p>
    </>
  );
}
