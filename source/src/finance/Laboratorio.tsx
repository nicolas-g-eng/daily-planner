import MonthRange, { resolve, monthValue, type Range } from "../components/MonthRange";
import React, { useDeferredValue, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Banknote, Car, Copy, CreditCard, Home, Landmark, Pencil, Repeat, ShoppingBag, Trash2, TrendingUp, type LucideIcon } from "lucide-react";
import { Dot } from "../components/Money";
import { planner } from "../helpers/planner";
import * as sim from "../helpers/sim";
import { Route } from "../components/Charts";
import { type Api, run, accOptions } from "../lib/forms";
import { Slide } from "./fields";
import s from "../components/Shell.module.css";
import c from "./finance.module.css";

const KEY = "dp.simulacao";
type State = { view?: Range; blocks: sim.Block[]; months: number; envelopes: boolean; real: boolean };
const empty: State = { blocks: [], months: 12, envelopes: true, real: false };
const load = (): State => { try { return { ...empty, ...JSON.parse(localStorage.getItem(KEY) ?? "{}") }; } catch { return empty; } };

/* Modelos: só preenchem valores de partida; tudo continua editável. Taxas pesquisadas em dez/2026. */
const templates: [string, sim.Kind, Partial<sim.Block>, LucideIcon, string][] = [
  ["Compra à vista", "gasto", { name: "Compra", value: 500 }, ShoppingBag, "#2b7de0"],
  ["Parcelado", "parcelado", { name: "Parcelado", value: 2000, months: 10 }, CreditCard, "#c65d12"],
  ["Imóvel", "financiamento", { name: "Imóvel", value: 200000, months: 360, rate: 11, yearly: true, system: "sac", down: 20, fees: 5 }, Home, "#8a6d3b"],
  ["Veículo", "financiamento", { name: "Veículo", value: 60000, months: 48, rate: 1.9, down: 20, fees: 3 }, Car, "#4a6b8a"],
  ["Empréstimo ou outro financiamento", "financiamento", { name: "Financiamento", value: 10000, months: 24, rate: 2.5, down: 0 }, Landmark, "#6b7280"],
  ["Gasto por mês", "mensal", { name: "Assinatura nova", value: 50 }, Repeat, "#d9534f"],
  ["Renda por mês", "renda", { name: "Renda nova", value: 500 }, TrendingUp, "#12804f"],
  ["Dinheiro que entra", "ganho", { name: "13º, venda ou bônus", value: 1000 }, Banknote, "#0c8a6a"],
  ["Mudar ou cortar conta atual", "ajuste", { name: "Mudança" }, Pencil, "#7a54c7"],
];
const verdicts = { yes: "✓ Dá", tight: "⚠ Dá, mas aperta", no: "✗ Não dá" };
const month = (day: string) => new Date(`${day.slice(0, 7)}-15T12:00`).toLocaleDateString("pt-BR", { month: "long", year: "numeric" });

