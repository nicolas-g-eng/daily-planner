/* O dinheiro em blocos: conta, crédito, reservas e cada tipo de gasto, com o que entrou e saiu de cada um. */
import React, { useState } from "react";
import { Link } from "react-router";
import { toast } from "sonner";
import { planner } from "../helpers/planner";
import { Pic } from "../components/Photo";
import { Faces } from "../components/Couple";
import { Meter, Bars } from "../components/Charts";
import { FormDialog, type FormSpec } from "../components/FormDialog";
import { RecordSheet, type Entry } from "../components/RecordSheet";
import { type Api } from "../lib/forms";
import { personName, whoOf, scope, type Owner } from "../helpers/people";
import s from "../components/Shell.module.css";
import b from "./Blocos.module.css";

const short = (d: string) => planner.br(d).slice(0, 5);
type Line = { date: string; name: string; value: number; who?: Owner; move?: boolean };

const Lines = ({ list, empty }: { list: Line[]; empty: string }) => (
  <details className={b.lines}>
    <summary>Ver o que entrou e saiu ({list.length})</summary>
    {!list.length && <p className={s.muted}>{empty}</p>}
    {list.slice(0, 30).map((x, i) => <div key={i}><span>{short(x.date)} {x.name}</span><b className={x.value > 0 ? s.good : s.bad}>{x.value > 0 ? "+" : "−"}{planner.money(Math.abs(x.value))}</b></div>)}
  </details>
);

