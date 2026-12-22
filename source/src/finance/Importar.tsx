import React, { useState } from "react";
import { toast } from "sonner";
import { planner } from "../helpers/planner";
import { read, fromText, type Statement } from "../lib/statement";
import { reconcile, apply, undo, type Row } from "../lib/reconcile";
import { pdfRows } from "../lib/pdf";
import { type Api, run, accOptions, catOptions } from "../lib/forms";
import s from "../components/Shell.module.css";
import c from "./finance.module.css";

const kinds: Record<Row["kind"], string> = {
  new: "Novo, será acrescentado",
  match: "Já está lançado, só confirma",
  bill: "Paga uma conta agendada",
  known: "Já importado antes",
  maybe: "Parece repetido, marque só se for outro",
};
/** texto de banco brasileiro costuma vir em Latin-1 */
const decode = async (file: File) => {
  const buf = await file.arrayBuffer();
  const utf = new TextDecoder("utf-8").decode(buf);
  return utf.includes("\ufffd") ? new TextDecoder("windows-1252").decode(buf) : utf;
};

export default function Importar({ api }: { api: Api }) {
  const { data, act } = api;
  const [account, setAccount] = useState(accOptions(data)[0]?.[0] ?? "");
  const [found, setFound] = useState<{ file: string; statement: Statement; rows: Row[] } | null>(null);
  const [busy, setBusy] = useState(false);
  const acc = data.accounts.find((a) => a.id === account);

  const load = async (file: File) => {
    setBusy(true);
    try {
      const statement = /pdf$/i.test(file.type) || /\.pdf$/i.test(file.name) ? fromText(await pdfRows(file)) : read(file.name, await decode(file));
      if (!statement.lines.length) throw new Error("Não achei lançamentos nesse arquivo. Se for PDF escaneado, baixe o OFX no app do banco.");
      setFound({ file: file.name, statement, rows: reconcile(data, account, statement) });
    } catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
  };
  const change = (i: number, patch: Partial<Row>) => setFound((f) => f && { ...f, rows: f.rows.map((r, n) => (n === i ? { ...r, ...patch } : r)) });
  const confirmImport = async () => {
    if (!found) return;
    const id = crypto.randomUUID();
    const rows = found.rows;
    await act({ op: "batch", puts: apply(data, account, found.file, rows, id) });
    toast.success("Extrato conferido e guardado.");
    setFound(null);
  };

  const used = found?.rows.filter((r) => r.use && r.kind !== "known") ?? [];
  // saldo do app na data do extrato, depois de acrescentar o que é novo
  const check = found && acc && found.statement.balance !== null && found.statement.balanceDate
    ? (() => {
        const date = found.statement.balanceDate!;
        const now = acc.initial + planner.live(data).filter((r) => r.accountId === acc.id && r.date <= date).reduce((t, r) => t + r.amount, 0);
        const added = used.filter((r) => r.kind !== "match" && r.line.date <= date).reduce((t, r) => t + r.line.amount, 0);
        return { date, bank: found.statement.balance!, app: Math.round((now + added) * 100) / 100 };
      })()
    : null;

  return (
    <div className={s.grid}>
      <section className={s.card}>
        <h2>Atualizar pelo extrato</h2>
        {!found ? (
          <>
            <label className={s.muted} style={{ display: "block", marginBottom: "var(--spacing-3)" }}>De qual conta é o extrato
              <select className={s.field} style={{ display: "block", width: "100%" }} value={account} onChange={(e) => setAccount(e.target.value)}>{accOptions(data).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
            </label>
            <label className={c.drop}>
              <b>{busy ? "Lendo o arquivo..." : "Escolher extrato"}</b>
              <span className={s.muted}>OFX é o mais preciso. CSV e PDF do banco também servem.</span>
              <input type="file" accept=".ofx,.csv,.txt,.pdf" hidden disabled={!account} onChange={(e) => { const f = e.target.files?.[0]; if (f) void load(f); e.target.value = ""; }} />
            </label>
            <p className={s.muted}>Nada é sobrescrito: o que já está lançado só ganha a marca do banco, o que falta é acrescentado, e dá para desfazer.</p>
          </>
        ) : (
          <>
            <p><b>{found.file}</b> em {acc?.name}: {found.rows.filter((r) => r.kind === "new").length} novos, {found.rows.filter((r) => r.kind === "match").length} já lançados, {found.rows.filter((r) => r.kind === "bill").length} contas pagas, {found.rows.filter((r) => r.kind === "known").length} já importados.</p>
            {check && (
              <div className={`${c.verdict} ${Math.abs(check.bank - check.app) < 0.005 ? c.yes : c.tight}`}>
                <b>{Math.abs(check.bank - check.app) < 0.005 ? "✓ O saldo bate com o banco" : `⚠ Diferença de ${planner.money(check.bank - check.app, acc!.currency)}`}</b>
                Em {planner.br(check.date)}: banco {planner.money(check.bank, acc!.currency)}, app {planner.money(check.app, acc!.currency)}.
              </div>
            )}
            <ul className={c.rows}>
              {found.rows.map((r, i) => (
                <li key={r.ref} className={c.imp}>
                  <input type="checkbox" checked={r.use} disabled={r.kind === "known"} onChange={(e) => change(i, { use: e.target.checked })} aria-label={`Incluir ${r.line.note}`} />
                  <div className={c.body}>{r.line.note || "Sem descrição"}<div className={s.muted}>{planner.br(r.line.date)} · {kinds[r.kind]}{r.bill && `: ${r.bill.name}`}</div></div>
                  <span className={`${c.value} ${r.line.amount > 0 ? s.good : ""}`}>{r.line.amount > 0 ? "+" : ""}{planner.money(r.line.amount, acc?.currency)}</span>
                  {r.use && (r.kind === "new" || r.kind === "maybe") && (
                    <select className={s.field} value={r.categoryId ?? ""} onChange={(e) => change(i, { categoryId: e.target.value || null })} aria-label={`Categoria de ${r.line.note}`}><option value="">Sem categoria</option>{catOptions(data).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
                  )}
                </li>
              ))}
            </ul>
            <div className={s.tools} style={{ marginTop: "var(--spacing-4)" }}>
              <button className={`${s.btn} ${s.main_btn}`} disabled={!used.length} onClick={() => run(confirmImport())}>Guardar {used.length} {used.length === 1 ? "linha" : "linhas"}</button>
              <button className={s.btn} onClick={() => setFound(null)}>Cancelar</button>
            </div>
          </>
        )}
      </section>
      <section className={s.card}>
        <h2>Importações feitas</h2>
        {!data.imports.length && <div className={s.empty}>Nenhuma ainda.</div>}
        {data.imports.map((imp) => (
          <div key={imp.id} className={c.item}>
            <div className={`${c.body} ${imp.undone ? c.off : ""}`}>{imp.file}<div className={s.muted}>{data.accounts.find((a) => a.id === imp.accountId)?.name}: {imp.added} novos, {imp.matched} confirmados, {imp.paid} contas pagas</div></div>
            {!imp.undone && <button className={s.btn} onClick={() => confirm("Desfazer esta importação? Os lançamentos que ela criou ficam anulados.") && run(act({ op: "batch", puts: undo(imp) }))}>Desfazer</button>}
          </div>
        ))}
      </section>
    </div>
  );
}
