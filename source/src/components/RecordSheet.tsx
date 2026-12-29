/* Uma tela só para lançar e editar, como no Wallet: valor grande, categorias em ícones, contas em botões. */
import React, { useEffect, useRef, useState } from "react";
import { DateField } from "./DateField";
import { toast } from "sonner";
import { Dialog, DialogContent } from "./Dialog";
import { AttachField } from "./Attachments";
import { CatDot } from "./Money";
import { planner } from "../helpers/planner";
import { type Api, catName, catOptions, accOptions, run } from "../lib/forms";
import s from "./Shell.module.css";
import { useMe, ownerOf, accountOwner, personName, whoOf } from "../helpers/people";
import r from "./RecordSheet.module.css";

export type Kind = "out" | "in" | "transfer";
/** record = editar; preset = novo, com campos já preenchidos */
export type Entry = { record?: planner.Rec; preset?: Record<string, any>; kind?: Kind } | null;

const quick_ = (rec: unknown, kind: Kind) => !rec && kind !== "transfer";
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
  const lock = useRef(false);
  const [change, setChange] = useState(false);
  // quem fez é quem está usando o aparelho; ao editar, continua de quem já era
  const by: string = rec ? whoOf(data, rec) : me;
  const [monthly, setMonthly] = useState(false);

  // as categorias que você mais usa neste tipo aparecem primeiro
  const uses = new Map<string, number>();
  for (const x of data.records.slice(0, 400)) if (x.categoryId && !x.voided && !x.transferId && (kind === "in" ? x.amount > 0 : x.amount < 0)) uses.set(x.categoryId, (uses.get(x.categoryId) ?? 0) + 1);
  const known = new Set(catOptions(data).map(([id]) => id));
  const top = [...uses].sort((a, b) => b[1] - a[1]).map(([id]) => id).filter((id) => known.has(id) && !/sem identifica|unknown|desconhecid/i.test(catName(data, id))).slice(0, 7);
  for (const [id] of catOptions(data)) { if (top.length >= 7) break; if (!top.includes(id)) top.push(id); }
  if (category && !top.includes(category) && known.has(category)) top.unshift(category);

  // o que se repete vira um toque: os lançamentos mais comuns de quem está usando
  const mineIds = new Set(own.map((a) => a.id));
  const history = data.records.filter((x) => !x.voided && !x.transferId && !x.neutral && mineIds.has(x.accountId ?? "") && (x.payee || x.note) && (kind === "in" ? x.amount > 0 : x.amount < 0));
  const label = (x: planner.Rec) => (x.payee || x.note).trim();
  const groups = new Map<string, { rec: planner.Rec; n: number }>();
  for (const x of history.slice(0, 300)) {
    if (/sem identifica|categoria a definir|unknown|não confirmado|nao confirmado/i.test(label(x))) continue;
    const g = groups.get(label(x).toLowerCase());
    if (g) g.n++; else groups.set(label(x).toLowerCase(), { rec: x, n: 1 });
  }
  const again = [...groups.values()].sort((a, b) => b.n - a.n).slice(0, 6).map((g) => g.rec);
  const typedPayee = (v: string) => {
    setPayee(v);
    const hit = history.find((x) => label(x).toLowerCase() === v.trim().toLowerCase());
    if (hit && !category && hit.categoryId) setCategory(hit.categoryId);
  };
  // "12+8,50" soma sozinho
  const total = () => amount.split("+").reduce((t, x) => t + planner.num(x.trim() || "0"), 0);
  const clear = () => { setAmount(""); setPayee(""); setNote(""); setCategory(""); setLabels(""); setFiles([]); setNeutral(false); setMonthly(false); };

  type Over = { amount?: number; category?: string; account?: string; payee?: string; owner?: string };
  const submit = async (e: { preventDefault: () => void }, more = false, over: Over = {}) => {
    e.preventDefault();
    if (lock.current) return;
    const n = over.amount ?? total();
    const cat = over.category ?? category, acc = over.account ?? account, who = over.payee ?? payee;
    if (!(n > 0)) { toast.error("Digite um valor maior que zero."); return; }
    lock.current = true; setBusy(true);
    try {
      if (kind === "transfer") {
        if (account === to) { toast.error("Escolha duas contas diferentes."); return; }
        await act({ op: "transfer", from: account, to, amount: n, date, note });
      } else {
        const value = kind === "out" ? -n : n;
        const twin = !rec && data.records.find((x) => !x.voided && x.accountId === acc && x.date.slice(0, 10) === date && Math.abs(x.amount - value) < 0.005);
        if (twin && !confirm(`Já existe um lançamento de ${planner.money(value)} nessa data${twin.payee || twin.note ? ` (${twin.payee || twin.note})` : ""}. Lançar de novo?`)) return;
        // hora do banco é mantida quando a data não muda
        const keep = rec && rec.date.slice(0, 10) === date ? rec.date : date;
        const id = rec?.id ?? crypto.randomUUID();
        await save("records", { owner: by, accountId: acc, categoryId: cat || null, amount: value, date: keep, payee: who, note: cat && cat !== rec?.categoryId ? note.replace(/\s*\(?(sem identifica\S+|categoria a definir)\)?\.?/gi, "").trim() : note, neutral, attachments: files, labels: labels.split(",").map((x) => x.trim()).filter(Boolean), voided: rec?.voided ?? false }, id);
        if (!rec && monthly) await save("planned", { owner: by, name: who || catName(data, cat || null), amount: value, accountId: acc, categoryId: cat || null, nextDate: planner.addMonths(date, 1), frequency: "month", remaining: null, active: true, check: false, note: "" });
        if (!rec) toast.success(`${kind === "out" ? "Gasto" : "Entrada"} de ${planner.money(n)} salvo.`, { action: { label: "Desfazer", onClick: () => run(save("records", { voided: true }, id)) } });
        else toast.success("Alteração salva.");
      }
      if (kind === "transfer") toast.success("Transferência salva.");
      if (more) clear(); else close();
    } catch { /* o hook mostra o erro */ } finally { lock.current = false; setBusy(false); }
  };

  // no lançamento novo, tocar na categoria já salva quando o valor está digitado
  const quick = !rec && kind !== "transfer";
  const tapCategory = (e: React.MouseEvent, id: string) => {
    setAll(false);
    if (quick && total() > 0) { setCategory(id); void submit(e, false, { category: id }); } else setCategory(category === id ? "" : id);
  };
  const press = (k: string) => setAmount((v) => {
    if (k === "⌫") return v.slice(0, -1);
    const part = v.split("+").pop()!;
    if (k === ",") return part.includes(",") ? v : `${v}${part ? "" : "0"},`;
    return /,\d\d$/.test(part) ? v : v + k;
  });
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
    <form onSubmit={(e) => void submit(e)} className={r.form}>
      <h2 className={r.title}>{rec ? "Editar lançamento" : "Novo lançamento"}</h2>
      <div className={r.kinds} role="group" aria-label="Tipo">
        {([["out", "Gastei"], ["in", "Recebi"], ["transfer", "Transferi"]] as [Kind, string][]).filter(([k]) => !rec || k !== "transfer").map(([k, l]) => <button type="button" key={k} aria-pressed={kind === k} className={kind === k ? r.on : ""} onClick={() => setKind(k)}>{l}</button>)}
      </div>
      <label className={`${r.amount} ${kind === "in" ? r.in : ""}`}>
        <span aria-hidden="true">{kind === "out" ? "−" : kind === "in" ? "+" : ""}{planner.currencyOf(data, account) === "BRL" ? "R$" : planner.currencyOf(data, account)}</span>
        <input autoFocus={!rec} key="valor" inputMode={quick_(rec, kind) ? "none" : "decimal"} placeholder="0,00" aria-label="Valor" value={amount} onChange={(e) => setAmount(e.target.value)} />
      </label>

      {quick && !amount && again.length > 0 && (
        <div className={r.group}>
          <span>Os de sempre (um toque já salva)</span>
          <div className={r.again}>{again.map((x) => <button type="button" key={x.id} disabled={busy} onClick={(e) => void submit(e, false, { amount: Math.abs(x.amount), category: x.categoryId ?? "", account: x.accountId ?? account, payee: label(x) })}><b>{label(x)}</b><small>{planner.money(Math.abs(x.amount))}</small></button>)}</div>
        </div>
      )}
      {quick && (
        <>
          <button type="button" className={r.summary} aria-expanded={change} onClick={() => setChange(!change)}>{accounts.find(([id]) => id === account)?.[1]} · {date === today ? "hoje" : date === yesterday ? "ontem" : planner.br(date)} <u>{change ? "pronto" : "mudar"}</u></button>
          {change && accountRow("Conta", account, setAccount)}
          {change && <div className={r.group}><span>Data</span><DateField label="Data" mode="past" value={date} onChange={(v) => setDate(v || today)} /></div>}
          <div className={r.pad}>{["1", "2", "3", "4", "5", "6", "7", "8", "9", ",", "0", "⌫"].map((k) => <button type="button" key={k} aria-label={k === "⌫" ? "Apagar número" : k} onClick={() => press(k)}>{k}</button>)}</div>
        </>
      )}

      {kind !== "transfer" && (
        <div className={r.group}>
          <span>{quick ? "Toque na categoria e já salva" : `Categoria${category ? `: ${catName(data, category)}` : ""}`}</span>
          <div className={r.cats}>
            {top.map((id) => <button type="button" key={id} disabled={busy} aria-pressed={category === id} className={category === id ? r.on : ""} onClick={(e) => tapCategory(e, id)}><CatDot data={data} category={id} /><small>{catName(data, id)}</small></button>)}
            <button type="button" aria-expanded={all} onClick={() => setAll(!all)}><span className={r.more}>…</span><small>Outras</small></button>
          </div>
          {all && <select className={s.field} aria-label="Todas as categorias" value={category} onChange={(e) => { setCategory(e.target.value); setAll(false); }}><option value="">Sem categoria</option>{catOptions(data).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>}
        </div>
      )}

      {!quick && accountRow(kind === "transfer" ? "De" : "Conta", account, setAccount)}
      {kind === "transfer" && accountRow("Para", to, setTo)}
      {!quick && <div className={r.group}><span>Data</span><DateField label="Data" mode="past" value={date} onChange={(v) => setDate(v || today)} /></div>}
      {kind === "transfer" && <label className={r.group}><span>Observação</span><input className={s.field} value={note} onChange={(e) => setNote(e.target.value)} placeholder="opcional" /></label>}

      {kind !== "transfer" && (
        <details className={r.extra} open={!!rec}>
          <summary>Mais detalhes</summary>
          <label className={r.group}><span>{kind === "out" ? "Onde ou com quem" : "De quem"}</span><input className={s.field} list="quem" value={payee} onChange={(e) => typedPayee(e.target.value)} placeholder="opcional, completa a categoria sozinho" /><datalist id="quem">{[...groups.values()].slice(0, 40).map((g) => <option key={g.rec.id} value={label(g.rec)} />)}</datalist></label>
          {!rec && <label className={r.check}><input type="checkbox" checked={monthly} onChange={(e) => setMonthly(e.target.checked)} />Repete todo mês (entra em "A pagar")</label>}
          <label className={r.group}><span>Observação</span><input className={s.field} value={note} onChange={(e) => setNote(e.target.value)} placeholder="opcional" /></label>
          <div className={r.group}><span>Comprovante</span><AttachField value={files} onChange={setFiles} /></div>
          <label className={r.group}><span>Rótulos, separados por vírgula</span><input className={s.field} value={labels} onChange={(e) => setLabels(e.target.value)} /></label>
          <label className={r.check}><input type="checkbox" checked={neutral} onChange={(e) => setNeutral(e.target.checked)} />É ajuste ou repasse, não conta como gasto nem ganho</label>
        </details>
      )}

      <div className={r.foot}>
        {rec && <button type="button" className={s.btn} onClick={() => { run(save("records", { voided: !rec.voided }, rec.id)); toast.success(rec.voided ? "Restaurado." : "Anulado. Dá para restaurar no extrato."); close(); }}>{rec.voided ? "Restaurar" : "Anular"}</button>}
        {rec && <button type="button" className={s.btn} onClick={() => { if (!(total() > 0)) return; save("records", { owner: by, accountId: account, categoryId: category || null, amount: kind === "out" ? -total() : total(), date: today, payee, note, neutral, attachments: [], labels: rec.labels, voided: false }).then(() => { toast.success("Repetido com a data de hoje."); close(); }).catch(() => {}); }}>Repetir hoje</button>}
        {!rec && <button type="button" className={s.btn} disabled={busy} onClick={(e) => void submit(e, true)}>Salvar e outro</button>}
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
