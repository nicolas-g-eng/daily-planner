import { Ban, Pencil, Undo2 } from "lucide-react";
import { CatDot } from "../components/Money";
import React, { useState } from "react";
import { useSearchParams } from "react-router";
import { toast } from "sonner";
import { planner } from "../helpers/planner";
import { FormDialog, type FormSpec } from "../components/FormDialog";
import { Viewer } from "../components/Attachments";
import { attach } from "../lib/store";
import { accept } from "../lib/files";
import { pdfRows } from "../lib/pdf";
import { receipt } from "../lib/statement";
import { guess } from "../lib/reconcile";
import { type Api, run, recordForm, transferForm, catName, catOptions } from "../lib/forms";
import s from "../components/Shell.module.css";
import c from "./finance.module.css";

export default function Extrato({ api }: { api: Api }) {
  const { data, save } = api;
  const [params] = useSearchParams();
  const [month, setMonth] = useState(params.get("f") === "sem" ? "" : planner.today().slice(0, 7));
  const [search, setSearch] = useState("");
  const [account, setAccount] = useState("");
  const [only, setOnly] = useState(params.get("f") === "sem");
  const [limit, setLimit] = useState(80);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState<FormSpec>(null);

  const rows = data.records.filter((r) => (!month || r.date.startsWith(month)) && (!account || r.accountId === account) && (!only || planner.unsorted(data, r)) && (!search || `${r.note} ${r.payee} ${catName(data, r.categoryId)} ${r.labels.join(" ")} ${r.amount.toFixed(2).replace(".", ",")}`.toLowerCase().includes(search.toLowerCase())));
  const shown = rows.slice(0, limit);
  const days = [...new Set(shown.map((r) => r.date))];
  const accName = (id: string) => data.accounts.find((a) => a.id === id)?.name ?? "";

  /** lê o comprovante; se o lançamento já existe, só anexa */
  const fromReceipt = async (file: File) => {
    setBusy(true);
    try {
      const saved = await attach(file);
      const info = file.type === "application/pdf" ? receipt(await pdfRows(file)) : { amount: null, date: null, payee: "" };
      const found = info.amount && data.records.find((r) => !r.voided && Math.abs(Math.abs(r.amount) - info.amount!) < 0.005 && (!info.date || Math.abs(Date.parse(r.date) - Date.parse(info.date)) <= 3 * 86_400_000));
      if (found) {
        await save("records", { attachments: [...found.attachments, saved] }, found.id);
        toast.success(`Comprovante guardado no lançamento de ${planner.money(Math.abs(found.amount))} de ${planner.br(found.date)}.`);
      } else {
        const categoryId = guess(data, { date: info.date ?? planner.today(), amount: -(info.amount ?? 1), note: info.payee });
        setForm(recordForm(api, undefined, { kind: "out", amount: info.amount ?? "", date: info.date ?? planner.today(), payee: info.payee, categoryId, attachments: [saved] }));
      }
    } catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
  };
  const csv = () => {
    const q = (v: unknown) => { const t = String(v); return `"${(/^[=+\-@]/.test(t) && typeof v === "string" ? `'${t}` : t).replace(/"/g, '""')}"`; };
    const lines = [["data", "conta", "categoria", "valor", "moeda", "quem", "observação", "rótulos"], ...rows.filter((r) => !r.voided).map((r) => [r.date, accName(r.accountId), catName(data, r.categoryId), r.amount.toFixed(2).replace(".", ","), planner.currencyOf(data, r.accountId), r.payee, r.note, r.labels.join(" ")])];
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob(["\ufeff" + lines.map((l) => l.map(q).join(";")).join("\n")], { type: "text/csv" }));
    a.download = `lancamentos-${month || "todos"}.csv`;
    a.click();
  };

  return (
    <section className={s.card}>
      <div className={s.tools}>
        <button className={s.btn} onClick={() => setForm(transferForm(api))} disabled={data.accounts.length < 2}>Transferir</button>
        <label className={s.btn}>{busy ? "Lendo..." : "Lançar por comprovante"}<input type="file" accept={accept} hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) void fromReceipt(f); e.target.value = ""; }} /></label>
        <button className={s.btn} onClick={csv}>Exportar CSV</button>
      </div>
      <div className={s.tools} style={{ marginTop: "var(--spacing-3)" }}>
        <input className={`${s.field} ${s.grow}`} value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar por nome, categoria ou valor" aria-label="Buscar lançamentos" />
        <input type="month" className={s.field} value={month} onChange={(e) => setMonth(e.target.value)} aria-label="Mês" />
        <select className={s.field} value={account} onChange={(e) => setAccount(e.target.value)} aria-label="Conta"><option value="">Todas as contas</option>{data.accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select>
        <button className={`${c.chip} ${!month ? c.chipOn : ""}`} onClick={() => setMonth("")}>Todos os meses</button>
        <button className={`${c.chip} ${only ? c.chipOn : ""}`} aria-pressed={only} onClick={() => setOnly(!only)}>Sem categoria</button>
      </div>
      {days.map((day) => {
        const list = shown.filter((r) => r.date === day);
        const sum = list.filter((r) => !r.voided && !r.transferId && !r.neutral).reduce((t, r) => t + planner.inBRL(data, r), 0);
        return (
          <div key={day}>
            <h3 className={c.day}><span>{planner.range("day", day).label}</span><span>{sum > 0 ? "+" : ""}{planner.money(sum)}</span></h3>
            {list.map((r) => (
              <div key={r.id} className={c.item}>
                <CatDot data={data} category={r.categoryId} name={r.payee || r.note} transfer={!!r.transferId} />
                <div className={`${c.body} ${r.voided ? c.off : ""}`}>
                  {r.payee || r.note || (r.transferId ? "Transferência" : catName(data, r.categoryId))}
                  <div className={s.muted}>{[r.transferId ? "Transferência" : r.neutral ? "Não conta como gasto nem ganho" : null, accName(r.accountId), r.payee && r.note, ...r.labels.map((l) => `#${l}`)].filter(Boolean).join(" · ")}</div>
                </div>
                {!r.transferId && !r.voided && (planner.unsorted(data, r)
                  ? <select className={s.field} value="" aria-label={`Categoria de ${r.payee || r.note}`} onChange={(e) => run(save("records", { categoryId: e.target.value, note: r.note.replace(/\s*\(?(sem identifica\S+|categoria a definir)\)?\.?/gi, "").trim() }, r.id))}><option value="">Escolher categoria</option>{catOptions(data).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
                  : <span className={s.muted}>{catName(data, r.categoryId)}</span>)}
                <span className={`${c.value} ${r.amount > 0 ? s.good : ""} ${r.voided ? c.off : ""}`}>{r.amount > 0 ? "+" : ""}{planner.money(r.amount, planner.currencyOf(data, r.accountId))}</span>
                <span className={s.tools}>
                  <Viewer items={r.attachments} />
                  {!r.voided && !r.transferId && <button className={s.icon} aria-label="Editar" title="Editar" onClick={() => setForm(recordForm(api, r))}><Pencil size={16} /></button>}
                  <button className={s.icon} aria-label={r.voided ? "Restaurar" : "Anular"} title={r.voided ? "Restaurar" : "Anular"} onClick={() => run(save("records", { voided: !r.voided }, r.id))}>{r.voided ? <Undo2 size={16} /> : <Ban size={16} />}</button>
                </span>
              </div>
            ))}
          </div>
        );
      })}
      {!rows.length && <div className={s.empty}>{only ? "Tudo classificado." : "Nenhum lançamento com esse filtro."}</div>}
      {rows.length > limit && <button className={s.btn} onClick={() => setLimit(limit + 150)}>Mostrar mais ({rows.length - limit})</button>}
      <FormDialog spec={form} close={() => setForm(null)} />
    </section>
  );
}
