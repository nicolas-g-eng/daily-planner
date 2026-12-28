import React, { useState } from "react";
import { Link, useSearchParams } from "react-router";
import { usePlanner } from "../helpers/usePlanner";
import { RecordSheet, type Entry } from "../components/RecordSheet";
import { Skeleton } from "../components/Skeleton";
import { type Api } from "../lib/forms";
import { scope, personName, type Owner } from "../helpers/people";
import Casal from "../finance/Casal";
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

const tabs = { resumo: ["Resumo", Resumo], pagar: ["A pagar", Pagar], extrato: ["Lançamentos", Extrato], envelopes: ["Envelopes", Envelopes], comprar: ["Simulador", Simulador], relatorios: ["Relatórios", Relatorios], importar: ["Importar extrato", Importar], mais: ["Contas e mais", Mais] } as const;

export default function Finance() {
  const { data, error, act, save } = usePlanner();
  const [params] = useSearchParams();
  const [entry, setEntry] = useState<Entry>(null);
  const [who, setWho] = useState<Owner>(() => { try { return (sessionStorage.getItem("nk-fin") as Owner) || "ab"; } catch { return "ab"; } });
  const pick = (o: Owner) => { setWho(o); try { sessionStorage.setItem("nk-fin", o); } catch { /* só não lembra */ } };
  if (error) return <div className={s.card}>{error.message}</div>;
  if (!data) return <Skeleton style={{ height: "24rem" }} />;
  const view = scope(data, who);
  const api: Api = { data: view, act, save };
  const current = (params.get("aba") ?? "resumo") as keyof typeof tabs;
  const [, View] = tabs[current] ?? tabs.resumo;
  const empty = !view.accounts.length;

  return (
    <>
      <title>Finanças | NK</title>
      <header className={s.head}>
        <h1 className={s.title}>Finanças</h1>
        <button className={`${s.btn} ${s.main_btn}`} onClick={() => setEntry({})} disabled={!data.accounts.length}>Novo lançamento</button>
      </header>
      <div className={c.who} role="group" aria-label="De quem são os números">{(["ab", "a", "b"] as Owner[]).map((o) => <button key={o} aria-pressed={who === o} className={who === o ? c.on : ""} onClick={() => pick(o)}>{personName(data, o)}</button>)}</div>
      <nav className={c.tabs} aria-label="Seções de finanças">
        {Object.entries(tabs).map(([id, [label]]) => <Link key={id} to={`/financas?aba=${id}`} aria-current={current === id ? "page" : undefined} ref={(el) => { if (el && current === id) el.scrollIntoView({ block: "nearest", inline: "nearest" }); }}>{label}</Link>)}
      </nav>
      {empty && current !== "mais" ? (
        <div className={s.card}><div className={s.empty}>{who === "ab" ? "Ainda não há contas." : `${personName(data, who)} ainda não tem conta cadastrada.`} <Link to="/financas?aba=mais">Crie uma conta</Link> ou traga os dados em <Link to="/ajustes">Ajustes</Link>.</div></div>
      ) : <>
        {who === "ab" && current === "resumo" && <Casal data={data} />}
        <View api={api} key={who + current + (params.get("f") ?? "") + (params.get("conta") ?? "")} />
      </>}
      <RecordSheet api={{ data, act, save }} entry={entry} close={() => setEntry(null)} />
    </>
  );
}
