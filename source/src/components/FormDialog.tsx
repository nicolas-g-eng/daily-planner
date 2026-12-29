import React, { useState } from "react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "./Dialog";
import { planner } from "../helpers/planner";
import s from "./Shell.module.css";
import { AttachField } from "./Attachments";
import f from "./FormDialog.module.css";
import { PhotoField } from "./Photo";
import { DateField, TimeField, type DateMode } from "./DateField";

export type Values = Record<string, any>;
export type Field = {
  name: string; label: string; type?: "text" | "money" | "date" | "time" | "image" | "dates" | "select" | "textarea" | "multi" | "number" | "files" | "hidden";
  options?: [string, string][]; optional?: boolean; placeholder?: string;
  /** atalhos que preenchem o campo com um toque */
  quick?: [string | number, string][];
  /** nomes prontos; `set` preenche outros campos junto */
  suggest?: { label: string; set?: Values }[];
  show?: (v: Values) => boolean;
  /** fica guardado em "Mais opções" */
  more?: boolean;
  /** como completar o ano de uma data digitada sem ano */
  date?: DateMode;
};
export type FormSpec = {
  title: string; fields: Field[]; initial?: Values; onSubmit: (values: Values) => Promise<unknown>;
  /** botão de excluir, na edição */
  remove?: () => Promise<unknown>;
  /** permite salvar e já abrir o próximo em branco */
  again?: boolean;
  /** conta feita na hora, enquanto se digita */
  info?: (values: Values) => React.ReactNode;
  /** completa campos a partir do que foi digitado */
  smart?: (values: Values, name: string, touched: Set<string>) => Values | undefined;
} | null;

// dentro de <label> um toque em qualquer lugar acionaria o primeiro botão
const Box = ({ plain, children }: { plain: boolean; children: React.ReactNode }) =>
  plain ? <div className={f.label}>{children}</div> : <label className={f.label}>{children}</label>;

const start = (spec: NonNullable<FormSpec>): Values => Object.fromEntries(spec.fields.map((x) => {
  const v = spec.initial?.[x.name];
  if (x.type === "multi" || x.type === "files" || x.type === "dates") return [x.name, v ?? []];
  if (x.type === "money" && typeof v === "number") return [x.name, v ? String(v).replace(".", ",") : ""];
  return [x.name, v ?? (x.type === "select" && !x.optional ? x.options?.[0]?.[0] ?? "" : "")];
}));
const chips = (x: Field) => x.type === "select" && (x.options?.length ?? 0) <= 8;

