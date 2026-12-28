import { config } from "../lib/config";
/* Gráficos do painel: área com gradiente, comparação de meses, barras diárias, rosca. */
import React, { useId, useLayoutEffect, useRef, useState } from "react";
import { planner } from "../helpers/planner";
import c from "./Charts.module.css";
import d from "./Dash.module.css";

const short = (v: number) => (config().hide ? "••" : Math.abs(v) >= 1000 ? `${(v / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mil` : Math.round(v).toString());
const dm = (day: string) => `${day.slice(8, 10)}/${day.slice(5, 7)}`;

function useWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(560);
  useLayoutEffect(() => {
    const ro = new ResizeObserver(() => setW(Math.max(240, ref.current!.clientWidth)));
    ro.observe(ref.current!);
    return () => ro.disconnect();
  }, []);
  return [ref, w] as const;
}
function scale(values: number[], h: number) {
  let min = Math.min(0, ...values), max = Math.max(0, ...values);
  if (max === min) max = min + 1;
  const base = 10 ** Math.floor(Math.log10((max - min) / 4));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * base).find((s) => (max - min) / s <= 5)!;
  min = Math.floor(min / step) * step; max = Math.ceil(max / step) * step;
  return { y: (v: number) => 10 + (h - 20) * (1 - (v - min) / (max - min)), ticks: Array.from({ length: Math.round((max - min) / step) + 1 }, (_, i) => min + i * step) };
}
const pick = (e: React.PointerEvent<SVGSVGElement>, left: number, width: number, n: number) =>
  Math.max(0, Math.min(n - 1, Math.round(((e.clientX - e.currentTarget.getBoundingClientRect().left - left) / width) * (n - 1))));

export type Series = { name: string; values: (number | null)[]; color: string; dashed?: boolean; area?: boolean };
/** linhas no mesmo eixo; a área fica vermelha abaixo de zero */
export const Lines = ({ labels, series, height = 230, start, today, describe }: { labels: string[]; series: Series[]; height?: number; start?: number; today?: number; describe?: (i: number) => React.ReactNode }) => {
  const [ref, w] = useWidth();
  const id = useId().replace(/:/g, "");
  const [hover, setHover] = useState<number | null>(null);
  const left = 44, width = w - left - 10, n = labels.length;
  const h = height - 22;
  const { y, ticks } = scale(series.flatMap((s) => s.values.filter((v): v is number => v !== null)), h);
  const x = (i: number) => left + (width * i) / Math.max(1, n - 1);
  const at = hover ?? start ?? n - 1;
  const zero = y(0);
  const every = Math.max(1, Math.ceil(n / Math.max(2, Math.floor(width / 64))));
  return (
    <div ref={ref} className={c.wrap}>
      <div className={c.legend} aria-live="polite"><b>{labels[at]}</b>{series.map((s) => s.values[at] !== null && s.values[at] !== undefined && <span key={s.name}><i style={{ background: s.color }} />{s.name} {planner.money(s.values[at]!)}</span>)}</div>
      <svg width={w} height={height} role="img" aria-label={series.map((s) => s.name).join(" e ")} onPointerMove={(e) => setHover(pick(e, left, width, n))} onPointerDown={(e) => setHover(pick(e, left, width, n))} onPointerLeave={(e) => e.pointerType === "mouse" && setHover(null)} onClick={(e) => setHover(pick(e as unknown as React.PointerEvent<SVGSVGElement>, left, width, n))}>
        <defs>
          {series.map((s, k) => <linearGradient key={k} id={`${id}g${k}`} gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="0" y2={h}><stop offset="0" stopColor={s.color} stopOpacity="0.38" /><stop offset="1" stopColor={s.color} stopOpacity="0.02" /></linearGradient>)}
          <clipPath id={`${id}up`}><rect x="0" y="0" width={w} height={zero} /></clipPath>
          <clipPath id={`${id}dn`}><rect x="0" y={zero} width={w} height={Math.max(0, height - zero)} /></clipPath>
        </defs>
        {ticks.map((t) => <g key={t}><line x1={left} x2={w - 10} y1={y(t)} y2={y(t)} className={t === 0 ? c.zero : c.grid} /><text x={left - 6} y={y(t) + 3.5} textAnchor="end" className={c.tick}>{short(t)}</text></g>)}
        {series.map((s, k) => {
          const pts = s.values.map((v, i) => (v === null ? null : [x(i), y(v)])).filter(Boolean) as number[][];
          if (!pts.length) return null;
          const line = pts.map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join("");
          const area = `${line}L${pts[pts.length - 1][0]} ${zero}L${pts[0][0]} ${zero}Z`;
          return (
            <g key={k}>
              {s.area && <><path d={area} fill={`url(#${id}g${k})`} clipPath={`url(#${id}up)`} /><path d={area} style={{ fill: "var(--error)" }} fillOpacity="0.28" clipPath={`url(#${id}dn)`} /></>}
              <path d={line} fill="none" stroke={s.color} strokeWidth={s.dashed ? 2 : 2.5} strokeDasharray={s.dashed ? "5 5" : undefined} strokeLinejoin="round" strokeLinecap="round" />
            </g>
          );
        })}
        {today !== undefined && <><line x1={x(today)} x2={x(today)} y1={8} y2={h - 8} className={c.cross} strokeDasharray="2 3" /><text x={x(today)} y={9} textAnchor="middle" className={c.tick}>hoje</text></>}
        {hover !== null && <line x1={x(at)} x2={x(at)} y1={8} y2={h - 8} className={c.cross} />}
        {series.map((s, k) => s.values[at] !== null && s.values[at] !== undefined && <circle key={k} cx={x(at)} cy={y(s.values[at]!)} r={5} fill={s.color} className={c.ring} />)}
        {labels.map((l, i) => (i % every === 0 && x(i) < w - 24) && <text key={i} x={x(i)} y={height - 4} textAnchor={i ? "middle" : "start"} className={c.tick}>{l}</text>)}
      </svg>
      {describe && <div className={d.explain} aria-live="polite">{describe(at)}</div>}
    </div>
  );
};

