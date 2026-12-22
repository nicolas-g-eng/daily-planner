/* Um campo só: anotar gasto ou tarefa, ou achar qualquer coisa. */
import React, { useState } from "react";
import { useNavigate } from "react-router";
import { toast } from "sonner";
import { Dialog, DialogContent } from "./Dialog";
import { planner } from "../helpers/planner";
import { usePlanner } from "../helpers/usePlanner";
import p from "./Palette.module.css";

const fold = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const screens: [string, string][] = [["Hoje", "/"], ["Planos e metas", "/planos"], ["Mapas", "/mapas"], ["Hábitos e revisão", "/habitos"], ["Resumo das finanças", "/financas"], ["Contas a pagar", "/financas?aba=pagar"], ["Lançamentos", "/financas?aba=extrato"], ["Envelopes", "/financas?aba=envelopes"], ["Simulador: posso comprar?", "/financas?aba=comprar"], ["O que cabe no meu bolso", "/financas?aba=comprar&m=quanto"], ["Relatórios", "/financas?aba=relatorios"], ["Importar extrato", "/financas?aba=importar"], ["Contas, metas e listas", "/financas?aba=mais"], ["Ajustes", "/ajustes"]];
type Action = { label: string; hint: string; run: () => void | Promise<unknown> };

const Body = ({ close }: { close: () => void }) => {
  const { data, save } = usePlanner();
  const navigate = useNavigate();
  const [text, setText] = useState("");
  const [at, setAt] = useState(0);
  const q = fold(text.trim());
  const go = (to: string) => () => navigate(to);
  const actions: Action[] = [];
  if (data && q) {
    const spend = /\d/.test(q) ? planner.quick(data, text) : null;
    if (spend) {
      const account = data.accounts.find((a) => a.id === spend.accountId);
      actions.push({ label: `Lançar ${planner.money(spend.amount, account?.currency)} ${spend.note}`, hint: `${account?.name}, ${planner.br(spend.date)}`, run: () => save("records", { ...spend, payee: "", labels: [], voided: false }).then(() => toast.success("Lançado.")) });
    }
    actions.push({ label: `Nova tarefa para hoje: ${text.trim()}`, hint: "plano do dia", run: () => save("plans", { title: text.trim(), horizon: "day", due: planner.today(), area: "Pessoal", status: "open", progress: 0, notes: "", parentId: null }).then(() => toast.success("Planejado para hoje.")) });
  }
  const match = (s: string) => !q || fold(s).includes(q);
  screens.filter(([label]) => match(label)).forEach(([label, to]) => actions.push({ label, hint: "ir para", run: go(to) }));
  if (data && q.length > 1) {
    data.plans.filter((x) => match(x.title)).slice(0, 6).forEach((x) => actions.push({ label: x.title, hint: `plano, ${planner.br(x.due)}`, run: go(`/planos?dia=${x.due}&h=${x.horizon}`) }));
    data.maps.filter((m) => match(m.title) || m.nodes.some((n) => match(n.text))).slice(0, 4).forEach((m) => actions.push({ label: m.title, hint: "mapa", run: go("/mapas") }));
    data.records.filter((r) => !r.voided && match(`${r.payee} ${r.note}`)).slice(0, 6).forEach((r) => actions.push({ label: r.payee || r.note, hint: `${planner.money(r.amount, planner.currencyOf(data, r.accountId))}, ${planner.br(r.date)}`, run: go("/financas?aba=extrato") }));
  }
  const index = Math.min(at, actions.length - 1);
  const run = (a?: Action) => { if (!a) return; close(); void Promise.resolve(a.run()).catch(() => {}); };
  return (
    <>
      <input className={p.input} autoFocus value={text} placeholder="42,90 mercado, uma tarefa, ou o que procura" aria-label="Adicionar ou buscar" onChange={(e) => { setText(e.target.value); setAt(0); }}
        onKeyDown={(e) => {
          if (e.key === "Enter") { e.preventDefault(); run(actions[index]); }
          if (e.key === "ArrowDown") { e.preventDefault(); setAt(Math.min(actions.length - 1, index + 1)); }
          if (e.key === "ArrowUp") { e.preventDefault(); setAt(Math.max(0, index - 1)); }
        }} />
      <ul className={p.list}>
        {actions.map((a, i) => <li key={i}><button className={i === index ? p.on : ""} onClick={() => run(a)}><span>{a.label}</span><small>{a.hint}</small></button></li>)}
      </ul>
    </>
  );
};

export const Palette = ({ open, close }: { open: boolean; close: () => void }) => (
  <Dialog open={open} onOpenChange={(o) => !o && close()}>
    <DialogContent><Body close={close} /></DialogContent>
  </Dialog>
);
