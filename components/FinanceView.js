"use client";
import {habitToday} from '../lib/habits';
import {useDateRollover} from '../lib/useDateRollover';
import {useBackLayer} from '../lib/useBackNavigation';
import ModalLayer from "./ModalLayer";
import LinkText, {TextLinks} from "./LinkText";
import {useEffect,useState} from 'react';
import {money,currentMonth,formatMonth,parseMoney,consolidate,sankeyLayout,maskReal,completeReal,startOfMonth,endOfMonth,normalizeTransaction,sortedCategories,matchingFinanceCategories,financeCategoryNameKey,outsideFinanceMonths,financeHistory,financeHistoryTableRows,financeAuditDate} from '../lib/finance';
import DateInput from './DateInput';
import {dateKey} from '../lib/diary';
import {formatDateInput} from '../lib/dateInput';
import AutoTextarea from './AutoTextarea';
import MonthInput from './MonthInput';
import CategoryDistribution from './CategoryDistribution';
const HISTORY_COLUMNS=[
 ['date','Data do lançamento'],['type','Tipo'],['categoryName','Categoria'],['amount','Valor'],
 ['createdAt','Inserido em'],['modifiedAt','Modificado em'],['createdBy','Inserido por'],['modifiedBy','Modificado por'],
];
function editMoney(event,setValue) {
 const input=event.target,count=input.value.slice(0,input.selectionStart).replace(/[^0-9,]/g,'').length;
 const masked=maskReal(input.value);setValue(masked);
 let caret=masked?3:0,seen=0;
 while(caret<masked.length&&seen<count){if(/[0-9,]/.test(masked[caret]))seen++;caret++;}
 requestAnimationFrame(()=>{if(document.activeElement===input)input.setSelectionRange(caret,caret);});
}
const uid=prefix=>prefix+Date.now().toString(36)+Math.random().toString(36).slice(2);
function Sankey({summary,onSelect,zoom=100}){
 const layout=sankeyLayout(summary);
 const color=node=>node.flow==='deficit'?'#f26d64':node.flow==='balance'?'#59ce9b':node.flow==='in'?'#6ea8fe':'#e6a07d';
 if(!summary.total)return <p className="finance-empty">Crie suas categorias e adicione valores para montar o fluxo do período.</p>;
 const ribbon=(x1,y1,x2,y2,h)=>`M${x1},${y1} C${(x1+x2)/2},${y1} ${(x1+x2)/2},${y2} ${x2},${y2} L${x2},${y2+h} C${(x1+x2)/2},${y2+h} ${(x1+x2)/2},${y1+h} ${x1},${y1+h} Z`;
 return <div className="finance-graph-scroll"><svg className="finance-graph" style={{width:`${zoom}%`,minWidth:`${7*zoom}px`,height:'auto'}} viewBox={`0 0 1100 ${layout.height}`} role="group" aria-label="Fluxo financeiro do período">
  <text x="550" y="22" textAnchor="middle" fill="#a8caff">Entradas do período</text><text x="550" y="44" textAnchor="middle" fill="#a8caff">{money(summary.income)}</text>
  <rect x="540" y={layout.centerY} width="20" height={layout.centralHeight} rx="5" fill="#6ea8fe"/>
  {['left','right'].flatMap(side=>layout[side].map(node=>{
   const left=side==='left',x=left?200:900,c=color(node),path=left?ribbon(216,node.y,540,node.center,node.h):ribbon(560,node.center,900,node.y,node.h);
   return <g key={node.id} role={node.system?undefined:'button'} tabIndex={node.system?undefined:0} aria-label={`${node.name}: ${money(node.flow==='deficit'?-node.value:node.value)}${node.system?'':'. Editar lançamentos'}`} onClick={()=>{if(!node.system)onSelect(node.id);}} onKeyDown={e=>{if(!node.system&&['Enter',' '].includes(e.key)){e.preventDefault();onSelect(node.id);}}} className={node.system?'finance-system':'finance-node'}>
    <title>{`${node.name}: ${money(node.flow==='deficit'?-node.value:node.value)}${node.system?' · Cálculo automático':' · Clique para editar ou excluir lançamentos'}`}</title>
    <path d={path} fill={c} opacity=".35"/>
    <rect x={x} y={node.y} width="16" height={Math.max(2,node.h)} rx="4" fill={c}/>
    <text x={left?185:930} y={node.y+node.h/2-3} textAnchor={left?'end':'start'} fill="#e8eaef">{node.name.length>22?node.name.slice(0,21)+'…':node.name}</text>
    <text x={left?185:930} y={node.y+node.h/2+19} textAnchor={left?'end':'start'} fill={c}>{money(node.flow==='deficit'?-node.value:node.value)}</text>
   </g>;
  }))}
 </svg></div>;
}
export default function FinanceView({categories=[],transactions=[],setFinance,configured}){
 const [mode,setMode]=useState('month'),[month,setMonth]=useState(currentMonth()),[year,setYear]=useState(new Date().getFullYear()),[start,setStart]=useState(dateKey(new Date())),[end,setEnd]=useState(dateKey(new Date()));
 const [flow,setFlow]=useState('in'),[category,setCategory]=useState(''),[amount,setAmount]=useState(''),[entryDate,updateEntryDate]=useState(habitToday),[error,setError]=useState('');
 const [entryDateValid,setEntryDateValid]=useState(true),[editDateValid,setEditDateValid]=useState(true);
 const [yearText,setYearText]=useState(String(year));
 const [notes,setNotes]=useState(''),[editNotes,setEditNotes]=useState('');
 const [setEntryDate,currentEntryDate]=useDateRollover(entryDate,updateEntryDate,{blocked:()=>!!(amount||notes)});
 const orderedCategories=sortedCategories(categories);
 const [showInactive,setShowInactive]=useState(false);
 const [manage,setManage]=useState(false),[categoryEdit,setCategoryEdit]=useState(null),[categoryName,setCategoryName]=useState(''),[categoryFlow,setCategoryFlow]=useState('in');
 const [selected,setSelected]=useState(null),[editing,setEditing]=useState(null),[editAmount,setEditAmount]=useState(''),[editDate,setEditDate]=useState(''),[editCategory,setEditCategory]=useState('');
 const [zoom,setZoom]=useState(100);
 const [historySort,setHistorySort]=useState({key:'date',direction:'descending'});
 useEffect(()=>{try{const saved=Number(window.localStorage.getItem('lifeos:finance:sankey-zoom'));if(Number.isFinite(saved)&&saved>=50&&saved<=200)setZoom(Math.round(saved));}catch{}},[]);
 function changeZoom(value){const next=Math.max(50,Math.min(200,Math.round(Number(value))));if(!Number.isFinite(next))return;setZoom(next);try{window.localStorage?.setItem('lifeos:finance:sankey-zoom',String(next));}catch{}}
 const from=mode==='month'?startOfMonth(month):mode==='year'?`${year}-01-01`:start,to=mode==='month'?endOfMonth(month):mode==='year'?`${year}-12-31`:end;
 const valid=!!from&&!!to&&from<=to,summary=consolidate(categories,transactions,from,to);
 const selectedCategory=categories.find(item=>item.id===selected);
 useBackLayer(!!editing&&!!selectedCategory,()=>setEditing(null),25);
 const history=valid?financeHistory(transactions,from,to):[],rows=history.filter(item=>item.category===selected);
 const filtered=orderedCategories.filter(item=>item.flow===flow&&!item.archived);
 function shift(delta){const y=Number(month.slice(0,4)),m=Number(month.slice(5));const date=new Date(y,m-1+delta,1);if(date.getFullYear()<1000||date.getFullYear()>9999)return;setMonth(`${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}`);}
 function confirmPeriod(action,dates){const months=outsideFinanceMonths(dates);return !months.length||window.confirm(`${action} afeta mês(es) fora do mês atual (${formatMonth(currentMonth())}): ${months.map(formatMonth).join(', ')}. Confira as datas para evitar alterar períodos já consolidados. Continuar?`);}
 function beginEntry(){if(!amount&&!notes)updateEntryDate(currentEntryDate());}
 function add(){if(!entryDateValid || !entryDate){setError('Confirme uma data válida com Tab antes de adicionar.');return;}const value=parseMoney(amount),cat=categories.find(item=>item.id===category&&item.flow===flow&&!item.archived);if(!cat||!value){setError('Escolha uma categoria e informe um valor positivo, por exemplo 1.250,50.');return;}if(!confirmPeriod('Este novo lançamento',[entryDate]))return;setFinance(prev=>({...prev,transactions:[...prev.transactions,{id:uid('f'),name:cat.name,category:cat.id,date:entryDate,amount:value,notes,_createdAt:Date.now()}]}));setAmount('');setNotes('');setError('');}
 function saveCategory(){
  const name=categoryName.trim();
  if(!financeCategoryNameKey(name)||name.length>100){setError('Informe um nome de categoria com até 100 caracteres.');return;}
  const old=categories.find(item=>item.id===categoryEdit);
  const matches=matchingFinanceCategories(categories,name,categoryFlow,categoryEdit);
  const target=matches.find(item=>!item.archived)||matches[0];
  if(target){
   const sources=old?[old,...matches]:matches;
   const mergedIds=new Set(sources.map(item=>item.id));
   const reactivation=sources.some(item=>item.archived)?' A categoria resultante ficará reativada.':'';
   const flowChange=old&&old.flow!==categoryFlow?' Os lançamentos da categoria editada também mudarão de tipo.':'';
   if(!window.confirm(`Mesclar ${sources.map(item=>`“${item.name}”`).join(', ')} em “${name}”? Os lançamentos de todos os meses ficarão nessa categoria.${reactivation}${flowChange}`))return;
   setFinance(prev=>({...prev,
    categories:prev.categories.flatMap(item=>item.id===target.id?[{...item,name,archived:false,_mergedFrom:[...(item._mergedFrom||[]),...sources.filter(s=>s.id!==item.id).flatMap(s=>[s.id,...(s._mergedFrom||[])])]}]:mergedIds.has(item.id)?[]:[item]),
    transactions:prev.transactions.map(item=>mergedIds.has(item.category)&&item.category!==target.id?{...item,category:target.id}:item),
   }));
   if(mergedIds.has(category))setCategory(target.id);
   if(mergedIds.has(selected))setSelected(target.id);
   if(mergedIds.has(editCategory))setEditCategory(target.id);
   setCategoryName('');setCategoryEdit(null);setError('');
   return;
  }
  if(old&&old.flow!==categoryFlow&&transactions.some(item=>item.category===old.id)&&!window.confirm('Mudar o tipo desta categoria altera todos os lançamentos vinculados, inclusive de outros meses. Continuar?'))return;
  const value={...(old||{}),id:old?.id||uid('c'),name,flow:categoryFlow,archived:!!old?.archived};
  setFinance(prev=>({...prev,categories:old?prev.categories.map(item=>item.id===old.id?value:item):[...prev.categories,value]}));setCategoryName('');setCategoryEdit(null);setError('');
 }
 function hideCategory(item){if(!window.confirm(`Retirar a categoria “${item.name}” das opções de novos lançamentos? Todos os lançamentos e o histórico serão preservados. Ela pode ser reativada depois.`))return;setFinance(prev=>({...prev,categories:prev.categories.map(cat=>cat.id===item.id?{...cat,archived:true}:cat)}));if(category===item.id)setCategory('');if(categoryEdit===item.id){setCategoryEdit(null);setCategoryName('');}}
 function restoreCategory(item){setFinance(prev=>({...prev,categories:prev.categories.map(cat=>cat.id===item.id?{...cat,archived:false}:cat)}));}
 function deleteEntry(item){const oldMonth=outsideFinanceMonths([item.date]);if(!window.confirm(`Excluir o lançamento de ${money(item.amount)} em ${formatDateInput(item.date)}?${oldMonth.length?' Atenção: este lançamento está fora do mês atual ('+formatMonth(currentMonth())+'), em '+oldMonth.map(formatMonth).join(', ')+'. A exclusão altera um período possivelmente consolidado.':''}`))return;setFinance(prev=>({...prev,transactions:prev.transactions.filter(row=>row.id!==item.id)}));if(editing===item.id)setEditing(null);}
 function editEntry(item){setEditing(item.id);setEditAmount(completeReal((item.amount/100).toFixed(2).replace('.',',')));setEditDate(item.date);setEditDateValid(true);setEditCategory(item.category);setEditNotes(item.notes || '');setError('');}
 function saveEntry(){if(!editDateValid || !editDate){setError('Confirme uma data válida com Tab antes de salvar.');return;}const value=parseMoney(editAmount);if(!value||!categories.some(cat=>cat.id===editCategory)){setError('Informe categoria e valor válidos.');return;}const original=transactions.map(normalizeTransaction).find(row=>row.id===editing);if(!original)return;if(!confirmPeriod('Esta edição',[original.date,editDate]))return;setFinance(prev=>({...prev,transactions:prev.transactions.map(row=>row.id===editing?{...row,category:editCategory,date:editDate,amount:value,notes:editNotes,name:categories.find(cat=>cat.id===editCategory).name}:row)}));setEditing(null);setError('');}
 if(!configured)return <section className="diary-setup"><h2>Configure Finanças no Notion</h2><p>Crie os bancos Categorias financeiras e Lançamentos financeiros conforme o README do pacote.</p><p>Adicione <code>NOTION_FINANCE_CATEGORIES_DATABASE_ID</code> e <code>NOTION_FINANCE_TRANSACTIONS_DATABASE_ID</code> na Vercel e faça um novo deploy.</p></section>;
 return <section className="finance-view">
  
  <div className="finance-period finance-date-filters" data-mode={mode}><div className="segmented" aria-label="Período">{[['month','Mês'],['year','Ano'],['range','Período']].map(([id,label])=><button key={id} className={mode===id?'on':''} onClick={()=>{setMode(id);setSelected(null);}}>{label}</button>)}</div>
   <div className="finance-period-navigation">
   {mode==='month'?<><button className="ghost" onClick={()=>shift(-1)} aria-label="Mês anterior">‹</button><MonthInput value={month} onChange={setMonth} label="Mês do resumo"/><button className="ghost" onClick={()=>shift(1)} aria-label="Próximo mês">›</button></>:mode==='year'?<><button className="ghost" disabled={year<=1000} onClick={()=>{setYear(year-1);setYearText(String(year-1));}} aria-label="Ano anterior">‹</button><input className="search finance-year" type="text" inputMode="numeric" maxLength={4} aria-label="Ano do resumo" value={yearText} onChange={e=>setYearText(e.target.value.replace(/\D/g,''))} onBlur={()=>{const value=Number(yearText);if(value>=1000&&value<=9999){setYear(value);setError('');}else{setYearText(String(year));setError('Informe um ano entre 1000 e 9999.');}}} onKeyDown={e=>{if(e.key==='Enter')e.currentTarget.blur();}}/><button className="ghost" disabled={year>=9999} onClick={()=>{setYear(year+1);setYearText(String(year+1));}} aria-label="Próximo ano">›</button></>:<><DateInput className="search" value={start} onChange={e=>setStart(e.target.value)} aria-label="Início do período"/><span>a</span><DateInput className="search" value={end} onChange={e=>setEnd(e.target.value)} aria-label="Fim do período"/></>}
  <button className="ghost" onClick={()=>{setMode('month');setMonth(currentMonth());setSelected(null);setEditing(null);}}>Hoje</button>
   </div>
   <div className="finance-manage-action"><button className="ghost" onClick={()=>{setManage(true);setError('');}}>Gerenciar categorias</button></div></div>
  {!valid?<p className="date-error" role="alert">O início do período deve ser anterior ou igual ao fim.</p>:<>
   <div className="finance-summary"><div><span>Entradas</span><strong className="finance-income">{money(summary.income)}</strong></div><div><span>Saídas</span><strong className="finance-expense">{money(summary.expense)}</strong></div><div><span>Saldo {mode==='month'?'do mês':'do período'}</span><strong className={summary.balance<0?'finance-expense':'finance-balance'}>{money(summary.balance)}</strong><small>Entradas − saídas</small></div></div>
   <div className="finance-card"><div className="finance-heading"><h2>Fluxo {mode==='month'?'do mês':'do período'}</h2><span className="muted small">Clique no nome para editar ou excluir lançamentos</span></div><div className="finance-zoom-controls"><label htmlFor="finance-sankey-zoom">Zoom<input id="finance-sankey-zoom" type="range" min="50" max="200" step="1" value={zoom} aria-label="Tamanho do gráfico financeiro" aria-valuetext={`${zoom}%`} disabled={!summary.total} onChange={e=>changeZoom(e.target.value)}/><output htmlFor="finance-sankey-zoom">{zoom}%</output></label><button type="button" className="ghost" disabled={zoom===100} onClick={()=>changeZoom(100)}>Redefinir</button></div><Sankey zoom={zoom} summary={summary} onSelect={id=>{setSelected(id);setEditing(null);setError('');}}/><p className="muted small">Saldo restante e saldo faltante são cálculos automáticos.</p></div>
   <CategoryDistribution summary={summary} flow="in"/>
   <CategoryDistribution summary={summary} flow="out"/>
  </>}
  <div className="finance-card"><h2>Adicionar valor</h2><div className="finance-form">
   <label>Tipo<select className="search" value={flow} onChange={e=>{setFlow(e.target.value);setCategory('');}}><option value="in">Entrada</option><option value="out">Saída</option></select></label>
   <label>Categoria<select className="search" value={category} onChange={e=>setCategory(e.target.value)}><option value="">Selecionar…</option>{filtered.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
   <label>Data<DateInput className="search" value={entryDate} onChange={e=>setEntryDate(e.target.value)} aria-label="Data do lançamento" onValidityChange={setEntryDateValid}/></label>
   <label>Valor<input className="search" inputMode="decimal" placeholder="R$ 0,00" value={amount} onChange={e=>{beginEntry();editMoney(e,setAmount);}} onBlur={()=>setAmount(completeReal(amount))} onKeyDown={e=>{if(e.key==='Enter')add();}}/></label>
   <button className="primary" onClick={add}>+ Adicionar</button>
  </div><label className="finance-note">Observação (opcional)<AutoTextarea className="search notes" rows={2} maxLength={10000} value={notes} onChange={e=>{beginEntry();setNotes(e.target.value);}} aria-label="Observação do lançamento" placeholder="Uma anotação para ajudar no gerenciamento…"/></label>{!filtered.length&&<p className="muted small">Crie uma categoria de {flow==='in'?'entrada':'saída'} em Gerenciar categorias.</p>}</div>
  {valid&&<section className="finance-card finance-history" aria-label="Histórico de lançamentos">
   <div className="finance-heading"><h2>Histórico de lançamentos</h2><span className="muted small">{formatDateInput(from)} a {formatDateInput(to)} · {history.length} lançamento(s)</span></div>
   <div className="finance-history-scroll">
    <table className="finance-history-table">
     <thead><tr>
      {HISTORY_COLUMNS.map(([key,label])=>{
       const direction=historySort.key===key?historySort.direction:undefined;
       return <th key={key} scope="col" aria-sort={direction}>
        <button type="button" className="finance-history-sort" onClick={()=>setHistorySort(previous=>({
         key,direction:previous.key===key&&previous.direction==='ascending'?'descending':'ascending',
        }))}>
         {label} <span aria-hidden="true">{direction==='ascending'?'↑':direction==='descending'?'↓':'↕'}</span>
        </button>
       </th>;
      })}
      <th scope="col">Ações</th>
     </tr></thead>
     <tbody>{financeHistoryTableRows(history,categories,historySort).map(({item,category,type,categoryName,createdBy,modifiedBy})=>{
      const flowClass=category?.flow==='in'?'finance-income':category?.flow==='out'?'finance-expense':undefined;
      return <tr key={item.id} data-transaction-id={item.id}>
       <td>{formatDateInput(item.date)}</td><td className={flowClass}>{type}</td>
       <td>{categoryName}{category?.archived&&<small className="muted">Categoria inativa</small>}{item.notes&&<small className="finance-row-note"><LinkText text={item.notes}/></small>}</td>
       <td className={flowClass}>{money(item.amount)}</td>
       <td>{financeAuditDate(item._createdAt)}</td><td>{item._modifiedAt?financeAuditDate(item._modifiedAt):''}</td>
       <td>{createdBy}</td><td>{modifiedBy}</td>
       <td><div className="finance-history-actions">
        <button type="button" className="ghost" onClick={()=>{setSelected(item.category);editEntry(item);}}>Editar</button>
        <button type="button" className="danger" onClick={()=>deleteEntry(item)}>Excluir</button>
       </div></td>
      </tr>;
     })}</tbody>
    </table>
   </div>
   {!history.length&&<p className="muted small">Nenhum lançamento neste período.</p>}
  </section>}
  {error&&!manage&&!selected&&<p className="date-error" role="alert">{error}</p>}
  <ModalLayer open={!!(manage)} onClose={()=>{setManage(false)}}>{manage&&<div className="overlay" onClick={()=>setManage(false)}><div className="panel" role="dialog" aria-modal="true" aria-label="Categorias financeiras" onClick={e=>e.stopPropagation()}><div className="panel-head"><h2 className="grow">Categorias</h2><button className="ghost" onClick={()=>setManage(false)}>Fechar</button></div><p className="muted">Retire categorias sem apagar o histórico. Recriar o mesmo nome e tipo reativa a categoria original.</p><button className="ghost" aria-pressed={showInactive} onClick={()=>setShowInactive(!showInactive)}>{showInactive?'Ocultar categorias inativas':'Mostrar categorias inativas'}</button><div className="finance-form"><label>Nome<input className="search" value={categoryName} maxLength={100} onChange={e=>setCategoryName(e.target.value)}/></label><label>Tipo<select className="search" value={categoryFlow} onChange={e=>setCategoryFlow(e.target.value)}><option value="in">Entrada</option><option value="out">Saída</option></select></label><button className="primary" onClick={saveCategory}>{categoryEdit?'Salvar categoria':'+ Criar categoria'}</button>{categoryEdit&&<button className="ghost" onClick={()=>{setCategoryEdit(null);setCategoryName('');}}>Cancelar edição</button>}</div>{error&&<p className="date-error" role="alert">{error}</p>}<div className="finance-category-columns">{[["in","Entradas"],["out","Saídas"]].map(([type,title])=><section key={type} aria-label={`Categorias de ${title.toLowerCase()}`}><h3>{title}</h3><ul className="finance-list">{orderedCategories.filter(item=>item.flow===type&&(showInactive||!item.archived)).map(item=><li key={item.id}><span className="grow">{item.name}{item.archived&&<small className="muted">Inativa · histórico preservado</small>}</span><button className="ghost" onClick={()=>{setCategoryEdit(item.id);setCategoryName(item.name);setCategoryFlow(item.flow);}}>Editar</button><button className="ghost" onClick={()=>item.archived?restoreCategory(item):hideCategory(item)}>{item.archived?'Reativar':'Retirar'}</button></li>)}</ul>{!orderedCategories.some(item=>item.flow===type&&(showInactive||!item.archived))&&<p className="muted small">Nenhuma categoria.</p>}</section>)}</div></div></div>}</ModalLayer>
  <ModalLayer open={!!(selectedCategory)} onClose={()=>{setSelected(null)}}>{selectedCategory&&<div className="overlay" onClick={()=>setSelected(null)}><div className="panel" role="dialog" aria-modal="true" aria-label={`Lançamentos de ${selectedCategory.name}`} onClick={e=>e.stopPropagation()}><div className="panel-head"><h2 className="grow">{selectedCategory.name}</h2><button className="ghost" onClick={()=>setSelected(null)}>Fechar</button></div><p className="muted">Lançamentos de {formatDateInput(from)} a {formatDateInput(to)} · {selectedCategory.flow==='in'?'Entrada':'Saída'}</p><ul className="finance-list">{rows.map(item=><li key={item.id}><span className="grow">{formatDateInput(item.date)} · {money(item.amount)}{item.notes&&<small className="finance-row-note"><LinkText text={item.notes}/></small>}</span><button className="ghost" onClick={()=>editEntry(item)}>Editar</button><button className="danger" onClick={()=>deleteEntry(item)}>Excluir</button></li>)}</ul>{!rows.length&&<p className="muted">Nenhum lançamento neste período.</p>}{editing&&<div className="finance-edit"><h3>Editar lançamento</h3><div className="finance-form"><label>Categoria<select className="search" value={editCategory} onChange={e=>setEditCategory(e.target.value)}>{orderedCategories.filter(item=>!item.archived||item.id===transactions.find(row=>row.id===editing)?.category).map(item=><option key={item.id} value={item.id}>{item.name} · {item.flow==='in'?'Entrada':'Saída'}{item.archived?' (inativa)':''}</option>)}</select></label><label>Data<DateInput className="search" value={editDate} onChange={e=>setEditDate(e.target.value)} aria-label="Editar data do lançamento" onValidityChange={setEditDateValid}/></label><label>Valor<input className="search" inputMode="decimal" value={editAmount} onChange={e=>editMoney(e,setEditAmount)} onBlur={()=>setEditAmount(completeReal(editAmount))}/></label><button className="primary" onClick={saveEntry}>Salvar</button><button className="ghost" onClick={()=>setEditing(null)}>Cancelar</button></div><label className="finance-note">Observação (opcional)<AutoTextarea className="search notes" rows={2} maxLength={10000} value={editNotes} onChange={e=>setEditNotes(e.target.value)} aria-label="Editar observação do lançamento"/></label></div>}{error&&<p className="date-error" role="alert">{error}</p>}</div></div>}</ModalLayer>
 </section>;
}
