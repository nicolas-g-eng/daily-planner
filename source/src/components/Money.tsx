/* Ícone redondo por categoria e blocos de conta, para achar as coisas pela cor e pelo desenho. */
import React from "react";
import { Link } from "react-router";
import { ArrowLeftRight, Banknote, Bus, Car, CreditCard, Fuel, Gamepad2, Gift, GraduationCap, HeartPulse, Home, Landmark, MonitorPlay, PiggyBank, Plane, ShieldCheck, Shirt, ShoppingBag, ShoppingCart, Smartphone, Tag, Utensils, Wrench, HelpCircle, type LucideIcon } from "lucide-react";
import { planner } from "../helpers/planner";
import m from "./Money.module.css";

const rules: [RegExp, LucideIcon, string][] = [
  [/combust|gasolina/, Fuel, "#b7791f"], [/seguro/, ShieldCheck, "#2f6f8f"], [/manuten|veículo|carro|estacion/, Car, "#4a6b8a"],
  [/transporte|táxi/, Bus, "#4a6b8a"], [/mercado|compras de casa|lista/, ShoppingCart, "#2b7de0"], [/aliment|restaur|lanche|bar|café|refei/, Utensils, "#d9534f"],
  [/saúde|farm|psic|bem-estar|beleza|academia|esporte/, HeartPulse, "#c2456f"], [/stream|software|assinat|youtube|claude/, MonitorPlay, "#7a54c7"],
  [/celular|internet|eletr|notebook/, Smartphone, "#2c8c99"], [/roupa|calç|acess/, Shirt, "#a65d3f"], [/present|data|doaç/, Gift, "#c23f8c"],
  [/educa|livro|curso/, GraduationCap, "#3f6fd1"], [/viag|féria/, Plane, "#1f8fb8"], [/lazer|hobb|jogo|evento|tempo livre|vida/, Gamepad2, "#d97706"],
  [/salár|receita|vale|reembolso|bolsa|venda|consult/, Banknote, "#12804f"], [/invest|poupan|aplica|juros e rend/, PiggyBank, "#12804f"],
  [/casa|moradia|alugu|energia|imóve/, Home, "#8a6d3b"], [/dívida|emprést|financ|tarifa|imposto|multa/, Landmark, "#6b7280"],
  [/servi|ferrament/, Wrench, "#5f7285"], [/compra|vale/, ShoppingBag, "#2b7de0"],
];

export const Dot = ({ Icon, color }: { Icon: LucideIcon; color: string }) => <span className={m.dot} style={{ background: color }} aria-hidden="true"><Icon size={18} strokeWidth={2.2} /></span>;

/** ícone pela categoria; sem categoria, pelo nome */
export const CatDot = ({ data, category, name = "", transfer, card }: { data: planner.Data; category?: string | null; name?: string; transfer?: boolean; card?: boolean }) => {
  if (transfer) return <Dot Icon={ArrowLeftRight} color="#5f6b66" />;
  if (card) return <Dot Icon={CreditCard} color="#c65d12" />;
  const cat = data.categories.find((x) => x.id === category);
  const find = (s: string) => rules.find(([re]) => re.test(s.toLowerCase()));
  const hit = (cat && find(cat.name)) || find(name) || (cat && find(cat.grp));
  if (hit) return <Dot Icon={hit[1]} color={hit[2]} />;
  return <Dot Icon={cat ? Tag : HelpCircle} color="#5f6b66" />;
};

const tones: [RegExp, string][] = [[/fatura|cartão|cartao/, "#34403a"], [/itaú|itau/, "#1f4e9c"], [/inter/, "#a94f06"], [/nubank/, "#6d1fa8"], [/féria/, "#1763b6"], [/gasolina/, "#7d5a06"], [/present/, "#9d2f68"], [/reserva|poupan/, "#0c6b46"]];
const spare = ["#1763b6", "#0c6b46", "#9d2f68", "#5a4fb3", "#7d5a06", "#2d6a75"];

/** as contas como blocos, com o saldo de cada uma */
export const Accounts = ({ data }: { data: planner.Data }) => (
  <div className={m.tiles}>
    {data.accounts.filter((a) => !a.archived).map((a, i) => {
      const v = planner.balance(data, a);
      const tone = tones.find(([re]) => re.test(a.name.toLowerCase()))?.[1] ?? spare[i % spare.length];
      return (
        <Link key={a.id} to={`/financas?aba=extrato&conta=${a.id}`} className={m.tile} style={{ background: tone }}>
          <span>{a.type === "cartao" ? `Fatura ${a.name.replace(/\s*(cartão de crédito)?\s*\(fatura\)|cartão de crédito/gi, "").trim()}` : a.name}</span>
          <b>{planner.money(v, a.currency)}</b>
        </Link>
      );
    })}
  </div>
);
