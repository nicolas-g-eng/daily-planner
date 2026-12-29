/* Metas e compras: de quem é, quanto falta, quanto guardar por mês e quando dá. */
import React, { useEffect, useState } from "react";
import { Pic } from "../components/Photo";
import { Link, useSearchParams } from "react-router";
import { toast } from "sonner";
import { Plus } from "lucide-react";
import { planner } from "../helpers/planner";
import { usePlanner } from "../helpers/usePlanner";
import { useMe, ownerOf, ownerOptions, personName, type Owner, type Person } from "../helpers/people";
import { Faces } from "../components/Couple";
import { Meter } from "../components/Charts";
import { Skeleton } from "../components/Skeleton";
import { RecordSheet, type Entry } from "../components/RecordSheet";
import { FormDialog, type FormSpec, type Field, type Values } from "../components/FormDialog";
import { run } from "../lib/forms";
import s from "../components/Shell.module.css";
import c from "./metas.module.css";

const short = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const monthOf = (iso: string) => `${short[Number(iso.slice(5, 7)) - 1]}/${iso.slice(0, 4)}`;
/** meses até o prazo, contando o atual */
const monthsLeft = (due: string, today: string) => Math.max(1, (Number(due.slice(0, 4)) - Number(today.slice(0, 4))) * 12 + Number(due.slice(5, 7)) - Number(today.slice(5, 7)) + 1);

export const pace = (g: planner.MoneyGoal, today: string) => {
  const left = Math.max(0, g.target - g.current);
  const monthly = g.perMonth ?? 0;
  const need = g.due && left > 0 ? left / monthsLeft(g.due, today) : null;
  const months = left > 0 && monthly > 0 ? Math.ceil(left / monthly) : null;
  const arrives = months ? planner.addMonths(today.slice(0, 8) + "01", months - 1) : null;
  return { left, monthly, need, months, arrives, late: !!(g.due && arrives && arrives.slice(0, 7) > g.due.slice(0, 7)) };
};