export default function Laboratorio({ api }: { api: Api }) {
  const { data, save } = api;
  const [state, setState] = useState<State>(load);
  const [name, setName] = useState("");
  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* só o rascunho */ } }, [state]);
  const { blocks, envelopes, real } = state;
  const view = state.view ?? { id: "12", a: 0, b: 11 };
  const [viewFrom, viewTo] = resolve(view, 0, 120);
  // a resposta olha no mínimo 12 meses; o período só escolhe o que aparece
  const months = Math.max(12, viewTo + 1);
  const cushion = data.prefs.cushion;
  const set = (p: Partial<State>) => setState((x) => ({ ...x, ...p }));
  const change = (id: string, p: Partial<sim.Block>) => setState((x) => ({ ...x, blocks: x.blocks.map((b) => (b.id === id ? { ...b, ...p } : b)) }));
  const add = (kind: sim.Kind, over: Partial<sim.Block>) => set({ blocks: [...blocks, sim.block(kind, { account: accOptions(data).find(([id]) => data.accounts.find((a) => a.id === id)?.type !== "cartao")?.[0] ?? "", ...over })] });

  // ritmo real: quanto a média dos 3 meses fechados fica abaixo do planejado
  const drift = useMemo(() => {
    const first = planner.today().slice(0, 8) + "01";
    const past = [1, 2, 3].map((n) => { const r = planner.range("month", planner.addMonths(first, -n)); const f = planner.flow(data, r.start, r.end); return f.income - f.expense; });
    return Math.min(0, past.reduce((a, b) => a + b, 0) / 3 - planner.surplus(data, 0).value);
  }, [data]);
  const base = useMemo(() => sim.baseline(data, { months, envelopes, drift: real ? drift : 0 }), [data, months, envelopes, real, drift]);
  const result = useMemo(() => sim.judge(data, base, blocks, cushion), [data, base, blocks, cushion]);
  const slow = useDeferredValue(blocks);
  const hints = useMemo(() => ({
    most: Object.fromEntries(slow.map((b) => [b.id, sim.most(data, base, slow, b.id, cushion)])),
    from: sim.fitsFrom(data, base, slow, cushion),
  }), [data, base, slow, cushion]);
  const after = useMemo(() => sim.points(base, result.values, result.events), [base, result]);
  const before = useMemo(() => sim.points(base, base.values, []), [base]);
  const active = blocks.some((b) => b.on);
  const cut = <T extends { day: string }>(list: T[]) => { const some = list.filter((p) => p.day.slice(0, 7) >= monthValue(viewFrom) && p.day.slice(0, 7) <= monthValue(viewTo)); return some.length > 1 ? some : list.filter((p) => p.day.slice(0, 7) <= monthValue(viewTo)).slice(-2); };
  const shownEnd = cut(after).at(-1)?.value ?? result.final;
  const shownBase = cut(before).at(-1)?.value ?? result.baseFinal;
  const saved = data.items.filter((i) => i.kind === "cenario" && !i.archived);
  const wishes = data.items.filter((i) => i.kind === "wish" && !i.archived && !i.done);

  return (
    <>
      <div className={c.quick} role="group" aria-label="Adicionar ao cenário">
        {templates.map(([label, kind, over, Icon, color]) => <button key={label} aria-label={`+ ${label}`} onClick={() => add(kind, over)}><Dot Icon={Icon} color={color} />{label === "Empréstimo ou outro financiamento" ? "Empréstimo" : label === "Mudar ou cortar conta atual" ? "Mudar conta" : label}</button>)}
      </div>

      <div className={c.lab}>
        <div className={c.blocks}>
          {!blocks.length && <section className={s.card}><h2>Monte o que quiser testar</h2><p className={s.muted}>Toque em um dos botões acima. Dá para juntar várias coisas no mesmo cenário (por exemplo: comprar um carro, cortar uma assinatura e ganhar um aumento) e o resultado muda enquanto você ajusta. Nada daqui altera suas contas.</p></section>}
          {blocks.map((b) => <BlockCard key={b.id} b={b} data={data} most={hints.most[b.id]} change={(p) => change(b.id, p)} remove={() => set({ blocks: blocks.filter((x) => x.id !== b.id) })} copy={() => set({ blocks: [...blocks, { ...b, id: sim.block(b.kind).id, name: `${b.name} (cópia)`, on: false }] })} />)}
        </div>

        {active && (
          <div className={`${c.live} ${c[result.verdict]}`} aria-hidden="true">
            <b>{verdicts[result.verdict]}</b><span>pior saldo {planner.money(result.low.value)}</span>
          </div>
        )}

        <div className={c.result}>
          <section className={s.card}>
            <div className={`${c.verdict} ${c[result.verdict]}`} role="status">
              <b>{active ? verdicts[result.verdict] : result.verdict === "no" ? "✗ Hoje o plano já fica negativo" : "Sua previsão hoje"}</b>
              Pior momento: {planner.money(result.low.value)} em {planner.br(result.low.day)}.
              {active && result.broke && ` Falta dinheiro a partir de ${planner.br(result.broke)}.`}
              {result.baseLow.value < 0 && ` Mesmo sem o cenário já chegaria a ${planner.money(result.baseLow.value)} em ${planner.br(result.baseLow.day)}.`}
            </div>
            {result.verdict !== "yes" && (
              <p>Para fechar, falta {planner.money(result.upfront)} de uma vez{result.monthly ? `, ou ${planner.money(result.monthly)} a mais por mês desde o começo` : ""}.
                {active && (hints.from && hints.from > planner.today() ? ` Adiando, passa a caber começando em ${month(hints.from)}.` : !hints.from ? " Adiar não resolve dentro deste período." : "")}</p>
            )}
            <MonthRange value={view} onChange={(v) => set({ view: v })} min={0} />
            <div className={c.controls}>
                            <label className={c.check}><input type="checkbox" checked={envelopes} onChange={(e) => set({ envelopes: e.target.checked })} />Contar os limites de gasto (dia a dia)</label>
              {drift < -1 && <label className={c.check}><input type="checkbox" checked={real} onChange={(e) => set({ real: e.target.checked })} />Usar meu ritmo real ({planner.money(drift)} por mês)</label>}
            </div>
            <Route series={cut(after)} other={active ? cut(before) : undefined} height={260} long={viewTo - viewFrom > 12} />
            <p className={s.muted}>{base.days > 200 ? "Cada ponto é o pior saldo do mês." : "Saldo dia a dia."}{active ? " Linha cheia: com o cenário. Pontilhada: sem." : ""}</p>
            <dl className={c.sum}>
              <div><dt>Saldo no fim do período</dt><dd className={shownEnd < 0 ? s.bad : ""}>{planner.money(shownEnd)}</dd></div>
              {active && <div><dt>Diferença que o cenário faz</dt><dd>{planner.money(shownEnd - shownBase)}</dd></div>}
            </dl>
            {active && (
              <div className={c.saveRow}>
                <input className={s.field} aria-label="Nome do cenário" placeholder="Nome para guardar este cenário" value={name} onChange={(e) => setName(e.target.value)} />
                <button className={s.btn} disabled={!name.trim()} onClick={() => run(save("items", { kind: "cenario", name: name.trim(), note: JSON.stringify(state) }).then(() => { setName(""); toast.success("Cenário guardado."); }))}>Guardar</button>
                <button className={s.btn} onClick={() => set({ blocks: [] })}>Limpar</button>
              </div>
            )}
          </section>

          {(saved.length > 0 || wishes.length > 0) && (
            <section className={s.card}>
              <h2>Guardados</h2>
              {saved.map((i) => (
                <div key={i.id} className={c.item}>
                  <div className={c.body}>{i.name}</div>
                  <button className={s.btn} onClick={() => { try { setState({ ...empty, ...JSON.parse(i.note) }); } catch { toast.error("Este cenário está ilegível."); } }}>Abrir</button>
                  <button className={s.btn} onClick={() => run(save("items", { archived: true }, i.id))}>Arquivar</button>
                </div>
              ))}
              {wishes.map((w) => (
                <div key={w.id} className={c.item}>
                  <div className={c.body}>{w.name}<div className={s.muted}>desejo, {planner.money(w.price)}</div></div>
                  <button className={s.btn} onClick={() => add("gasto", { name: w.name, value: w.price })}>Simular</button>
                </div>
              ))}
            </section>
          )}
        </div>
      </div>
    </>
  );
}

