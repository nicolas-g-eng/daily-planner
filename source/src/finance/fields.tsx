import React, { useEffect, useState } from "react";
import { planner } from "../helpers/planner";
import s from "../components/Shell.module.css";
import c from "./finance.module.css";

export const text = (v: number | undefined) => (v ? String(Math.round(v * 100) / 100).replace(".", ",") : "");
export const value = (t: string) => { const n = planner.num(t || "0"); return Number.isFinite(n) ? n : 0; };

/** campo em reais que grava ao sair */
export const Money = ({ label, value: saved, save }: { label: string; value?: number; save: (v: number) => void }) => {
  const [t, setT] = useState(text(saved));
  useEffect(() => setT(text(saved)), [saved]);
  return <label>{label}<input className={s.field} inputMode="decimal" value={t} placeholder="0,00" onChange={(e) => setT(e.target.value)} onBlur={() => value(t) !== (saved ?? 0) && save(value(t))} /></label>;
};
export const Input = ({ label, v, set, placeholder }: { label: string; v: string; set: (s: string) => void; placeholder?: string }) => (
  <label>{label}<input className={s.field} inputMode="decimal" value={v} placeholder={placeholder} onChange={(e) => set(e.target.value)} /></label>
);

/** número digitável com barra para arrastar; o resultado muda na hora */
export const Slide = ({ label, value: v, set, max, step, money }: { label: string; value: number; set: (v: number) => void; max: number; step: number; money?: boolean }) => {
  const [t, setT] = useState(text(v));
  useEffect(() => { if (value(t) !== v) setT(text(v)); }, [v]);
  const top = Math.max(max, v);
  return (
    <div className={c.slide}>
      <span>{label}</span>
      <span className={c.slideValue}>{money && <span aria-hidden="true">R$</span>}<input className={s.field} inputMode="decimal" aria-label={label} value={t} placeholder="0" onChange={(e) => { setT(e.target.value); set(Math.max(0, value(e.target.value))); }} /></span>
      <input type="range" min={0} max={top} step={step} value={v} aria-label={`${label}, barra`} onChange={(e) => set(Number(e.target.value))} />
    </div>
  );
};
