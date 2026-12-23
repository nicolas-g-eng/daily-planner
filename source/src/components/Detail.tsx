/* O que está por trás de um número: toque num gráfico e veja os lançamentos, toque num deles para editar. */
import React from "react";
import { Dialog, DialogContent } from "./Dialog";
import { CatDot } from "./Money";
import { planner } from "../helpers/planner";
import { catName } from "../lib/forms";
import s from "./Shell.module.css";
import d from "./Detail.module.css";

export type DetailSpec = { title: string; records: planner.Rec[]; note?: string } | null;

export const counted = (data: planner.Data) => planner.live(data).filter((r) => !r.transferId && !r.neutral);

export const Detail = ({ data, spec, close, edit }: { data: planner.Data; spec: DetailSpec; close: () => void; edit: (r: planner.Rec) => void }) => {
  const rows = spec?.records ?? [];
  const value = (r: planner.Rec) => planner.inBRL(data, r);
  const out = -rows.filter((r) => r.amount < 0).reduce((t, r) => t + value(r), 0);
  const got = rows.filter((r) => r.amount > 0).reduce((t, r) => t + value(r), 0);
  const biggest = rows.filter((r) => r.amount < 0).sort((a, b) => a.amount - b.amount)[0];
  return (
    <Dialog open={!!spec} onOpenChange={(o) => !o && close()}>
      {spec && (
        <DialogContent>
          <h2 className={d.title}>{spec.title}</h2>
          <dl className={d.facts}>
            {out > 0 && <div><dt>Saiu</dt><dd>{planner.money(out)}</dd></div>}
            {got > 0 && <div><dt>Entrou</dt><dd className={s.good}>{planner.money(got)}</dd></div>}
            <div><dt>Lançamentos</dt><dd>{rows.length}</dd></div>
          </dl>
          {spec.note && <p className={s.muted}>{spec.note}</p>}
          {biggest && rows.length > 1 && <p className={s.muted}>Maior gasto: {biggest.payee || biggest.note || catName(data, biggest.categoryId)}, {planner.money(Math.abs(biggest.amount), planner.currencyOf(data, biggest.accountId))}{out > 0 ? ` (${Math.round((-value(biggest) / out) * 100)}% do que saiu)` : ""}.</p>}
          <ul className={d.list}>
            {rows.slice(0, 100).map((r) => (
              <li key={r.id}>
                <button type="button" onClick={() => { close(); edit(r); }}>
                  <CatDot data={data} category={r.categoryId} name={r.payee || r.note} transfer={!!r.transferId} />
                  <span>{r.payee || r.note || catName(data, r.categoryId)}<small>{planner.br(r.date.slice(0, 10))} · {catName(data, r.categoryId)} · {data.accounts.find((a) => a.id === r.accountId)?.name}</small></span>
                  <b className={r.amount > 0 ? s.good : ""}>{r.amount > 0 ? "+" : ""}{planner.money(r.amount, planner.currencyOf(data, r.accountId))}</b>
                </button>
              </li>
            ))}
          </ul>
          {!rows.length && <div className={s.empty}>Nenhum lançamento aqui.</div>}
        </DialogContent>
      )}
    </Dialog>
  );
};
