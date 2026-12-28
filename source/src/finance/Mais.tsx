import { useSearchParams } from "react-router";
import React, { useEffect, useState } from "react";
import { toast } from "sonner";
import { planner } from "../helpers/planner";
import { FormDialog, type FormSpec, type Field } from "../components/FormDialog";
import { Viewer } from "../components/Attachments";
import { Meter } from "../components/Charts";
import { fetchRate, updateRates } from "../lib/store";
import { type Api, run, accOptions } from "../lib/forms";
import s from "../components/Shell.module.css";
import c from "./finance.module.css";

const types: [string, string][] = [["conta", "Conta"], ["dinheiro", "Dinheiro"], ["cartao", "Cartão de crédito"], ["investimento", "Investimento"]];

import { ownerOptions, ownerOf, personName, useMe } from "../helpers/people";

export default function Mais({ api }: { api: Api }) {
  const { data, save } = api;
  const { me: device } = useMe();
  // com o filtro numa pessoa, o que for criado aqui já nasce dela
  const me = (() => { try { const f = sessionStorage.getItem("nk-fin"); return f && f !== "ab" ? f : device; } catch { return device; } })();
  const whose: Field = { name: "owner", label: "De quem", type: "select", options: ownerOptions(data) };
  const [form, setForm] = useState<FormSpec>(null);
  const today = planner.today();
  const foreign = [...new Set(data.accounts.filter((a) => !a.archived && a.currency !== "BRL").map((a) => a.currency))];
  const simple = (title: string, entity: "accounts" | "categories" | "moneyGoals" | "items" | "rates", fields: Field[], initial?: Record<string, unknown>, id?: string, extra: Record<string, unknown> = {}) =>
    setForm({ title, fields, initial, onSubmit: (v) => save(entity, { ...v, ...extra }, id) });

  const banks: [string, string, string?][] = [["Itaú", "#c65d12"], ["Nubank", "#7c3aed"], ["Inter", "#ea7a0c"], ["Caixa", "#1d6fd1"], ["Banco do Brasil", "#b08900"], ["Santander", "#c22b2b"], ["Bradesco", "#b3263e"], ["Mercado Pago", "#0b8fd6"], ["Carteira", "#2f7d4f", "dinheiro"]];
  const accountForm = (): FormSpec => ({
    title: "Nova conta ou cartão",
    again: true,
    fields: [
      { name: "owner", label: "De quem", type: "select", options: ownerOptions(data) },
      { name: "type", label: "Tipo", type: "select", options: types },
      { name: "name", label: "Nome", suggest: banks.map(([label, color, type]) => ({ label, set: { color, ...(type ? { type } : {}) } })) },
      { name: "initial", label: "Saldo de hoje (no cartão, a fatura com sinal de menos)", type: "money", optional: true },
      { name: "dueDay", label: "Dia do vencimento da fatura", type: "number", optional: true, quick: [[5, "5"], [10, "10"], [15, "15"], [20, "20"]], show: (v) => v.type === "cartao" },
      { name: "currency", label: "Moeda", type: "select", more: true, options: planner.currencies.map((x) => [x, x]) },
      { name: "rate", label: "Cotação em R$ (vazio = buscar a de hoje)", type: "money", more: true, show: (v) => v.currency !== "BRL" },
      { name: "color", label: "Cor", type: "hidden" },
    ],
    initial: { owner: me, type: "conta", currency: "BRL", color: "#1fc16f" },
    onSubmit: async ({ rate, ...v }) => {
      const currency = String(v.currency || "BRL");
      if (currency !== "BRL") {
        let value = Number(rate);
        if (!(value > 0)) value = await fetchRate(currency).catch((e) => { toast.error("Não consegui a cotação. Digite-a no campo."); throw e; });
        await save("rates", { rate: value, date: today }, currency);
      }
      await save("accounts", { ...v, currency, color: v.color || "#1fc16f", dueDay: v.dueDay ?? undefined, archived: false });
    },
  });
  const newAccount = () => setForm(accountForm());
  const [params, setParams] = useSearchParams();
  useEffect(() => {
    if (params.get("novo") !== "conta") return;
    newAccount();
    params.delete("novo");
    setParams(params, { replace: true });
  }, [params]);
  const goalFields: Field[] = [whose, { name: "kind", label: "Tipo", type: "select", options: [["goal", "Juntar dinheiro"], ["i_owe", "Eu devo"], ["owed_me", "Me devem"]] }, { name: "target", label: "Valor total", type: "money" }, { name: "name", label: "Nome ou pessoa", suggest: ["Reserva de emergência", "Viagem", "Carro", "Casa", "Presente"].map((label) => ({ label })) }, { name: "current", label: "Já guardado ou pago", type: "money", optional: true }, { name: "due", label: "Prazo", type: "date", optional: true }, { name: "note", label: "Observação", more: true }];
  const itemFields: Field[] = [{ name: "kind", label: "Lista", type: "select", options: [["shop", "Compras"], ["warranty", "Garantias"]] }, { name: "name", label: "O que é" }, { name: "price", label: "Preço", type: "money", optional: true }, { name: "until", label: "Garantia vai até", type: "date", optional: true }, { name: "note", label: "Observação", optional: true }, { name: "attachments", label: "Nota fiscal", type: "files", optional: true }];
  const goals = data.moneyGoals;
  const items = data.items.filter((i) => !i.archived && i.kind !== "wish" && i.kind !== "cenario");

  return (
    <div className={s.flow}>
      <section className={s.card}>
        <h2>Contas e cartões<button className={s.btn} onClick={newAccount}>Nova conta</button></h2>
        {data.accounts.map((a) => { const b = planner.balance(data, a); return (
          <div key={a.id} className={c.item}>
            <div className={`${c.body} ${a.archived ? c.off : ""}`}>{a.name}<div className={s.muted}>{personName(data, ownerOf(a))}, {types.find((t) => t[0] === a.type)?.[1]}{a.type === "cartao" && `, fatura vence dia ${a.dueDay ?? 10}`}</div></div>
            <span className={`${c.value} ${b < 0 ? s.bad : ""}`}>{planner.money(b, a.currency)}</span>
            <button className={s.btn} onClick={() => simple("Editar conta", "accounts", [{ name: "name", label: "Nome" }, whose, { name: "type", label: "Tipo", type: "select", options: types }, { name: "initial", label: "Saldo inicial", type: "money" }, { name: "dueDay", label: "Dia do vencimento (só cartão)", type: "number", optional: true }], { ...a, owner: ownerOf(a) }, a.id)}>Editar</button>
            <button className={s.btn} onClick={() => run(save("accounts", { archived: !a.archived }, a.id))}>{a.archived ? "Reativar" : "Arquivar"}</button>
          </div>
        ); })}
      </section>
      <section className={s.card}>
        <h2>Metas e dívidas<button className={s.btn} onClick={() => simple("Nova meta ou dívida", "moneyGoals", goalFields, { owner: me, kind: "goal" }, undefined, { closed: false })}>Adicionar</button></h2>
        {!goals.length && <div className={s.empty}>Reserva de emergência, viagem, empréstimos.</div>}
        {goals.map((g) => (
          <div key={g.id} className={c.item}>
            <div className={c.body}>{g.closed ? "✓ " : ""}{g.name} <span className={s.muted}>({personName(data, ownerOf(g))})</span>{g.target > 0 && <Meter value={g.current} max={g.target} over={false} />}<div className={s.muted}>{g.kind === "i_owe" ? "Devo" : g.kind === "owed_me" ? "Me devem" : "Guardar"}: {planner.money(g.current)}{g.target > 0 ? ` de ${planner.money(g.target)}` : ", sem valor-alvo definido"}{g.note && `. ${g.note}`}{g.due && `, até ${planner.br(g.due)}`}{g.kind === "goal" && g.due && g.due > today && !g.closed && ` (${planner.money(Math.max(0, g.target - g.current) / Math.max(1, Math.ceil((Date.parse(g.due) - Date.parse(today)) / (30.4 * 86_400_000))))} por mês)`}</div></div>
            <button className={s.btn} onClick={() => simple("Atualizar", "moneyGoals", goalFields, { ...g, owner: ownerOf(g) }, g.id)}>Editar</button>
            <button className={s.btn} onClick={() => run(save("moneyGoals", { closed: !g.closed }, g.id))}>{g.closed ? "Reabrir" : "Concluir"}</button>
          </div>
        ))}
      </section>
      <section className={s.card}>
        <h2>Lista de compras e garantias<button className={s.btn} onClick={() => simple("Novo item", "items", itemFields, {}, undefined, { done: false, archived: false })}>Adicionar</button></h2>
        {!items.length && <div className={s.empty}>Anote o que precisa comprar e guarde a nota do que tem garantia.</div>}
        {items.map((i) => (
          <div key={i.id} className={c.item}>
            <div className={`${c.body} ${i.done ? c.off : ""}`}>{i.name}<div className={s.muted}>{i.kind === "warranty" ? (i.until ? (i.until < today ? `Garantia acabou em ${planner.br(i.until)}` : `Garantia até ${planner.br(i.until)}`) : "Garantia") : "Comprar"}{i.note && `, ${i.note}`}</div></div>
            {i.price > 0 && <span className={c.value}>{planner.money(i.price)}</span>}
            <Viewer items={i.attachments} />
            <button className={s.btn} onClick={() => simple("Editar item", "items", itemFields, i, i.id)}>Editar</button>
            {i.kind === "shop" && <button className={s.btn} onClick={() => run(save("items", { done: !i.done }, i.id))}>{i.done ? "Desfazer" : "Comprei"}</button>}
            <button className={s.btn} onClick={() => run(save("items", { archived: true }, i.id))}>Arquivar</button>
          </div>
        ))}
      </section>
      <section className={s.card}>
        <h2>Categorias<button className={s.btn} onClick={() => simple("Nova categoria", "categories", [{ name: "name", label: "Nome" }, { name: "grp", label: "Grupo" }, { name: "nature", label: "Natureza", type: "select", options: [["must", "Obrigatório"], ["need", "Necessário"], ["want", "Desejo"], ["none", "Nenhuma"]] }], {}, undefined, { color: "#9a9ea7", archived: false })}>Nova categoria</button></h2>
        <div style={{ maxHeight: "22rem", overflowY: "auto" }}>
          {data.categories.filter((x) => !x.archived).map((x) => <div key={x.id} className={c.item}><div className={c.body}>{x.name}<div className={s.muted}>{x.grp}</div></div><button className={s.btn} onClick={() => simple("Editar categoria", "categories", [{ name: "name", label: "Nome" }, { name: "grp", label: "Grupo" }, { name: "nature", label: "Natureza", type: "select", options: [["must", "Obrigatório"], ["need", "Necessário"], ["want", "Desejo"], ["none", "Nenhuma"]] }], x, x.id)}>Editar</button></div>)}
        </div>
      </section>
      {foreign.length > 0 && (
        <section className={s.card}>
          <h2>Cotações<button className={s.btn} onClick={() => void updateRates().then((n) => (n ? toast.success("Cotações atualizadas.") : toast.error("Sem cotação nova agora.")))}>Atualizar</button></h2>
          {foreign.map((x) => { const r = data.rates.find((y) => y.id === x); return <div key={x} className={c.item}><div className={c.body}>1 {x}{r && <div className={s.muted}>{planner.br(r.date)}</div>}</div><span className={c.value}>{planner.money(r?.rate ?? 0)}</span><button className={s.btn} onClick={() => simple(`Cotação de ${x}`, "rates", [{ name: "rate", label: "R$ por 1 unidade", type: "money" }], { rate: r?.rate }, x, { date: today })}>Editar</button></div>; })}
        </section>
      )}
      <FormDialog spec={form} close={() => setForm(null)} />
    </div>
  );
}
