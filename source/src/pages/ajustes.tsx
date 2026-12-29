import { PhotoField } from "../components/Photo";
import { Avatar } from "../components/Couple";
import React, { useEffect, useState } from "react";
import { toast } from "sonner";
import { usePlanner } from "../helpers/usePlanner";
import { useMe, setMe, personName } from "../helpers/people";
import { backup, connect, disconnect, fromFile, importOps, restoreFiles, sync } from "../lib/store";
import { useConfig, setConfig, sections, accents, type Section } from "../lib/config";
import { installer } from "../lib/install";
import { planner } from "../helpers/planner";
import s from "../components/Shell.module.css";
import c from "./ajustes.module.css";

export default function Settings() {
  const { status, remote, data, save } = usePlanner();
  const cfg = useConfig();
  const { me } = useMe();
  const [repo, setRepo] = useState("nicolas-g-eng/daily-planner-dados");
  const [token, setToken] = useState("");
  const [busy, setBusy] = useState(false);
  const [canInstall, setCanInstall] = useState(installer.ready());
  useEffect(() => installer.watch(() => setCanInstall(installer.ready())), []);
  const installed = matchMedia("(display-mode: standalone)").matches;

  const choice = <T extends string | number | boolean>(label: string, value: T, options: [T, string][], set: (v: T) => void) => (
    <div className={c.option}><span>{label}</span><div className={s.tools} role="group" aria-label={label}>{options.map(([v, text]) => <button key={String(v)} type="button" aria-pressed={value === v} className={`${s.btn} ${value === v ? s.on : ""}`} onClick={() => set(v)}>{value === v ? "✓ " : ""}{text}</button>)}</div></div>
  );
  const move = (k: Section, by: number) => { const order = [...cfg.order]; const i = order.indexOf(k); [order[i], order[i + by]] = [order[i + by], order[i]]; setConfig({ order }); };
  const keep = (values: Record<string, unknown>) => void save("prefs", values, "main").then(() => toast.success("Salvo.")).catch(() => {});

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try { await connect({ repo: repo.trim(), token: token.trim() }); setToken(""); toast.success("Conectado."); }
    catch (err) { toast.error((err as Error).message); }
    finally { setBusy(false); }
  };
  const download = async () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([await backup()], { type: "application/json" }));
    a.download = `daily-planner-backup-${planner.today()}.json`;
    a.click();
  };
  const restore = async (file?: File) => {
    if (!file) return;
    try {
      const json = JSON.parse(await file.text());
      const added = await importOps(fromFile(json));
      await restoreFiles(json);
      toast.success(added ? "Importado." : "Tudo desse arquivo já estava aqui.");
    } catch (e) {
      toast.error(e instanceof SyntaxError ? "Este arquivo não é um backup nem um arquivo do Wallet." : "Não foi possível importar.");
    }
  };

  return (
    <>
      <title>Ajustes | NK</title>
      <header className={s.head}><h1 className={s.title}>Ajustes</h1></header>
      <div className={s.flow}>
        <section className={s.card}>
          <h2>Aparência</h2>
          {choice("Tema", cfg.theme, [["dark", "Escuro"], ["light", "Claro"], ["auto", "Igual ao aparelho"]], (theme) => setConfig({ theme }))}
          {choice("Cor de destaque", cfg.accent, Object.entries(accents) as [keyof typeof accents, string][], (accent) => setConfig({ accent }))}
          {choice("Cores para daltonismo (azul e laranja)", cfg.blind, [[false, "Desligado"], [true, "Ligado"]], (blind) => setConfig({ blind }))}
          {choice("Tamanho do texto", cfg.size, [["normal", "Normal"], ["grande", "Grande"], ["maior", "Maior"]], (size) => setConfig({ size }))}
          {choice("Espaçamento", cfg.compact, [[false, "Confortável"], [true, "Compacto"]], (compact) => setConfig({ compact }))}
        </section>
        <section className={s.card}>
          <h2>Tela inicial</h2>
          <p className={s.muted}>Escolha o que aparece em "Nós" e em que ordem.</p>
          {cfg.order.map((k, i) => (
            <div key={k} className={s.row}>
              <label className={`${s.grow} ${c.check}`}><input type="checkbox" checked={!cfg.off.includes(k)} onChange={() => setConfig({ off: cfg.off.includes(k) ? cfg.off.filter((x) => x !== k) : [...cfg.off, k] })} />{sections[k]}</label>
              <button type="button" className={s.icon} disabled={i === 0} onClick={() => move(k, -1)} aria-label={`Subir ${sections[k]}`}>↑</button>
              <button type="button" className={s.icon} disabled={i === cfg.order.length - 1} onClick={() => move(k, 1)} aria-label={`Descer ${sections[k]}`}>↓</button>
            </div>
          ))}
        </section>
        <section className={s.card}>
          <h2>Do seu jeito</h2>
          {choice("Ao abrir o app, ir para", cfg.start, [["/", "Nós"], ["/tarefas", "Tarefas"], ["/planos", "Planos"], ["/calendario", "Datas"], ["/financas", "Dinheiro"], ["/metas", "Metas"]], (start) => setConfig({ start }))}
          {choice("Resumo do dinheiro", cfg.money, [["simples", "Em blocos"], ["completo", "Com todos os gráficos"]], (money) => setConfig({ money }))}
          {choice("Contas a pagar e receber começam em", cfg.receive, [["month", "Este mês"], ["next", "Mês que vem"], ["30", "30 dias"], ["90", "3 meses"], ["180", "6 meses"], ["365", "12 meses"]], (receive) => setConfig({ receive }))}
          {choice("Hábitos no app", cfg.habits, [[true, "Mostrar"], [false, "Esconder"]], (habits) => setConfig({ habits }))}
          {choice("Valores em dinheiro", cfg.hide, [[false, "Visíveis"], [true, "Ocultos"]], (hide) => setConfig({ hide }))}
          <p className={s.muted}>Aparência e telas valem só para este aparelho.</p>
        </section>
        {data && <section className={s.card}>
          <h2>Avatar e cor de cada um</h2>
          {(["a", "b"] as const).map((p) => {
            const colorKey = p === "a" ? "colorA" : "colorB", key = p === "a" ? "avatarA" : "avatarB";
            const now = data.prefs[key] ?? "";
            return (
              <div key={p} className={c.form} style={{ marginBottom: "var(--spacing-4)" }}>
                <b style={{ display: "flex", alignItems: "center", gap: 8 }}><Avatar who={p} size={40} />{personName(data, p)}</b>
                <div className={s.tools} role="group" aria-label={`Avatar de ${personName(data, p)}`}>
                  <button type="button" aria-pressed={!now} className={`${s.btn} ${!now ? s.on : ""}`} onClick={() => keep({ [key]: "" })}>Inicial</button>
                  {["😀", "😎", "🥰", "🦊", "🐱", "🐶", "🐼", "🦋", "🌻", "🌙", "⭐", "❤️", "🚗", "🎮", "🎨", "⚙️"].map((e) => <button type="button" key={e} aria-pressed={now === e} className={`${s.btn} ${now === e ? s.on : ""}`} onClick={() => keep({ [key]: e })}>{e}</button>)}
                  <input className={s.field} style={{ width: "9rem" }} aria-label="Outro emoji" placeholder="outro emoji" maxLength={8} onChange={(e) => { const v = e.target.value.trim(); if (v) keep({ [key]: v }); }} />
                </div>
                <PhotoField preview={false} label="Usar uma foto" value={now.startsWith("data:") ? now : ""} onChange={(v) => keep({ [key]: v })} />
                <div className={s.tools} role="group" aria-label={`Cor de ${personName(data, p)}`}>
                  {[["#35d083", "verde"], ["#a996ff", "lilás"], ["#4ea8ff", "azul"], ["#ffb020", "amarelo"], ["#ff6b9a", "rosa"], ["#ff7a45", "laranja"], ["#22d3ee", "ciano"], ["#e5e7eb", "branco"]].map(([v, n]) => <button type="button" key={v} aria-label={n} title={n} aria-pressed={data.prefs[colorKey] === v} onClick={() => keep({ [colorKey]: v })} style={{ width: 34, height: 34, borderRadius: "50%", background: v, border: data.prefs[colorKey] === v ? "3px solid var(--foreground)" : "1px solid var(--border)", cursor: "pointer" }} />)}
                  <input type="color" aria-label="Outra cor" value={data.prefs[colorKey] || (p === "a" ? "#35d083" : "#a996ff")} onChange={(e) => keep({ [colorKey]: e.target.value })} />
                </div>
              </div>
            );
          })}
        </section>}
        {data && <section className={s.card}>
          <h2>Nós dois</h2>
          <form key={`${data.prefs.nameA}|${data.prefs.nameB}|${data.prefs.cushion}`} className={c.form} onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); keep({ nameA: String(f.get("a")).trim(), nameB: String(f.get("b")).trim(), cushion: Number(String(f.get("cushion")).replace(/\./g, "").replace(",", ".")) || 0 }); }}>
            <label className={c.label}>Nome da primeira pessoa<input name="a" className={s.field} defaultValue={data.prefs.nameA ?? ""} /></label>
            <label className={c.label}>Nome da segunda pessoa<input name="b" className={s.field} defaultValue={data.prefs.nameB ?? ""} /></label>
            <label className={c.label}>Dinheiro que não queremos tocar (sai do "livre para gastar")<input name="cushion" className={s.field} inputMode="decimal" defaultValue={String(data.prefs.cushion || 0).replace(".", ",")} /></label>
            <button className={s.btn}>Salvar</button>
          </form>
        </section>}
        <section className={s.card}>
          <h2>Quem usa este aparelho</h2>
          <div className={s.tools}>{(["a", "b"] as const).map((p) => <button key={p} aria-pressed={me === p} className={`${s.btn} ${me === p ? s.on : ""}`} onClick={() => setMe(p)}>{personName(data, p)}</button>)}</div>
        </section>
        <section className={s.card}>
          <h2>Sincronizar aparelhos</h2>
          <p className={s.muted}>Seus dados ficam num repositório privado do seu GitHub. É por ele que o celular, o computador e o Claude enxergam as mesmas informações.</p>
          <p><b className={status.state === "error" ? s.bad : status.state === "ok" ? s.good : ""}>{status.state === "error" ? "⚠ " : status.state === "ok" ? "✓ " : ""}{status.message}</b>{status.at && <span className={s.muted}> · {new Date(status.at).toLocaleTimeString("pt-BR", { timeStyle: "short" })}</span>}</p>
          {remote ? (
            <div className={s.tools}>
              <span className={c.repo}>{remote.repo}</span>
              <button className={s.btn} onClick={() => void sync()}>Sincronizar agora</button>
              <button className={s.btn} onClick={() => void disconnect()}>Desconectar este aparelho</button>
            </div>
          ) : (
            <form onSubmit={submit} className={c.form}>
              <label className={c.label}>Repositório privado dos dados<input className={s.field} value={repo} onChange={(e) => setRepo(e.target.value)} required autoCapitalize="off" spellCheck={false} /></label>
              <label className={c.label}>Sua chave do GitHub<input className={s.field} type="password" value={token} onChange={(e) => setToken(e.target.value)} required autoComplete="off" /></label>
              <button className={`${s.btn} ${s.main_btn}`} disabled={busy}>{busy ? "Conectando..." : "Conectar"}</button>
              <ol className={c.steps}>
                <li>Abra <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noreferrer">criar chave no GitHub</a>.</li>
                <li>Em "Repository access", escolha só o repositório dos dados.</li>
                <li>Em "Permissions", deixe "Contents" como "Read and write".</li>
                <li>Gere, copie e cole aqui. A chave fica só neste aparelho.</li>
              </ol>
            </form>
          )}
        </section>
        <section className={s.card}>
          <h2>Instalar como aplicativo</h2>
          {installed ? <p className={s.good}>✓ Você já está usando o aplicativo instalado.</p> : canInstall ? (
            <button className={`${s.btn} ${s.main_btn}`} onClick={() => void installer.run()}>Instalar neste aparelho</button>
          ) : (
            <ul className={c.steps}>
              <li>Android (Chrome): menu ⋮ e "Instalar app".</li>
              <li>iPhone (Safari): botão Compartilhar e "Adicionar à Tela de Início".</li>
              <li>Computador (Chrome ou Edge): ícone de instalar na barra de endereço.</li>
            </ul>
          )}
        </section>
        <section className={s.card}>
          <h2>Cópia de segurança</h2>
          <p className={s.muted}>Baixe tudo num arquivo, ou importe um backup ou o arquivo do Wallet. O que já existe é mantido.</p>
          <div className={s.tools}>
            <button className={s.btn} onClick={() => void download()}>Baixar backup</button>
            <label className={s.btn}>Importar arquivo<input type="file" accept="application/json,.json" hidden onChange={(e) => { void restore(e.target.files?.[0]); e.target.value = ""; }} /></label>
          </div>
        </section>
      </div>
    </>
  );
}
