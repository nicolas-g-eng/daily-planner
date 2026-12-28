/* Contas divididas com outras pessoas: quanto cada uma deve, quem já pagou e o que ainda vai entrar. */
import React, { useState } from "react";
import { toast } from "sonner";
import { Check, Plus } from "lucide-react";
import { planner } from "../helpers/planner";
import { FormDialog, type FormSpec, type Field } from "../components/FormDialog";
import { Meter } from "../components/Charts";
import { type Api, run, accOptions } from "../lib/forms";
import s from "../components/Shell.module.css";
import k from "./Rateios.module.css";

const months = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const title = (m: string) => `${months[Number(m.slice(5, 7)) - 1]} de ${m.slice(0, 4)}`;
const person = (name: string) => name.replace(/^.*?:\s*/, "");
const next = (m: string, n: number) => planner.addMonths(`${m}-01`, n).slice(0, 7);

export default function Rateios({ api, compact }: { api: Api; compact?: boolean }) {
  const { data, act, save } = api;
  const [form, setForm] = useState<FormSpec>(null);
  const [picked, setMonth] = useState<string | null>(null);
  const today = planner.today();
  const all = data.planned.filter((p) => p.split && p.active);
  const groups = [...new Set(all.map((p) => p.split!))];

  const member = (split: string, p?: planner.Planned) => {
    const bill = all.find((x) => x.split === split && x.amount < 0);
    const fields: Field[] = [
      { name: "who", label: "Quem divide" },
      { name: "amount", label: "Quanto paga por mês", type: "money" },
      { name: "nextDate", label: "Próximo pagamento", type: "date", quick: [5, 8, 10, 15].map((d): [string, string] => [planner.nextDay(d), `Dia ${d}`]) },
      { name: "accountId", label: "Cai em qual conta", type: "select", options: accOptions(data) },
    ];
    setForm({
      title: p ? `Editar ${person(p.name)}` : `Nova pessoa em ${split}`,
      fields, again: !p,
      initial: p ? { ...p, who: person(p.name) } : { amount: all.find((x) => x.split === split && x.amount > 0)?.amount, nextDate: bill?.nextDate ?? today, accountId: bill?.accountId ?? accOptions(data)[0]?.[0] },
      onSubmit: ({ who, amount, ...v }) => save("planned", { ...v, name: `${split}: ${String(who).trim()}`, amount: Math.abs(amount), split, frequency: "month", remaining: null, active: true, check: false, note: "", categoryId: p?.categoryId ?? null }, p?.id),
    });
  };
  const newGroup = () => setForm({
    title: "Nova conta dividida",
    fields: [
      { name: "split", label: "O que vocês dividem", suggest: ["Netflix", "Spotify", "Internet", "Aluguel"].map((label) => ({ label })) },
      { name: "amount", label: "Valor total por mês", type: "money" },
      { name: "nextDate", label: "Vence quando", type: "date", quick: [5, 10, 15, 20].map((d): [string, string] => [planner.nextDay(d), `Dia ${d}`]) },
      { name: "accountId", label: "Sai de qual conta", type: "select", options: accOptions(data) },
    ],
    initial: { nextDate: today, accountId: accOptions(data)[0]?.[0] },
    onSubmit: ({ split, amount, ...v }) => save("planned", { ...v, split, name: split, amount: -Math.abs(amount), frequency: "month", remaining: null, active: true, check: false, note: "", categoryId: null }),
  });
  const receive = (p: planner.Planned) => {
    const before = { nextDate: p.nextDate, remaining: p.remaining, active: true };
    const id = `pay-${p.id}-${p.nextDate}`;
    run(act({ op: "pay", id: p.id, date: today }).then(() => toast.success(`${person(p.name)} pagou ${planner.money(Math.abs(p.amount))}.`, { action: { label: "Desfazer", onClick: () => run(save("records", { voided: true }, id).then(() => save("planned", before, p.id))) } })));
  };

  if (!groups.length) return compact ? null : <section className={s.card}><h2>Contas divididas</h2><p className={s.muted}>Streaming, internet ou aluguel rachado com alguém? Cadastre aqui e marque quem já pagou.</p><button className={`${s.btn} ${s.main_btn}`} onClick={newGroup}><Plus size={15} /> Nova conta dividida</button><FormDialog spec={form} close={() => setForm(null)} /></section>;

  return (
    <>
      {groups.map((split) => {
        const people = all.filter((p) => p.split === split && p.amount > 0).sort((a, b) => person(a.name).localeCompare(person(b.name), "pt-BR"));
        const bills = all.filter((p) => p.split === split && p.amount < 0);
        // o mês em aberto mais antigo; quem paga adiantado só avança
        const open = people.map((p) => p.nextDate.slice(0, 7)).sort()[0] ?? today.slice(0, 7);
        const month = picked ?? open;
        const paid = people.filter((p) => p.nextDate.slice(0, 7) > month);
        const total = people.reduce((t, p) => t + p.amount, 0);
        const got = paid.reduce((t, p) => t + p.amount, 0);
        const cost = bills.reduce((t, p) => t - p.amount, 0);
        return (
          <section key={split} className={s.card}>
            <h2>{split}<span>{cost > 0 && `conta de ${planner.money(cost)}`}</span></h2>
            <div className={k.nav}>
              <button className={s.btn} aria-label="Mês anterior" onClick={() => setMonth(next(month, -1))}>‹</button>
              <b>{title(month)}</b>
              <button className={s.btn} aria-label="Próximo mês" onClick={() => setMonth(next(month, 1))}>›</button>
            </div>
            <div className={k.sum}><span><b className={s.good}>{planner.money(got)}</b> recebido</span><span><b>{planner.money(total - got)}</b> falta entrar</span></div>
            <Meter value={got} max={total} over={false} />
            {cost > 0 && <p className={s.muted}>{cost - total > 0.005 ? `Sua parte fica em ${planner.money(cost - total)}.` : `O rateio cobre a conta e sobram ${planner.money(total - cost)}.`}</p>}
            {people.map((p) => {
              const ok = p.nextDate.slice(0, 7) > month;
              const late = !ok && p.nextDate < today;
              const earlier = !ok && p.nextDate.slice(0, 7) < month;
              return (
                <div key={p.id} className={k.row}>
                  <button type="button" className={k.who} onClick={() => member(split, p)}>
                    <b>{person(p.name)}</b>
                    <small className={late ? s.bad : ok ? s.good : ""}>{ok ? "✓ pagou" : late ? `atrasado desde ${title(p.nextDate.slice(0, 7))}` : earlier ? `deve ${title(p.nextDate.slice(0, 7))} primeiro` : `vence dia ${Number(p.nextDate.slice(8))}`}</small>
                  </button>
                  <span className={k.value}>{planner.money(p.amount)}</span>
                  {ok ? <span className={k.done} aria-label="Pago"><Check size={18} /></span> : <button className={`${s.btn} ${s.main_btn}`} onClick={() => receive(p)}>Pagou</button>}
                </div>
              );
            })}
            <div className={s.tools} style={{ marginTop: "var(--spacing-3)" }}>
              <button className={s.btn} onClick={() => member(split)}><Plus size={14} /> Pessoa</button>
              {!compact && <button className={s.btn} onClick={newGroup}><Plus size={14} /> Outra conta dividida</button>}
            </div>
          </section>
        );
      })}
      <FormDialog spec={form} close={() => setForm(null)} />
    </>
  );
}
