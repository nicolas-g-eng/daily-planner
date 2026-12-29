/* Um jeito só de escolher período, usado no dinheiro, no extrato e no calendário. */
import React from "react";
import { planner } from "../helpers/planner";
import { DateField } from "./DateField";
import c from "../finance/finance.module.css";
import s from "./Shell.module.css";

export type Span = { id: string; from: string; to: string };
const first = () => planner.today().slice(0, 8) + "01";

export function span(id: string, from = "", to = ""): Span {
  const today = planner.today();
  if (id === "bymonth") { const d = (from || today).slice(0, 8) + "01"; return { id, from: d, to: planner.range("month", d).end }; }
  if (id === "year") return { id, from: today.slice(0, 4) + "-01-01", to: today };
  if (id === "range") return { id, from: from || today, to: to || from || today };
  if (id === "month") return { id, from: first(), to: planner.range("month", first()).end };
  if (id === "next") { const r = planner.range("month", planner.addMonths(first(), 1)); return { id, from: r.start, to: r.end }; }
  if (id === "last") { const r = planner.range("month", planner.addMonths(first(), -1)); return { id, from: r.start, to: r.end }; }
  if (id.startsWith("-")) return { id, from: planner.addDays(today, Number(id) + 1), to: today };
  return { id, from: today, to: planner.addDays(today, Number(id)) };
}

export const ahead: [string, string][] = [["month", "Este mês"], ["next", "Mês que vem"], ["bymonth", "Por mês"], ["7", "7 dias"], ["30", "30 dias"], ["90", "3 meses"], ["180", "6 meses"], ["365", "12 meses"], ["range", "Escolher datas"]];
export const back: [string, string][] = [["month", "Este mês"], ["last", "Mês passado"], ["bymonth", "Por mês"], ["-7", "Últimos 7 dias"], ["-30", "Últimos 30 dias"], ["year", "Este ano"], ["range", "Escolher datas"]];

const names = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];

/** `compact` troca os botões por uma caixa de escolha, para caber dentro de um quadro */
export const PeriodPick = ({ value, onChange, options = ahead, mode = "future", compact = false }: { value: Span; onChange: (v: Span) => void; options?: [string, string][]; mode?: "future" | "past"; compact?: boolean }) => {
  const choose = (id: string) => onChange(span(id, id === "bymonth" && value.from < first() && mode === "future" ? "" : value.from, value.to));
  const walk = (n: number) => onChange(span("bymonth", planner.addMonths(value.from.slice(0, 8) + "01", n)));
  // olhando para frente não se volta antes deste mês; olhando para trás não se passa dele
  const stop = (n: number) => (mode === "future" ? n < 0 && value.from <= first() : n > 0 && value.from >= first());
  return (
    <div style={{ marginBottom: "var(--spacing-3)" }}>
      {compact ? (
        <select className={s.field} style={{ maxWidth: "100%" }} aria-label="Período" value={value.id} onChange={(e) => choose(e.target.value)}>{options.map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select>
      ) : (
        <div role="group" aria-label="Período" style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
          {options.map(([id, label]) => <button key={id} type="button" aria-pressed={value.id === id} className={`${c.chip} ${value.id === id ? c.chipOn : ""}`} style={{ padding: "7px 12px", fontSize: "0.82rem" }} onClick={() => choose(id)}>{label}</button>)}
        </div>
      )}
      {value.id === "bymonth" && <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 8, marginTop: 8 }}>
        <button type="button" className={s.btn} disabled={stop(-1)} onClick={() => walk(-1)} aria-label="Mês anterior">‹</button>
        <b style={{ flex: 1, maxWidth: "12rem", textAlign: "center" }} aria-live="polite">{names[Number(value.from.slice(5, 7)) - 1]} de {value.from.slice(0, 4)}</b>
        <button type="button" className={s.btn} disabled={stop(1)} onClick={() => walk(1)} aria-label="Próximo mês">›</button>
      </div>}
      {value.id === "range" && <div style={{ display: "flex", flexWrap: "wrap", gap: 12, marginTop: 8, alignItems: "flex-start" }}>
        <div><small>De</small><DateField label="De" mode={mode} value={value.from} onChange={(v) => v && onChange({ id: "range", from: v, to: value.to < v ? v : value.to })} /></div>
        <div><small>Até</small><DateField label="Até" mode={mode} value={value.to} onChange={(v) => v && onChange({ id: "range", from: value.from > v ? v : value.from, to: v })} /></div>
      </div>}
    </div>
  );
};
