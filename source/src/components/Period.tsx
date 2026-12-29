/* Um jeito só de escolher período, usado no dinheiro, no extrato e no calendário. */
import React from "react";
import { planner } from "../helpers/planner";
import { DateField } from "./DateField";
import c from "../finance/finance.module.css";

export type Span = { id: string; from: string; to: string };
const first = () => planner.today().slice(0, 8) + "01";

export function span(id: string, from = "", to = ""): Span {
  const today = planner.today();
  if (id === "range") return { id, from: from || today, to: to || from || today };
  if (id === "month") return { id, from: first(), to: planner.range("month", first()).end };
  if (id === "next") { const r = planner.range("month", planner.addMonths(first(), 1)); return { id, from: r.start, to: r.end }; }
  if (id === "last") { const r = planner.range("month", planner.addMonths(first(), -1)); return { id, from: r.start, to: r.end }; }
  if (id.startsWith("-")) return { id, from: planner.addDays(today, Number(id) + 1), to: today };
  return { id, from: today, to: planner.addDays(today, Number(id)) };
}

export const ahead: [string, string][] = [["7", "7 dias"], ["30", "30 dias"], ["90", "3 meses"], ["180", "6 meses"], ["month", "Este mês"], ["next", "Mês que vem"], ["range", "Escolher datas"]];
export const back: [string, string][] = [["month", "Este mês"], ["last", "Mês passado"], ["-7", "Últimos 7 dias"], ["-30", "Últimos 30 dias"], ["range", "Escolher datas"]];

export const PeriodPick = ({ value, onChange, options = ahead, mode = "future" }: { value: Span; onChange: (v: Span) => void; options?: [string, string][]; mode?: "future" | "past" }) => (
  <div style={{ marginBottom: "var(--spacing-3)" }}>
    <div role="group" aria-label="Período" style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
      {options.map(([id, label]) => <button key={id} type="button" aria-pressed={value.id === id} className={`${c.chip} ${value.id === id ? c.chipOn : ""}`} style={{ padding: "7px 12px", fontSize: "0.82rem" }} onClick={() => onChange(span(id, value.from, value.to))}>{label}</button>)}
    </div>
    {value.id === "range" && <div style={{ display: "flex", flexWrap: "wrap", gap: 12, marginTop: 8, alignItems: "flex-start" }}>
      <div><small>De</small><DateField label="De" mode={mode} value={value.from} onChange={(v) => v && onChange({ id: "range", from: v, to: value.to < v ? v : value.to })} /></div>
      <div><small>Até</small><DateField label="Até" mode={mode} value={value.to} onChange={(v) => v && onChange({ id: "range", from: value.from > v ? v : value.from, to: v })} /></div>
    </div>}
  </div>
);
