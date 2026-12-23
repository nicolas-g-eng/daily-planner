import React, { useState } from "react";
import { Link, useSearchParams } from "react-router";
import { usePlanner } from "../helpers/usePlanner";
import { RecordSheet, type Entry } from "../components/RecordSheet";
import { Skeleton } from "../components/Skeleton";
import { type Api } from "../lib/forms";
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
  if (error) return <div className={s.card}>{error.message}</div>;
  if (!data) return <Skeleton style={{ height: "24rem" }} />;
  const api: Api = { data, act, save };
  const current = (params.get("aba") ?? "resumo") as keyof typeof tabs;
  const [, View] = tabs[current] ?? tabs.resumo;
  const empty = !data.accounts.length;

  return (
    <>
      <title>Finanças | Daily Planner</title>
      <header className={s.head}>
        <h1 className={s.title}>Finanças</h1>
        <button className={`${s.btn} ${s.main_btn}`} onClick={() => setEntry({})} disabled={empty}>Novo lançamento</button>
      </header>
      <nav className={c.tabs} aria-label="Seções de finanças">
        {Object.entries(tabs).map(([id, [label]]) => <Link key={id} to={`/financas?aba=${id}`} aria-current={current === id ? "page" : undefined} ref={(el) => { if (el && current === id) el.scrollIntoView({ block: "nearest", inline: "nearest" }); }}>{label}</Link>)}
      </nav>
      {empty && current !== "mais" ? (
        <div className={s.card}><div className={s.empty}>Ainda não há contas. <Link to="/financas?aba=mais">Crie uma conta</Link> ou traga seus dados em <Link to="/ajustes">Ajustes</Link>.</div></div>
      ) : <View api={api} key={current + (params.get("f") ?? "") + (params.get("conta") ?? "")} />}
      <RecordSheet api={api} entry={entry} close={() => setEntry(null)} />
    </>
  );
}
