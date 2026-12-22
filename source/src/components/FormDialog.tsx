import React, { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "./Dialog";
import { planner } from "../helpers/planner";
import s from "./Shell.module.css";
import { AttachField } from "./Attachments";
import f from "./FormDialog.module.css";

export type Field = { name: string; label: string; type?: "text" | "money" | "date" | "select" | "textarea" | "multi" | "number" | "files"; options?: [string, string][]; optional?: boolean };
export type FormSpec = { title: string; fields: Field[]; initial?: Record<string, unknown>; onSubmit: (values: Record<string, any>) => Promise<unknown> } | null;

// dentro de <label> um toque em qualquer lugar acionaria o primeiro botão
const Box = ({ plain, children }: { plain: boolean; children: React.ReactNode }) =>
  plain ? <div className={f.label}>{children}</div> : <label className={f.label}>{children}</label>;

const Body = ({ spec, close }: { spec: NonNullable<FormSpec>; close: () => void }) => {
  const [values, setValues] = useState<Record<string, any>>(() =>
    Object.fromEntries(spec.fields.map((x) => {
      const v = spec.initial?.[x.name];
      if (x.type === "multi" || x.type === "files") return [x.name, v ?? []];
      if (x.type === "money" && typeof v === "number") return [x.name, String(v).replace(".", ",")];
      return [x.name, v ?? (x.type === "select" ? x.options?.[0]?.[0] ?? "" : "")];
    })));
  const [busy, setBusy] = useState(false);
  const set = (k: string, v: unknown) => setValues((o) => ({ ...o, [k]: v }));
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const out = Object.fromEntries(spec.fields.map((x) => {
      const v = values[x.name];
      if (x.type === "money") return [x.name, planner.num(String(v || "0"))];
      if (x.type === "number") return [x.name, v === "" ? null : Number(v)];
      if (x.optional && v === "") return [x.name, x.type === "select" || x.type === "date" ? null : ""];
      return [x.name, v];
    }));
    try { await spec.onSubmit(out); close(); } catch { /* the hook shows the error */ } finally { setBusy(false); }
  };
  return (
    <form onSubmit={submit} className={f.form}>
      {spec.fields.map((x) => (
        <Box key={x.name} plain={x.type === "files" || x.type === "multi"}>
          <span>{x.label}</span>
          {x.type === "textarea" ? (
            <textarea className={s.field} rows={4} value={values[x.name]} onChange={(e) => set(x.name, e.target.value)} />
          ) : x.type === "select" ? (
            <select className={s.field} value={values[x.name] ?? ""} onChange={(e) => set(x.name, e.target.value)}>
              {x.optional && <option value="">Nenhum</option>}
              {x.options?.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          ) : x.type === "files" ? (
            <AttachField value={values[x.name]} onChange={(v) => set(x.name, v)} />
          ) : x.type === "multi" ? (
            <span className={f.chips}>
              {x.options?.map(([v, l]) => {
                const on = values[x.name].includes(v);
                return <button type="button" key={v} aria-pressed={on} className={`${s.btn} ${on ? s.on : ""}`} onClick={() => set(x.name, on ? values[x.name].filter((i: string) => i !== v) : [...values[x.name], v])}>{on ? "✓ " : ""}{l}</button>;
              })}
            </span>
          ) : (
            <input className={s.field} type={x.type === "date" ? "date" : x.type === "number" ? "number" : "text"} inputMode={x.type === "money" ? "decimal" : undefined} required={!x.optional} value={values[x.name]} onChange={(e) => set(x.name, e.target.value)} />
          )}
        </Box>
      ))}
      <button className={`${s.btn} ${s.main_btn}`} disabled={busy}>{busy ? "Salvando..." : "Salvar"}</button>
    </form>
  );
};

export const FormDialog = ({ spec, close }: { spec: FormSpec; close: () => void }) => (
  <Dialog open={!!spec} onOpenChange={(o) => !o && close()}>
    {spec && (
      <DialogContent className={f.content}>
        <DialogHeader><DialogTitle>{spec.title}</DialogTitle></DialogHeader>
        <Body spec={spec} close={close} />
      </DialogContent>
    )}
  </Dialog>
);
