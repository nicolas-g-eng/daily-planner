import React, { useState } from "react";
import { Link, useSearchParams } from "react-router";
import { usePlanner } from "../helpers/usePlanner";
import { RecordSheet, type Entry } from "../components/RecordSheet";
import { Skeleton } from "../components/Skeleton";
import { type Api } from "../lib/forms";
import { scope, personName, type Owner } from "../helpers/people";
import Casal from "../finance/Casal";
import { Who3 } from "../components/Couple";
import s from "../components/Shell.module.css";
import c from "../finance/finance.module.css";
import Resumo from "../finance/Resumo";
import Pagar from "../finance/Pagar";
import Extrato from "../finance/Extrato";
import Envelopes from "../finance/Envelopes";
import Simulador from "../finance/Simulador";
import Relatorios from "../finance/Relatorios";
import Importar from "../finance/Importar";
import Mais from "../finance/Mais";
import Blocos from "../finance/Blocos";
import Ferramentas, { tools } from "../finance/Ferramentas";
import { useConfig, setConfig } from "../lib/config";

const views = { resumo: Resumo, pagar: Pagar, extrato: Extrato, mais: Mais, envelopes: Envelopes, comprar: Simulador, relatorios: Relatorios, importar: Importar } as const;
const tabs: [string, string][] = [["resumo", "Resumo"], ["pagar", "Pagar e receber"], ["extrato", "Gastos e entradas"], ["mais", "Contas"], ["ferramentas", "Ferramentas"]];

export default function Finance() {
  const { data, error, act, save } = usePlanner();
  const [params] = useSearchParams();
  const cfg = useConfig();
  const [entry, setEntry] = useState<Entry>(null);
  const [who, setWho] = useState<Owner>(() => { try { return (sessionStorage.getItem("nk-fin") as Owner) || "ab"; } catch { return "ab"; } });
  const pick = (o: Owner) => { setWho(o); try { sessionStorage.setItem("nk-fin", o); } catch { /* só não lembra */ } };
  if (error) return <div className={s.card}>{error.message}</div>;
  if (!data) return <Skeleton style={{ height: "24rem" }} />;
  const view = scope(data, who);
  const api: Api = { data: view, act, save };
  const current = params.get("aba") ?? "resumo";
  const View = views[current as keyof typeof views] ?? Resumo;
  const tool = tools.find(([id]) => id === current);
  const simple = current === "resumo" && cfg.money === "simples";
  const empty = !view.accounts.length;

  return (
    <>
      <title>Finanças | NK</title>
      <header className={s.head}>
        <h1 className={s.title}>Nosso dinheiro</h1>
        <button className={`${s.btn} ${s.main_btn}`} onClick={() => setEntry({})} disabled={!data.accounts.length}>Novo lançamento</button>
      </header>
      <Who3 label="Ver entradas e saídas de" value={who} onChange={pick} />
      <nav className={c.tabs} aria-label="Seções de finanças">
        {tabs.map(([id, label]) => <Link key={id} to={`/financas?aba=${id}`} aria-current={current === id || (tool && id === "ferramentas") ? "page" : undefined} ref={(el) => { if (el && current === id) el.scrollIntoView({ block: "nearest", inline: "nearest" }); }}>{label}</Link>)}
      </nav>
      {tool && <p className={s.muted}><b>{tool[1]}.</b> {tool[2]}</p>}
      {current === "ferramentas" ? <Ferramentas /> : empty && current !== "mais" ? (
        <div className={s.card}><div className={s.empty}>{who === "ab" ? "Ainda não há contas." : `${personName(data, who)} ainda não tem conta cadastrada.`} <Link to="/financas?aba=mais">Crie uma conta</Link> ou traga os dados em <Link to="/ajustes">Ajustes</Link>.</div></div>
      ) : simple ? <><Blocos api={api} /><button className={s.btn} onClick={() => setConfig({ money: "completo" })}>Ver todos os gráficos e a comparação de nós dois</button></> : <>
        {current === "resumo" && <p><button className={s.btn} onClick={() => setConfig({ money: "simples" })}>Voltar aos blocos</button></p>}
        {who === "ab" && current === "resumo" && <Casal data={data} />}
        <View api={api} key={who + current + (params.get("f") ?? "") + (params.get("conta") ?? "")} />
      </>}
      <RecordSheet api={{ data, act, save }} entry={entry} close={() => setEntry(null)} />
    </>
  );
}
