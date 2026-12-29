/* Um campo só: anotar gasto ou tarefa, ou achar qualquer coisa. */
import React, { useState } from "react";
import { useNavigate } from "react-router";
import { toast } from "sonner";
import { Dialog, DialogContent } from "./Dialog";
import { planner } from "../helpers/planner";
import { usePlanner } from "../helpers/usePlanner";
import { RecordSheet, type Entry } from "./RecordSheet";
import { FormDialog, type FormSpec } from "./FormDialog";
import { plannedForm, planForm, type Api } from "../lib/forms";
import { ArrowDownCircle, ArrowUpCircle, ArrowLeftRight, CalendarClock, ListTodo, Landmark, CalendarCheck, CalendarDays, PiggyBank } from "lucide-react";
import p from "./Palette.module.css";
import { useMe, scope } from "../helpers/people";

const fold = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const screens: [string, string][] = [["Nós", "/"], ["Calendário", "/calendario"], ["Planos", "/planos"], ["Metas e compras", "/metas"], ["Hábitos e revisão", "/habitos"], ["Resumo das finanças", "/financas"], ["Contas a pagar", "/financas?aba=pagar"], ["Lançamentos", "/financas?aba=extrato"], ["Limites de gasto", "/financas?aba=envelopes"], ["Posso comprar?", "/financas?aba=comprar"], ["O que cabe no meu bolso", "/financas?aba=comprar&m=quanto"], ["Gráficos", "/financas?aba=relatorios"], ["Importar extrato", "/financas?aba=importar"], ["Contas, metas e listas", "/financas?aba=mais"], ["Ajustes", "/ajustes"]];
type Action = { label: string; hint: string; run: () => void | Promise<unknown> };

type Start = "out" | "in" | "topay" | "toget" | "date" | "task" | "goal" | "transfer" | "account";
const choices: [Start, string, string, typeof ListTodo][] = [
  ["out", "Gastei", "já paguei algo", ArrowUpCircle], ["in", "Recebi", "já entrou dinheiro", ArrowDownCircle],
  ["topay", "Vou pagar", "conta ou parcela", CalendarClock], ["toget", "Vou receber", "salário, alguém me deve", CalendarCheck],
  ["date", "Marcar data", "aniversário, encontro", CalendarDays], ["task", "Coisa pra fazer", "com prazo", ListTodo],
  ["goal", "Meta ou compra", "algo para juntar", PiggyBank], ["transfer", "Passei de conta", "de uma para outra", ArrowLeftRight],
  ["account", "Banco ou cartão", "cadastrar conta", Landmark],
];

const Body = ({ close, start }: { close: () => void; start: (k: Start) => void }) => {
  const { data, save } = usePlanner();
  const { me } = useMe();
  const navigate = useNavigate();
  const [text, setText] = useState("");
  const [at, setAt] = useState(0);
  const q = fold(text.trim());
  const go = (to: string) => () => navigate(to);
  const actions: Action[] = [];
  if (data && q) {
    const spend = /\d/.test(q) ? planner.quick(scope(data, me), text) : null;
    if (spend) {
      const account = data.accounts.find((a) => a.id === spend.accountId);
      actions.push({ label: `Lançar ${planner.money(spend.amount, account?.currency)} ${spend.note}`, hint: `${account?.name}, ${planner.br(spend.date)}`, run: () => save("records", { ...spend, owner: me, payee: "", labels: [], voided: false }).then(() => toast.success("Lançado.")) });
    }
    actions.push({ label: `Nova tarefa para hoje: ${text.trim()}`, hint: "plano do dia", run: () => save("plans", { title: text.trim(), horizon: "day", due: planner.today(), area: "Pessoal", status: "open", progress: 0, notes: "", parentId: null, owner: me }).then(() => toast.success("Planejado para hoje.")) });
  }
  const match = (s: string) => !q || fold(s).includes(q);
  screens.filter(([label]) => match(label)).forEach(([label, to]) => actions.push({ label, hint: "ir para", run: go(to) }));
  if (data && q.length > 1) {
    data.plans.filter((x) => match(x.title)).slice(0, 6).forEach((x) => actions.push({ label: x.title, hint: `plano, ${planner.br(x.due)}`, run: go(`/planos?dia=${x.due}&h=${x.horizon}`) }));
    data.records.filter((r) => !r.voided && match(`${r.payee} ${r.note}`)).slice(0, 6).forEach((r) => actions.push({ label: r.payee || r.note, hint: `${planner.money(r.amount, planner.currencyOf(data, r.accountId))}, ${planner.br(r.date)}`, run: go("/financas?aba=extrato") }));
  }
  const index = Math.min(at, actions.length - 1);
  const run = (a?: Action) => { if (!a) return; close(); void Promise.resolve(a.run()).catch(() => {}); };
  return (
    <>
      <h2 className={p.title}>O que tu quer anotar?</h2>
      <div className={p.choices}>
        {choices.map(([k, label, hint, Icon]) => <button type="button" key={k} onClick={() => start(k)}><Icon size={22} aria-hidden="true" /><b>{label}</b><small>{hint}</small></button>)}
      </div>
      <input className={p.input} value={text} placeholder="ou digite: 42,90 mercado, ou o que procura" aria-label="Adicionar ou buscar" onChange={(e) => { setText(e.target.value); setAt(0); }}
        onKeyDown={(e) => {
          if (e.key === "Enter") { e.preventDefault(); run(actions[index]); }
          if (e.key === "ArrowDown") { e.preventDefault(); setAt(Math.min(actions.length - 1, index + 1)); }
          if (e.key === "ArrowUp") { e.preventDefault(); setAt(Math.max(0, index - 1)); }
        }} />
      {q && <ul className={p.list}>
        {actions.map((a, i) => <li key={i}><button className={i === index ? p.on : ""} onClick={() => run(a)}><span>{a.label}</span><small>{a.hint}</small></button></li>)}
      </ul>}
    </>
  );
};

export const Palette = ({ open, close }: { open: boolean; close: () => void }) => {
  const { data, act, save } = usePlanner();
  const navigate = useNavigate();
  const { me } = useMe();
  const [entry, setEntry] = useState<Entry>(null);
  const [form, setForm] = useState<FormSpec>(null);
  const api: Api | null = data ? { data, act, save } : null;
  const start = (k: Start) => {
    close();
    if (!api) return;
    if (k === "date") { navigate("/calendario?novo=1"); return; }
    if (k === "goal") { navigate("/metas?novo=1"); return; }
    if (k === "task") { setForm(planForm(api, { owner: me })); return; }
    if (k === "account" || !api.data.accounts.length) { navigate("/financas?aba=mais&novo=conta"); return; }
    if (k === "topay" || k === "toget") setForm(plannedForm(api, undefined, k === "toget"));
    else setEntry({ kind: k });
  };
  return (
    <>
      <Dialog open={open} onOpenChange={(o) => !o && close()}>
        <DialogContent><Body close={close} start={start} /></DialogContent>
      </Dialog>
      {api && <RecordSheet api={api} entry={entry} close={() => setEntry(null)} />}
      <FormDialog spec={form} close={() => setForm(null)} />
    </>
  );
};
