import React, { useEffect, useState } from "react";
import { NavLink, useNavigate } from "react-router";
import { PiggyBank, Heart, Eye, EyeOff, CalendarDays, Target, Wallet, Repeat, ListChecks, Settings, Cloud, CloudOff, RefreshCw, CloudAlert, Plus } from "lucide-react";
import { Toaster } from "sonner";
import s from "./Shell.module.css";
import { usePlanner } from "../helpers/usePlanner";
import { useConfig, setConfig } from "../lib/config";
import { Palette } from "./Palette";
import { Who } from "./Who";
import { Rings } from "./Couple";

const links = [["/", "Nós", Heart], ["/tarefas", "Tarefas", ListChecks], ["/planos", "Planos", Target], ["/calendario", "Datas", CalendarDays], ["/financas", "Dinheiro", Wallet], ["/metas", "Metas", PiggyBank], ["/habitos", "Hábitos", Repeat]] as const;


const icons = { off: CloudOff, ok: Cloud, syncing: RefreshCw, pending: RefreshCw, error: CloudAlert };

export const Shell = ({ children }: { children: React.ReactNode }) => {
  const { status, data } = usePlanner();
  // as cores escolhidas para cada um valem no app todo
  const colorA = data?.prefs.colorA, colorB = data?.prefs.colorB;
  useEffect(() => {
    for (const [v, c] of [["--person-a", colorA], ["--person-b", colorB]] as const) c ? document.body.style.setProperty(v, c) : document.body.style.removeProperty(v);
  }, [colorA, colorB]);
  const [open, setOpen] = useState(false);
  const cfg = useConfig();
  const navigate = useNavigate();
  const State = icons[status.state];
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setOpen((o) => !o); } };
    addEventListener("keydown", key);
    // atalho do ícone instalado: abre direto o lançamento rápido
    if (location.hash.includes("novo=1")) { setOpen(true); navigate("/", { replace: true }); }
    else if ((!location.hash || location.hash === "#/") && cfg.start !== "/") navigate(cfg.start, { replace: true });
    return () => removeEventListener("keydown", key);
  }, []);
  return (
    <div className={s.shell}>
      <aside className={s.side}>
        <div className={s.brand}><Rings /><b>NK</b></div>
        <nav className={s.nav}>
          <button className={s.add} onClick={() => setOpen(true)} aria-label="Adicionar ou buscar"><Plus size={20} /><span>Adicionar</span><kbd><span>Ctrl K</span></kbd></button>
          {links.filter(([to]) => cfg.habits || to !== "/habitos").map(([to, label, Icon]) => (
            <NavLink key={to} to={to} end={to === "/"} className={({ isActive }) => `${s.link} ${isActive ? s.active : ""} ${to === "/habitos" ? s.secondary_link : ""}`}><Icon size={19} /><span>{label}</span></NavLink>
          ))}
          <NavLink to="/ajustes" className={({ isActive }) => `${s.link} ${isActive ? s.active : ""} ${s.secondary_link}`}><Settings size={19} /><span>Ajustes</span></NavLink>
        </nav>
        <div className={s.foot}>
          <NavLink to="/ajustes" className={`${s.state} ${status.state === "error" ? s.bad : ""}`}><State size={14} /> {status.message}</NavLink>
          <button className={s.theme} onClick={() => setConfig({ hide: !cfg.hide })}>{cfg.hide ? <Eye size={14} /> : <EyeOff size={14} />} {cfg.hide ? "Mostrar valores" : "Ocultar valores"}</button>
        </div>
      </aside>
      <main className={s.main}>
        <div className={s.top}>
          <button type="button" className={s.icon} onClick={() => setConfig({ hide: !cfg.hide })} aria-label={cfg.hide ? "Mostrar valores" : "Ocultar valores"}>{cfg.hide ? <EyeOff size={19} /> : <Eye size={19} />}</button>
          {cfg.habits && <NavLink to="/habitos" className={s.icon} aria-label="Hábitos"><Repeat size={19} /></NavLink>}
          <NavLink to="/ajustes" className={s.icon} aria-label={`Ajustes. ${status.message}`}><Settings size={19} /></NavLink>
        </div>
        <div key={String(cfg.hide)}>{children}</div>
      </main>
      <Who />
      <Palette open={open} close={() => setOpen(false)} />
      <Toaster theme={document.documentElement.classList.contains("dark") ? "dark" : "light"} position="top-center" richColors />
    </div>
  );
};
