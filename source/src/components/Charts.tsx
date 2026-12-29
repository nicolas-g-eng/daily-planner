import { config } from "../lib/config";
/* Gráficos em SVG próprio: leves, com leitura ao passar o dedo ou o mouse. */
import React, { useLayoutEffect, useRef, useState } from "react";
import { planner } from "../helpers/planner";
import c from "./Charts.module.css";

const short = (v: number) => (config().hide ? "••" : Math.abs(v) >= 1000 ? `${(v / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mil` : Math.round(v).toString());

function useWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(600);
  useLayoutEffect(() => {
    const el = ref.current!;
    const ro = new ResizeObserver(() => setW(Math.max(240, el.clientWidth)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w] as const;
}
function scale(values: number[], h: number, pad = 8) {
  let min = Math.min(0, ...values), max = Math.max(0, ...values);
  if (max === min) max = min + 1;
  const stepBase = 10 ** Math.floor(Math.log10((max - min) / 3));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * stepBase).find((s) => (max - min) / s <= 4)!;
  min = Math.floor(min / step) * step; max = Math.ceil(max / step) * step;
  const y = (v: number) => pad + (h - 2 * pad) * (1 - (v - min) / (max - min));
  const ticks = Array.from({ length: Math.round((max - min) / step) + 1 }, (_, i) => min + i * step);
  return { y, ticks };
}
const Grid = ({ ticks, y, w, left }: { ticks: number[]; y: (v: number) => number; w: number; left: number }) => (
  <g>{ticks.map((t) => <g key={t}><line x1={left} x2={w} y1={y(t)} y2={y(t)} className={t === 0 ? c.zero : c.grid} /><text x={left - 6} y={y(t) + 3.5} textAnchor="end" className={c.tick}>{short(t)}</text></g>)}</g>
);
const nearest = (e: React.PointerEvent<SVGSVGElement>, left: number, width: number, n: number) =>
  Math.max(0, Math.min(n - 1, Math.round(((e.clientX - e.currentTarget.getBoundingClientRect().left - left) / width) * (n - 1))));

export type Point = { day: string; value: number; items: { name: string; brl: number }[] };
/** saldo dia a dia; cada ponto marcado é uma conta que vence ou dinheiro que entra */
export const Route = ({ series, height = 220, other, long }: { series: Point[]; height?: number; other?: Point[]; long?: boolean }) => {
  const axis = (day: string) => (long ? `${day.slice(5, 7)}/${day.slice(0, 4)}` : planner.br(day).slice(0, 5));
  const [ref, w] = useWidth();
  const [hover, setHover] = useState<number | null>(null);
  const left = 46, width = w - left - 8;
  const { y, ticks } = scale([...series, ...(other ?? [])].map((p) => p.value), height - 20);
  const x = (i: number) => left + (width * i) / Math.max(1, series.length - 1);
  const path = (s: Point[]) => s.map((p, i) => `${i ? "H" + x(i).toFixed(1) + "V" : "M" + x(i).toFixed(1) + " "}${y(p.value).toFixed(1)}`).join("");
  const low = series.reduce((m, p, i) => (p.value < series[m].value ? i : m), 0);
  const at = hover ?? low;
  const p = series[at];
  return (
    <div ref={ref} className={c.wrap}>
      <div className={c.read} aria-live="polite">
        <b>{hover === null ? "Menor saldo" : "Saldo"} em {long ? planner.br(p.day) : planner.br(p.day).slice(0, 5)}: <span className={p.value < 0 ? c.neg : ""}>{planner.money(p.value)}</span></b>
        <span>{p.items.map((i) => `${i.name} ${i.brl > 0 ? "+" : "−"}${planner.money(Math.abs(i.brl))}`).join(", ") || "Sem conta nesse dia"}</span>
      </div>
      <svg width={w} height={height} role="img" aria-label={`Saldo previsto. Menor valor ${planner.money(series[low].value)} em ${planner.br(series[low].day)}.`} onPointerMove={(e) => setHover(nearest(e, left, width, series.length))} onPointerDown={(e) => setHover(nearest(e, left, width, series.length))} onPointerLeave={(e) => e.pointerType === "mouse" && setHover(null)}>
        <Grid ticks={ticks} y={y} w={w} left={left} />
        {other && <path d={path(other)} className={c.ghost} />}
        <path d={path(series)} className={c.line} />
        {series.length <= 130 && series.map((s, i) => s.items.length > 0 && <circle key={i} cx={x(i)} cy={y(s.value)} r={4.5} className={s.items.some((t) => t.brl > 0) ? c.nodeIn : c.node} />)}
        <line x1={x(at)} x2={x(at)} y1={8} y2={height - 28} className={c.cross} />
        <circle cx={x(at)} cy={y(p.value)} r={6} className={c.dot} />
        {[0, Math.floor((series.length - 1) / 2), series.length - 1].map((i, n) => <text key={n} x={x(i)} y={height - 4} textAnchor={n === 0 ? "start" : n === 2 ? "end" : "middle"} className={c.tick}>{axis(series[i].day)}</text>)}
      </svg>
    </div>
  );
};

/** duas séries lado a lado por mês */
export const Bars = ({ labels, series, height = 220, onSelect, count }: { count?: boolean; labels: string[]; series: { name: string; values: number[]; color?: string }[]; height?: number; onSelect?: (i: number) => void }) => {
  const [ref, w] = useWidth();
  const [hover, setHover] = useState<number | null>(null);
  const left = 46, width = w - left - 4;
  const { y, ticks } = scale(series.flatMap((s) => s.values), height - 20);
  const slot = width / labels.length;
  const bar = Math.min(16, (slot - 8) / series.length - 2);
  const at = hover ?? labels.length - 1;
  return (
    <div ref={ref} className={c.wrap}>
      <div className={c.legend} aria-live="polite"><b>{labels[at]}</b>{series.map((s, i) => <span key={s.name}><i className={i ? c.key2 : c.key1} style={s.color ? { background: s.color } : undefined} />{s.name} {count ? s.values[at] : planner.money(s.values[at])}</span>)}</div>
      <svg width={w} height={height} role="img" aria-label={series.map((s) => s.name).join(" e ")} onPointerLeave={(e) => e.pointerType === "mouse" && setHover(null)}>
        <Grid ticks={count ? [...new Set(ticks.filter(Number.isInteger))] : ticks} y={y} w={w} left={left} />
        {labels.map((l, i) => (
          <g key={l} onPointerEnter={() => setHover(i)} onPointerDown={() => setHover(i)}>
            <rect x={left + slot * i} y={0} width={slot} height={height - 20} className={hover === i ? c.band : c.hit} />
            {series.map((s, k) => { const x = left + slot * i + (slot - series.length * (bar + 2)) / 2 + k * (bar + 2); const top = y(Math.max(0, s.values[i])); const h = Math.abs(y(s.values[i]) - y(0)); const r = Math.min(4, h, bar / 2); return h > 0.5 && <path key={k} className={k ? c.fill2 : c.fill1} style={s.color ? { fill: s.color } : undefined} d={`M${x} ${top + h}V${top + r}q0 -${r} ${r} -${r}h${bar - 2 * r}q${r} 0 ${r} ${r}V${top + h}z`} />; })}
            <text x={left + slot * i + slot / 2} y={height - 4} textAnchor="middle" className={c.tick}>{l}</text>
          </g>
        ))}
      </svg>
      {onSelect && <button type="button" className={c.more} onClick={() => onSelect(at)}>Ver os lançamentos de {labels[at]}</button>}
    </div>
  );
};

export const Meter = ({ value, max, over }: { value: number; max: number; over?: boolean }) => (
  <div className={`${c.meter} ${over ?? value > max ? c.over : ""}`} role="meter" aria-valuenow={Math.round(value)} aria-valuemin={0} aria-valuemax={Math.round(max)}><i style={{ width: `${Math.max(0, Math.min(100, max ? (value / max) * 100 : 0))}%` }} /></div>
);