export default function Blocos({ api }: { api: Api }) {
  const { data, save, act } = api;
  const [form, setForm] = useState<FormSpec>(null);
  const [entry, setEntry] = useState<Entry>(null);
  const today = planner.today();
  const month = planner.range("month", today);

  const open = data.accounts.filter((a) => !a.archived);
  const cards = open.filter((a) => a.type === "cartao");
  const cash = open.filter((a) => a.type !== "cartao" && !/reserva/i.test(a.name));
  const linesOf = (ids: Set<string>): Line[] => data.records
    .filter((r) => !r.voided && ids.has(r.accountId ?? "") && r.date.slice(0, 10) >= month.start && r.date.slice(0, 10) <= month.end)
    .map((r) => ({ date: r.date, who: whoOf(data, r), name: r.transferId ? "Passagem entre contas" : personName(data, whoOf(data, r)) + ": " + (r.payee || r.note || data.categories.find((c) => c.id === r.categoryId)?.name || "Sem nome"), value: r.amount, move: !!r.transferId || r.neutral }))
    .sort((x, y) => y.date.localeCompare(x.date));
  const cashLines = linesOf(new Set(cash.map((a) => a.id)));
  const cardLines = linesOf(new Set(cards.map((a) => a.id)));
  const inCash = cash.reduce((t, a) => t + planner.balance(data, a), 0);
  const owed = Math.max(0, -cards.reduce((t, a) => t + planner.balance(data, a), 0));

  const reserves = data.moneyGoals.filter((g) => !g.closed && g.kind === "goal");
  const saved = reserves.reduce((t, g) => t + g.current, 0);
  const perMonth = reserves.reduce((t, g) => t + (g.perMonth ?? 0), 0);
  const spending = data.budgets.filter((x) => !x.archived && x.period === "month");

  // o que dá para gastar é o dinheiro que existe na conta, depois do cartão e das contas do mês; o plano não vira dinheiro
  const bills = -planner.dues(data, month.end).filter((d) => !d.card && d.brl < 0 && data.accounts.find((a) => a.id === d.plan?.accountId)?.type !== "cartao").reduce((t, d) => t + d.brl, 0);
  const real = Math.max(0, inCash - owed - bills);
  const wanted = spending.reduce((t, x) => t + Math.max(0, x.amount - planner.spent(data, x)), 0);
  const share = wanted > 0 ? Math.min(1, real / wanted) : 0;

  // um mês "normal": o que entra, o que é fixo e o que já está separado; parcela que só começa depois não entra antes da hora
  const at = (ahead: number) => {
    const { end } = planner.range("month", planner.addMonths(month.start, ahead));
    const x = planner.surplus(data, ahead - 1);
    const held = planner.held(data, end.slice(0, 7));
    return { ...x, end, held, name: planner.range("month", end).label, free: Math.round((x.value - held) * 100) / 100 };
  };
  const next = at(1);
  const endBalance = planner.forecast(data, Math.round((Date.parse(next.end) - Date.parse(today)) / 86_400_000)).series.at(-1)?.value ?? inCash;
  // o primeiro mês em que a conta muda
  const later = Array.from({ length: 23 }, (_, i) => at(i + 2)).find((m) => Math.abs(m.free - next.free) >= 1);

  const months = Array.from({ length: 6 }, (_, i) => planner.range("month", planner.addMonths(month.start, i - 5)));
  const byPerson = (["a", "b"] as const).map((p) => ({ name: personName(data, p), color: `var(--person-${p})`, flows: months.map((m) => planner.flow(scope(data, p), m.start, m.end)) }));
  const monthName = (iso: string) => ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"][Number(iso.slice(5, 7)) - 1];

  const move = (g: planner.MoneyGoal, sign: 1 | -1) => setForm({
    title: `${sign > 0 ? "Guardar em" : "Tirar de"} ${g.name}`,
    fields: [{ name: "value", label: "Quanto?", type: "money" }, { name: "date", label: "Quando?", type: "date", date: "past" }],
    initial: { value: sign > 0 ? g.perMonth ?? "" : "", date: today },
    onSubmit: ({ value, date }) => {
      const v = Math.abs(value) * sign;
      if (!v) { toast.error("Informe o valor."); return Promise.reject(new Error()); }
      if (g.current + v < 0) { toast.error(`Só tem ${planner.money(g.current)} guardado.`); return Promise.reject(new Error()); }
      return save("moneyGoals", { current: g.current + v, moves: [...(g.moves ?? []), { date, value: v }] }, g.id);
    },
  });
  const plan = (g?: planner.MoneyGoal) => setForm({
    title: g ? g.name : "Nova reserva",
    fields: [
      { name: "name", label: "Para quê?", suggest: ["Reserva de emergência", "Manutenção do carro", "Viagem", "Presentes"].map((label) => ({ label })) },
      { name: "perMonth", label: "Quanto guardar todo mês?", type: "money" },
      { name: "target", label: "Quanto quer juntar no total?", type: "money" },
      { name: "image", label: "Foto", type: "image", optional: true },
    ],
    initial: g ? { ...g } : {},
    remove: g ? () => save("moneyGoals", { archived: true }, g.id) : undefined,
    onSubmit: (v) => save("moneyGoals", g ? v : { ...v, kind: "goal", current: 0, owner: "ab", closed: false }, g?.id),
  });
  const limit = (x?: planner.Budget) => setForm({
    title: x ? x.name : "Novo bloco de gasto",
    fields: [
      { name: "name", label: "Nome" },
      { name: "amount", label: "Quanto separar por mês?", type: "money" },
      ...(x ? [] : [{ name: "categoryIds", label: "Que gastos contam?", type: "multi" as const, options: data.categories.filter((c) => !c.archived).map((c): [string, string] => [c.id, c.name]) }]),
      { name: "image", label: "Foto", type: "image", optional: true },
    ],
    initial: x ? { ...x } : {},
    remove: x ? () => save("budgets", { archived: true }, x.id) : undefined,
    onSubmit: (v) => save("budgets", x ? v : { ...v, period: "month", accountIds: [], labels: [], archived: false }, x?.id),
  });

  return (
    <div className={b.page}>
      <div className={b.grid}>
        <section className={`${s.card} ${b.block}`}>
          <h2>Livre em {next.name}</h2>
          <strong className={next.free < 0 ? s.bad : s.good}>{planner.money(next.free)}</strong>
          <small>o que entra no mês menos contas, blocos e reservas dele. Não soma o que já está na conta.</small>
          <div className={s.row}><span className={s.grow}>Na conta no fim de {next.name.split(" ")[0]} (previsto)</span><b className={endBalance < 0 ? s.bad : ""}>{planner.money(endBalance)}</b></div>
          <small>Já com o vale que cai no dia 30 para o mês seguinte.</small>
          <table className={b.people}>
            <thead><tr><th>Depois</th><th>Livre</th></tr></thead>
            <tbody>{[2, 3, 4, 5].map((n) => at(n)).map((m) => <tr key={m.end}><th>{m.name}</th><td className={m.free < 0 ? s.bad : s.good}>{planner.money(m.free)}</td></tr>)}</tbody>
          </table>
        </section>
        <section className={`${s.card} ${b.block}`}>
          <h2>Conta conjunta</h2>
          <strong className={inCash < 0 ? s.bad : ""}>{planner.money(inCash)}</strong>
          <table className={b.people}>
            <thead><tr><th>Este mês</th><th>Entrou</th><th>Saiu</th></tr></thead>
            <tbody>
              {(["a", "b", "ab"] as Owner[]).map((o) => {
                // passagem entre contas e ajuste não contam como dinheiro de ninguém
                const mine = [...cashLines, ...cardLines].filter((x) => x.who === o && !x.move);
                if (o === "ab" && !mine.length) return null;
                return <tr key={o}><th><span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}><Faces who={o} size={18} />{personName(data, o)}</span></th><td className={s.good}>{planner.money(mine.reduce((t, x) => t + Math.max(0, x.value), 0))}</td><td className={s.bad}>{planner.money(0 - (mine.reduce((t, x) => t + Math.max(0, -x.value), 0)))}</td></tr>;
              })}
            </tbody>
          </table>
          <Lines list={cashLines} empty="Nada neste mês." />
        </section>
        <section className={`${s.card} ${b.block}`}>
          <h2>Crédito</h2>
          <strong className={owed ? s.bad : ""}>{planner.money(owed ? -owed : 0)}</strong>
          <small>{owed ? `fatura a pagar${cards[0]?.dueDay ? `, vence dia ${cards[0].dueDay}` : ""}` : "nada a pagar"}</small>
          <Lines list={cardLines} empty="Nada no cartão neste mês." />
        </section>
        <section className={`${s.card} ${b.block}`}>
          <h2>Reservas</h2>
          <strong>{planner.money(saved)}</strong>
          <small>{reserves.some((g) => g.perMonth) ? reserves.filter((g) => g.perMonth).map((g) => `${g.name}: ${planner.money(g.perMonth!)} por mês${g.from && g.from > today ? `, a partir de ${planner.range("month", g.from).label}` : ""}`).join("; ") : "defina quanto guardar por mês abaixo"}</small>
        </section>
      </div>

      <div className={b.charts}>
        {([["Quem está colocando", "income"], ["Quem está gastando", "expense"]] as const).map(([title, key]) => (
          <section key={key} className={s.card}>
            <h2>{title}</h2>
            <Bars labels={months.map((m) => monthName(m.start))} series={byPerson.map((p) => ({ name: p.name, color: p.color, values: p.flows.map((f) => f[key]) }))} />
          </section>
        ))}
      </div>

      <section className={s.card}>
        <h2>Quanto entra e quanto sobra <Link to="/financas?aba=pagar">ver contas</Link></h2>
        <div className={s.row}><span className={s.grow}>Entra por mês</span><b className={s.good}>{planner.money(next.income)}</b></div>
        <div className={s.row}><span className={s.grow}>Contas fixas e parcelas</span><b className={s.bad}>{planner.money(0 - (next.bills))}</b></div>
        <div className={s.row}><span className={s.grow}>Separado nos blocos de gasto</span><b className={s.bad}>{planner.money(0 - (next.envelopes))}</b></div>
        <div className={s.row}><span className={s.grow}>Vai para as reservas</span><b>{planner.money(0 - next.held)}</b></div>
        <div className={`${s.row} ${b.free}`}><span className={s.grow}>{next.free >= 0 ? `Livre em ${next.name}` : `Falta em ${next.name}`}</span><b className={next.free < 0 ? s.bad : s.good}>{planner.money(Math.abs(next.free))}</b></div>
        {later && <p className={later.free < 0 ? s.bad : s.muted}>A partir de {later.name}: {later.free >= 0 ? `livre ${planner.money(later.free)}` : `faltam ${planner.money(-later.free)}`}.</p>}
      </section>

      <h2 className={b.title}>Blocos do mês <button className={s.btn} onClick={() => limit()}>Novo bloco</button></h2>
      <p className={s.muted}>Na conta {planner.money(inCash)}, cartão a pagar {planner.money(owed)}{bills > 0 ? `, contas até o fim do mês ${planner.money(bills)}` : ""}. Sobra para os blocos: <b>{planner.money(real)}</b>.</p>
      <div className={b.grid}>
        {spending.map((x) => {
          const used = planner.spent(data, x);
          const left = Math.max(0, x.amount - used);
          const have = Math.round(left * share * 100) / 100;
          const list = data.records.filter((r) => !r.voided && !r.transferId && !r.neutral && r.date.slice(0, 10) >= month.start && r.date.slice(0, 10) <= month.end
            && (!x.categoryIds.length || (r.categoryId && x.categoryIds.includes(r.categoryId))) && (!x.accountIds.length || x.accountIds.includes(r.accountId)) && (!x.labels.length || r.labels.some((l) => x.labels.includes(l))))
            .map((r) => ({ date: r.date, name: `${personName(data, whoOf(data, r))}: ${r.payee || r.note || "Sem nome"}`, value: r.amount })).sort((p, q) => q.date.localeCompare(p.date));
          return (
            <section key={x.id} className={`${s.card} ${b.block}`}>
              <Pic src={x.image} />
              <h2>{x.name}</h2>
              <strong>{planner.money(have)}</strong>
              <small>tem de verdade para gastar</small>
              {used > x.amount && <small className={s.bad}>passou {planner.money(used - x.amount)} do planejado</small>}
              <Meter value={used} max={x.amount} over={used > x.amount} />
              <small>gastou {planner.money(used)} de {planner.money(x.amount)} planejados{left - have >= 0.01 ? `; faltam entrar ${planner.money(left - have)}` : ""}</small>
              <div className={b.actions}>
                <button className={`${s.btn} ${s.main_btn}`} onClick={() => setEntry({ preset: { kind: "out", categoryId: x.categoryIds[0] ?? "" } })} disabled={!x.categoryIds.length}>Gastei</button>
                <button className={s.btn} onClick={() => limit(x)}>Editar</button>
              </div>
              <Lines list={list} empty="Nenhum gasto neste mês." />
            </section>
          );
        })}
      </div>

      <h2 className={b.title}>Reservas <button className={s.btn} onClick={() => plan()}>Nova reserva</button></h2>
      <div className={b.grid}>
        {reserves.map((g) => (
          <section key={g.id} className={`${s.card} ${b.block}`}>
            <Pic src={g.image} />
            <h2>{g.name}</h2>
            <strong>{planner.money(g.current)}</strong>
            <small>de {planner.money(g.target)}</small>
            <Meter value={g.current} max={g.target} over={false} />
            <small>{g.perMonth ? `${planner.money(g.perMonth)} por mês` : "sem valor mensal ainda"}</small>
            <div className={b.actions}>
              <button className={`${s.btn} ${s.main_btn}`} onClick={() => move(g, 1)}>Guardar</button>
              <button className={s.btn} onClick={() => move(g, -1)}>Tirar</button>
              <button className={s.btn} onClick={() => plan(g)}>{g.perMonth ? "Editar" : "Definir por mês"}</button>
            </div>
            <Lines list={[...(g.moves ?? [])].reverse().map((m) => ({ date: m.date, name: m.value > 0 ? "Guardado" : "Retirado", value: m.value }))} empty="Nada guardado ou retirado por aqui ainda." />
          </section>
        ))}
        {!reserves.length && <div className={s.empty}>Nenhuma reserva ainda.</div>}
      </div>
      <FormDialog spec={form} close={() => setForm(null)} />
      <RecordSheet api={{ data, save, act }} entry={entry} close={() => setEntry(null)} />
    </div>
  );
}
