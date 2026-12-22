import React, { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { planner } from "../helpers/planner";
import { usePlanner } from "../helpers/usePlanner";
import s from "./Shell.module.css";
import m from "./MindMap.module.css";

const W = 190;
const kinds: Record<string, [string, string]> = {
  tema: ["◆", "Tema"], ideia: ["✦", "Ideia"], decisao: ["◇", "Decisão"], possibilidade: ["↗", "Possibilidade"], risco: ["▲", "Risco"], acao: ["●", "Ação"],
};
const nid = () => crypto.randomUUID().slice(0, 8);
export const newNode = (text: string, parent: string | null, kind = "ideia", x = 0, y = 0): planner.MapNode => ({ id: nid(), parent, x, y, text, kind, status: "open", note: "", discarded: false, collapsed: false, chance: null, planId: null });

const wrap = (t: string) => {
  const lines: string[] = [""];
  for (const word of (t || "Sem texto").split(/\s+/)) {
    const last = lines[lines.length - 1];
    if (last && last.length + word.length > 24) lines.push(word);
    else lines[lines.length - 1] = last ? `${last} ${word}` : word;
  }
  return lines.length > 4 ? [...lines.slice(0, 3), `${lines[3]}…`] : lines;
};
const height = (n: planner.MapNode) => 30 + wrap(n.text).length * 16;

export function arrange(nodes: planner.MapNode[]) {
  const pos = new Map<string, { x: number; y: number }>();
  let cursor = 0;
  const walk = (n: planner.MapNode, depth: number) => {
    const kids = n.collapsed ? [] : nodes.filter((c) => c.parent === n.id && !c.discarded);
    if (!kids.length) { pos.set(n.id, { x: depth * 250, y: cursor }); cursor += height(n) + 22; return; }
    kids.forEach((k) => walk(k, depth + 1));
    pos.set(n.id, { x: depth * 250, y: (pos.get(kids[0].id)!.y + pos.get(kids[kids.length - 1].id)!.y) / 2 });
  };
  nodes.filter((n) => !n.parent && !n.discarded).forEach((r) => walk(r, 0));
  return nodes.map((n) => ({ ...n, ...pos.get(n.id) }));
}

export const MindMap = ({ map }: { map: planner.LifeMap }) => {
  const { data, save } = usePlanner();
  const [nodes, setNodes] = useState(map.nodes);
  const [links, setLinks] = useState(map.links);
  const [sel, setSel] = useState<string | null>(map.nodes[0]?.id ?? null);
  const [linking, setLinking] = useState(false);
  const [trash, setTrash] = useState(false);
  const [outline, setOutline] = useState(false);
  const [focus, setFocus] = useState<string | null>(null);
  const [view, setView] = useState({ x: 40, y: 40, z: 1 });
  const drag = useRef<{ id: string | null; px: number; py: number; moved: boolean } | null>(null);
  const dirty = useRef(false);
  const latest = useRef({ nodes, links });
  latest.current = { nodes, links };
  const svg = useRef<SVGSVGElement>(null);
  const fingers = useRef(new Map<number, { x: number; y: number }>());
  const textRef = useRef<HTMLTextAreaElement>(null);

  // pick up changes made elsewhere (another device or Claude) when nothing is pending
  useEffect(() => { if (!dirty.current) { setNodes(map.nodes); setLinks(map.links); } }, [map.updatedAt]);

  const flush = () => {
    if (!dirty.current) return;
    dirty.current = false;
    void save("maps", latest.current, map.id).catch(() => { dirty.current = true; });
  };
  useEffect(() => {
    if (!dirty.current) return;
    const t = setTimeout(flush, 900);
    return () => clearTimeout(t);
  }, [nodes, links]);
  useEffect(() => flush, []);

  const change = (next: planner.MapNode[]) => { dirty.current = true; setNodes(next); };
  const patch = (id: string, v: Partial<planner.MapNode>) => change(nodes.map((n) => (n.id === id ? { ...n, ...v } : n)));
  const node = nodes.find((n) => n.id === sel);

  const byId = new Map(nodes.map((n) => [n.id, n]));
  const shown = (n: planner.MapNode): boolean => {
    if (n.discarded && !trash) return false;
    if (n.id === focus) return true;
    const p = n.parent ? byId.get(n.parent) : null;
    return p ? !p.collapsed && shown(p) : !focus;
  };
  const visible = nodes.filter(shown);
  const ids = new Set(visible.map((n) => n.id));
  const odds = (n: planner.MapNode) => {
    let v = 1; let has = false; let cur: planner.MapNode | undefined = n;
    while (cur) { if (cur.chance !== null) { v *= cur.chance / 100; has = true; } cur = cur.parent ? byId.get(cur.parent) : undefined; }
    return has ? Math.round(v * 100) : null;
  };

  const add = (parent: planner.MapNode | undefined, sibling = false) => {
    const base = sibling && parent?.parent ? byId.get(parent.parent)! : parent;
    const kids = nodes.filter((n) => n.parent === (base?.id ?? null));
    const kind = base?.kind === "decisao" ? "possibilidade" : "ideia";
    const n = newNode("", base?.id ?? null, kind, (base?.x ?? 0) + 250, kids.length ? Math.max(...kids.map((k) => k.y + height(k))) + 22 : base?.y ?? 0);
    change([...nodes.map((x) => (x.id === base?.id ? { ...x, collapsed: false } : x)), n]);
    setSel(n.id);
    setTimeout(() => textRef.current?.focus(), 30);
  };
  const toPlan = async (n: planner.MapNode) => {
    const res = await save("plans", { title: n.text || "Sem título", horizon: "month", due: planner.range("month", planner.today()).end, area: "Pessoal", status: "open", progress: 0, notes: `Do mapa "${map.title}". ${n.note}`, parentId: null });
    patch(n.id, { planId: res.id ?? null, kind: "acao" });
    toast.success("Virou um plano deste mês. Ajuste a data na aba Planos.");
  };

  const down = (e: React.PointerEvent, id: string | null) => {
    e.stopPropagation();
    svg.current?.setPointerCapture(e.pointerId);
    fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (fingers.current.size > 1) { drag.current = null; return; }
    drag.current = { id, px: e.clientX, py: e.clientY, moved: false };
    if (id) {
      if (linking && sel && sel !== id) { dirty.current = true; setLinks([...links.filter((l) => !(l.from === sel && l.to === id)), { from: sel, to: id }]); setLinking(false); drag.current = null; return; }
      setSel(id);
    }
  };
  const move = (e: React.PointerEvent) => {
    const before = [...fingers.current.values()];
    if (fingers.current.has(e.pointerId)) fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (before.length === 2) { // pinça: aproxima em torno do meio dos dedos
      const after = [...fingers.current.values()];
      const span = (p: { x: number; y: number }[]) => Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y) || 1;
      const box = svg.current!.getBoundingClientRect();
      const mid = (p: { x: number; y: number }[]) => ({ x: (p[0].x + p[1].x) / 2 - box.left, y: (p[0].y + p[1].y) / 2 - box.top });
      const a = mid(before), b = mid(after), factor = span(after) / span(before);
      setView((v) => { const z = Math.min(2, Math.max(0.25, v.z * factor)); return { z, x: b.x - ((a.x - v.x) / v.z) * z, y: b.y - ((a.y - v.y) / v.z) * z }; });
      return;
    }
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.px, dy = e.clientY - d.py;
    if (!d.moved && Math.abs(dx) + Math.abs(dy) < 4) return;
    drag.current = { ...d, px: e.clientX, py: e.clientY, moved: true };
    if (d.id) { dirty.current = true; setNodes((all) => all.map((n) => (n.id === d.id ? { ...n, x: n.x + dx / view.z, y: n.y + dy / view.z } : n))); }
    else setView((v) => ({ ...v, x: v.x + dx, y: v.y + dy }));
  };
  const up = (e: React.PointerEvent) => { fingers.current.delete(e.pointerId); drag.current = null; };
  const zoom = (f: number) => setView((v) => ({ ...v, z: Math.min(2, Math.max(0.25, v.z * f)) }));
  const keys = (e: React.KeyboardEvent) => {
    if (e.key === "Tab") { e.preventDefault(); add(node); }
    else if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); add(node, true); }
  };
  /** mostra o mapa inteiro se couber legível; senão, começa pela raiz */
  const center = () => {
    const box = svg.current?.getBoundingClientRect();
    const drawn = new Set([...(svg.current?.querySelectorAll("[data-node]") ?? [])].map((g) => g.getAttribute("data-node")));
    const list = latest.current.nodes.filter((n) => !n.discarded && (!drawn.size || drawn.has(n.id)));
    if (!box || !list.length) return;
    const x0 = Math.min(...list.map((n) => n.x)), x1 = Math.max(...list.map((n) => n.x + W));
    const y0 = Math.min(...list.map((n) => n.y)), y1 = Math.max(...list.map((n) => n.y + height(n)));
    const top = 60; // barra de botões
    const fit = Math.min(1, (box.width - 32) / (x1 - x0), (box.height - top - 16) / (y1 - y0));
    if (fit >= 0.6) return setView({ z: fit, x: (box.width - (x1 - x0) * fit) / 2 - x0 * fit, y: top + (box.height - top - (y1 - y0) * fit) / 2 - y0 * fit });
    const root = list.find((n) => !n.parent) ?? list[0];
    const z = box.width < 600 ? 0.75 : 0.9;
    setView({ z, x: 16 - root.x * z, y: box.height / 2 - (root.y + height(root) / 2) * z });
  };
  useEffect(center, []);
  const curve = (a: planner.MapNode, b: planner.MapNode) => {
    const x1 = a.x + W, y1 = a.y + height(a) / 2, x2 = b.x, y2 = b.y + height(b) / 2;
    return `M${x1} ${y1} C${x1 + 45} ${y1} ${x2 - 45} ${y2} ${x2} ${y2}`;
  };

  return (
    <div className={m.wrap}>
      <div className={m.canvas}>
        <div className={m.bar}>
          <button className={s.btn} onClick={() => add(node)}>+ Ramo</button>
          <button className={s.btn} onClick={() => change(arrange(nodes))}>Organizar</button>
          <button className={s.btn} aria-label="Aproximar" onClick={() => zoom(1.2)}>＋</button>
          <button className={s.btn} aria-label="Afastar" onClick={() => zoom(0.83)}>－</button>
          <button className={s.btn} onClick={center}>Centro</button>
          <button className={`${s.btn} ${focus ? s.on : ""}`} aria-pressed={!!focus} disabled={!node && !focus} onClick={() => { setFocus(focus ? null : sel); setTimeout(center, 30); }}>Focar no ramo</button>
          <button className={`${s.btn} ${outline ? s.on : ""}`} aria-pressed={outline} onClick={() => setOutline(!outline)}>Lista</button>
          <button className={`${s.btn} ${trash ? s.on : ""}`} aria-pressed={trash} onClick={() => setTrash(!trash)}>Descartados</button>
        </div>
        <svg ref={svg} className={m.svg} onPointerDown={(e) => down(e, null)} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onWheel={(e) => zoom(e.deltaY < 0 ? 1.08 : 0.92)}>
          <g transform={`translate(${view.x} ${view.y}) scale(${view.z})`}>
            {visible.map((n) => n.parent && ids.has(n.parent) && <path key={n.id} className={m.edge} d={curve(byId.get(n.parent)!, n)} />)}
            {links.map((l) => ids.has(l.from) && ids.has(l.to) && <path key={`${l.from}-${l.to}`} className={m.link} d={curve(byId.get(l.from)!, byId.get(l.to)!)} />)}
            {visible.map((n) => {
              const plan = data?.plans.find((p) => p.id === n.planId);
              const status = plan ? plan.status : n.status;
              const kids = nodes.filter((c) => c.parent === n.id && !c.discarded).length;
              const p = odds(n);
              return (
                <g key={n.id} data-node={n.id} transform={`translate(${n.x} ${n.y})`} className={`${m.node} ${n.id === sel ? m.sel : ""} ${status === "done" ? m.done : status === "failed" ? m.failed : ""} ${n.discarded ? m.gone : ""}`} onPointerDown={(e) => down(e, n.id)}>
                  <rect width={W} height={height(n)} rx={n.kind === "tema" ? 16 : 6} strokeDasharray={n.kind === "possibilidade" ? "5 3" : undefined} />
                  <text className={m.kind} x={10} y={16}>{kinds[n.kind]?.[0]} {kinds[n.kind]?.[1]}{status === "done" ? " · ✓ feito" : status === "failed" ? " · ✗ não" : ""}{p !== null ? ` · ${p}%` : ""}</text>
                  {wrap(n.text).map((line, i) => <text key={i} x={10} y={34 + i * 16}>{line}</text>)}
                  {kids > 0 && (
                    <g transform={`translate(${W} ${height(n) / 2})`} className={m.toggle} onPointerDown={(e) => { e.stopPropagation(); patch(n.id, { collapsed: !n.collapsed }); }}>
                      <circle r={9} /><text textAnchor="middle" y={4}>{n.collapsed ? kids : "−"}</text>
                    </g>
                  )}
                </g>
              );
            })}
          </g>
        </svg>
        {outline && (
          <ul className={m.outline}>
            {(function tree(parent: string | null, depth: number): React.ReactNode[] {
              const list = depth === 0 && focus ? visible.filter((n) => n.id === focus) : visible.filter((n) => n.parent === parent);
              return list.sort((a, b) => a.y - b.y).flatMap((n) => [
                <li key={n.id} style={{ paddingLeft: depth * 18 }}>
                  <button className={m.fold} aria-label={n.collapsed ? "Abrir ramo" : "Fechar ramo"} disabled={!nodes.some((k) => k.parent === n.id)} onClick={() => patch(n.id, { collapsed: !n.collapsed })}>{nodes.some((k) => k.parent === n.id) ? (n.collapsed ? "▸" : "▾") : "•"}</button>
                  <button className={`${m.leaf} ${n.id === sel ? m.picked : ""}`} onClick={() => setSel(n.id)}>{kinds[n.kind]?.[0]} {n.text || "Sem texto"}{n.status === "done" ? " ✓" : n.status === "failed" ? " ✗" : ""}</button>
                </li>,
                ...tree(n.id, depth + 1),
              ]);
            })(null, 0)}
          </ul>
        )}
        {linking && <div className={m.hint}>Toque no nó de destino para conectar.</div>}
      </div>
      <aside className={`${s.card} ${m.panel}`}>
        {!node ? <div className={s.muted}>Toque em um nó para editar. Arraste o fundo para navegar.</div> : (
          <>
            <textarea ref={textRef} className={s.field} rows={3} value={node.text} placeholder="Escreva o pensamento" onChange={(e) => patch(node.id, { text: e.target.value })} onKeyDown={keys} aria-label="Texto do nó" />
            <div className={s.muted}>Tab cria ramo · Enter cria irmão</div>
            <select className={s.field} value={node.kind} onChange={(e) => patch(node.id, { kind: e.target.value })} aria-label="Tipo">{Object.entries(kinds).map(([k, [i, l]]) => <option key={k} value={k}>{i} {l}</option>)}</select>
            <select className={s.field} value={node.status} onChange={(e) => patch(node.id, { status: e.target.value })} aria-label="Situação"><option value="open">Em aberto</option><option value="done">✓ Aconteceu / feito</option><option value="failed">✗ Não aconteceu</option></select>
            <input className={s.field} type="number" min={0} max={100} placeholder="Chance deste caminho (%)" value={node.chance ?? ""} onChange={(e) => patch(node.id, { chance: e.target.value === "" ? null : Math.max(0, Math.min(100, Number(e.target.value))) })} aria-label="Chance em porcentagem" />
            <textarea className={s.field} rows={4} value={node.note} placeholder="Prós, contras, detalhes" onChange={(e) => patch(node.id, { note: e.target.value })} aria-label="Detalhes" />
            <div className={s.tools}>
              <button className={s.btn} onClick={() => add(node)}>+ Ramo</button>
              <button className={s.btn} onClick={() => add(node, true)}>+ Irmão</button>
              <button className={`${s.btn} ${linking ? s.on : ""}`} onClick={() => setLinking(!linking)}>Conectar</button>
              {node.planId ? <span className={s.muted}>Ligado a um plano</span> : <button className={s.btn} onClick={() => void toPlan(node).catch(() => {})}>Virar plano</button>}
              <button className={s.btn} onClick={() => patch(node.id, { discarded: !node.discarded })}>{node.discarded ? "Restaurar" : "Descartar"}</button>
            </div>
            {links.filter((l) => l.from === node.id || l.to === node.id).map((l) => (
              <button key={`${l.from}-${l.to}`} className={s.btn} onClick={() => { dirty.current = true; setLinks(links.filter((x) => x !== l)); }}>Desfazer ligação com "{byId.get(l.from === node.id ? l.to : l.from)?.text.slice(0, 20)}"</button>
            ))}
          </>
        )}
      </aside>
    </div>
  );
};
