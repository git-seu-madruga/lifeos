"use client";
import {useBackLayer} from '../lib/useBackNavigation';
import {useEffect,useRef,useState} from 'react';

const actionPaths = {
  tabs: 'M3 5h18v14H3zM3 9h18M8 9v10',
  backup: 'm12 2 8 3v6c0 6-8 11-8 11S4 17 4 11V5z',
  computers: 'M3 4h18v12H3zM12 16v4M8 20h8',
  capture: 'M7 3h10v18H7zM11 17h2',
  lock: 'M5 10h14v11H5zM8 10V6a4 4 0 0 1 8 0v4',
  logout: 'M10 17l5-5-5-5M3 12h12M14 4h6v16h-6',
};

function ActionIcon({name}) {
  return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={actionPaths[name]}/>
  </svg>;
}

export default function AccountMenu({user,onLogout,onBackup,onSessions,onLock,tabs=[],hiddenTabs=[],tabVisibilityDisabled=false,onToggleTab}) {
  const [open,setOpen]=useState(false),[tabVisibilityOpen,setTabVisibilityOpen]=useState(false),ref=useRef(null);
  useBackLayer(open,()=>setOpen(false),25);
  useEffect(()=>{
    if(!open)return;
    const close=e=>{if(!ref.current?.contains(e.target))setOpen(false);};
    const key=e=>{if(e.key==='Escape')setOpen(false);};
    document.addEventListener('pointerdown',close);
    document.addEventListener('keydown',key);
    return()=>{
      document.removeEventListener('pointerdown',close);
      document.removeEventListener('keydown',key);
    };
  },[open]);

  function run(action) {
    setOpen(false);
    action();
  }

  return <div className="account-menu" ref={ref}>
    <button type="button" className="account-trigger" onClick={()=>{setTabVisibilityOpen(false);setOpen(!open);}} aria-expanded={open} aria-haspopup="menu">
      <span className="account-avatar">{(user?.name||user?.email||'?')[0]}</span><span>{user?.name||user?.email}</span><span aria-hidden="true">⌄</span>
    </button>
    {open&&<div className={'account-dropdown'+(tabVisibilityOpen?' tab-visibility-open':'')} role="menu">
      <small>{user?.email}</small>
      {tabs.length>0&&<button type="button" className="account-action" role="menuitem" aria-expanded={tabVisibilityOpen} onClick={()=>setTabVisibilityOpen(value=>!value)}>
        <ActionIcon name="tabs"/>Abas visíveis
      </button>}
      {tabVisibilityOpen&&<div className="tab-visibility-list" role="group" aria-label="Abas visíveis">
        {tabs.map(tab=>{
          const visible=!hiddenTabs.includes(tab.id);
          return <button key={tab.id} type="button" role="menuitemcheckbox" className="tab-visibility-option" aria-checked={visible}
            disabled={tabVisibilityDisabled||(visible&&tabs.length-hiddenTabs.length===1)} onClick={()=>onToggleTab(tab.id)}>
            <span className="tab-visibility-check" aria-hidden="true">{visible?'✓':''}</span>{tab.label}
          </button>;
        })}
      </div>}
      {user?.isLegacyOwner&&<button type="button" className="account-action" role="menuitem" onClick={()=>run(onBackup)}><ActionIcon name="backup"/>Backup e restauração</button>}
      {!user?.temporary&&<button type="button" className="account-action" role="menuitem" onClick={()=>run(onSessions)}><ActionIcon name="computers"/>Computadores autorizados</button>}
      {!user?.temporary&&<a className="account-action" role="menuitem" href="/capture/pair"><ActionIcon name="capture"/>Dispositivos de captura</a>}
      {user?.temporary&&<small>Sessão temporária · até {new Date(user.expiresAt).toLocaleTimeString('pt-BR')}</small>}
      {user?.temporary&&onLock&&<button type="button" className="account-action" role="menuitem" onClick={()=>run(onLock)}><ActionIcon name="lock"/>Bloquear sessão</button>}
      <button type="button" className="account-action account-action-logout" role="menuitem" onClick={()=>run(onLogout)}><ActionIcon name="logout"/>Sair</button>
    </div>}
  </div>;
}
