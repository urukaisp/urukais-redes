'use client';

import { useState } from 'react';

const Icon = ({ name, size = 18 }: { name: string; size?: number }) => {
  const common = { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  const paths: Record<string, React.ReactNode> = {
    grid: <><rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/></>,
    layers: <><path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3 12 9 5 9-5M3 16l9 5 9-5"/></>,
    activity: <><path d="M3 12h4l3-8 4 16 3-8h4"/></>,
    settings: <><circle cx="12" cy="12" r="3"/><path d="m19.4 15 .1.1 1.1.9-1.2 2.1-1.4-.5a8 8 0 0 1-1.6.9l-.3 1.5h-2.4l-.3-1.5a8 8 0 0 1-1.6-.9l-1.4.5-1.2-2.1 1.1-.9a7 7 0 0 1 0-1.8l-1.1-.9 1.2-2.1 1.4.5a8 8 0 0 1 1.6-.9l.3-1.5h2.4l.3 1.5a8 8 0 0 1 1.6.9l1.4-.5 1.2 2.1-1.1.9a7 7 0 0 1-.1 1.7Z"/></>,
    chevron: <path d="m9 18 6-6-6-6"/>,
    arrow: <><path d="M7 17 17 7M7 7h10v10"/></>,
    bell: <><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9"/><path d="M10 21h4"/></>,
    plus: <><path d="M12 5v14M5 12h14"/></>,
    dots: <><circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/></>,
    play: <path d="m9 6 10 6-10 6V6Z"/>,
    heart: <path d="M20.8 8.6c0 4.2-8.8 10-8.8 10s-8.8-5.8-8.8-10a4.5 4.5 0 0 1 8.8-1.3 4.5 4.5 0 0 1 8.8 1.3Z"/>,
    message: <><path d="M21 11.5a8.4 8.4 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.4 8.4 0 0 1-3.8-.9L3 21l1.9-5.7a8.4 8.4 0 0 1-.9-3.8A8.5 8.5 0 0 1 8.7 3.9a8.4 8.4 0 0 1 3.8-.9h.5a8.5 8.5 0 0 1 8 8v.5Z"/></>,
  };
  return <svg {...common} aria-hidden="true">{paths[name]}</svg>;
};

function YoutubeMark() {
  return <span className="provider-icon youtube"><Icon name="play" size={18}/></span>;
}
function InstagramMark() {
  return <span className="provider-icon instagram"><span /></span>;
}

const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? '';

const navItems = [
  { label: 'Resumen', icon: 'grid' },
  { label: 'Cuentas', icon: 'layers' },
  { label: 'Actividad', icon: 'activity' },
];

export default function Home() {
  const [active, setActive] = useState('Resumen');
  const [notice, setNotice] = useState(false);

  return (
    <main className="app-shell">
      <aside className="sidebar">
        <a className="brand" href="#top" aria-label="Urukais Redes inicio">
          <img src={`${basePath}/branding/mark.webp`} alt="" />
          <span>urukais<span className="brand-light"> redes</span></span>
        </a>
        <div className="workspace-switcher">
          <div className="workspace-avatar">U</div>
          <div className="workspace-copy"><strong>Mi espacio</strong><small>Cuenta personal</small></div>
          <span className="switcher-chev"><Icon name="chevron" size={15}/></span>
        </div>
        <div className="nav-label">MENÚ PRINCIPAL</div>
        <nav className="main-nav" aria-label="Navegación principal">
          {navItems.map((item) => (
            <button key={item.label} className={`nav-item ${active === item.label ? 'selected' : ''}`} onClick={() => setActive(item.label)}>
              <Icon name={item.icon} /><span>{item.label}</span>
              {item.label === 'Cuentas' && <span className="nav-count">2</span>}
            </button>
          ))}
        </nav>
        <div className="nav-label tools-label">PREFERENCIAS</div>
        <button className={`nav-item ${active === 'Ajustes' ? 'selected' : ''}`} onClick={() => setActive('Ajustes')}><Icon name="settings"/><span>Ajustes</span></button>
        <div className="sidebar-bottom">
          <div className="help-card">
            <div className="help-orb"><Icon name="activity" size={16}/></div>
            <strong>Tu presencia, en foco.</strong>
            <p>Conecta tus redes y observa lo que importa desde un solo lugar.</p>
            <button onClick={() => setNotice(true)}>Conocer más <Icon name="arrow" size={14}/></button>
          </div>
          <div className="user-row">
            <div className="user-avatar">MR</div>
            <div className="user-copy"><strong>María Rodríguez</strong><small>Creadora independiente</small></div>
            <button className="icon-button user-menu" aria-label="Más opciones"><Icon name="dots"/></button>
          </div>
        </div>
      </aside>

      <section className="main-area" id="top">
        <header className="topbar">
          <div className="breadcrumb"><span>Espacio personal</span><Icon name="chevron" size={14}/><strong>{active}</strong></div>
          <div className="topbar-actions">
            <span className="demo-pill"><i/> VISTA DE DEMOSTRACIÓN</span>
            <button className="icon-button notification-button" aria-label="Notificaciones"><Icon name="bell"/><i/></button>
            <div className="top-divider" />
            <button className="top-user"><span className="user-avatar small">MR</span><span>María</span><Icon name="chevron" size={14}/></button>
          </div>
        </header>

        <div className="content-wrap">
          <div className="welcome-row">
            <div>
              <div className="eyebrow"><span className="eyebrow-line"/> LUNES, 14 DE DICIEMBRE DE 2026</div>
              <h1>Buenos días, María <span className="wave">✳</span></h1>
              <p className="welcome-sub">Aquí tienes el pulso de tu presencia digital.</p>
            </div>
            <button className="primary-button" onClick={() => setNotice(true)}><Icon name="plus" size={17}/> Conectar cuenta</button>
          </div>

          {active === 'Ajustes' ? (
            <section className="notice-panel"><div className="notice-icon"><Icon name="settings" size={22}/></div><div><strong>Ajustes de cuenta</strong><p>La configuración del perfil y la seguridad estarán disponibles cuando conectemos el backend con la interfaz.</p></div></section>
          ) : active === 'Actividad' ? (
            <section className="activity-panel"><div className="section-heading"><div><h2>Actividad reciente</h2><p>Un vistazo a lo más nuevo en tus canales.</p></div><span className="muted-chip">Datos de ejemplo</span></div><div className="post-grid">
              <article className="post-card"><div className="post-thumb thumb-one"><span className="thumb-badge">YOUTUBE</span><span className="thumb-play"><Icon name="play" size={18}/></span></div><div className="post-meta"><YoutubeMark/><div><strong>Un día creando algo nuevo</strong><small>Publicado hace 2 días · YouTube</small></div></div><div className="post-stats"><span><Icon name="play" size={14}/> 12.8 mil</span><span><Icon name="heart" size={14}/> 842</span><span><Icon name="message" size={14}/> 56</span></div></article>
              <article className="post-card"><div className="post-thumb thumb-two"><span className="thumb-badge">INSTAGRAM</span><span className="thumb-reel">REEL</span></div><div className="post-meta"><InstagramMark/><div><strong>Pequeños momentos, grandes ideas</strong><small>Publicado hace 4 días · Instagram</small></div></div><div className="post-stats"><span><Icon name="play" size={14}/> 8.4 mil</span><span><Icon name="heart" size={14}/> 1.2 mil</span><span><Icon name="message" size={14}/> 93</span></div></article>
            </div></section>
          ) : (
            <>
              <div className="insight-banner">
                <img src={`${basePath}/branding/dashboard-hero.webp`} alt="" />
                <div className="insight-copy"><span className="banner-eyebrow">URUKAIS REDES · TU ESPACIO CREATIVO</span><strong>Todo tu ecosistema, <em>a un vistazo.</em></strong><small>Menos pestañas abiertas. Más foco en lo que estás creando.</small></div>
                <span className="banner-glow" />
              </div>
              <section className="metrics-grid" aria-label="Métricas de demostración">
                <article className="metric-card"><div className="metric-top"><span className="metric-icon violet"><Icon name="layers"/></span><span className="metric-caption">EN TUS REDES</span><button className="icon-button tiny" aria-label="Opciones"><Icon name="dots" size={17}/></button></div><div className="metric-value">2 <span>cuentas</span></div><div className="metric-foot"><span className="status-dot"/> Todas conectadas <span className="foot-note">· demo</span></div></article>
                <article className="metric-card"><div className="metric-top"><span className="metric-icon teal"><Icon name="activity"/></span><span className="metric-caption">AUDIENCIA</span><span className="provider-stack"><YoutubeMark/><InstagramMark/></span></div><div className="metric-value">24.8<span className="unit">k</span></div><div className="metric-foot"><span className="metric-neutral">Suscriptores + seguidores</span></div></article>
                <article className="metric-card"><div className="metric-top"><span className="metric-icon coral"><Icon name="play"/></span><span className="metric-caption">CONTENIDO PUBLICADO</span><span className="metric-period">Este mes</span></div><div className="metric-value">18 <span>publicaciones</span></div><div className="metric-foot"><span className="trend-up">↗ 12%</span><span className="foot-note"> frente al mes anterior</span></div></article>
                <article className="metric-card"><div className="metric-top"><span className="metric-icon blue"><Icon name="heart"/></span><span className="metric-caption">INTERACCIONES</span><span className="metric-period">Este mes</span></div><div className="metric-value">6,420</div><div className="metric-foot"><span className="trend-up">↗ 8.4%</span><span className="foot-note"> frente al mes anterior</span></div></article>
              </section>

              <section className="middle-grid">
                <article className="panel audience-panel">
                  <div className="section-heading"><div><h2>Tu comunidad</h2><p>Seguimiento de audiencia <span className="period-dot">·</span> Últimos 30 días</p></div><button className="select-button">Últimos 30 días <Icon name="chevron" size={14}/></button></div>
                  <div className="chart-legend"><span><i className="legend-youtube"/> YouTube <b>18,420</b></span><span><i className="legend-instagram"/> Instagram <b>6,380</b></span></div>
                  <div className="chart-wrap"><div className="y-labels"><span>25k</span><span>20k</span><span>15k</span><span>10k</span><span>5k</span></div><svg className="chart" viewBox="0 0 650 210" preserveAspectRatio="none" role="img" aria-label="Gráfico de audiencia de demostración"><defs><linearGradient id="areaA" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#8d7bff" stopOpacity=".19"/><stop offset="1" stopColor="#8d7bff" stopOpacity="0"/></linearGradient><linearGradient id="areaB" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#45d6c0" stopOpacity=".14"/><stop offset="1" stopColor="#45d6c0" stopOpacity="0"/></linearGradient></defs>{[20,65,110,155,200].map(y=><line key={y} x1="0" y1={y} x2="650" y2={y} className="gridline"/>)}<path d="M0 166 C35 158 43 145 76 151 S122 140 150 142 S190 125 220 133 S264 119 294 124 S338 106 370 116 S413 94 445 101 S491 82 518 91 S560 64 590 73 S625 49 650 54 L650 210 L0 210Z" fill="url(#areaA)"/><path d="M0 185 C36 182 50 170 78 176 S126 165 152 169 S193 156 222 161 S267 147 298 154 S338 139 371 146 S410 130 448 137 S489 119 521 127 S560 109 592 116 S624 97 650 103 L650 210 L0 210Z" fill="url(#areaB)"/><path d="M0 166 C35 158 43 145 76 151 S122 140 150 142 S190 125 220 133 S264 119 294 124 S338 106 370 116 S413 94 445 101 S491 82 518 91 S560 64 590 73 S625 49 650 54" className="line-a"/><path d="M0 185 C36 182 50 170 78 176 S126 165 152 169 S193 156 222 161 S267 147 298 154 S338 139 371 146 S410 130 448 137 S489 119 521 127 S560 109 592 116 S624 97 650 103" className="line-b"/><circle cx="590" cy="73" r="4" className="point-a"/><circle cx="592" cy="116" r="4" className="point-b"/></svg></div><div className="x-labels"><span>15 nov</span><span>20 nov</span><span>25 nov</span><span>30 nov</span><span>5 dic</span><span>10 dic</span><span>14 dic</span></div>
                </article>
                <article className="panel connections-panel"><div className="section-heading"><div><h2>Cuentas conectadas</h2><p>Tus perfiles en un solo lugar</p></div><button className="text-link" onClick={() => setActive('Cuentas')}>Ver todas <Icon name="chevron" size={14}/></button></div>
                  <div className="account-row"><YoutubeMark/><div className="account-details"><strong>María Rodríguez</strong><small>@mariacrea · YouTube</small></div><span className="connected-state"><i/> Conectada</span><button className="icon-button tiny" aria-label="Opciones YouTube"><Icon name="dots" size={17}/></button></div>
                  <div className="account-row"><InstagramMark/><div className="account-details"><strong>María Rodríguez</strong><small>@mariacrea · Instagram</small></div><span className="connected-state"><i/> Conectada</span><button className="icon-button tiny" aria-label="Opciones Instagram"><Icon name="dots" size={17}/></button></div>
                  <button className="add-account" onClick={() => setNotice(true)}><span><Icon name="plus" size={17}/></span> Añadir otra cuenta</button>
                  <div className="sync-note"><span className="sync-icon">↻</span><span>Última actualización <strong>hace 8 minutos</strong></span><span className="demo-dot"/></div>
                </article>
              </section>

              <section className="panel recent-panel"><div className="section-heading"><div><h2>Contenido reciente</h2><p>Lo último que has compartido en tus redes</p></div><button className="text-link" onClick={() => setActive('Actividad')}>Ver actividad <Icon name="chevron" size={14}/></button></div>
                <div className="table-head"><span>PUBLICACIÓN</span><span>PLATAFORMA</span><span>FECHA</span><span>REPRODUCCIONES</span><span>INTERACCIONES</span><span/></div>
                <div className="post-row"><div className="post-title"><div className="mini-thumb thumb-one"><Icon name="play" size={14}/></div><div><strong>Un día creando algo nuevo</strong><small>Video · 08:42</small></div></div><div className="platform-cell"><YoutubeMark/> YouTube</div><div className="date-cell">12 dic, 2026</div><div className="number-cell">12,840</div><div className="number-cell">898</div><button className="icon-button tiny" aria-label="Más opciones"><Icon name="dots" size={17}/></button></div>
                <div className="post-row"><div className="post-title"><div className="mini-thumb thumb-two"><span>▶</span></div><div><strong>Pequeños momentos, grandes ideas</strong><small>Reel · 00:34</small></div></div><div className="platform-cell"><InstagramMark/> Instagram</div><div className="date-cell">10 dic, 2026</div><div className="number-cell">8,420</div><div className="number-cell">1,293</div><button className="icon-button tiny" aria-label="Más opciones"><Icon name="dots" size={17}/></button></div>
              </section>
            </>
          )}
          <footer className="page-footer"><span>© 2026 Urukais Redes</span><span><i/> Panel de demostración <span className="footer-sep">·</span> datos ficticios, no conectados a plataformas</span></footer>
        </div>
      </section>

      {notice && <div className="modal-backdrop" onClick={() => setNotice(false)}><div className="notice-modal" onClick={(event) => event.stopPropagation()}><button className="modal-close" onClick={() => setNotice(false)}>×</button><div className="modal-mark"><img src={`${basePath}/branding/mark.webp`} alt=""/></div><span className="modal-kicker">EN CONSTRUCCIÓN</span><h2>Conexiones sociales, pronto.</h2><p>Esta vista es una demostración visual. El backend ya admite YouTube OAuth con credenciales configuradas, pero esta demo aún no inicia conexiones. Instagram sigue pendiente.</p><button className="primary-button modal-button" onClick={() => setNotice(false)}>Entendido</button></div></div>}
    </main>
  );
}