export const Spark = ({ values, color }: { values: number[]; color: string }) => {
  const min = Math.min(...values), max = Math.max(...values), span = max - min || 1;
  const line = values.map((v, i) => `${i ? "L" : "M"}${((i / Math.max(1, values.length - 1)) * 100).toFixed(2)} ${(27 - ((v - min) / span) * 24).toFixed(2)}`).join("");
  return <svg viewBox="0 0 100 30" preserveAspectRatio="none" aria-hidden="true"><path d={`${line}L100 30L0 30Z`} fill={color} fillOpacity="0.14" /><path d={line} fill="none" stroke={color} strokeWidth="2" vectorEffect="non-scaling-stroke" /></svg>;
};

/** um valor por dia, com a média marcada */
export const Daily = ({ days, values, height = 180, onSelect }: { days: string[]; values: number[]; height?: number; onSelect?: (i: number) => void }) => {
  const [ref, w] = useWidth();
  const [hover, setHover] = useState<number | null>(null);
  const left = 40, width = w - left - 4, h = height - 20;
  const avg = values.reduce((a, b) => a + b, 0) / Math.max(1, values.length);
  const sorted = [...values].sort((a, b) => b - a);
  // um dia fora da curva (parcela do carro) não pode achatar todos os outros
  const cap = sorted[0] > (sorted[2] ?? 0) * 2.5 && sorted[2] > 0 ? sorted[2] * 1.6 : sorted[0];
  const { y, ticks } = scale([cap], h);
  const slot = width / values.length;
  const at = hover ?? values.length - 1;
  return (
    <div ref={ref} className={c.wrap}>
      <div className={c.legend} aria-live="polite"><b>{dm(days[at])}: {planner.money(values[at])}</b><span>média {planner.money(avg)} por dia</span></div>
      <svg width={w} height={height} role="img" aria-label="Gasto por dia" onPointerLeave={(e) => e.pointerType === "mouse" && setHover(null)}>
        {ticks.map((t) => <g key={t}><line x1={left} x2={w} y1={y(t)} y2={y(t)} className={c.grid} /><text x={left - 6} y={y(t) + 3.5} textAnchor="end" className={c.tick}>{short(t)}</text></g>)}
        {values.map((v, i) => {
          const over = v > ticks[ticks.length - 1], top = y(Math.min(v, ticks[ticks.length - 1])), bw = Math.max(2, slot - 3);
          return (
            <g key={i} onPointerEnter={() => setHover(i)} onPointerDown={() => setHover(i)} onClick={() => setHover(i)}>
              <rect x={left + slot * i} y={0} width={slot} height={h} className={c.hit} />
              {v > 0 && <rect x={left + slot * i + 1.5} y={top} width={bw} height={Math.max(1, y(0) - top)} rx={Math.min(3, bw / 2)} style={{ fill: "var(--chart-color-1)" }} opacity={hover === null || hover === i ? 1 : 0.45} />}
              {over && <text x={left + slot * i + slot / 2} y={top - 1} textAnchor="middle" className={c.tick}>▲</text>}
              {i % Math.ceil(values.length / 6) === 0 && <text x={left + slot * i + slot / 2} y={height - 4} textAnchor="middle" className={c.tick}>{dm(days[i])}</text>}
            </g>
          );
        })}
        <line x1={left} x2={w} y1={y(avg)} y2={y(avg)} style={{ stroke: "var(--warning)", pointerEvents: "none" }} strokeWidth="1.5" strokeDasharray="5 4" />
      </svg>
      {onSelect && <button type="button" className={d.more} onClick={() => onSelect(at)}>Ver o que foi em {dm(days[at])}</button>}
    </div>
  );
};

