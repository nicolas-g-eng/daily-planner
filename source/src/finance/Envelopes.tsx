import React, { useState } from "react";
import { planner } from "../helpers/planner";
import { FormDialog, type FormSpec, type Field } from "../components/FormDialog";
import { Meter } from "../components/Charts";
import { type Api, run, accOptions, catOptions, catName } from "../lib/forms";
import s from "../components/Shell.module.css";
import c from "./finance.module.css";

const periods: [string, string][] = [["week", "por semana"], ["month", "por mês"], ["year", "por ano"]];

import { ownerOptions, ownerOf, useMe } from "../helpers/people";
import { usePlanner } from "../helpers/usePlanner";

export default function Envelopes({ api }: { api: Api }) {
  const { me } = useMe();
  // o recorte por pessoa limita as contas só para a soma; a edição parte do envelope como foi salvo
  const all = usePlanner().data;
  const { data, save } = api;
  const [form, setForm] = useState<FormSpec>(null);
  const today = planner.today();
  const list = data.budgets.filter((b) => !b.archived);
  const month = list.filter((b) => b.period === "month");
  const total = month.reduce((t, b) => t + b.amount, 0);
  const used = month.reduce((t, b) => t + planner.spent(data, b), 0);
  const fields: Field[] = [{ name: "owner", label: "De quem", type: "select", options: ownerOptions(data) },
    { name: "name", label: "Nome" },
    { name: "amount", label: "Quanto separar", type: "money" },
    { name: "period", label: "Período", type: "select", options: periods },
    { name: "categoryIds", label: "Categorias que contam (nenhuma = todas)", type: "multi", options: catOptions(data) },
    { name: "accountIds", label: "Contas que contam (nenhuma = todas)", type: "multi", options: accOptions(data) },
    { name: "labels", label: "Só lançamentos com o rótulo", optional: true },
  ];
  const edit = (b?: planner.Budget) => setForm({
    title: b ? "Editar envelope" : "Novo envelope",
    fields,
    initial: b ? { ...b, owner: ownerOf(b), accountIds: all?.budgets.find((x) => x.id === b.id)?.accountIds ?? [], labels: b.labels.join(", ") } : { period: "month", owner: me },
    onSubmit: ({ labels, ...v }) => save("budgets", { ...v, labels: String(labels).split(",").map((x) => x.trim()).filter(Boolean), archived: false }, b?.id),
  });

  return (
    <>
      <div className={s.stats}>
        <div><span className={s.eyebrow}>Separado por mês</span><b className={s.big}>{planner.money(total)}</b></div>
        <div><span className={s.eyebrow}>Já gasto neste mês</span><b className={s.big}>{planner.money(used)}</b></div>
        <div><span className={s.eyebrow}>Ainda dá para gastar neles</span><b className={s.big}>{planner.money(month.reduce((t, b) => t + Math.max(0, b.amount - planner.spent(data, b)), 0))}</b></div>
      </div>
      <p className={s.muted}>Envelope é só para gasto que varia, como comida e combustível. Conta com valor e data certos vai em "A pagar".</p>
      <button className={`${s.btn} ${s.main_btn}`} onClick={() => edit()}>Novo envelope</button>
      <div className={s.grid} style={{ marginTop: "var(--spacing-3)" }}>
        {list.map((b) => {
          const value = planner.spent(data, b);
          const rest = b.amount - value;
          const period = planner.range(b.period, today);
          const left = Math.round((Date.parse(period.end) - Date.parse(today)) / 86_400_000) + 1;
          const history = [3, 2, 1].map((n) => planner.spent(data, b, b.period === "week" ? planner.addDays(today, -7 * n) : planner.addMonths(today.slice(0, 8) + "01", b.period === "year" ? -12 * n : -n)));
          const past = history.filter((v) => v > 0);
          return (
            <section key={b.id} className={`${s.card} ${c.tap}`} onClick={(e) => { if (!(e.target as HTMLElement).closest("button")) edit(b); }}>
              <h2>{b.name}<span>{periods.find((p) => p[0] === b.period)?.[1]}</span></h2>
              <b className={`${s.big} ${rest < 0 ? s.bad : ""}`}>{rest < 0 ? `▼ passou ${planner.money(-rest)}` : `restam ${planner.money(rest)}`}</b>
              <Meter value={value} max={b.amount} />
              <p className={s.muted}>{planner.money(value)} de {planner.money(b.amount)}.{rest > 0 && ` ${planner.money(rest / left)} por dia nos ${left} dias que faltam.`}{past.length > 0 && ` Média antes: ${planner.money(past.reduce((a, x) => a + x, 0) / past.length)}.`}</p>
              <p className={s.muted}>{[b.categoryIds.map((id) => catName(data, id)).join(", "), b.labels.map((l) => `#${l}`).join(" ")].filter(Boolean).join(" · ") || "Todas as categorias"}</p>
              <div className={s.tools}><button className={s.btn} onClick={() => edit(b)}>Editar</button><button className={s.btn} onClick={() => run(save("budgets", { archived: true }, b.id))}>Arquivar</button></div>
            </section>
          );
        })}
      </div>
      <p className={c.rows} />
      <FormDialog spec={form} close={() => setForm(null)} />
    </>
  );
}
