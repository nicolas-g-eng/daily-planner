/* Uma tela só para lançar e editar, como no Wallet: valor grande, categorias em ícones, contas em botões. */
import React, { useEffect, useState } from "react";
import { toast } from "sonner";
import { Dialog, DialogContent } from "./Dialog";
import { AttachField } from "./Attachments";
import { CatDot } from "./Money";
import { planner } from "../helpers/planner";
import { type Api, catName, catOptions, accOptions, run } from "../lib/forms";
import s from "./Shell.module.css";
import { useMe, ownerOf, accountOwner, personName } from "../helpers/people";
import r from "./RecordSheet.module.css";

export type Kind = "out" | "in" | "transfer";
/** record = editar; preset = novo, com campos já preenchidos */
export type Entry = { record?: planner.Rec; preset?: Record<string, any>; kind?: Kind } | null;

const Body = ({ api, entry, close }: { api: Api; entry: NonNullable<Entry>; close: () => void }) => {
  const { data, save, act } = api;
  const rec = entry.record;
  const preset = entry.preset ?? {};
  const { me } = useMe();
  // as contas de quem está usando aparecem primeiro; quando há contas das duas pessoas, o botão diz de quem é
  const list = accOptions(data).sort((a, b) => Number(accountOwner(data, b[0]) === me) - Number(accountOwner(data, a[0]) === me));
  const shared = new Set(data.accounts.filter((a) => !a.archived).map(ownerOf)).size > 1;
  const accounts = list.map(([id, name]): [string, string] => [id, shared && accountOwner(data, id) !== me && !name.includes(personName(data, accountOwner(data, id))) ? `${name} (${personName(data, accountOwner(data, id))})` : name]);
  const own = data.accounts.filter((a) => !a.archived && ownerOf(a) === me);
  const main = own.find((a) => /ita[uú]/i.test(a.name) && a.type !== "cartao")?.id ?? own[0]?.id ?? accounts[0]?.[0] ?? "";
  const today = planner.today();
  const yesterday = planner.addDays(today, -1);
  const [kind, setKind] = useState<Kind>(entry.kind ?? (rec ? (rec.amount < 0 ? "out" : "in") : preset.kind ?? "out"));
  const initialAmount = rec ? Math.abs(rec.amount) : preset.amount;
  const [amount, setAmount] = useState(initialAmount ? Number(initialAmount).toFixed(2).replace(".", ",") : "");
  const [category, setCategory] = useState<string>(rec?.categoryId ?? preset.categoryId ?? "");
  const [account, setAccount] = useState<string>(rec?.accountId ?? preset.accountId ?? main);
  const [to, setTo] = useState<string>(accounts.find(([id]) => id !== main)?.[0] ?? "");
  const [date, setDate] = useState<string>(rec?.date.slice(0, 10) ?? preset.date ?? today);
  const [payee, setPayee] = useState<string>(rec?.payee ?? preset.payee ?? "");
  const [note, setNote] = useState<string>(rec?.note ?? "");
  const [labels, setLabels] = useState<string>(rec?.labels.join(", ") ?? "");
  const [neutral, setNeutral] = useState<boolean>(rec?.neutral ?? false);
  const [files, setFiles] = useState<planner.Attachment[]>(rec?.attachments ?? preset.attachments ?? []);
  const [all, setAll] = useState(false);
  const [busy, setBusy] = useState(false);

  // as categorias que você mais usa neste tipo aparecem primeiro
  const uses = new Map<string, number>();
  for (const x of data.records.slice(0, 400)) if (x.categoryId && !x.voided && !x.transferId && (kind === "in" ? x.amount > 0 : x.amount < 0)) uses.set(x.categoryId, (uses.get(x.categoryId) ?? 0) + 1);
  const known = new Set(catOptions(data).map(([id]) => id));
  const top = [...uses].sort((a, b) => b[1] - a[1]).map(([id]) => id).filter((id) => known.has(id) && !/sem identifica|unknown|desconhecid/i.test(catName(data, id))).slice(0, 7);
  if (category && !top.includes(category) && known.has(category)) top.unshift(category);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const n = planner.num(amount || "0");
    if (!(n > 0)) { toast.error("Digite um valor maior que zero."); return; }
    setBusy(true);
    try {
      if (kind === "transfer") {
        if (account === to) { toast.error("Escolha duas contas diferentes."); return; }
        await act({ op: "transfer", from: account, to, amount: n, date, note });
      } else {
        const value = kind === "out" ? -n : n;
        const twin = !rec && data.records.find((x) => !x.voided && x.accountId === account && x.date.slice(0, 10) === date && Math.abs(x.amount - value) < 0.005);
        if (twin && !confirm(`Já existe um lançamento de ${planner.money(value)} nessa data${twin.payee || twin.note ? ` (${twin.payee || twin.note})` : ""}. Lançar de novo?`)) return;
        // hora do banco é mantida quando a data não muda
        const keep = rec && rec.date.slice(0, 10) === date ? rec.date : date;
        await save("records", { accountId: account, categoryId: category || null, amount: value, date: keep, payee, note: category && category !== rec?.categoryId ? note.replace(/\s*\(?(sem identifica\S+|categoria a definir)\)?\.?/gi, "").trim() : note, neutral, attachments: files, labels: labels.split(",").map((x) => x.trim()).filter(Boolean), voided: rec?.voided ?? false }, rec?.id);
      }
      toast.success(rec ? "Alteração salva." : "Lançado.");
      close();
    } catch { /* o hook mostra o erro */ } finally { setBusy(false); }
  };

  const accountRow = (label: string, value: string, set: (v: string) => void) => (
    <div className={r.group}><span>{label}</span><div className={r.chips}>{accounts.map(([id, name]) => <button type="button" key={id} aria-pressed={value === id} className={value === id ? r.on : ""} onClick={() => set(id)}>{name}</button>)}</div></div>
  );

  if (rec?.transferId) {
    return (
      <div className={r.form}>
        <h2 className={r.title}>Transferência</h2>
        <b className={r.fixed}>{planner.money(rec.amount, planner.currencyOf(data, rec.accountId))}</b>
        <p className={s.muted}>{data.accounts.find((a) => a.id === rec.accountId)?.name}, {planner.br(rec.date.slice(0, 10))}. {rec.note}</p>
        <button type="button" className={s.btn} onClick={() => { run(save("records", { voided: !rec.voided }, rec.id)); close(); }}>{rec.voided ? "Restaurar este lado" : "Anular este lado"}</button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className={r.form}>
      <h2 className={r.title}>{rec ? "Editar lançamento" : "Novo lançamento"}</h2>
      <div className={r.kinds} role="group" aria-label="Tipo">
        {([["out", "Gastei"], ["in", "Recebi"], ["transfer", "Transferi"]] as [Kind, string][]).filter(([k]) => !rec || k !== "transfer").map(([k, l]) => <button type="button" key={k} aria-pressed={kind === k} className={kind === k ? r.on : ""} onClick={() => setKind(k)}>{l}</button>)}
      </div>
      <label className={`${r.amount} ${kind === "in" ? r.in : ""}`}>
        <span aria-hidden="true">{kind === "out" ? "−" : kind === "in" ? "+" : ""}{planner.currencyOf(data, account) === "BRL" ? "R$" : planner.currencyOf(data, account)}</span>
        <input autoFocus={!rec} inputMode="decimal" placeholder="0,00" aria-label="Valor" value={amount} onChange={(e) => setAmount(e.target.value)} />
      </label>

      {kind !== "transfer" && (
        <div className={r.group}>
          <span>Categoria{category ? `: ${catName(data, category)}` : ""}</span>
          <div className={r.cats}>
            {top.map((id) => <button type="button" key={id} aria-pressed={category === id} className={category === id ? r.on : ""} onClick={() => setCategory(category === id ? "" : id)}><CatDot data={data} category={id} /><small>{catName(data, id)}</small></button>)}
            <button type="button" aria-expanded={all} onClick={() => setAll(!all)}><span className={r.more}>…</span><small>Todas</small></button>
          </div>
          {all && <select className={s.field} aria-label="Todas as categorias" value={category} onChange={(e) => { setCategory(e.target.value); setAll(false); }}><option value="">Sem categoria</option>{catOptions(data).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>}
        </div>
      )}

      {accountRow(kind === "transfer" ? "De" : "Conta", account, setAccount)}
      {kind === "transfer" && accountRow("Para", to, setTo)}

      <div className={r.group}>
        <span>Data</span>
        <div className={r.chips}>
          {([[today, "Hoje"], [yesterday, "Ontem"]] as [string, string][]).map(([d, l]) => <button type="button" key={l} aria-pressed={date === d} className={date === d ? r.on : ""} onClick={() => setDate(d)}>{l}</button>)}
          <input type="date" className={s.field} aria-label="Outra data" required value={date} onChange={(e) => setDate(e.target.value)} />
        </div>
      </div>

      {kind !== "transfer" && <label className={r.group}><span>{kind === "out" ? "Para quem, onde" : "De quem"}</span><input className={s.field} value={payee} onChange={(e) => setPayee(e.target.value)} placeholder="opcional" /></label>}
      <label className={r.group}><span>Observação</span><input className={s.field} value={note} onChange={(e) => setNote(e.target.value)} placeholder="opcional" /></label>

      {kind !== "transfer" && (
        <details className={r.extra} open={!!(files.length || labels || neutral)}>
          <summary>Comprovante, rótulos e mais</summary>
          <div className={r.group}><span>Comprovante</span><AttachField value={files} onChange={setFiles} /></div>
          <label className={r.group}><span>Rótulos, separados por vírgula</span><input className={s.field} value={labels} onChange={(e) => setLabels(e.target.value)} /></label>
          <label className={r.check}><input type="checkbox" checked={neutral} onChange={(e) => setNeutral(e.target.checked)} />É ajuste ou repasse, não conta como gasto nem ganho</label>
        </details>
      )}

      <div className={r.foot}>
        {rec && <button type="button" className={s.btn} onClick={() => { run(save("records", { voided: !rec.voided }, rec.id)); toast.success(rec.voided ? "Restaurado." : "Anulado. Dá para restaurar no extrato."); close(); }}>{rec.voided ? "Restaurar" : "Anular"}</button>}
        {rec && <button type="button" className={s.btn} onClick={() => { if (!(planner.num(amount) > 0)) return; save("records", { accountId: account, categoryId: category || null, amount: kind === "out" ? -planner.num(amount) : planner.num(amount), date: today, payee, note, neutral, attachments: [], labels: rec.labels, voided: false }).then(() => { toast.success("Repetido com a data de hoje."); close(); }).catch(() => {}); }}>Repetir hoje</button>}
        <button className={`${s.btn} ${s.main_btn} ${r.save}`} disabled={busy}>{busy ? "Salvando..." : "Salvar"}</button>
      </div>
    </form>
  );
};

export const RecordSheet = ({ api, entry, close }: { api: Api; entry: Entry; close: () => void }) => {
  // mantém o mesmo conteúdo enquanto a tela está aberta, mesmo com os dados atualizando
  const [key, setKey] = useState(0);
  useEffect(() => { if (entry) setKey((k) => k + 1); }, [entry]);
  return (
    <Dialog open={!!entry} onOpenChange={(o) => !o && close()}>
      {entry && <DialogContent><Body key={entry.record?.id ?? `n${key}`} api={api} entry={entry} close={close} /></DialogContent>}
    </Dialog>
  );
};