/** rosca com no máximo 6 fatias; a legenda numerada traz valor e %, não depende de cor */
export const Donut = ({ items, label, onSelect }: { items: [string, number][]; label: string; onSelect?: (i: number) => void }) => {
  const [hover, setHover] = useState<number | null>(null);
  const total = items.reduce((t, i) => t + i[1], 0);
  const R = 62, len = 2 * Math.PI * R;
  let acc = 0;
  return (
    <div className={d.donut}>
      <svg width="160" height="160" viewBox="0 0 160 160" role="img" aria-label={label}>
        {items.map(([name, v], i) => {
          const part = (v / total) * len, off = -acc; acc += part;
          return <circle key={name} cx="80" cy="80" r={R} fill="none" stroke={`var(--cat-${i + 1})`} strokeWidth={hover === i ? 28 : 22} strokeDasharray={`${Math.max(0.5, part - 2)} ${len}`} strokeDashoffset={off} transform="rotate(-90 80 80)" onPointerEnter={() => setHover(i)} onPointerDown={() => setHover(i)} onPointerLeave={(e) => e.pointerType === "mouse" && setHover(null)} onClick={() => onSelect?.(i)} />;
        })}
        <text x="80" y="80" textAnchor="middle" className={d.center}>{planner.money(hover === null ? total : items[hover][1])}</text>
        <text x="80" y="97" textAnchor="middle" className={d.centerSub}>{hover === null ? "no mês" : items[hover][0].slice(0, 18)}</text>
      </svg>
      <ul className={d.legend}>{items.map(([name, v], i) => <li key={name} role="button" tabIndex={0} onClick={() => onSelect?.(i)} onKeyDown={(e) => e.key === "Enter" && onSelect?.(i)} onPointerEnter={() => setHover(i)} onPointerLeave={() => setHover(null)}><i style={{ background: `var(--cat-${i + 1})` }}>{i + 1}</i><span>{name}</span><b>{planner.money(v)}</b><em>{Math.round((v / total) * 100)}%</em></li>)}</ul>
    </div>
  );
};
