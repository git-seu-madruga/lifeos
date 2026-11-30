"use client";

import {inboxAcceptsAttachments} from '../lib/inboxAttachments';
import dynamic from 'next/dynamic';
// Only the selected view is mounted; other tab bundles stay outside the initial JS.
function LoadingView(){return <p className="empty" role="status">Carregando tela…</p>;}
const NutritionView=dynamic(()=>import('../components/NutritionView'),{loading:LoadingView});
const VehiclesView=dynamic(()=>import('../components/VehiclesView'),{loading:LoadingView});
const RecadosView=dynamic(()=>import('../components/RecadosView'),{loading:LoadingView});
const EntertainmentView=dynamic(()=>import('../components/EntertainmentView'),{loading:LoadingView});
const WellnessView=dynamic(()=>import('../components/WellnessView'),{loading:LoadingView});
const ShoppingView=dynamic(()=>import('../components/ShoppingView'),{loading:LoadingView});
const TasksView=dynamic(()=>import('../components/TasksView'),{loading:LoadingView});
const ProjectsView=dynamic(()=>import('../components/ProjectsView'),{loading:LoadingView});
const BirthdaysView=dynamic(()=>import('../components/BirthdaysView'),{loading:LoadingView});
const FinanceView=dynamic(()=>import('../components/FinanceView'),{loading:LoadingView});
const DiaryView=dynamic(()=>import('../components/DiaryView'),{loading:LoadingView});
const ReferenceView=dynamic(()=>import('../components/ReferenceView'),{loading:LoadingView});
const SomedayView=dynamic(()=>import('../components/SomedayView'),{loading:LoadingView});
const AreaManager=dynamic(()=>import('../components/AreaManager'));

import {confirmLeaveEditors} from '../lib/editingGuard';
import {startupGroupForTab} from '../lib/startup';
import {hasFollowupNotice} from '../lib/followups';
import { patchTask } from "../lib/tasks";


import { useEffect, useMemo, useRef, useState } from "react";
import { NAV, INBOX_TARGETS, normalizeHiddenTabs } from "../lib/nav";
import { useNotionState } from "../lib/useNotionState";
import useAccountPreference from "../lib/useAccountPreference";
import { InstallApp } from "../components/PwaProvider";
import Brand from '../components/Brand';
import {useRecadoNotification} from '../lib/useRecadoNotification';
import AccountMenu from '../components/AccountMenu';
import QrLock from '../components/QrLock';
import {PageActionsTarget} from "../components/PageActions";
import {hasVehicleMaintenanceAlert} from '../lib/vehicles';
import {habitToday} from '../lib/habits';
import {useDateRollover} from '../lib/useDateRollover';
import QrSessions from '../components/QrSessions';
import BackupView from '../components/BackupView';
import Login from "../components/Login";
import ModalLayer from '../components/ModalLayer';
import {useAppBackNavigation,useBackLayer,BackNotice} from '../lib/useBackNavigation';
import TabIcon from '../components/TabIcon';
import {shoppingFromInbox} from '../lib/shopping';
import {pressureFromInbox} from '../lib/wellness';
import Inbox from "../components/Inbox";
import TaskDetail from "../components/TaskDetail";
import {contactFromInbox,birthdaySummary,todayLocal} from '../lib/birthdays';
import { normalizeTabOrder, moveTab, moveTabBefore, dateKey } from "../lib/diary";
import Placeholder from "../components/Placeholder";

const CONTEXTS = [
  { id: "all", label: "Todos" },
  { id: "work", label: "Trabalho" },
  { id: "personal", label: "Pessoal" },
];

const uid = (p) => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

const defaultTabOrder = NAV.map(tab=>tab.id);
function previousTabOrder() {
  try {
    const saved=JSON.parse(localStorage.getItem('lifeos-tab-order'));
    if(Array.isArray(saved)) return normalizeTabOrder(saved.map(id=>id==='habitos'?'bemestar':id),defaultTabOrder);
  } catch {}
  return null;
}
function previousHiddenTabs(userId) {
  try {
    const saved=JSON.parse(localStorage.getItem(`lifeos-hidden-tabs:${userId}`));
    if(Array.isArray(saved)) return normalizeHiddenTabs(saved,defaultTabOrder);
  } catch {}
  return null;
}

