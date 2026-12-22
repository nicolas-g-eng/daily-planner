import React, { useState } from "react";
import { useSearchParams } from "react-router";
import { planner } from "../helpers/planner";
import { usePlanner } from "../helpers/usePlanner";
import { MindMap, newNode, arrange } from "../components/MindMap";
import { FormDialog, type FormSpec } from "../components/FormDialog";
import { Skeleton } from "../components/Skeleton";
import s from "../components/Shell.module.css";

function template(kind: string, title: string) {
  const root = newNode(title, null, "tema");
  const nodes = [root];
  const add = (text: string, parent: string, k = "ideia") => { const n = newNode(text, parent, k); nodes.push(n); return n.id; };
  if (kind === "vida") planner.areas.forEach((a) => { const id = add(a, root.id, "tema"); add("Onde estou hoje", id); add("Onde quero estar em 10 anos", id, "possibilidade"); });
  if (kind === "decisao") {
    const q = add("Qual caminho seguir?", root.id, "decisao");
    ["Caminho A", "Caminho B"].forEach((c) => { const id = add(c, q, "possibilidade"); add("Se der certo", id, "possibilidade"); add("Se der errado", id, "risco"); add("Primeiro passo", id, "acao"); });
  }
  return arrange(nodes);
}

export default function Maps() {
  const { data, error, save } = usePlanner();
  const [params, setParams] = useSearchParams();
  const [form, setForm] = useState<FormSpec>(null);
  if (error) return <div className={s.card}>{error.message}</div>;
  if (!data) return <Skeleton style={{ height: "24rem" }} />;
  const active = data.maps.filter((m) => !m.archived);
  const current = data.maps.find((m) => m.id === params.get("m")) ?? active[0];
  const create = () => setForm({
    title: "Novo mapa",
    fields: [
      { name: "title", label: "Nome do mapa" },
      { name: "kind", label: "Começar com", type: "select", options: [["branco", "Em branco"], ["vida", "Minha vida por áreas"], ["decisao", "Decisão com ramificações"]] },
    ],
    onSubmit: async (v) => {
      const res = await save("maps", { title: v.title, nodes: template(v.kind, v.title), links: [], archived: false });
      setParams({ m: res.id! });
    },
  });
  return (
    <>
      <title>Mapas | Daily Planner</title>
      <header className={s.head}>
        <h1 className={s.title}>Mapas</h1>
        <div className={s.tools}>
          {current && (
            <>
              <select className={s.field} value={current.id} onChange={(e) => setParams({ m: e.target.value })} aria-label="Escolher mapa">
                {data.maps.map((m) => <option key={m.id} value={m.id}>{m.title}{m.archived ? " (arquivado)" : ""}</option>)}
              </select>
              <button className={s.btn} onClick={() => void save("maps", { archived: !current.archived }, current.id).catch(() => {})}>{current.archived ? "Desarquivar" : "Arquivar"}</button>
            </>
          )}
          <button className={`${s.btn} ${s.main_btn}`} onClick={create}>Novo mapa</button>
        </div>
      </header>
      {current ? <MindMap key={current.id} map={current} /> : <div className={s.card}><div className={s.empty}>Crie seu primeiro mapa. Comece por "Minha vida por áreas".</div></div>}
      <FormDialog spec={form} close={() => setForm(null)} />
    </>
  );
}
