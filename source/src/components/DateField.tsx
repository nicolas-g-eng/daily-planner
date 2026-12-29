/* Data e hora do mesmo jeito no app todo: um toque num atalho ou só digitar os números. */
import React, { useEffect, useState } from "react";
import { planner } from "../helpers/planner";
import s from "./Shell.module.css";
import f from "./FormDialog.module.css";

/** birthday: dia e mês bastam, o ano é opcional */
export type DateMode = "future" | "past" | "birthday";
export const NO_YEAR = "1904";

const valid = (y: number, m: number, d: number) => { const x = new Date(y, m - 1, d); return x.getMonth() === m - 1 && x.getDate() === d; };
const parse = (text: string, mode: DateMode): string => {
  const g = text.replace(/\D/g, "");
  if (![4, 6, 8].includes(g.length)) return "";
  const d = Number(g.slice(0, 2)), m = Number(g.slice(2, 4)), today = planner.today(), now = Number(today.slice(0, 4));
  let y = g.length === 8 ? Number(g.slice(4)) : g.length === 6 ? 2000 + Number(g.slice(4)) : 0;
  if (g.length === 6 && mode !== "future" && y > now) y -= 100;
  const iso = (year: number) => (valid(year, m, d) ? `${year}-${g.slice(2, 4)}-${g.slice(0, 2)}` : "");
  if (y) return iso(y);
  if (mode === "birthday") return iso(Number(NO_YEAR));
  const here = iso(now);
  if (!here) return "";
  if (mode === "future") return here >= today ? here : iso(now + 1);
  return here <= today ? here : iso(now - 1);
};
const show = (iso: string) => {
  if (!iso) return "";
  const [y, m, d] = iso.slice(0, 10).split("-");
  return y === NO_YEAR || y === planner.today().slice(0, 4) ? `${d}/${m}` : `${d}/${m}/${y}`;
};
const mask = (raw: string) => {
  const parts = raw.replace(/[^\d/]/g, "").split("/");
  const g = parts.map((p, i) => (i < parts.length - 1 && p.length === 1 ? `0${p}` : p)).join("").slice(0, 8);
  const out = [g.slice(0, 2), g.slice(2, 4), g.slice(4)].filter(Boolean).join("/");
  return raw.endsWith("/") && (g.length === 2 || g.length === 4) ? `${out}/` : out;
};
export const longDay = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString("pt-BR", iso.startsWith(NO_YEAR) ? { day: "numeric", month: "long" } : { weekday: "long", day: "numeric", month: "long", ...(iso.startsWith(planner.today().slice(0, 4)) ? {} : { year: "numeric" }) });

export const DateField = ({ value, onChange, label, mode = "future", quick }: { value: string; onChange: (v: string) => void; label: string; mode?: DateMode; quick?: [string | number, string][] }) => {
  const [text, setText] = useState(() => show(value));
  // atalho tocado ou valor trocado por fora: o campo acompanha
  useEffect(() => { if (value ? parse(text, mode) !== value : parse(text, mode)) setText(show(value)); }, [value]);
  const today = planner.today();
  const saturday = planner.addDays(today, (6 - new Date(`${today}T12:00:00`).getDay() + 7) % 7 || 7);
  const chips: [string | number, string][] = quick ?? (mode === "birthday" ? [] : mode === "past" ? [[today, "Hoje"], [planner.addDays(today, -1), "Ontem"]] : [[today, "Hoje"], [planner.addDays(today, 1), "Amanhã"], [saturday, "Sábado"]]);
  const wrong = text.replace(/\D/g, "").length >= 4 && !parse(text, mode);
  return (
    <span className={f.date}>
      {chips.length > 0 && <span className={f.chips}>{chips.map(([v, l]) => <button type="button" key={l} aria-pressed={value === v} className={`${f.chip} ${value === v ? f.on : ""}`} onClick={() => { setText(show(String(v))); onChange(String(v)); }}>{l}</button>)}</span>}
      {/* ao tocar, o campo limpa para digitar direto; saindo sem digitar, a data de antes volta */}
      <input className={s.field} aria-label={label} inputMode="numeric" autoComplete="off" placeholder={mode === "birthday" ? "dia e mês, ex.: 12/03" : "ou digite: dia e mês"} value={text}
        onFocus={() => setText("")} onBlur={() => { if (!text) setText(show(value)); }}
        onChange={(e) => { const next = mask(e.target.value); setText(next); onChange(parse(next, mode)); }} />
      {wrong ? <small className={f.wrong}>Essa data não existe.</small> : value ? <small>{longDay(value)}</small> : null}
    </span>
  );
};

export const TimeField = ({ value, onChange, label }: { value: string; onChange: (v: string) => void; label: string }) => {
  const finish = () => {
    const g = value.replace(/\D/g, "");
    if (!g) return;
    const h = Number(g.length <= 2 ? g : g.slice(0, -2)), m = g.length <= 2 ? 0 : Number(g.slice(-2));
    onChange(h < 24 && m < 60 ? `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}` : "");
  };
  return <input className={s.field} aria-label={label} inputMode="numeric" placeholder="ex.: 1930" value={value} onBlur={finish}
    onChange={(e) => { const g = e.target.value.replace(/\D/g, "").slice(0, 4); onChange(g.length > 2 ? `${g.slice(0, -2)}:${g.slice(-2)}` : g); }} />;
};
