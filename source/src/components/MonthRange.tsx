/* Período em meses, para as simulações. 0 = este mês, 1 = mês que vem. */
import React from "react";
import { planner } from "../helpers/planner";
import c from "../finance/finance.module.css";
import s from "./Shell.module.css";

export type Range = { id: string; a: number; b: number };
const names = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
const first = () => planner.today().slice(0, 8) + "01";
export const monthValue = (i: number) => planner.addMonths(first(), i).slice(0, 7);
export const monthOffset = (ym: string) => { const t = first(); return (Number(ym.slice(0, 4)) - Number(t.slice(0, 4))) * 12 + Number(ym.slice(5, 7)) - Number(t.slice(5, 7)); };

/** transforma a escolha em primeiro e último mês; `end` é o mês em que a compra termina */
export function resolve(v: Range, min: number, max: number, end?: number): [number, number] {
  const fit = (n: number) => Math.min(max, Math.max(min, n));
  if (v.id === "este") return [fit(0), fit(0)];
  if (v.id === "prox") return [fit(1), fit(1)];
  if (v.id === "mes") return [fit(v.a), fit(v.a)];
  if (v.id === "fim") return [min, fit(end ?? 12)];
  if (v.id === "datas") return [fit(Math.min(v.a, v.b)), fit(Math.max(v.a, v.b))];
  return [min, fit(min + Number(v.id) - 1)];
}

export default function MonthRange({ value, onChange, min = 1, max = 120, end }: { value: Range; onChange: (v: Range) => void; min?: number; max?: number; end?: number }) {
  const [a, b] = resolve(value, min, max, end);
  const options: [string, string][] = [...(min === 0 ? [["este", "Este mês"] as [string, string]] : []), ["prox", "Mês que vem"], ["mes", "Por mês"], ["3", "3 meses"], ["6", "6 meses"], ["12", "12 meses"], ["24", "2 anos"], ["60", "5 anos"], ...(end !== undefined ? [["fim", "Até acabar"] as [string, string]] : []), ["datas", "Escolher meses"]];
  const field = (label: string, n: number, set: (n: number) => void) => (
    <label style={{ display: "grid", gap: 4, fontSize: "0.8rem", flex: "1 1 9rem" }}>{label}<input type="month" className={s.field} style={{ width: "100%", minWidth: 0 }} min={monthValue(min)} max={monthValue(max)} value={monthValue(n)} onChange={(e) => e.target.value && set(monthOffset(e.target.value))} /></label>
  );
  return (
    <div style={{ marginBottom: "var(--spacing-3)" }}>
      <div role="group" aria-label="Período" style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
        {options.map(([id, label]) => <button key={id} type="button" aria-pressed={value.id === id} className={`${c.chip} ${value.id === id ? c.chipOn : ""}`} style={{ padding: "7px 12px", fontSize: "0.82rem" }} onClick={() => onChange({ id, a, b })}>{label}</button>)}
      </div>
      {value.id === "mes" && <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 8, marginTop: 8 }}>
        <button type="button" className={s.btn} disabled={a <= min} onClick={() => onChange({ id: "mes", a: a - 1, b })} aria-label="Mês anterior">‹</button>
        <b style={{ flex: 1, maxWidth: "12rem", textAlign: "center" }} aria-live="polite">{names[Number(monthValue(a).slice(5)) - 1]} de {monthValue(a).slice(0, 4)}</b>
        <button type="button" className={s.btn} disabled={a >= max} onClick={() => onChange({ id: "mes", a: a + 1, b })} aria-label="Próximo mês">›</button>
      </div>}
      {value.id === "datas" && <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 8 }}>
        {field("De", a, (n) => onChange({ id: "datas", a: n, b: Math.max(n, b) }))}
        {field("Até", b, (n) => onChange({ id: "datas", a: Math.min(n, a), b: n }))}
      </div>}
    </div>
  );
}
