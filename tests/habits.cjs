const assert=require('node:assert/strict'),path=require('path'),fs=require('fs'),swc=require('next/dist/build/swc'),React=require('react'),{renderToStaticMarkup}=require('react-dom/server');
const folder=path.resolve('.habits-test');
for(const dir of ['lib','components']){fs.mkdirSync(path.join(folder,dir),{recursive:true});for(const name of fs.readdirSync(dir)){if(!name.endsWith('.js'))continue;fs.writeFileSync(path.join(folder,dir,name),swc.transformSync(fs.readFileSync(path.join(dir,name),'utf8'),{filename:name,jsc:{parser:{syntax:'ecmascript',jsx:true},transform:{react:{runtime:'automatic'}},target:'es2022'},module:{type:'commonjs'}}).code);}}
(async function main(){try{
 const h=require(path.join(folder,'lib/habits')),today=h.habitToday(),habit={id:'h1',name:'Ler',context:'personal',color:'blue',icon:'book',start:'2026-01-01'};
 assert.equal(h.validHabit(habit),'');assert.ok(h.validHabit({...habit,icon:'unknown'}));assert.ok(h.validHabit({...habit,color:'unknown'}));assert.equal(h.HABIT_COLORS.length,8);assert.ok(h.HABIT_ICONS.length>200);assert.ok(h.HABIT_ICONS.some(([id])=>id==='book'));
 const logs=h.toggleHabit([],habit,today);assert.equal(logs.length,1);assert.equal(h.toggleHabit(logs,habit,today).length,0);assert.throws(()=>h.toggleHabit([],habit,'2999-01-01'),/dias/);assert.throws(()=>h.toggleHabit([],habit,'2025-12-31'),/dias/);
 const oldLogs=[{id:'old',habit:habit.id,date:'2026-01-01'}];const history=h.toggleHabit(oldLogs,habit,today);assert.equal(history.length,2);assert.equal(history[0].date,'2026-01-01');
 assert.equal(h.duplicateHabit([habit],'  LER  ').id,habit.id);assert.equal(h.duplicateHabit([habit],'Ler',habit.id),undefined);assert.equal(h.duplicateHabit([{...habit,archived:true}],'ler').archived,true);assert.throws(()=>h.toggleHabit(logs,{...habit,archived:true},today),/Recupere/);assert.equal(h.habitPeriod({...habit,archived:false},oldLogs,'2026-01-01','2026-01-05','2026-01-05').total,5);
 const summary=h.habitPeriod(habit,[{habit:'h1',date:'2026-01-01'},{habit:'h1',date:'2026-01-02'},{habit:'h1',date:'2026-01-02'}],'2026-01-01','2026-01-31','2026-01-05');assert.deepEqual(summary,{done:2,total:5,percent:40});assert.deepEqual(h.habitPeriod({...habit,start:'2026-01-04'},[],'2026-01-01','2026-01-31','2026-01-05'),{done:0,total:2,percent:0});assert.equal(h.habitPeriod(habit,logs,'2999-01-01','2999-12-31',today).total,0);assert.equal(h.habitMonthDays(2024,2).length,29);assert.equal(h.habitMonthDays(2026,2).length,28);
 const View=require(path.join(folder,'components/HabitsView')).default,html=renderToStaticMarkup(React.createElement(View,{habits:[habit],logs,context:'personal',configured:true}));assert.ok(html.includes('Concluído hoje'));assert.ok(html.includes('habit-card complete'));assert.ok(html.includes('Seu progresso'));assert.ok(html.includes('Ano'));const tomorrow='2999-01-01';assert.equal(logs.filter(p=>p.date===tomorrow).length,0,'Marcações não se repetem automaticamente no dia seguinte');const setup=renderToStaticMarkup(React.createElement(View,{configured:false}));assert.ok(setup.includes('NOTION_HABITS_DATABASE_ID'));
 const hidden=renderToStaticMarkup(React.createElement(View,{habits:[{...habit,archived:true}],logs,configured:true}));assert.ok(hidden.includes('Mostrar hábitos encerrados'));assert.ok(!hidden.includes('habit-card complete'));assert.ok(!hidden.includes('habit-matrix-name'));
 const savedHooks={useState:React.useState,useEffect:React.useEffect,useRef:React.useRef},RealDate=global.Date,realInterval=global.setInterval,realClear=global.clearInterval;let clock='2026-10-05T15:00:00Z',callback,slot=0,refSlot=0;const slots=[],refs=[];
 React.useRef=initial=>refs[refSlot++]??(refs[refSlot-1]={current:initial});
 global.Date=class extends RealDate{constructor(...args){super(...(args.length?args:[clock]));}static now(){return new RealDate(clock).getTime();}};
 React.useState=initial=>{const index=slot++;if(!slots[index])slots[index]={value:typeof initial==='function'?initial():initial};return [slots[index].value,next=>{slots[index].value=typeof next==='function'?next(slots[index].value):next;}];};React.useEffect=effect=>{effect();};global.setInterval=fn=>{callback=fn;return 1;};global.clearInterval=()=>{};global.window={addEventListener(){},removeEventListener(){}};global.document={addEventListener(){},removeEventListener(){}};
 try{
  slot=0;View({habits:[],logs:[],setHabits(){},context:'personal',configured:true});assert.equal(slots[0].value,'2026-10-05');
  clock='2026-10-06T15:00:00Z';callback();assert.equal(slots[0].value,'2026-10-06','Cards follow the new day');assert.equal(slots[1].value,'2026-10','Monthly summary remains selected');
  let state={habits:[habit],habitLogs:[]},confirmations=0,approve=true;window.confirm=()=>{confirmations++;return approve;};
  const update=fn=>{state=fn(state);};
  let userId,effectSlot;
  function tree(){slot=0;refSlot=0;effectSlot=0;return View({habits:state.habits,logs:state.habitLogs,setHabits:update,configured:true,userId});}
  function elements(node,tag,result=[]){if(!node)return result;if(Array.isArray(node)){node.forEach(n=>elements(n,tag,result));return result;}if(typeof node==='object'&&node.props){if(node.type===tag)result.push(node);elements(node.props.children,tag,result);}return result;}
  const buttons=node=>elements(node,'button');
  let nodes=buttons(tree()),card=nodes.find(n=>n.props.className==='habit-check-card');card.props.onClick();assert.equal(state.habitLogs.length,1);assert.equal(state.habitLogs[0].date,'2026-10-06');assert.equal(confirmations,0);
  card.props.onClick();assert.equal(state.habitLogs.length,1,'Repeated card click never unchecks today');
  nodes=buttons(tree());const day6=nodes.find(n=>n.props['aria-label']?.includes('06/10/2026'));day6.props.onClick();assert.equal(state.habitLogs.length,0);assert.equal(confirmations,0,'Today can be corrected in monthly summary without confirmation');
  nodes=buttons(tree());const day5=nodes.find(n=>n.props['aria-label']?.includes('05/10/2026'));approve=false;day5.props.onClick();assert.equal(state.habitLogs.length,0);assert.equal(confirmations,1,'Past marking requires confirmation');
  approve=true;day5.props.onClick();assert.equal(state.habitLogs.length,1);nodes=buttons(tree());approve=false;nodes.find(n=>n.props['aria-label']?.includes('05/10/2026')).props.onClick();assert.equal(state.habitLogs.length,1,'Cancelling past uncheck preserves completion');
  approve=true;nodes.find(n=>n.props['aria-label']?.includes('05/10/2026')).props.onClick();assert.equal(state.habitLogs.length,0);
  assert.ok(!nodes.some(n=>n.props['aria-label']==='Dia anterior'),'No daily navigation');
  slots[1].value='2026-09';clock='2026-10-07T15:00:00Z';callback();assert.equal(slots[0].value,'2026-10-07');assert.equal(slots[1].value,'2026-09','Browsing past months does not change today cards');
  const savedFetch=global.fetch,orders=new Map(),effects=[];
  React.useEffect=(effect,deps)=>{
   const index=effectSlot++,previous=effects[index];
   if(previous&&deps.every((value,i)=>value===previous.deps[i]))return;
   previous?.cleanup?.();
   effects[index]={deps,cleanup:effect()};
  };
  const settle=()=>new Promise(resolve=>setImmediate(resolve));
  global.fetch=async (url,options)=>{
   assert.equal(url,'/api/notion/preferences/habit-order');
   if(options.method==='PUT')orders.set(userId,JSON.parse(options.body).value);
   return Response.json({value:orders.get(userId)??null});
  };
  try{
  userId='google:user-a';
  state={habits:[habit,{...habit,id:'h2',_orderId:'stable-2',name:'Caminhar'}],habitLogs:logs};
  const snapshot=structuredClone(state);
  const cardOrder=node=>elements(node,'div').flatMap(n=>n.props['data-habit-card']?[n.props['data-habit-card']]:[]);
  const summaryOrder=node=>elements(node,'tr').map(n=>n.key).filter(Boolean);
  tree();await settle();
  const handle=buttons(tree()).find(n=>n.props['aria-label']==='Reordenar Caminhar').props;
  document.elementFromPoint=()=>({closest:()=>({getAttribute:()=>habit.id})});
  const pointer={button:0,pointerId:1,clientX:100,clientY:200,currentTarget:{setPointerCapture(){}},preventDefault(){}};
  handle.onPointerDown(pointer);handle.onPointerMove({...pointer,clientX:150});handle.onPointerUp({...pointer,clientX:150});
  assert.deepEqual(cardOrder(tree()),['h2','h1']);
  await settle();
  assert.deepEqual(orders.get(userId),['stable-2','h1']);
  assert.deepEqual(summaryOrder(tree()),['h2','h1']);
  buttons(tree()).find(n=>n.props.children==='Ano').props.onClick();
  assert.deepEqual(summaryOrder(tree()),['h2','h1']);
  assert.deepEqual(state,snapshot,'Reordenar preserva os hábitos e as marcações');
  userId='google:user-b';tree();await settle();
  assert.deepEqual(cardOrder(tree()),['h1','h2']);
  userId='google:user-a';tree();await settle();
  assert.deepEqual(cardOrder(tree()),['h2','h1']);
  }finally{global.fetch=savedFetch;}
 }finally{Object.assign(React,savedHooks);global.Date=RealDate;global.setInterval=realInterval;global.clearInterval=realClear;delete global.window;delete global.document;}
 console.log('PASSOU: cores e ícones, marcação/desmarcação por dia, histórico preservado, início e dias futuros, calendário bissexto, progresso e cards concluídos.');
}finally{fs.rmSync(folder,{recursive:true,force:true});}})().catch(error=>{console.error(error);process.exitCode=1;});