const Body = ({ spec, close }: { spec: NonNullable<FormSpec>; close: () => void }) => {
  const [values, setValues] = useState<Values>(() => start(spec));
  const [touched] = useState(() => new Set<string>());
  const [round, setRound] = useState(0);
  const [busy, setBusy] = useState(false);
  const set = (k: string, v: unknown, patch: Values = {}) => {
    touched.add(k);
    setValues((o) => { const next = { ...o, [k]: v, ...patch }; return { ...next, ...spec.smart?.(next, k, touched) }; });
  };
  const save = async (again: boolean) => {
    const missing = spec.fields.find((x) => !x.optional && !x.more && x.type !== "hidden" && x.type !== "image" && (x.show?.(values) ?? true) && String(values[x.name] ?? "").trim() === "");
    if (missing) { toast.error(`Preencha: ${missing.label.toLowerCase()}.`); return; }
    setBusy(true);
    const out = Object.fromEntries(spec.fields.map((x) => {
      const v = values[x.name];
      if (x.type === "money") return [x.name, planner.num(String(v || "0"))];
      if (x.type === "number") return [x.name, v === "" ? null : Number(v)];
      if ((x.optional || x.more) && v === "") return [x.name, x.type === "select" || x.type === "date" ? null : ""];
      return [x.name, v];
    }));
    // foto que não mudou não é gravada de novo
    for (const x of spec.fields) if (x.type === "image" && (out[x.name] ?? "") === (spec.initial?.[x.name] ?? "")) delete out[x.name];
    try {
      await spec.onSubmit(out);
      if (!again) { close(); return; }
      toast.success("Salvo. Pode digitar o próximo.");
      // o que costuma se repetir fica; o que é de cada item volta em branco
      const fresh = start(spec);
      setValues((o) => Object.fromEntries(spec.fields.map((x) => [x.name, x.type === "select" || x.type === "date" ? o[x.name] : fresh[x.name]])));
      touched.clear();
      setRound((r) => r + 1);
    } catch { /* o hook mostra o erro */ } finally { setBusy(false); }
  };
  const chip = (on: boolean, label: string, run: () => void) => <button type="button" key={label} aria-pressed={on} className={`${f.chip} ${on ? f.on : ""}`} onClick={run}>{label}</button>;
  const first = spec.fields.find((x) => (!x.type || x.type === "money") && !spec.initial?.[x.name]);

  const field = (x: Field) => (
    <Box key={`${x.name}-${round}`} plain={x.type === "image" || x.type === "dates" || x.type === "date" || x.type === "files" || x.type === "multi" || chips(x) || !!x.quick || !!x.suggest}>
      {x.type !== "image" && <span>{x.label}</span>}
      {x.type === "textarea" ? (
        <textarea className={s.field} rows={3} value={values[x.name]} onChange={(e) => set(x.name, e.target.value)} />
      ) : chips(x) ? (
        <span className={f.chips} role="group" aria-label={x.label}>{x.options!.map(([v, l]) => chip(values[x.name] === v, l, () => set(x.name, x.optional && values[x.name] === v ? "" : v)))}</span>
      ) : x.type === "select" ? (
        <select className={s.field} value={values[x.name] ?? ""} onChange={(e) => set(x.name, e.target.value)}>
          {(x.optional || x.more) && <option value="">Nenhum</option>}
          {x.options?.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
      ) : x.type === "files" ? (
        <AttachField value={values[x.name]} onChange={(v) => set(x.name, v)} />
      ) : x.type === "multi" ? (
        <span className={f.chips}>{x.options?.map(([v, l]) => chip(values[x.name].includes(v), l, () => set(x.name, values[x.name].includes(v) ? values[x.name].filter((i: string) => i !== v) : [...values[x.name], v])))}</span>
      ) : x.type === "date" ? (
        <DateField label={x.label} mode={x.date} quick={x.quick} value={values[x.name] ?? ""} onChange={(v) => set(x.name, v)} />
      ) : x.type === "image" ? (
        <PhotoField label={x.label} value={values[x.name]} onChange={(v) => set(x.name, v)} />
      ) : x.type === "dates" ? (
        <span className={f.date}>
          {values[x.name].length > 0 && <span className={f.chips}>{values[x.name].map((d: string) => chip(true, `${planner.br(d)} ✕`, () => set(x.name, values[x.name].filter((i: string) => i !== d))))}</span>}
          <DateField key={values[x.name].length} label={x.label} value="" onChange={(v) => v && !values[x.name].includes(v) && set(x.name, [...values[x.name], v].sort())} />
        </span>
      ) : x.type === "time" ? (
        <TimeField label={x.label} value={values[x.name]} onChange={(v) => set(x.name, v)} />
      ) : x.type === "money" ? (
        <span className={f.money}><b aria-hidden="true">R$</b><input autoFocus={x === first} aria-label={x.label} inputMode="decimal" placeholder="0,00" value={values[x.name]} onChange={(e) => set(x.name, e.target.value)} /></span>
      ) : (
        <>
          {x.quick && <span className={f.chips}>{x.quick.map(([v, l]) => chip(String(values[x.name]) === String(v), l, () => set(x.name, v)))}</span>}
          <input autoFocus={x === first} aria-label={x.label} className={s.field} type={x.type === "number" ? "number" : "text"} placeholder={x.placeholder} value={values[x.name]} onChange={(e) => set(x.name, e.target.value)} />
          {x.suggest && !values[x.name] && <span className={f.chips}>{x.suggest.map((o) => chip(false, o.label, () => set(x.name, o.label, o.set)))}</span>}
        </>
      )}
    </Box>
  );
  const visible = spec.fields.filter((x) => x.type !== "hidden" && (x.show?.(values) ?? true));
  const extra = visible.filter((x) => x.more);

  return (
    <form onSubmit={(e) => { e.preventDefault(); void save(false); }} className={f.form} noValidate>
      {visible.filter((x) => !x.more).map(field)}
      {extra.length > 0 && <details className={f.more}><summary>Mais opções</summary><div className={f.form}>{extra.map(field)}</div></details>}
      {spec.info?.(values)}
      <div className={f.foot}>
        {spec.remove && <button type="button" className={`${s.btn} ${s.bad}`} disabled={busy} onClick={() => void spec.remove!().then(close).catch(() => {})}>Excluir</button>}
        {spec.again && <button type="button" className={s.btn} disabled={busy} onClick={() => void save(true)}>Salvar e criar outro</button>}
        <button className={`${s.btn} ${s.main_btn} ${f.save}`} disabled={busy}>{busy ? "Salvando..." : "Salvar"}</button>
      </div>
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