export default function Home() {
  const [pageActionsHost,setPageActionsHost]=useState(null);
  const [context, setContext] = useState("all");
  const [tabId, setTabIdState] = useState(NAV[0].id);
  function setTabId(id){if(id!==tabId&&!confirmLeaveEditors())return false;setTabIdState(id);return true;}
  const [startupTabs,setStartupTabs]=useState(defaultTabOrder);
  const remote=useNotionState({progressive:true,tabOrder:startupTabs});
  const userId=remote.authenticated?remote.user?.id:null;
  const orderPreference=useAccountPreference(userId,'tab-order',{enabled:!remote.qrLocked,migrate:previousTabOrder});
  const visibilityPreference=useAccountPreference(userId,'hidden-tabs',{enabled:!remote.qrLocked,migrate:previousHiddenTabs});
  const preferencesReady=orderPreference.ready&&visibilityPreference.ready;
  const tabOrder=useMemo(()=>normalizeTabOrder(orderPreference.value,defaultTabOrder),[orderPreference.value]);
  const hiddenTabs=useMemo(()=>normalizeHiddenTabs(visibilityPreference.value,tabOrder),[visibilityPreference.value,tabOrder]);
  const orderedTabs=tabOrder.map(id=>NAV.find(tab=>tab.id===id));
  const visibleTabOrder=useMemo(()=>tabOrder.filter(id=>!hiddenTabs.includes(id)),[tabOrder,hiddenTabs]);
  const visibleTabs=orderedTabs.filter(tab=>visibleTabOrder.includes(tab.id));
  const [initialTabUser,setInitialTabUser]=useState(null);
  useEffect(()=>{setStartupTabs(tabOrder);},[tabOrder]);
  useEffect(()=>{
    if(!userId){
      if(initialTabUser) setInitialTabUser(null);
      return;
    }
    if(!preferencesReady||initialTabUser===userId)return;
    setTabIdState(visibleTabOrder[0]);
    setInitialTabUser(userId);
  },[userId,preferencesReady,visibleTabOrder,initialTabUser]);
  const [dragged,setDragged] = useState(null);
  const draggedTab = useRef(null);
  const [reorderSource,setReorderSource]=useState(null);
  const [touchMode,setTouchMode]=useState(false),[touchReorder,setTouchReorder]=useState(false);
  useEffect(()=>{const query=window.matchMedia("(pointer: coarse)");const update=()=>setTouchMode(query.matches);update();query.addEventListener("change",update);return()=>query.removeEventListener("change",update);},[]);
  function reorderTab(from,to,before=false){
    if(!orderPreference.value||orderPreference.saving||!visibleTabOrder.includes(from)||!visibleTabOrder.includes(to))return;
    const next=(before?moveTabBefore:moveTab)(tabOrder,from,to);
    if(next!==tabOrder&&next.some((id,index)=>id!==tabOrder[index]))orderPreference.save(next);
  }
  function pickTab(id){
    if(touchReorder){
      if(reorderSource){
        reorderTab(reorderSource,id,true);
        setReorderSource(null);
      }else setReorderSource(id);
      return;
    }
    setTabId(id);setSelected(null);
  }
  function toggleTabOrder(){setTouchReorder(value=>!value);setReorderSource(null);setDragged(null);}

  const [subs, setSubs] = useState({});
  const [backupOpen,setBackupOpen]=useState(false),[sessionsOpen,setSessionsOpen]=useState(false);
  useBackLayer(backupOpen,()=>setBackupOpen(false),10);
  const [selected, setSelected] = useState(null);
  const [areasOpen,setAreasOpen]=useState(false);
  function saveTabVisibility(hidden) {
    visibilityPreference.save(hidden);
  }
  function toggleTabVisibility(id) {
    if(!visibilityPreference.value||visibilityPreference.saving)return;
    if(hiddenTabs.includes(id)) {
      saveTabVisibility(hiddenTabs.filter(hidden=>hidden!==id));
      return;
    }
    if(visibleTabOrder.length<=1) return;
    if(tabId===id) {
      if(!setTabId(visibleTabOrder.find(tab=>tab!==id))) return;
      setSelected(null);
    }
    saveTabVisibility([...hiddenTabs,id]);
    setTouchReorder(false);
    setReorderSource(null);
    setDragged(null);
  }
  const tabLoaded=remote.isTabReady?remote.isTabReady(tabId):true;
  useEffect(()=>{remote.prioritizeTab?.(tabId);},[tabId,remote.prioritizeTab]);
  useAppBackNavigation(remote.authenticated === true,remote.ready);
  const recadoNotice=useRecadoNotification(remote.user,remote.authenticated===true&&remote.ready&&(!remote.isTabReady||remote.isTabReady('recados')));
  const [recadoTodayRequest,setRecadoTodayRequest]=useState(0);
  const { tasks, projects, inbox, setInbox, setTasks, setProjects, ready, saving, refreshedAt } = remote;
  const [noticeToday,setNoticeToday]=useState(habitToday);
  useDateRollover(noticeToday,setNoticeToday);
  const followupNotice=remote.ready&&(!remote.isTabReady||remote.isTabReady('tarefas'))&&hasFollowupNotice(remote.tasks||[],remote.projects||[],noticeToday);
  const vehicleNotice=remote.ready&&remote.vehiclesConfigured&&(!remote.isTabReady||remote.isTabReady('veiculos'))&&hasVehicleMaintenanceAlert(remote.vehicles||[],noticeToday);
  const birthdayToday=todayLocal();
  const birthdayNotice=birthdaySummary(remote.contacts||[],'',birthdayToday.getFullYear(),birthdayToday.getMonth()+1,birthdayToday).week.length>0;

  const [shoppingSelected,setShoppingSelected]=useState(null);
  const [shoppingCreating,setShoppingCreating]=useState(false);
  const [shoppingInbox,setShoppingInbox]=useState(null);
  const [shoppingContext,setShoppingContext]=useState("personal");
  const [contactOpen,setContactOpen]=useState(null);
  const [diaryOpen,setDiaryOpen] = useState(null);
  const [newTaskBusy,setNewTaskBusy]=useState(false);
  const [newTaskId, setNewTaskId] = useState(null);


  const personalOnly = ["referencia", "financas", "diario", "aniversarios", "bemestar", "entretenimento", "recados", "veiculos", "acompanhamento"].includes(tabId);
  const effectiveContext = personalOnly ? "personal" : context;
  const tab = NAV.find((t) => t.id === tabId);
  const subId = subs[tabId] || tab.subs[0].id;
  const sub = tab.subs.find((s) => s.id === subId);

  const SUB_OF = { active: "ativos", paused: "pausados", done: "concluidos", cancelled: "cancelados" };
  function openProject(id) {
    const p = projects.find((x) => x.id === id);
    if (!p) return;
    setSubs((s) => ({ ...s, projetos: SUB_OF[p.status] }));
    setSelected(id);
    setTabId("projetos");
  }

  const newTask = tasks && tasks.find((t) => t.id === newTaskId);
  const updateNewTask = (id, patch) => setTasks((prev) => prev.map((t) => (t.id === id ? patchTask(t, patch) : t)));

  const addInbox = (text, attachments = []) => setInbox((prev) => [{ id: uid("i"), text, attachments, createdAt:Date.now() }, ...prev]);
  const updateInbox = (id, text, attachments) => setInbox((prev) => prev.map((i) => (i.id === id ? { ...i, text, ...(attachments ? {attachments} : {}) } : i)));
  const deleteInbox = (id) => setInbox((prev) => prev.filter((i) => i.id !== id));

  // Cria o item na seção atual e tira a entrada do inbox.
  const [recadoInbox,setRecadoInbox]=useState(null);
  const [somedayOpen,setSomedayOpen]=useState(null);
  const [somedayInbox,setSomedayInbox]=useState(null),[somedayInboxArea,setSomedayInboxArea]=useState('');
  useEffect(()=>{setSelected(null);setAreasOpen(false);setShoppingSelected(null);setShoppingCreating(false);setShoppingInbox(null);setContactOpen(null);setDiaryOpen(null);setNewTaskId(null);setRecadoInbox(null);setSomedayOpen(null);setSomedayInbox(null);setSomedayInboxArea('');},[remote.user?.id,remote.user?.sessionId]);
  function convertInbox(item, kind) {
    item=inbox.find(entry=>entry.id===item.id);if(!item)return false;
    if(item.attachments?.length&&!inboxAcceptsAttachments(kind))return false;
    if(kind==='pressure'&&!pressureFromInbox(item))return false;
    if(remote.isTabReady&&!remote.isTabReady(tabId)){remote.prioritizeTab(tabId);window.alert('Esta aba ainda está carregando. Aguarde para transformar a entrada. O texto continua no Inbox.');return false;}
    if(kind==='pressure'){
      try{return remote.convertInboxToPressure(item.id);}
      catch(error){window.alert(error.message);return false;}
    }
    if(kind==="someday"){
      if(!remote.somedayConfigured){window.alert('Configure o banco Algum dia no Notion. O texto continua no Inbox.');return false;}
      setSomedayInbox(item);setSomedayInboxArea('');return true;
    }
    if(kind==="recado"){
      const [title,...lines]=item.text.split("\n");
      if(!title.trim()||!lines.join("\n").trim()){window.alert("Use a primeira linha para o título e as seguintes para a mensagem. O texto continua no Inbox.");return false;}
      setRecadoInbox({...item,title:title.trim(),message:lines.join("\n").trim(),token:uid("recado-inbox")});return true;
    }
    if(kind==="shopping"){
      if(!remote.shoppingConfigured){window.alert("Configure o banco Listas de compras no Notion. O texto continua no Inbox.");return false;}
      if(context==='all'){setShoppingInbox(item);return false;}
      return moveShoppingInbox(item,context);
    }
    if(kind==="contact"){
      if(!remote.contactsConfigured){window.alert("Configure o banco Aniversários no Notion antes de mover esta entrada. O texto continua no Inbox.");return false;}
      const parsed=contactFromInbox(item);
      if(parsed.error){window.alert(parsed.error);return false;}
      const person={...parsed.person,id:uid("contact")};
      if((remote.contacts || []).some(contact=>contact.name.toLocaleLowerCase('pt-BR')===person.name.toLocaleLowerCase('pt-BR'))&&!window.confirm("Já existe um contato com este nome. Criar outro contato?"))return false;
      remote.setContacts(previous=>[...previous,person]);deleteInbox(item.id);setContactOpen(person.id);setTabId("aniversarios");return true;
    }
    if (kind === "diary") {
      if (!remote.diaryConfigured) { window.alert("Configure o banco Diário no Notion antes de mover esta entrada. O texto continua no Inbox."); return false; }
      const date=dateKey(new Date());
      const existing=(remote.diary || []).find(entry=>entry.date===date);
      if (existing && !window.confirm("Já existe uma entrada no Diário de hoje. Reabrir para edição e acrescentar o texto e os anexos do Inbox?")) return false;
      try { remote.convertInboxToDiary(item.id,date); }
      catch(error) { window.alert(error.message);return false; }
      setDiaryOpen({date,token:uid("open")});
      setTabId("diario");
      return true;
    }
    if(!['task','project'].includes(kind))return false;
    const ctx=context==='all'?'personal':context,status={ativos:'active',pausados:'paused',concluidos:'done',cancelados:'cancelled'}[subId]||'active';
    try{const id=remote.convertInboxToPlanning(item.id,kind,ctx,status);if(kind==='task')setNewTaskId(id);else setSelected(id);return true;}
    catch(error){window.alert(error.message);return false;}

  }

  function confirmSomedayInbox(){
    try{const id=remote.convertInboxToSomeday(somedayInbox.id,somedayInboxArea);setSomedayOpen({id,token:uid('open-idea')});setContext('personal');setTabId('algumdia');setSomedayInbox(null);}
    catch(error){window.alert(error.message);}
  }
  function moveShoppingInbox(item,ctx){
    try{const result=shoppingFromInbox(remote.shopping || [],item.text,ctx);remote.setShopping(result.lists);deleteInbox(item.id);setShoppingSelected(result.id);setShoppingInbox(null);setShoppingCreating(false);setTabId('compras');return true;}
    catch(error){window.alert(error.message);return false;}
  }

  async function refresh() {
    window.dispatchEvent(new Event("lifeos-refresh-date"));
    try { await remote.refresh();window.dispatchEvent(new Event("lifeos-refresh")); }
    catch {
      if (window.confirm("Não foi possível salvar antes de atualizar. Descartar as alterações locais pendentes e carregar a versão atual do Notion?")) {
        try { await remote.refresh(true);window.dispatchEvent(new Event("lifeos-refresh")); } catch {}
      }
    }
  }

  if(remote.authenticated === null) return <p className="empty">Carregando LifeOS…</p>;
  if(!remote.authenticated) return <Login onQrLogin={remote.qrLoginComplete} onLogin={remote.login} configured={remote.configured} initialError={remote.error} />;
  if(remote.qrLocked&&(!ready||(userId&&initialTabUser!==userId)))return <QrLock onUnlock={remote.unlockQr} onExit={remote.endQr}/>;
  if(userId&&initialTabUser!==userId) return <p className="empty">Carregando LifeOS…</p>;
  if(!ready) return <main className="login-shell"><div className="login-card"><h1><Brand/></h1><p>{remote.loading ? "Conectando ao Notion…" : "Não foi possível carregar os bancos."}</p>{remote.error && <p className="date-error" role="alert">{remote.error}</p>}<button className="primary" onClick={remote.load} disabled={remote.loading}>Tentar novamente</button><button className="ghost" onClick={()=>remote.logout().catch(()=>{})}>Sair</button></div></main>;


  const time = refreshedAt
    ? refreshedAt.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })
    : "";

  return (
    <>{remote.qrLocked&&<QrLock onUnlock={remote.unlockQr} onExit={remote.endQr}/>}<div className="shell app-viewport" data-app-viewport="">
      <div className="left-rail" inert={remote.maintenance}>
      {ready && remote.inboxReady===false?<div className="inbox-loading" role="status"><strong>Inbox</strong><p>{remote.startupErrors?.inbox||"Carregando suas entradas…"}</p>{remote.startupErrors?.inbox&&<button type="button" className="ghost" onClick={()=>remote.startupBlocked?refresh():remote.retryStartup('inbox')}>{remote.startupBlocked?'Atualizar dados':'Tentar novamente'}</button>}</div>:ready && inbox && <Inbox items={inbox} tabId={tabId} onAdd={addInbox} onUpdate={updateInbox} onDelete={deleteInbox} onConvert={convertInbox} />}
      </div>
    <div className="app">
      <header className="topbar">
        <Brand notice={!!recadoNotice} onNotice={()=>{setBackupOpen(false);setTabId('recados');setRecadoTodayRequest(value=>value+1);}}/>

        <div className="segmented" role="group" aria-label="Contexto">
          {CONTEXTS.map((c) => (
            <button
              key={c.id}
              className={effectiveContext === c.id ? "on" : ""}
              aria-pressed={effectiveContext === c.id}
              disabled={personalOnly||backupOpen||remote.maintenance}
              title={personalOnly ? "Esta seção usa apenas o contexto Pessoal" : undefined}
              onClick={() => setContext(c.id)}
            >
              {c.label}
            </button>
          ))}
        </div>

        <div className="topbar-right">
          <InstallApp />
          <button className={"icon-btn" + (remote.loading ? " spin" : "")} onClick={refresh} disabled={remote.loading || remote.maintenance || (saving && !remote.error)} aria-label="Atualizar dados">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M21 12a9 9 0 1 1-3-6.7" />
              <path d="M21 3v6h-6" />
            </svg>
          </button>
          <span className="refreshed" title={refreshedAt?.toLocaleString("pt-BR")}>{time && `Dados atualizados às ${time}`}</span>
          {sessionsOpen&&<QrSessions onClose={()=>setSessionsOpen(false)}/>}<AccountMenu onLock={remote.lockQr} onSessions={()=>setSessionsOpen(true)} user={remote.user} onLogout={()=>{if(confirmLeaveEditors())remote.logout().catch(()=>{});}} onBackup={()=>setBackupOpen(true)} tabs={orderedTabs} hiddenTabs={hiddenTabs} tabVisibilityDisabled={!visibilityPreference.value||visibilityPreference.saving} onToggleTab={toggleTabVisibility}/>
        </div>
      </header>
      {remote.user?.temporary&&<p className="temporary-session-note">Sessão temporária · expira às {new Date(remote.user.expiresAt).toLocaleTimeString('pt-BR')} · rascunhos apenas na memória. Aguarde “Salvo no Notion” antes de sair.</p>}

      <div className="tabs-row" inert={backupOpen||remote.maintenance}><nav className={"tabs"+(touchReorder?" reordering":"")} aria-label="Seções">
        {visibleTabs.map((t) => (
          <span key={t.id} className="tab-wrap">
            {t.sep && <span className="tab-sep" aria-hidden="true" />}
            <button
              className={"tab" + (t.id === tabId ? " on" : "") + (dragged === t.id ? " dragging" : "") + (touchReorder&&reorderSource===t.id?" reorder-selected":"")}
              draggable={!touchMode&&!touchReorder&&!!orderPreference.value&&!orderPreference.saving}
              data-tab-id={t.id} data-romantic={t.id==='recados'||undefined}
              aria-label={t.label+(['compras','financas','aniversarios','veiculos'].includes(t.id)?", compartilhado":"")+(t.id==='aniversarios'&&birthdayNotice?", há aniversários nos próximos 7 dias":"")+(t.id==='tarefas'&&followupNotice?", há follow-ups para hoje ou atrasados":"")+(t.id==='veiculos'&&vehicleNotice?", há manutenções próximas ou vencidas":"")}
              title={t.label+" · "+(touchMode?"Deslize para ver as abas · Use Ordenar abas para reorganizar":"Arraste para reordenar · Alt + seta também move")}
              onDragStart={e=>{draggedTab.current=t.id;setDragged(t.id);e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',t.id);}}
              onDragOver={e=>{if(draggedTab.current){e.preventDefault();e.dataTransfer.dropEffect='move';}}}
              onDrop={e=>{e.preventDefault();if(draggedTab.current)reorderTab(draggedTab.current,t.id);draggedTab.current=null;setDragged(null);}}
              onDragEnd={()=>{draggedTab.current=null;setDragged(null);}}
              onKeyDown={e=>{if(e.altKey && ['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();const target=visibleTabOrder[visibleTabOrder.indexOf(t.id)+(e.key==='ArrowLeft'?-1:1)];if(target)reorderTab(t.id,target);}}}
              aria-pressed={touchReorder?reorderSource===t.id:undefined}
              aria-describedby={touchReorder?"tab-order-help":undefined}
              aria-current={t.id === tabId ? "page" : undefined}
              aria-busy={remote.isTabReady?!remote.isTabReady(t.id):undefined}
              onClick={()=>pickTab(t.id)}
            >
              <TabIcon id={t.id} highlighted={(t.id==='aniversarios'&&birthdayNotice)||(t.id==='veiculos'&&vehicleNotice)||(t.id==='tarefas'&&followupNotice)}/><span className="tab-label" data-expanded={t.id===tabId||touchReorder} aria-hidden={!(t.id===tabId||touchReorder)}><span className="tab-label-content"><span className="tab-name">{t.label}</span>{['compras','financas','aniversarios','veiculos'].includes(t.id)&&<small className="tab-shared">COMPARTILHADO</small>}</span></span>
            </button>
          </span>
        ))}
      </nav>{touchMode&&visibleTabOrder.length>1&&orderPreference.value&&<button className={"icon-btn tab-order-toggle"+(touchReorder?" on":"")} aria-label={touchReorder?"Concluir ordem das abas":"Ordenar abas"} aria-pressed={touchReorder} title={touchReorder?"Concluir ordem das abas":"Ordenar abas"} onClick={toggleTabOrder}><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{touchReorder?<path d="m4 12 5 5L20 6"/>:<><path d="M4 8h16M4 16h16m-3-11 3 3-3 3M7 13l-3 3 3 3"/></>}</svg></button>}</div>{touchReorder&&<p className="muted small" id="tab-order-help" role="status">{reorderSource?`Toque na aba antes da qual deseja colocar ${NAV.find(item=>item.id===reorderSource)?.label}. Toque novamente na selecionada para desmarcar.`:"Toque na aba que deseja mover e depois na aba antes da qual ela deve entrar."} Deslize a barra para ver as outras abas. Toque no ✓ para concluir.</p>}

      {(orderPreference.error||visibilityPreference.error)&&<p className="date-error" role="alert">{orderPreference.error||visibilityPreference.error}</p>}
      {(orderPreference.saving||visibilityPreference.saving)&&<p className="muted small" role="status">Salvando preferências das abas…</p>}
      {backupOpen&&remote.user?.isLegacyOwner&&<BackupView onClose={()=>setBackupOpen(false)} beforeStart={remote.flush} onStatus={remote.setMaintenance} onFinished={()=>{remote.checkMaintenance();refresh();}}/>}
      {remote.maintenance&&!backupOpen&&<div className="backup-warning" role="status"><h2>Backup ou restauração em andamento</h2><p>As edições estão temporariamente bloqueadas para os dois usuários. Seus textos pendentes foram preservados.</p><p>O aplicativo verificará a liberação enquanto esta tela estiver visível.</p></div>}
      <main className="content" aria-label={tab.label} hidden={backupOpen||remote.maintenance}><PageActionsTarget.Provider value={pageActionsHost}>
        {remote.error && <p className="date-error" role="alert">{remote.error}</p>}
        {remote.error && <button className="ghost" onClick={() => remote.flush().catch(() => {})}>Tentar salvar novamente</button>}
        <div className="page-status-row">{ready && <p className="muted small" role="status">{saving ? "Salvando no Notion…" : remote.error || remote.pending ? "Alterações pendentes" : remote.initializing ? "Carregando demais áreas…" : Object.keys(remote.startupErrors||{}).length ? "Algumas áreas não carregaram" : "Salvo no Notion"}</p>}<div className="page-actions-host" ref={setPageActionsHost}/></div>

        {!saving&&['compras','aniversarios','financas','veiculos'].includes(tabId)&&(()=>{const keys=tabId==='veiculos'?['vehicles']:tabId==='compras'?['shopping']:tabId==='aniversarios'?['contacts']:['categories','transactions'];const latest=keys.map(key=>remote.sharedActivity?.[key]).filter(Boolean).sort((a,b)=>b.at.localeCompare(a.at))[0];return latest?<p className="muted small shared-editor">Última alteração no LifeOS por {latest.name} · {new Date(latest.at).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'})}</p>:null;})()}
        {tab.subs.length > 1 && !["diario","financas","aniversarios","compras","bemestar","entretenimento","recados"].includes(tabId) && <div className="subtabs" role="tablist" aria-label={`Guias de ${tab.label}`}>
          {tab.subs.map((s) => (
            <button
              key={s.id}
              role="tab"
              aria-selected={s.id === subId}
              className={"subtab" + (s.id === subId ? " on" : "")}
              onClick={() => { setSubs({ ...subs, [tabId]: s.id }); setSelected(null); }}
            >
              {s.label}
            </button>
          ))}
        </div>}

        {!tabLoaded ? <section className="tab-loading" role="status" aria-label={'Carregamento de '+tab.label}><span className="tab-loading-indicator" aria-hidden="true">◌</span><p>{remote.startupErrors?.[startupGroupForTab(tabId)]||'Carregando '+tab.label+'…'}</p><small className="muted">{remote.inboxReady?'O Inbox já está disponível.':'O Inbox será liberado primeiro.'}</small>{remote.startupErrors?.[startupGroupForTab(tabId)]&&<button type="button" className="ghost" onClick={()=>remote.startupBlocked?refresh():remote.retryStartup(startupGroupForTab(tabId))}>{remote.startupBlocked?'Atualizar dados':'Tentar novamente'}</button>}</section> : tabId === "tarefas" ? (
          tasks && projects ? (
            <TasksView onLockState={remote.receiveTaskLock} user={remote.user} tasks={tasks} setTasks={setTasks} projects={projects} context={context} sub={subId} onOpenProject={openProject} />
          ) : (
            <p className="empty">Carregando…</p>
          )
        ) : tabId === "projetos" ? (
          tasks && projects ? (
            <ProjectsView onLockState={remote.receiveTaskLock} user={remote.user} tasks={tasks} setTasks={setTasks} projects={projects} setProjects={setProjects} areas={(remote.someday||[]).filter(r=>r.type==='area')} areasConfigured={remote.somedayConfigured} onManageAreas={()=>setAreasOpen(true)} context={context} sub={subId} selected={selected} onSelect={setSelected} />
          ) : (
            <p className="empty">Carregando…</p>
          )
        ) : tabId === "referencia" ? (
          <ReferenceView records={remote.reference||[]} setRecords={remote.setReference} configured={remote.referenceConfigured} onFlush={remote.flush}/>
        ) : tabId === "algumdia" ? (
          <SomedayView records={remote.someday||[]} setRecords={remote.setSomeday} configured={remote.somedayConfigured} onFlush={remote.flush} context={context} onManageAreas={()=>setAreasOpen(true)} onPromote={remote.promoteSomeday} openRequest={somedayOpen} onOpenHandled={()=>setSomedayOpen(null)}/>
        ) : tabId === "diario" ? (
          <DiaryView entries={remote.diary || []} setEntries={remote.setDiary} configured={remote.diaryConfigured} openRequest={diaryOpen} onOpenHandled={()=>setDiaryOpen(null)}/>
        ) : tabId === "entretenimento" ? (
          <EntertainmentView sections={remote.mediaSections||[]} items={remote.media||[]} setEntertainment={remote.setEntertainment} configured={remote.mediaConfigured}/>
        ) : tabId === "recados" ? (
          <RecadosView todayRequest={recadoTodayRequest} user={remote.user} onReadComplete={remote.noteRead} inboxRequest={recadoInbox} onInboxHandled={()=>setRecadoInbox(null)} onInboxSent={deleteInbox}/>
        ) : tabId === "bemestar" ? (
          <WellnessView remote={remote}/>
        ) : tabId === "compras" ? (
          <ShoppingView lists={remote.shopping || []} setLists={remote.setShopping} selected={shoppingSelected} onSelect={setShoppingSelected} context={context} configured={remote.shoppingConfigured} creating={shoppingCreating} onCreate={()=>setShoppingCreating(true)} onCreated={()=>setShoppingCreating(false)}/>
        ) : tabId === "aniversarios" ? (
          <BirthdaysView contacts={remote.contacts || []} setContacts={remote.setContacts} configured={remote.contactsConfigured} openContact={contactOpen} onOpenHandled={()=>setContactOpen(null)}/>
        ) : tabId === "acompanhamento" ? (
          <NutritionView records={remote.nutrition||[]} setRecords={remote.setNutrition} configured={remote.nutritionConfigured}/>
        ) : tabId === "veiculos" ? (
          <VehiclesView records={remote.vehicles||[]} setRecords={remote.setVehicles} onImport={remote.importVehicles} configured={remote.vehiclesConfigured} context={effectiveContext}/>
        ) : tabId === "financas" ? (
          <FinanceView categories={remote.categories} transactions={remote.transactions} setFinance={remote.setFinance} configured={remote.financeConfigured}/>
        ) : (
          <Placeholder tab={tab} sub={sub} />
        )}
      </PageActionsTarget.Provider></main>
    </div>
    <BackNotice/>
    <ModalLayer open={areasOpen} onClose={()=>setAreasOpen(false)}>{areasOpen&&<div className="overlay sd-area-layer" onClick={()=>setAreasOpen(false)}><div onClick={e=>e.stopPropagation()}><AreaManager areas={(remote.someday||[]).filter(r=>r.type==='area')} onSave={remote.saveArea} onClose={()=>setAreasOpen(false)}/></div></div>}</ModalLayer>
    <ModalLayer open={!!somedayInbox} onClose={()=>setSomedayInbox(null)}>{somedayInbox&&<div className="overlay"><section className="panel finance-modal sd-pick-area" role="dialog" aria-modal="true" aria-label="Área da ideia do Inbox"><h2>Em qual área guardar a ideia?</h2><p className="muted">A primeira linha será o título e as demais serão o conteúdo. Escolha a área para concluir a transformação.</p><label>Área<select className="search" required value={somedayInboxArea} onChange={e=>setSomedayInboxArea(e.target.value)}><option value="" disabled>Selecione uma área</option>{(remote.someday||[]).filter(r=>r.type==='area'&&!r.data.archived).map(a=><option key={a.id} value={a.data.uid}>{a.name}</option>)}</select></label><div className="finance-period"><button type="button" className="primary" disabled={!somedayInboxArea} onClick={confirmSomedayInbox}>Transformar em ideia</button><button type="button" className="ghost" onClick={()=>setAreasOpen(true)}>Gerenciar áreas</button><button type="button" className="ghost" onClick={()=>setSomedayInbox(null)}>Cancelar</button></div></section></div>}</ModalLayer>
    <ModalLayer open={!!shoppingInbox} onClose={()=>setShoppingInbox(null)}>{shoppingInbox&&<div className="overlay overlay-context"><div className="panel finance-modal" role="dialog" aria-modal="true" aria-label="Contexto da lista de compras"><h2>Contexto da lista</h2><p className="muted">Escolha onde criar a lista ou acrescentar os itens à lista de mesmo nome.</p><label>Contexto<select className="search" value={shoppingContext} onChange={e=>setShoppingContext(e.target.value)}><option value="personal">Pessoal</option><option value="work">Trabalho</option></select></label><div className="finance-period"><button className="primary" onClick={()=>moveShoppingInbox(shoppingInbox,shoppingContext)}>Mover para lista</button><button className="ghost" onClick={()=>setShoppingInbox(null)}>Cancelar</button></div></div></div>}</ModalLayer>
    <ModalLayer open={!!newTask&&!!projects} onClose={()=>{if(!newTaskBusy)setNewTaskId(null);}}>{newTask && projects && <TaskDetail onBusy={setNewTaskBusy} onLockState={remote.receiveTaskLock} user={remote.user} key={newTask.id} task={newTask} projects={projects} update={updateNewTask} onDelete={(id) => setTasks((prev) => prev.filter((t) => t.id !== id))} onClose={() => setNewTaskId(null)} />}</ModalLayer>
    </div></>
  );
}
