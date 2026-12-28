/* Tudo que está planejado para entrar, num lugar só: o que falta e o que já chegou no mês. */
import React, { useState } from "react";
import { toast } from "sonner";
import { Plus } from "lucide-react";
import { planner } from "../helpers/planner";
import { FormDialog, type FormSpec } from "../components/FormDialog";
import { type Api, run, plannedForm, payForm } from "../lib/forms";
import { config } from "../lib/config";
import s from "../components/Shell.module.css";
import k from "./Receber.module.css";

const months = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const short = (iso: string) => `${Number(iso.slice(8, 10))}/${iso.slice(5, 7)}`;

export default function Receber({ api }: { api: Api }) {
  const { data, act, save } = api;
  const [form, setForm] = useState<FormSpec>(null);
  const [days, setDays] = useState(config().receiveDays);
  const today = planner.today();
  const month = today.slice(0, 7);

  const due = planner.dues(data, planner.addDays(today, days)).filter((d) => d.amount > 0);
  const debts = data.moneyGoals.filter((g) => !g.closed && g.kind === "owed_me" && g.target > g.current);
  const got = data.records.filter((r) => !r.voided && r.amount > 0 && r.id.startsWith("pay-") && r.date.startsWith(month));
  const total = due.reduce((t, d) => t + d.brl, 0) + debts.reduce((t, g) => t + g.target - g.current, 0);
  const groups = [...new Set(due.map((d) => (d.date < today ? "late" : d.date.slice(0, 7))))];

  /** um toque confirma pelo valor e data de hoje; dá para desfazer */
  const receive = (p: planner.Planned) => {
    const before = { nextDate: p.nextDate, remaining: p.remaining, active: true };
    const id = `pay-${p.id}-${p.nextDate}`;
    const done = () => toast.success(`Recebido: ${p.name}.`, { action: { label: "Desfazer", onClick: () => run(save("records", { voided: true }, id).then(() => save("planned", before, p.id))) } });
    // valor que muda (salário, vale): confere antes
    const spec = p.check ? payForm(api, p) : null;
    if (spec) setForm({ ...spec, onSubmit: (v) => spec.onSubmit(v).then(done) });
    else run(act({ op: "pay", id: p.id, date: today }).then(done));
  };

  return (
    <section className={s.card}>
      <h2>A receber<select className={s.field} value={days} onChange={(e) => setDays(Number(e.target.value))} aria-label="Período a receber"><option value={15}>15 dias</option><option value={45}>45 dias</option><option value={90}>3 meses</option><option value={185}>6 meses</option></select></h2>
      <b className={`${s.big} ${s.good}`}>{planner.money(total)}</b>
      <span className={s.muted}>para entrar nos próximos {days} dias</span>
      {!due.length && !debts.length && <div className={s.empty}>Nada previsto para entrar.</div>}
      {groups.map((g) => {
        const list = due.filter((d) => (d.date < today ? "late" : d.date.slice(0, 7)) === g);
        return (
          <div key={g}>
            <h3 className={`${k.head} ${g === "late" ? s.bad : ""}`}><span>{g === "late" ? "⚠ Atrasado" : months[Number(g.slice(5, 7)) - 1]}</span><span>{planner.money(list.reduce((t, d) => t + d.brl, 0))}</span></h3>
            {list.map((d, i) => (
              <div key={`${d.plan!.id}-${d.date}-${i}`} className={k.row}>
                <button type="button" className={k.what} onClick={() => setForm(plannedForm(api, d.plan!))}><b>{d.name}</b><small>{short(d.date)}{d.plan!.check ? ", confirmar valor" : ""}</small></button>
                <span className={k.value}>{planner.money(d.amount, planner.currencyOf(data, d.plan!.accountId))}</span>
                {d.first && d.date <= planner.addDays(today, 10) ? <button className={`${s.btn} ${k.act}`} onClick={() => receive(d.plan!)}>Recebi</button> : <span className={k.act} />}
              </div>
            ))}
          </div>
        );
      })}
      {debts.length > 0 && <div><h3 className={k.head}><span>Me devem</span></h3>{debts.map((g) => <div key={g.id} className={k.row}><span className={k.what}><b>{g.name}</b>{g.due && <small>até {planner.br(g.due)}</small>}</span><span className={k.value}>{planner.money(g.target - g.current)}</span><button className={`${s.btn} ${k.act}`} onClick={() => run(save("moneyGoals", { closed: true, current: g.target }, g.id))}>Recebi</button></div>)}</div>}
      {got.length > 0 && <details className={k.got}><summary>Já recebido neste mês: {planner.money(got.reduce((t, r) => t + planner.inBRL(data, r), 0))}</summary>{got.map((r) => <div key={r.id} className={k.row}><span className={k.what}><b>✓ {r.note || r.payee}</b><small>{short(r.date)}</small></span><span className={`${k.value} ${s.good}`}>{planner.money(r.amount, planner.currencyOf(data, r.accountId))}</span></div>)}</details>}
      <div className={s.tools} style={{ marginTop: "var(--spacing-3)" }}><button className={s.btn} onClick={() => setForm(plannedForm(api, undefined, true))}><Plus size={14} /> Algo a receber</button></div>
      <FormDialog spec={form} close={() => setForm(null)} />
    </section>
  );
}
