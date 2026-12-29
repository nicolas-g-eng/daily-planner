/* O que se usa de vez em quando, cada um com uma frase dizendo para que serve. */
import React from "react";
import { Link } from "react-router";
import { Gauge, ShoppingBag, ChartColumn, FileUp } from "lucide-react";
import s from "../components/Shell.module.css";
import k from "./Ferramentas.module.css";

export const tools = [
  ["envelopes", "Limites de gasto", "Quanto queremos gastar por mês em comida, gasolina, lazer...", Gauge],
  ["comprar", "Posso comprar?", "Testa uma compra ou parcela antes de fazer.", ShoppingBag],
  ["relatorios", "Gráficos", "Compara os meses e mostra para onde o dinheiro vai.", ChartColumn],
  ["importar", "Importar extrato", "Manda o arquivo do banco e os lançamentos entram sozinhos.", FileUp],
] as const;

export default function Ferramentas() {
  return (
    <div className={k.list}>
      {tools.map(([id, title, text, Icon]) => <Link key={id} to={`/financas?aba=${id}`} className={`${s.card} ${k.item}`}><Icon size={24} aria-hidden="true" /><span><b>{title}</b><small>{text}</small></span></Link>)}
    </div>
  );
}
