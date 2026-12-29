import { CatDot } from "../components/Money";
import React, { useState } from "react";
import { useSearchParams } from "react-router";
import { toast } from "sonner";
import { planner } from "../helpers/planner";
import { RecordSheet, type Entry } from "../components/RecordSheet";
import { DateField } from "../components/DateField";
import { Viewer } from "../components/Attachments";
import { attach } from "../lib/store";
import { accept } from "../lib/files";
import { pdfRows } from "../lib/pdf";
import { receipt } from "../lib/statement";
import { guess } from "../lib/reconcile";
import { type Api, run, catName, catOptions } from "../lib/forms";
import s from "../components/Shell.module.css";
import c from "./finance.module.css";
import x from "./Extrato.module.css";

export default function Extrato({ api }: { api: Api }) {
  const { data, save } = api;
  const [params] = useSearchParams();
  const [month, setMonth] = useState(params.get("f") === "sem" || params.get("conta") ? "" : planner.today().slice(0, 7));
  const [search, setSearch] = useState("");
  const [account, setAccount] = useState(params.get("conta") ?? "");
  const [period, setPeriod] = useState(false);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [only, setOnly] = useState(params.get("f") === "sem");
  const [limit, setLimit] = useState(80);
  const [busy, setBusy] = useState(false);
  const [entry, setEntry] = useState<Entry>(null);
  const [type, setType] = useState<"" | "out" | "in" | "transfer">("");
  const [category, setCategory] = useState("");
  const [sort, setSort] = useState<"date" | "value">("date");

  const found = data.records.filter((r) => (period ? (!from || r.date.slice(0, 10) >= from) && (!(to || from) || r.date.slice(0, 10) <= (to || from)) : !month || r.date.startsWith(month)) && (!account || r.accountId === account) && (!only || planner.unsorted(data, r)) && (!search || `${r.note} ${r.payee} ${catName(data, r.categoryId)} ${r.labels.join(" ")} ${r.amount.toFixed(2).replace(".", ",")}`.toLowerCase().includes(search.toLowerCase())) && (!type || (type === "transfer" ? !!r.transferId : !r.transferId && (type === "out" ? r.amount < 0 : r.amount > 0))));
  const rows = found.filter((r) => !category || (r.categoryId ?? "-") === category);
  const real = rows.filter((r) => !r.voided && !r.transferId && !r.neutral);
  const got = real.filter((r) => r.amount > 0).reduce((t, r) => t + planner.inBRL(data, r), 0);
  const spent = -real.filter((r) => r.amount < 0).reduce((t, r) => t + planner.inBRL(data, r), 0);
  // gráfico por categoria do que o filtro mostra; tocar numa barra filtra por ela
  const bars = new Map<string, number>();
  for (const r of found) if (!r.voided && !r.transferId && !r.neutral && (type === "in" ? r.amount > 0 : r.amount < 0)) bars.set(r.categoryId ?? "-", (bars.get(r.categoryId ?? "-") ?? 0) + Math.abs(planner.inBRL(data, r)));
  const top = [...bars].sort((a, b) => b[1] - a[1]).slice(0, 7);
  const ordered = sort === "value" ? [...rows].sort((a, b) => Math.abs(planner.inBRL(data, b)) - Math.abs(planner.inBRL(data, a))) : rows;
  const shown = ordered.slice(0, limit);
  const days = sort === "value" ? ["todos"] : [...new Set(shown.map((r) => r.date))];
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
        setEntry({ preset: { kind: "out", amount: info.amount ?? "", date: info.date ?? planner.today(), payee: info.payee, categoryId, attachments: [saved] } });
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
        <button className={s.btn} onClick={() => setEntry({ kind: "transfer" })} disabled={data.accounts.length < 2}>Transferir</button>
        <label className={s.btn}>{busy ? "Lendo..." : "Lançar por comprovante"}<input type="file" accept={accept} hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) void fromReceipt(f); e.target.value = ""; }} /></label>
        <button className={s.btn} onClick={csv}>Exportar CSV</button>
      </div>
      <div className={s.tools} style={{ marginTop: "var(--spacing-3)" }}>
        <input className={`${s.field} ${s.grow}`} value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar por nome, categoria ou valor" aria-label="Buscar lançamentos" />
        {!period && <input type="month" className={s.field} value={month} onChange={(e) => setMonth(e.target.value)} aria-label="Mês" />}
        <button className={`${c.chip} ${period ? c.chipOn : ""}`} aria-pressed={period} onClick={() => setPeriod(!period)}>Período ou dia</button>
        <select className={s.field} value={account} onChange={(e) => setAccount(e.target.value)} aria-label="Conta"><option value="">Todas as contas</option>{data.accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select>
        <button className={`${c.chip} ${!month ? c.chipOn : ""}`} onClick={() => setMonth("")}>Todos os meses</button>
        <button className={`${c.chip} ${only ? c.chipOn : ""}`} aria-pressed={only} onClick={() => setOnly(!only)}>Sem categoria</button>
      </div>
      {period && <div className={s.tools} style={{ marginTop: "var(--spacing-2)", alignItems: "flex-start" }}>
        <div><span className={s.muted}>De (ou o dia)</span><DateField label="De" mode="past" value={from} onChange={setFrom} /></div>
        <div><span className={s.muted}>Até (vazio = só esse dia)</span><DateField label="Até" mode="past" value={to} onChange={setTo} /></div>
      </div>}
      <div className={s.tools} style={{ marginTop: "var(--spacing-2)" }}>
        {([["", "Tudo"], ["out", "Saídas"], ["in", "Entradas"], ["transfer", "Transferências"]] as const).map(([v, l]) => <button key={v} aria-pressed={type === v} className={`${c.chip} ${type === v ? c.chipOn : ""}`} onClick={() => { setType(v); setCategory(""); }}>{l}</button>)}
        <select className={s.field} value={sort} onChange={(e) => setSort(e.target.value as "date" | "value")} aria-label="Ordem"><option value="date">Mais recentes</option><option value="value">Maiores valores</option></select>
      </div>
      <div className={x.sum}>
        <div><span>Entrou</span><b className={s.good}>{planner.money(got)}</b></div>
        <div><span>Saiu</span><b>{planner.money(spent)}</b></div>
        <div><span>Saldo</span><b className={got - spent < 0 ? s.bad : ""}>{planner.money(got - spent)}</b></div>
        <div><span>Itens</span><b>{rows.length}</b></div>
      </div>
      {top.length > 0 && <div className={x.bars} role="group" aria-label="Por categoria">
        {top.map(([id, v]) => <button type="button" key={id} aria-pressed={category === id} className={category === id ? x.on : ""} onClick={() => setCategory(category === id ? "" : id)}><span>{catName(data, id === "-" ? null : id)}</span><i><em style={{ width: `${(v / top[0][1]) * 100}%` }} /></i><b>{planner.money(v)}</b></button>)}
      </div>}
      {days.map((day) => {
        const list = sort === "value" ? shown : shown.filter((r) => r.date === day);
        const sum = list.filter((r) => !r.voided && !r.transferId && !r.neutral).reduce((t, r) => t + planner.inBRL(data, r), 0);
        return (
          <div key={day}>
            <h3 className={c.day}><span>{sort === "value" ? "Do maior para o menor" : planner.range("day", day).label}</span><span>{sum > 0 ? "+" : ""}{planner.money(sum)}</span></h3>
            {list.map((r) => (
              <div key={r.id} className={c.tx} role="button" tabIndex={0} onKeyDown={(e) => { if (e.key === "Enter" && e.target === e.currentTarget) setEntry({ record: r }); }} onClick={(e) => { if (!(e.target as HTMLElement).closest("button, select, a, label, input, dialog")) setEntry({ record: r }); }}>
                <CatDot data={data} category={r.categoryId} name={r.payee || r.note} transfer={!!r.transferId} />
                <div className={`${c.body} ${r.voided ? c.off : ""}`}>
                  {r.payee || r.note || (r.transferId ? "Transferência" : catName(data, r.categoryId))}
                  <div className={s.muted}>{[r.transferId ? "Transferência" : r.neutral ? "Não conta como gasto nem ganho" : r.payee || r.note ? catName(data, r.categoryId) : null, accName(r.accountId), sort === "value" && planner.br(r.date.slice(0, 10)), r.payee && r.note, ...r.labels.map((l) => `#${l}`), r.voided ? "Anulado" : null].filter(Boolean).join(" · ")}</div>
                </div>
                <span className={`${c.value} ${r.amount > 0 ? s.good : ""} ${r.voided ? c.off : ""}`}>{r.amount > 0 ? "+" : ""}{planner.money(r.amount, planner.currencyOf(data, r.accountId))}</span>
                {(r.attachments.length > 0 || (!r.transferId && !r.voided && planner.unsorted(data, r))) && (
                  <div className={c.under}>
                    {!r.transferId && !r.voided && planner.unsorted(data, r) && <select className={s.field} value="" aria-label={`Categoria de ${r.payee || r.note}`} onChange={(e) => run(save("records", { categoryId: e.target.value, note: r.note.replace(/\s*\(?(sem identifica\S+|categoria a definir)\)?\.?/gi, "").trim() }, r.id))}><option value="">Escolher categoria</option>{catOptions(data).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>}
                    <Viewer items={r.attachments} />
                  </div>
                )}
              </div>
            ))}
          </div>
        );
      })}
      {!rows.length && <div className={s.empty}>{only ? "Tudo classificado." : "Nenhum lançamento com esse filtro."}</div>}
      {rows.length > limit && <button className={s.btn} onClick={() => setLimit(limit + 150)}>Mostrar mais ({rows.length - limit})</button>}
      <RecordSheet api={api} entry={entry} close={() => setEntry(null)} />
    </section>
  );
}
