import React from "react";
import { useSearchParams } from "react-router";
import { planner } from "../helpers/planner";
import { type Api, run } from "../lib/forms";
import Laboratorio from "./Laboratorio";
import PossoComprar from "./PossoComprar";
import { Money } from "./fields";
import s from "../components/Shell.module.css";
import c from "./finance.module.css";

const modes = { facil: "Posso comprar?", quanto: "O que posso", livre: "Avançado" } as const;
const monthName = (day: string) => new Date(`${day.slice(0, 7)}-15T12:00`).toLocaleDateString("pt-BR", { month: "short", year: "numeric" }).replace(".", "");

/** a visão geral: o que cabe hoje e o que passa a caber */
function Quanto({ api }: { api: Api }) {
  const { data, save } = api;
  const prefs = data.prefs;
  const margin = prefs.margin ?? 0;
  const today = planner.today();
  const now = planner.surplus(data, 0);
  const f = planner.forecast(data, 90);
  const cash = Math.max(0, f.low.value - prefs.cushion);
  const ladder = planner.steps(data);
  const past = [1, 2, 3].map((n) => { const r = planner.range("month", planner.addMonths(today.slice(0, 8) + "01", -n)); const x = planner.flow(data, r.start, r.end); return x.income - x.expense; });
  const real = past.reduce((a, b) => a + b, 0) / past.length;
  const room = Math.max(0, ladder[0].value - margin);
  const set = (k: keyof planner.Prefs) => (v: number) => run(save("prefs", { [k]: v }, "main"));

  return (
    <>
      <div className={s.stats}>
        <div><span className={s.eyebrow}>À vista, hoje, sem faltar depois</span><b className={s.hero}>{planner.money(cash)}</b>{cash === 0 && <span className={s.muted}>O saldo chega a {planner.money(f.low.value)} em {planner.br(f.low.day)}.</span>}</div>
        <div><span className={s.eyebrow}>Parcela nova que cabe por mês</span><b className={s.hero}>{planner.money(room)}</b>{now.value < 0 && <span className={s.muted}>Hoje o plano já gasta {planner.money(-now.value)} a mais do que entra.</span>}</div>
      </div>
      <div className={s.grid}>
        <section className={s.card}>
          <h2>De onde sai esse número</h2>
          <dl className={c.sum}>
            <div><dt>Entra por mês</dt><dd>{planner.money(now.income)}</dd></div>
            <div><dt>Contas fixas e parcelas</dt><dd>− {planner.money(now.bills)}</dd></div>
            <div><dt>Limites de gasto</dt><dd>− {planner.money(now.envelopes)}</dd></div>
            {now.value - ladder[0].value > 0 && <div><dt>Guardado nas reservas</dt><dd>− {planner.money(now.value - ladder[0].value)}</dd></div>}
            <div><dt>Folga que você quer manter</dt><dd>− {planner.money(margin)}</dd></div>
            <div><dt>Sobra para parcela nova</dt><dd className={ladder[0].value - margin < 0 ? s.bad : ""}>{planner.money(ladder[0].value - margin)}</dd></div>
          </dl>
          <p className={real < now.value - 200 ? c.late : s.muted}>{real < now.value - 200 ? "⚠ " : ""}Na prática, a média dos últimos 3 meses foi {planner.money(real)} por mês.{real < now.value - 200 && " Menos que o plano: decida pela realidade."}</p>
          <div className={c.form}>
            <Money label="Folga por mês" value={prefs.margin} save={set("margin")} />
            <Money label="Saldo mínimo em conta" value={prefs.cushion} save={set("cushion")} />
            <Money label="Salário bruto (regra do banco)" value={prefs.gross} save={set("gross")} />
          </div>
        </section>
        <section className={s.card}>
          <h2>Quando sobra mais</h2>
          {ladder.map((x) => (
            <div key={x.k} className={c.item}>
              <div className={c.body}>{x.k === 0 ? "Mês que vem" : `A partir de ${monthName(x.month)}`}{x.ended.length > 0 && <div className={s.muted}>acaba: {x.ended.join(", ")}</div>}</div>
              <span className={`${c.value} ${x.value < 0 ? s.bad : ""}`}>{planner.money(x.value)} por mês</span>
            </div>
          ))}
          <p className={s.muted}>Considera as parcelas cadastradas em "A pagar". Se o salário mudar, edite lá.</p>
        </section>
      </div>
    </>
  );
}

export default function Simulador({ api }: { api: Api }) {
  const [params, setParams] = useSearchParams();
  const m = params.get("m");
  const mode: keyof typeof modes = m === "quanto" || m === "livre" ? m : "facil";
  return (
    <>
      <div className={s.tools} style={{ marginBottom: "var(--spacing-4)" }} role="group" aria-label="O que simular">
        {Object.entries(modes).map(([id, label]) => <button key={id} className={`${s.btn} ${mode === id ? s.on : ""}`} aria-pressed={mode === id} onClick={() => { setParams({ aba: "comprar", m: id }, { replace: true }); }}>{label}</button>)}
      </div>
      {mode === "quanto" ? <Quanto api={api} /> : mode === "livre" ? <Laboratorio api={api} /> : <PossoComprar api={api} />}
    </>
  );
}
