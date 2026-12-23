import { CatDot } from "../components/Money";
import React, { useState } from "react";
import { planner } from "../helpers/planner";
import { FormDialog, type FormSpec } from "../components/FormDialog";
import { type Api, run, plannedForm, payForm, transferForm, frequencies } from "../lib/forms";
import s from "../components/Shell.module.css";
import c from "./finance.module.css";

const monthShort = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
export const Lead = ({ data, due }: { data: planner.Data; due: planner.Due }) => <span className={c.lead}><CatDot data={data} category={due.plan?.categoryId} name={due.name} card={!!due.card} /></span>;
export const when = (date: string) => `${Number(date.slice(8))} ${monthShort[Number(date.slice(5, 7)) - 1]}`;

/** botão de um vencimento: pagar, confirmar cobrança do cartão ou pagar a fatura */
export const Settle = ({ api, due, open }: { api: Api; due: planner.Due; open: (f: FormSpec) => void }) => {
  if (due.card) {
    const card = due.card;
    return <button className={`${s.btn} ${c.act}`} onClick={() => { const form = transferForm(api)!; open({ ...form, title: "Pagar a fatura", initial: { ...form.initial, to: card.id, amount: Math.abs(due.amount) } }); }}>Paguei</button>;
  }
  if (!due.plan || !due.first) return null;
  const onCard = api.data.accounts.find((a) => a.id === due.plan!.accountId)?.type === "cartao";
  return <button className={`${s.btn} ${c.act}`} onClick={() => open(payForm(api, due.plan!))}>{due.amount > 0 ? "Recebi" : onCard ? "Cobrou" : "Paguei"}</button>;
};
export const dueHint = (data: planner.Data, d: planner.Due) => d.card ? "fatura do cartão" : data.accounts.find((a) => a.id === d.plan?.accountId)?.type === "cartao" ? "no cartão, entra na fatura" : d.amount > 0 ? "a receber" : "a pagar";

export default function Pagar({ api }: { api: Api }) {
  const { data, save } = api;
  const [form, setForm] = useState<FormSpec>(null);
  const today = planner.today();
  const week = planner.addDays(today, 7);
  const dues = planner.dues(data, planner.addDays(today, 45));
  const groups: [string, planner.Due[]][] = [
    ["Atrasadas", dues.filter((d) => d.date < today)],
    ["Nos próximos 7 dias", dues.filter((d) => d.date >= today && d.date <= week)],
    ["Depois, até 45 dias", dues.filter((d) => d.date > week)],
  ];
  const active = data.planned.filter((p) => p.active);
  const sum = (list: planner.Planned[]) => list.reduce((t, p) => t + planner.perMonth(p) * planner.rateOf(data, planner.currencyOf(data, p.accountId)), 0);
  const describe = (p: planner.Planned) => {
    const freq = frequencies.find((f) => f[0] === p.frequency)?.[1].toLowerCase() ?? "";
    if (p.remaining === null) return freq;
    const last = planner.nextDue(p, p.remaining - 1);
    return `${freq}, faltam ${p.remaining} (${planner.money(Math.abs(p.amount) * p.remaining)}), termina em ${monthShort[Number(last.slice(5, 7)) - 1]}/${last.slice(0, 4)}`;
  };

  return (
    <>
      <div className={s.tools} style={{ marginBottom: "var(--spacing-3)" }}>
        <button className={`${s.btn} ${s.main_btn}`} onClick={() => setForm(plannedForm(api))}>Nova conta ou parcela</button>
        <button className={s.btn} onClick={() => setForm(plannedForm(api, undefined, true))}>Novo recebimento</button>
      </div>
      <div className={s.grid}>
        <section className={s.card}>
          <h2>Vencimentos</h2>
          {!dues.length && <div className={s.empty}>Nada vencendo. Cadastre suas contas fixas e parcelas.</div>}
          {groups.filter(([, list]) => list.length).map(([title, list]) => (
            <div key={title}>
              <h3 className={c.day}><span>{title}</span><span>{planner.money(-list.reduce((t, d) => t + Math.min(0, d.brl), 0))} a pagar</span></h3>
              {list.map((d, i) => (
                <div key={i} className={`${c.item} ${d.plan ? c.tap : ""}`} onClick={(e) => { if (d.plan && !(e.target as HTMLElement).closest("button, a")) setForm(plannedForm(api, d.plan)); }}>
                  <Lead data={data} due={d} />
                  <div className={c.body}>{d.name}<div className={s.muted}>{when(d.date)} · {d.date < today ? <span className={c.late}>⚠ atrasada</span> : dueHint(data, d)}{d.plan?.check && " · confirmar valor"}</div></div>
                  <span className={`${c.value} ${d.amount > 0 ? s.good : ""}`}>{d.amount > 0 ? "+" : ""}{planner.money(d.amount, d.card?.currency ?? planner.currencyOf(data, d.plan?.accountId ?? null))}</span>
                  <Settle api={api} due={d} open={setForm} />
                </div>
              ))}
            </div>
          ))}
        </section>
        <section className={s.card}>
          <h2>Tudo que se repete</h2>
          {[["Contas fixas e parcelas", active.filter((p) => p.amount < 0)], ["Recebimentos", active.filter((p) => p.amount > 0)]].map(([title, list]) => (
            <div key={title as string}>
              <h3 className={c.day}><span>{title as string}</span><span>{planner.money(Math.abs(sum(list as planner.Planned[])))} por mês</span></h3>
              {(list as planner.Planned[]).map((p) => (
                <div key={p.id} className={`${c.rep} ${c.tap}`} onClick={(e) => { if (!(e.target as HTMLElement).closest("button, a")) setForm(plannedForm(api, p)); }}>
                  <div className={c.body}>{p.name}<div className={s.muted}>{describe(p)}</div></div>
                  <span className={c.value}>{planner.money(Math.abs(p.amount), planner.currencyOf(data, p.accountId))}</span>
                  {p.check && <div className={c.late} style={{ gridColumn: "1 / -1", fontWeight: 500 }}>Confirmar: {p.note}</div>}
                  <div className={c.actions}>
                    {p.check && <button className={`${s.btn} ${c.small}`} onClick={() => run(save("planned", { check: false }, p.id))}>Está certo</button>}
                    <button className={`${s.btn} ${c.small}`} onClick={() => setForm(plannedForm(api, p))}>Editar</button>
                    <button className={`${s.btn} ${c.small}`} onClick={() => confirm(`Encerrar "${p.name}"? Ela sai das previsões; o histórico fica.`) && run(save("planned", { active: false }, p.id))}>Encerrar</button>
                  </div>
                </div>
              ))}
            </div>
          ))}
        </section>
      </div>
      <FormDialog spec={form} close={() => setForm(null)} />
    </>
  );
}