export default function Goals() {
  const { data, error, save, act } = usePlanner();
  const { me } = useMe();
  const [who, setWho] = useState<Owner | "all">("all");
  const [type, setType] = useState<"" | "goal" | "buy">("");
  const [form, setForm] = useState<FormSpec>(null);
  const [priority, setPriority] = useState("");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState("priority");
  const [entry, setEntry] = useState<Entry>(null);
  const [params, setParams] = useSearchParams();
  useEffect(() => { if (data && params.has("novo")) { setParams({}, { replace: true }); edit(); } }, [!!data, params]);
  if (error) return <div className={s.card}>{error.message}</div>;
  if (!data) return <Skeleton style={{ height: "20rem" }} />;
  const today = planner.today();
  const other: Person = me === "a" ? "b" : "a";
  const all = data.moneyGoals.filter((g) => g.kind === "goal" || g.kind === "buy");
  const rank: Record<string, number> = { high: 0, normal: 1, low: 2 };
  const fold = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const shown = all.filter((g) => (who === "all" || ownerOf(g) === who) && (!type || g.kind === type) && (!priority || (g.priority ?? "normal") === priority) && fold(`${g.name} ${g.note}`).includes(fold(query)));
  const by: Record<string, (a: planner.MoneyGoal, b: planner.MoneyGoal) => number> = {
    priority: (a, b) => (rank[a.priority ?? "normal"] ?? 1) - (rank[b.priority ?? "normal"] ?? 1) || (a.due ?? "9999").localeCompare(b.due ?? "9999"),
    due: (a, b) => (a.due ?? "9999").localeCompare(b.due ?? "9999"),
    value: (a, b) => b.target - a.target,
    near: (a, b) => (a.target - a.current) - (b.target - b.current),
  };
  const open = shown.filter((g) => !g.closed).sort(by[sort]);
  const done = shown.filter((g) => g.closed);

  // conta conjunta: o que há disponível e o que sobra por mês vale para os dois
  const money = planner.free(data);
  const saving = all.filter((g) => !g.closed && g.current < g.target);
  const reserved = all.filter((g) => !g.closed).reduce((t, g) => t + Math.min(g.current, g.target), 0);
  const available = Math.round((money.value - reserved) * 100) / 100;
  // parcela que acaba em até 2 meses não entra na conta do mês comum
  const fixed = data.planned.filter((x) => x.active && (x.remaining === null || x.remaining > 2)).reduce((t, x) => t + planner.perMonth(x) * planner.rateOf(data, planner.currencyOf(data, x.accountId)), 0);
  const envelopes = data.budgets.filter((b) => !b.archived && b.period === "month").reduce((t, b) => t + b.amount, 0);
  const room = fixed - envelopes;
  const committed = saving.reduce((t, g) => t + (g.perMonth ?? 0), 0);

  /** a resposta aparece enquanto se digita */
  const answer = (v: Values, g?: planner.MoneyGoal) => {
    const target = planner.num(String(v.target || "0"));
    if (!(target > 0)) return <div className={c.answer}>Disponível agora: <b>{planner.money(Math.max(0, available))}</b>. Sobra por mês para metas: <b>{planner.money(Math.max(0, room - committed))}</b>.</div>;
    const current = planner.num(String(v.current || "0"));
    const monthly = planner.num(String(v.perMonth || "0"));
    const x = pace({ target, current, perMonth: monthly, due: v.due || null } as planner.MoneyGoal, today);
    const after = available - x.left;
    const free = room - committed + (g && !g.closed ? g.perMonth ?? 0 : 0);
    const suggestion = free > 0 && x.left > 0 ? Math.min(Math.floor(free), Math.ceil(x.left)) : 0;
    return (
      <div className={c.answer} aria-live="polite">
        <dl>
          <dt>Disponível agora</dt><dd>{planner.money(Math.max(0, available))}</dd>
          <dt>{after >= 0 ? "Comprando agora, ainda sobra" : "Para comprar agora, falta"}</dt><dd className={after >= 0 ? s.good : s.bad}>{planner.money(Math.abs(after))}</dd>
          <dt>Sobra por mês para metas</dt><dd className={free <= 0 ? s.bad : ""}>{planner.money(free)}</dd>
          {x.months !== null && <><dt>Guardando {planner.money(monthly)} por mês</dt><dd className={x.late ? s.bad : ""}>{x.months} {x.months === 1 ? "mês" : "meses"}, em {monthOf(x.arrives!)}</dd></>}
          {x.need !== null && <><dt>Para ter até {monthOf(v.due)}</dt><dd>{planner.money(Math.ceil(x.need))} por mês</dd></>}
          {x.months === null && suggestion > 0 && <><dt>Usando o que sobra</dt><dd>{Math.ceil(x.left / suggestion)} {Math.ceil(x.left / suggestion) === 1 ? "mês" : "meses"}, {planner.money(suggestion)} por mês</dd></>}
        </dl>
        {monthly > free + 0.004 && <p className={s.bad}>⚠ Esse valor por mês passa do que sobra em {planner.money(monthly - free)}.</p>}
      </div>
    );
  };

  const priorities: [string, string][] = [["high", "Alta"], ["normal", "Normal"], ["low", "Quando der"]];
  const fields = (): Field[] => [
    { name: "kind", label: "É o quê", type: "select", options: [["goal", "Juntar dinheiro"], ["buy", "Compra planejada"]] },
    { name: "owner", label: "De quem", type: "select", options: ownerOptions(data) },
    { name: "name", label: "Nome", suggest: ["Reserva de emergência", "Viagem", "Celular", "Móveis", "Casa", "Carro", "Presente"].map((label) => ({ label })) },
    { name: "target", label: "Quanto custa ou quanto juntar", type: "money" },
    { name: "current", label: "Já guardado", type: "money", optional: true, more: true },
    { name: "perMonth", label: "Quanto guardar por mês", type: "money", optional: true },
    { name: "due", label: "Quero até (opcional)", type: "date", optional: true, quick: [[planner.addMonths(today, 3), "3 meses"], [planner.addMonths(today, 6), "6 meses"], [planner.addMonths(today, 12), "1 ano"], [planner.addMonths(today, 24), "2 anos"]] },
    { name: "priority", label: "Prioridade", type: "select", options: priorities, more: true },
    { name: "link", label: "Link da loja ou anúncio", more: true },
    { name: "note", label: "Observação", type: "textarea", more: true },
    { name: "image", label: "Foto", type: "image", optional: true },
  ];
  const edit = (g?: planner.MoneyGoal) => setForm({
    title: g ? "Editar" : "Nova meta ou compra",
    fields: fields(),
    remove: g ? () => save("moneyGoals", { archived: true }, g.id) : undefined,
    again: !g,
    info: (v) => answer(v, g),
    initial: g ? { ...g, owner: ownerOf(g), priority: g.priority ?? "normal" } : { kind: type || "buy", owner: who === "all" ? me : who, priority: "normal" },
    onSubmit: (v) => {
      if (!(v.target > 0)) { toast.error("Informe o valor."); return Promise.reject(new Error()); }
      return save("moneyGoals", { ...v, closed: g?.closed ?? false }, g?.id);
    },
  });
  const deposit = (g: planner.MoneyGoal) => setForm({
    title: `Guardar para ${g.name}`,
    fields: [{ name: "value", label: "Quanto", type: "money" }],
    initial: { value: Math.min(g.perMonth ?? 0, Math.max(0, g.target - g.current)) || "" },
    info: () => <p className={s.muted}>Disponível agora: {planner.money(Math.max(0, available))}. O dinheiro continua na conta, só fica reservado para esta meta. Para tirar, use um valor com sinal de menos.</p>,
    onSubmit: ({ value }) => {
      if (!value) { toast.error("Informe o valor."); return Promise.reject(new Error()); }
      return save("moneyGoals", { current: Math.max(0, g.current + value) }, g.id);
    },
  });
  const finish = (g: planner.MoneyGoal) => {
    run(save("moneyGoals", { closed: !g.closed }, g.id));
    if (!g.closed && g.kind === "buy") setEntry({ preset: { kind: "out", amount: g.target, payee: g.name } });
  };

  const card = (g: planner.MoneyGoal) => {
    const x = pace(g, today);
    const owner = ownerOf(g);
    return (
      <article key={g.id} className={`${s.card} ${c.goal} ${c[owner]}`}>
        <Pic src={g.image} />
        <button type="button" className={c.top} onClick={() => edit(g)}>
          <Faces who={owner} size={30} />
          <span><b>{g.name}</b><small>{g.kind === "buy" ? "Compra" : "Juntar"}, {owner === "ab" ? "do casal" : `de ${personName(data, owner)}`}{g.priority === "high" ? ", prioridade alta" : g.priority === "low" ? ", quando der" : ""}{g.due ? `, até ${monthOf(g.due)}` : ""}</small></span>
        </button>
        <div className={c.values}><b>{planner.money(g.current)}</b><span>de {planner.money(g.target)} ({g.target ? Math.floor(Math.min(1, g.current / g.target) * 100) : 0}%)</span></div>
        <Meter value={g.current} max={g.target} over={false} />
        {x.left === 0 ? <p className={s.good}>✓ Já dá {g.kind === "buy" ? "para comprar" : ", meta completa"}.</p> : (
          <ul className={c.facts}>
            <li><span>Falta</span><b>{planner.money(x.left)}</b></li>
            {x.monthly > 0 && <li><span>Guardando {planner.money(x.monthly)} por mês</span><b className={x.late ? s.bad : ""}>{x.months} {x.months === 1 ? "mês" : "meses"}, em {monthOf(x.arrives!)}</b></li>}
            {x.need !== null && <li><span>Para chegar no prazo</span><b>{planner.money(Math.ceil(x.need))} por mês</b></li>}
            {!x.monthly && x.need === null && <li><span>Defina quanto guardar por mês ou um prazo</span></li>}
          </ul>
        )}
        {g.note && <p className={s.muted}>{g.note}</p>}
        <div className={s.tools}>
          {!g.closed && <button className={`${s.btn} ${s.main_btn}`} onClick={() => deposit(g)}>Guardar</button>}
          <button className={s.btn} onClick={() => edit(g)}>Editar</button>
          <button className={s.btn} onClick={() => finish(g)}>{g.closed ? "Reabrir" : g.kind === "buy" ? "Comprei" : "Concluir"}</button>
          {g.link && /^https?:/i.test(g.link) && <a className={s.btn} href={g.link} target="_blank" rel="noreferrer">Ver</a>}
          <button className={s.btn} onClick={() => run(save("moneyGoals", { archived: true }, g.id))}>Excluir</button>
        </div>
      </article>
    );
  };

  const total = open.reduce((t, g) => t + g.target, 0);
  const saved = open.reduce((t, g) => t + Math.min(g.current, g.target), 0);
  const monthly = open.filter((g) => g.current < g.target).reduce((t, g) => t + (g.perMonth ?? 0), 0);

  return (
    <>
      <title>Metas e compras | NK</title>
      <header className={s.head}>
        <div><h1 className={s.title}>Metas e compras</h1><span className={s.eyebrow}>O que queremos, de quem é e quando dá.</span></div>
        <button className={`${s.btn} ${s.main_btn}`} onClick={() => edit()}><Plus size={16} /> Nova</button>
      </header>
      <div className={c.filter}>
        <button aria-pressed={who === "all"} className={`${s.btn} ${who === "all" ? s.on : ""}`} onClick={() => setWho("all")}>Todas</button>
        {([me, other, "ab"] as Owner[]).map((o) => <button key={o} aria-pressed={who === o} className={`${s.btn} ${who === o ? s.on : ""}`} onClick={() => setWho(o)}><Faces who={o} size={18} />{o === "ab" ? "Nossas" : o === me ? "Minhas" : personName(data, o)}</button>)}
      </div>
      <div className={c.filter}>
        {([["", "Tudo"], ["goal", "Juntar"], ["buy", "Compras"]] as const).map(([v, l]) => <button key={v} aria-pressed={type === v} className={`${s.btn} ${type === v ? s.on : ""}`} onClick={() => setType(v)}>{l}</button>)}
        <Link className={s.btn} to="/financas?aba=comprar">Simular parcelado</Link>
      </div>
      <div className={c.filter}>
        <input className={`${s.field} ${c.search}`} value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar meta ou compra" aria-label="Buscar meta ou compra" />
        <select className={s.field} value={priority} onChange={(e) => setPriority(e.target.value)} aria-label="Prioridade"><option value="">Toda prioridade</option>{priorities.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
        <select className={s.field} value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Ordem"><option value="priority">Por prioridade</option><option value="due">Por prazo</option><option value="value">Maior valor</option><option value="near">Mais perto de completar</option></select>
      </div>
      <section className={`${s.card} ${c.room}`}>
        <h2>Da conta de vocês</h2>
        <span className={s.eyebrow}>Disponível agora, já sem as contas, os limites de gasto e o que está reservado</span>
        <b className={s.hero}>{planner.money(Math.max(0, available))}</b>
        {available < 0 && <p className={s.bad}>⚠ Ainda faltam {planner.money(-available)} para cobrir as contas, os limites de gasto e o reservado até {planner.br(money.until).slice(0, 5)}.</p>}
        <div className={c.nums}>
          <div><span>Sobra num mês comum</span><b className={room < 0 ? s.bad : ""}>{planner.money(room)}</b></div>
          <div><span>Metas pedem por mês</span><b>{planner.money(committed)}</b></div>
          <div><span>Ainda livre por mês</span><b className={room - committed < 0 ? s.bad : s.good}>{planner.money(room - committed)}</b></div>
        </div>
        {committed > 0 && <Meter value={committed} max={Math.max(room, 0.01)} />}
      </section>
      <div className={s.stats}>
        <div><span className={s.eyebrow}>Total das {who === "all" && !type && !priority && !query ? "metas" : "filtradas"}</span><b className={s.big}>{planner.money(total)}</b></div>
        <div><span className={s.eyebrow}>Já reservado</span><b className={`${s.big} ${s.good}`}>{planner.money(saved)}</b></div>
        <div><span className={s.eyebrow}>Falta juntar</span><b className={s.big}>{planner.money(total - saved)}</b></div>
        <div><span className={s.eyebrow}>Por mês</span><b className={s.big}>{planner.money(monthly)}</b></div>
      </div>
      {!open.length && <div className={s.card}><div className={s.empty}>Nada aqui ainda. Toque em Nova para cadastrar a primeira meta ou compra.</div></div>}
      <div className={s.grid}>{open.map(card)}</div>
      {done.length > 0 && <details className={c.done}><summary>Concluídas ({done.length})</summary><div className={s.grid}>{done.map(card)}</div></details>}
      <FormDialog spec={form} close={() => setForm(null)} />
      <RecordSheet api={{ data, save, act }} entry={entry} close={() => setEntry(null)} />
    </>
  );
}