function BlockCard({ b, data, most, change, remove, copy }: { b: sim.Block; data: planner.Data; most: number | null | undefined; change: (p: Partial<sim.Block>) => void; remove: () => void; copy: () => void }) {
  const loan = b.kind === "financiamento";
  const parts = b.kind === "parcelado";
  const monthly = b.kind === "mensal" || b.kind === "renda";
  const paid = b.kind === "gasto" || parts || b.kind === "mensal";
  const f = loan ? sim.financed(b) : null;
  const plans = data.planned.filter((p) => p.active && p.frequency !== "once");
  const gross = data.prefs.gross;
  return (
    <section className={`${s.card} ${b.on ? "" : c.dim}`}>
      <div className={c.blockHead}>
        <input type="checkbox" checked={b.on} onChange={(e) => change({ on: e.target.checked })} aria-label={`Incluir ${b.name}`} />
        <input className={c.blockName} value={b.name} onChange={(e) => change({ name: e.target.value })} aria-label="Nome" />
        <button className={c.iconBtn} onClick={copy} aria-label="Duplicar para comparar" title="Duplicar para comparar"><Copy size={16} /></button>
        <button className={c.iconBtn} onClick={remove} aria-label="Tirar do cenário" title="Tirar do cenário"><Trash2 size={16} /></button>
      </div>
      {b.kind === "ajuste" ? (
        <>
          <label className={c.field}>Qual conta<select className={s.field} value={b.plan} onChange={(e) => { const p = plans.find((x) => x.id === e.target.value); change({ plan: e.target.value, value: Math.abs(p?.amount ?? 0), name: p ? `Mudar ${p.name}` : b.name }); }}><option value="">Escolha</option>{plans.map((p) => <option key={p.id} value={p.id}>{p.name} ({planner.money(Math.abs(p.amount))})</option>)}</select></label>
          {b.plan && <Slide label="Novo valor (0 = cortar)" value={b.value} set={(v) => change({ value: v })} max={Math.max(100, Math.abs(plans.find((p) => p.id === b.plan)?.amount ?? 0) * 2)} step={10} money />}
        </>
      ) : (
        <Slide label={loan || parts || b.kind === "gasto" ? "Preço" : monthly ? "Valor por mês" : "Valor"} value={b.value} set={(v) => change({ value: v })} max={b.name === "Imóvel" ? 1_000_000 : loan ? 200_000 : monthly ? 5000 : 20_000} step={b.name === "Imóvel" ? 5000 : loan ? 1000 : 10} money />
      )}
      {loan && <Slide label="Entrada (%)" value={b.down} set={(v) => change({ down: Math.min(100, v) })} max={100} step={1} />}
      {(loan || parts) && <Slide label={loan ? "Prazo (meses)" : "Parcelas"} value={b.months} set={(v) => change({ months: Math.max(1, Math.round(v)) })} max={loan ? 420 : 48} step={1} />}
      {(loan || parts) && <Slide label={b.yearly ? "Juros ao ano (%)" : "Juros ao mês (%)"} value={b.rate} set={(v) => change({ rate: v })} max={b.yearly ? 25 : 8} step={b.yearly ? 0.1 : 0.05} />}
      {monthly && <Slide label="Por quantos meses (0 = sem fim)" value={b.months} set={(v) => change({ months: Math.round(v) })} max={60} step={1} />}
      {loan && <Slide label="Documentos e taxas (% do preço)" value={b.fees} set={(v) => change({ fees: v })} max={10} step={0.5} />}
      {loan && <Slide label="Custo novo por mês (condomínio, seguro...)" value={b.extra} set={(v) => change({ extra: v })} max={2000} step={10} money />}
      {loan && <Slide label="Dinheiro de fora para a entrada (FGTS, reserva)" value={b.outside} set={(v) => change({ outside: v })} max={Math.max(1000, Math.round((f!.entry + f!.costs) / 1000) * 1000)} step={500} money />}
      <div className={c.controls}>
        <label>{loan ? "Fechar em" : b.kind === "ajuste" ? "A partir de" : "Começa em"}<input type="date" className={s.field} value={b.date} min={planner.today()} onChange={(e) => e.target.value && change({ date: e.target.value })} /></label>
        {loan && <label>Parcela<select className={s.field} value={b.system} onChange={(e) => change({ system: e.target.value as "sac" | "price" })}><option value="price">Fixa (Price)</option><option value="sac">Começa maior e cai (SAC)</option></select></label>}
        {loan && <label>Juros informado<select className={s.field} value={b.yearly ? "a" : "m"} onChange={(e) => { const yearly = e.target.value === "a"; if (yearly !== b.yearly) change({ yearly, rate: Math.round((yearly ? ((1 + b.rate / 100) ** 12 - 1) : planner.monthlyRate(b.rate)) * 10000) / 100 }); }}><option value="m">ao mês</option><option value="a">ao ano</option></select></label>}
        {paid && <label>Paga com<select className={s.field} value={b.account} onChange={(e) => change({ account: e.target.value })}>{accOptions(data).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>}
      </div>
      {parts && b.value > 0 && <p><b>{b.months}x de {planner.money(planner.pmt(b.value, b.rate / 100, Math.max(1, b.months)))}</b>{b.rate > 0 && `, ${planner.money(planner.pmt(b.value, b.rate / 100, b.months) * b.months - b.value)} de juros`}</p>}
      {f && b.value > 0 && (
        <dl className={c.sum}>
          <div><dt>{b.system === "sac" ? "Primeira e última parcela" : "Parcela"}</dt><dd>{planner.money(f.first)}{b.system === "sac" && ` até ${planner.money(f.last)}`}</dd></div>
          <div><dt>Entrada e documentos</dt><dd>{planner.money(f.entry + f.costs)}</dd></div>
          <div><dt>Juros no contrato todo</dt><dd>{planner.money(f.interest)}</dd></div>
          {gross ? <div><dt>Regra do banco (30% do bruto)</dt><dd className={f.first <= gross * 0.3 ? s.good : s.bad}>{f.first <= gross * 0.3 ? "✓ passa" : "✗ não passa"}</dd></div> : null}
        </dl>
      )}
      {loan && !gross && <p className={s.muted}>Informe o salário bruto na aba "O que posso" para ver a regra dos 30% do banco.</p>}
      {b.on && most !== null && most !== undefined && (
        <p className={s.muted}>{most > 0 ? <>Máximo que cabe aqui: <button className={c.link} onClick={() => change({ value: most })}>{planner.money(most)}{monthly ? " por mês" : ""}</button> (com o resto como está).</> : "Nesta data não cabe nenhum valor, porque o saldo já fica apertado depois dela. Tente uma data mais à frente."}</p>
      )}
    </section>
  );
}
