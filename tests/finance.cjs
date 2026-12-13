const fs=require('fs'),path=require('path'),assert=require('node:assert/strict'),swc=require('next/dist/build/swc'),React=require('react'),{renderToStaticMarkup}=require('react-dom/server');
const folder=path.resolve('.finance-test');
for(const dir of ['lib','components']){fs.mkdirSync(path.join(folder,dir),{recursive:true});for(const name of fs.readdirSync(dir)){if(!name.endsWith('.js'))continue;fs.writeFileSync(path.join(folder,dir,name),swc.transformSync(fs.readFileSync(path.join(dir,name),'utf8'),{filename:name,jsc:{parser:{syntax:'ecmascript',jsx:true},transform:{react:{runtime:'automatic'}},target:'es2022'},module:{type:'commonjs'}}).code);}}
try{
 const {parseMonth,maskMonth,parseMoney,consolidate,sankeyLayout,categoryDistribution,currentMonth,maskReal,completeReal,startOfMonth,endOfMonth,normalizeTransaction,sortedCategories}=require(path.join(folder,'lib/finance'));
 assert.deepEqual(parseMonth('3',2026),{value:'2026-03'});assert.deepEqual(parseMonth('11/2025'),{value:'2025-11'});assert.ok(parseMonth('13').error);assert.ok(parseMonth('02/26').error);assert.equal(maskMonth('122026'),'12/2026');
 assert.equal(maskReal('1250'),'R$ 1.250');assert.equal(completeReal('1250'),'R$ 1.250,00');assert.equal(completeReal('1250,5'),'R$ 1.250,50');assert.equal(maskReal('R$ 1.250,56'),'R$ 1.250,56');assert.equal(completeReal(''),'');
 assert.equal(parseMoney('1.234,56'),123456);assert.equal(parseMoney('12,3'),1230);assert.equal(parseMoney('0,01'),1);assert.equal(parseMoney('-5'),null);assert.equal(parseMoney('0'),null);assert.equal(parseMoney('1,234'),null);
 assert.equal(startOfMonth('2026-10'),'2026-10-01');assert.equal(endOfMonth('2024-02'),'2024-02-29');assert.equal(endOfMonth('2026-02'),'2026-02-28');assert.equal(normalizeTransaction({id:'old',month:'2026-10'}).date,'2026-10-01');
 const {hasChanges}=require(path.join(folder,'lib/notionDiff'));
 assert.ok(hasChanges({projects:[],transactions:[{id:'old',month:'2026-10'}]},{projects:[],transactions:[{id:'old',month:'2026-11'}]}),'Mudança de mês em rascunho antigo precisa ser preservada');
 const unsorted=[{id:'z',name:'Zebra'},{id:'a',name:'Água'},{id:'c',name:'contas'}];assert.deepEqual(sortedCategories(unsorted).map(item=>item.name),['Água','contas','Zebra']);assert.equal(unsorted[0].name,'Zebra');
 const categories=[{id:'a',name:'Salário',flow:'in'},{id:'b',name:'Contas',flow:'out'}],month=currentMonth();
 const tx=[{id:'1',category:'a',amount:100000,month},{id:'2',category:'b',amount:60000,month},{id:'3',category:'a',amount:12345,month:'2025-01'}];
 const positive=consolidate(categories,tx,month,month);assert.equal(positive.balance,40000);assert.equal(positive.right.find(n=>n.system).value,40000);assert.equal(positive.left.some(n=>n.system),false);
 const negative=consolidate(categories,[{category:'b',amount:60000,month}],month,month);assert.equal(negative.balance,-60000);assert.equal(negative.left[0].flow,'deficit');assert.equal(negative.right.some(n=>n.system),false);assert.equal(negative.left.reduce((s,n)=>s+n.value,0),negative.right.reduce((s,n)=>s+n.value,0));
 const zero=consolidate(categories,[{category:'a',amount:1,month},{category:'b',amount:1,month}],month,month);assert.equal(zero.balance,0);assert.equal([...zero.left,...zero.right].some(n=>n.system),false);
 const year=consolidate(categories,tx,'2025-01','2025-12');assert.equal(year.income,12345);assert.equal(year.expense,0);assert.equal(consolidate(categories,tx,'2025-01',month).income,112345);
 const byDay=[{category:'a',date:'2026-10-01',amount:100},{category:'a',date:'2026-10-10',amount:200},{category:'b',date:'2026-10-20',amount:50},{category:'a',date:'2026-10-31',amount:300}];
 const specific=consolidate(categories,byDay,'2026-10-10','2026-10-20');assert.equal(specific.income,200);assert.equal(specific.expense,50);assert.equal(consolidate(categories,byDay,'2026-10-01','2026-10-31').income,600);assert.equal(consolidate(categories,byDay,'2026-01-01','2026-12-31').expense,50);
 const {parseDateInput}=require(path.join(folder,'lib/dateInput'));assert.equal(parseDateInput('14/10',2026).value,'2026-10-14');
 const layout=sankeyLayout(positive);assert.ok(Math.abs(layout.left.reduce((s,n)=>s+n.h,0)-layout.right.reduce((s,n)=>s+n.h,0))<0.001);
 const flowCategories=[
  {id:'a-in',name:'Aluguel',flow:'in'},{id:'z-in',name:'Vendas',flow:'in'},
  {id:'a-out',name:'Água',flow:'out'},{id:'z-out',name:'Transporte',flow:'out'},
 ];
 const flowTransactions=[
  {id:'f1',category:'a-in',amount:100,month},{id:'f2',category:'z-in',amount:900,month},
  {id:'f3',category:'a-out',amount:100,month},{id:'f4',category:'z-out',amount:200,month},
  {id:'f5',category:'a-in',amount:9000,month:'2020-01'},
 ];
 const flowSummary=consolidate(flowCategories,flowTransactions,month,month);
 const ranked=sankeyLayout(flowSummary);
 assert.deepEqual(ranked.left.map(node=>node.id),['z-in','a-in']);
 assert.deepEqual(ranked.right.map(node=>node.id),['z-out','a-out','system-balance']);
 assert.ok(ranked.left[0].y<ranked.left[1].y&&ranked.right[0].y<ranked.right[1].y);
 assert.deepEqual(flowSummary.left.map(node=>node.id),['a-in','z-in']);
 const updated=flowTransactions.map(row=>row.category==='z-in'?{...row,amount:100}:row);
 updated.push({id:'f6',category:'a-out',amount:700,month});
 const updatedSummary=consolidate(flowCategories,updated,month,month);
 const reranked=sankeyLayout(updatedSummary);
 assert.deepEqual(reranked.left.map(node=>node.id),['a-in','z-in','system-deficit']);
 assert.deepEqual(reranked.right.map(node=>node.id),['a-out','z-out']);
 const shares=categoryDistribution(flowSummary.right,flowSummary.expense);
 assert.deepEqual(shares.map(row=>row.id),['z-out','a-out']);
 assert.equal(shares[0].share,shares[0].cumulativeShare);
 assert.equal(shares[0].share,2/3);
 assert.equal(shares[0].cumulativeValue,shares[0].value);
 assert.equal(shares.at(-1).cumulativeValue,flowSummary.expense);
 assert.equal(shares.at(-1).cumulativeShare,1);
 assert.deepEqual(categoryDistribution(updatedSummary.right,updatedSummary.expense).map(row=>row.id),['a-out','z-out']);
 assert.deepEqual(categoryDistribution(negative.left,negative.income),[]);
 const incomeShares=categoryDistribution(flowSummary.left,flowSummary.income);
 assert.deepEqual(incomeShares.map(row=>[row.id,row.share,row.cumulativeShare,row.cumulativeValue]),[
  ['z-in',.9,.9,900],['a-in',.1,1,1000],
 ]);
 assert.deepEqual(categoryDistribution(updatedSummary.left,updatedSummary.income).map(row=>row.id),['a-in','z-in']);
 const FinanceView=require(path.join(folder,'components/FinanceView')).default;
 const distributionHtml=renderToStaticMarkup(React.createElement(FinanceView,{categories:flowCategories,transactions:flowTransactions,configured:true,setFinance(){}}));
 assert.match(distributionHtml,/points="50,33\.\d+ 150,0"/);
 assert.match(distributionHtml,/finance-distribution-share">66,67%/);
 assert.match(distributionHtml,/finance-distribution-point-label"><span>R\$\s3,00<\/span><strong>100%<\/strong>/);
 assert.match(distributionHtml,/<\/svg>[\s\S]*?<\/p><\/div><section class="finance-card"><h2>Entradas por categoria<\/h2>[\s\S]*?<\/section><section class="finance-card"><h2>Despesas por categoria<\/h2>/);
 assert.match(distributionHtml,/finance-distribution-point-label"><span>R\$\s10,00<\/span><strong>100%<\/strong>/);
 const html=renderToStaticMarkup(React.createElement(FinanceView,{categories,transactions:tx,configured:true,setFinance(){}}));assert.match(html,/Saldo restante/);assert.match(html,/Gerenciar categorias/);assert.match(html,/R\$ 400,00/);assert.match(html,/role="button"/);assert.match(html,/Adicionar valor/);assert.match(html,/Tamanho do gráfico financeiro/);assert.match(html,/width:100%;min-width:700px;height:auto/);
 const deficitHtml=renderToStaticMarkup(React.createElement(FinanceView,{categories,transactions:[{id:'deficit',category:'b',amount:60000,month}],configured:true,setFinance(){}}));assert.match(deficitHtml,/Saldo faltante/);assert.match(deficitHtml,/#f26d64/);assert.match(deficitHtml,/-R\$ 600,00/);assert.doesNotMatch(deficitHtml,/Entradas \+ saldo faltante/);
 const partialDeficit=renderToStaticMarkup(React.createElement(FinanceView,{categories,transactions:[{id:'partial-in',category:'a',amount:100000,month},{id:'partial-out',category:'b',amount:160000,month}],configured:true,setFinance(){}}));assert.match(partialDeficit,/<text x="550" y="44"[^>]*>R\$ 1.000,00<\/text>/);assert.match(partialDeficit,/Saldo faltante: -R\$ 600,00/);
 const {financeHistory,financeHistoryTableRows,financeAuditDate}=require(path.join(folder,'lib/finance'));
 const orderedInput=[{id:'old',date:month+'-10',category:'a',amount:100,_createdAt:300},{id:'first',date:month+'-20',category:'a',amount:200,_createdAt:100},{id:'last',date:month+'-20',category:'b',amount:300,_createdAt:200,_createdBy:'Conta A',_modifiedBy:'Conta B',_modifiedAt:'2026-10-20T12:00:00Z'},{id:'outside',date:'2020-01-01',category:'a',amount:1}];
 assert.deepEqual(financeHistory(orderedInput,month+'-01',endOfMonth(month)).map(row=>row.id),['last','first','old']);assert.equal(orderedInput[0].id,'old');assert.equal(financeAuditDate(null),'Não informado');assert.equal(financeAuditDate('invalid'),'Não informado');assert.ok(financeAuditDate('2026-10-20T12:00:00Z').includes('09:00:00'));
 const history=financeHistory(orderedInput,month+'-01',endOfMonth(month));
 const sortedHistory=(key,direction)=>financeHistoryTableRows(history,categories,{key,direction}).map(({item})=>item.id);
 assert.deepEqual(sortedHistory('createdAt','ascending'),['first','last','old']);
 assert.deepEqual(sortedHistory('createdAt','descending'),['old','last','first']);
 assert.deepEqual(sortedHistory('modifiedAt','descending'),['last','first','old']);
 assert.deepEqual(sortedHistory('categoryName','ascending'),['last','first','old']);
 const auditHtml=renderToStaticMarkup(React.createElement(FinanceView,{categories,transactions:orderedInput,configured:true,setFinance(){}}));const auditTable=auditHtml.slice(auditHtml.indexOf('finance-history-table'));for(const heading of ['Data do lançamento','Tipo','Categoria','Valor','Inserido em','Modificado em','Inserido por','Modificado por','Ações'])assert.ok(auditTable.includes(heading));assert.ok(auditTable.indexOf('data-transaction-id="last"')<auditTable.indexOf('data-transaction-id="first"'));assert.ok(auditTable.includes('Conta A'));assert.ok(auditTable.includes('Conta B'));assert.ok(auditTable.includes('Saída'));assert.ok(!auditTable.includes('data-transaction-id="outside"'));const originalRow=auditTable.match(/<tr[^>]*data-transaction-id="first"[\s\S]*?<\/tr>/)[0],cells=[...originalRow.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map(match=>match[1]);assert.equal(cells[5],'','No modification date on original insert');assert.equal(cells[7],'','No modification author on original insert');
 assert.equal(hasChanges({projects:[],transactions:[orderedInput[0]]},{projects:[],transactions:[{...orderedInput[0],_createdAt:999,_createdBy:'Other',_modifiedAt:'later'}]}),false,'Audit metadata is outside the writable diff');
 const setup=renderToStaticMarkup(React.createElement(FinanceView,{configured:false,setFinance(){}}));assert.match(setup,/NOTION_FINANCE_CATEGORIES_DATABASE_ID/);

 const oldRAF=global.requestAnimationFrame;global.requestAnimationFrame=()=>{};
 const originalRef=React.useRef,originalEffect=React.useEffect;React.useRef=value=>({current:value});React.useEffect=()=>{};const originalState=React.useState,slots=[];let cursor=0,model={categories:[],transactions:[]};
 React.useState=initial=>{const i=cursor++;if(!(i in slots))slots[i]=typeof initial==='function'?initial():initial;return [slots[i],update=>{slots[i]=typeof update==='function'?update(slots[i]):update;}];};
 function walk(node,predicate){if(!node||typeof node!=='object')return null;if(predicate(node))return node;for(const child of React.Children.toArray(node.props?.children)){const result=walk(child,predicate);if(result)return result;}return null;}
 const button=(tree,text)=>walk(tree,node=>node.type==='button'&&node.props.children===text);
 const label=(tree,text)=>walk(tree,node=>node.type==='label'&&React.Children.toArray(node.props.children)[0]===text);
 const control=(node,type)=>walk(node,item=>item.type===type);
 try{
  const render=()=>{cursor=0;return FinanceView({...model,configured:true,setFinance:update=>{model=typeof update==='function'?update(model):update;}});};
  model={categories,transactions:orderedInput};
  const sortHeader=(tree,title)=>walk(tree,node=>node.type==='th'&&walk(node,child=>
   child.type==='button'&&React.Children.toArray(child.props.children)[0].trim()===title));
  const rowOrder=tree=>React.Children.toArray(walk(tree,node=>node.type==='tbody').props.children).map(row=>row.props['data-transaction-id']);
  assert.equal(sortHeader(render(),'Data do lançamento').props['aria-sort'],'descending');
  assert.deepEqual(rowOrder(render()),['last','first','old']);
  walk(sortHeader(render(),'Valor'),node=>node.type==='button').props.onClick();
  assert.equal(sortHeader(render(),'Valor').props['aria-sort'],'ascending');
  assert.deepEqual(rowOrder(render()),['old','first','last']);
  walk(sortHeader(render(),'Valor'),node=>node.type==='button').props.onClick();
  assert.equal(sortHeader(render(),'Valor').props['aria-sort'],'descending');
  assert.deepEqual(rowOrder(render()),['last','first','old']);
  slots.length=0;
  assert.equal(sortHeader(render(),'Data do lançamento').props['aria-sort'],'descending');
  assert.equal(sortHeader(render(),'Valor').props['aria-sort'],undefined);
  model={categories:[],transactions:[]};
  let tree=render();const beforeZoom=JSON.stringify(model);let zoomControl=walk(tree,node=>node.props['aria-label']==='Tamanho do gráfico financeiro');assert.equal(zoomControl.props.min,'50');assert.equal(zoomControl.props.max,'200');assert.equal(zoomControl.props.step,'1');zoomControl.props.onChange({target:{value:'73'}});tree=render();assert.equal(walk(tree,node=>node.type?.name==='Sankey').props.zoom,73);assert.equal(JSON.stringify(model),beforeZoom,'Zoom never modifies financial data');button(tree,'Redefinir').props.onClick();tree=render();assert.equal(walk(tree,node=>node.type?.name==='Sankey').props.zoom,100);
  button(tree,'Gerenciar categorias').props.onClick();tree=render();control(label(tree,'Nome'),'input').props.onChange({target:{value:'Salário'}});tree=render();button(tree,'+ Criar categoria').props.onClick();assert.equal(model.categories.length,1);assert.equal(model.categories[0].flow,'in');
  tree=render();assert.ok(walk(tree,node=>node.props?.['aria-label']==='Categorias de entradas'));assert.ok(walk(tree,node=>node.props?.['aria-label']==='Categorias de saídas'));button(tree,'Fechar').props.onClick();tree=render();control(label(tree,'Categoria'),'select').props.onChange({target:{value:model.categories[0].id}});control(label(tree,'Valor'),'input').props.onChange({target:{value:'1.500,00',selectionStart:8}});walk(label(tree,'Data'),node=>node.type?.name==='DateInput').props.onChange({target:{value:month+'-15'}});walk(tree,node=>node.props?.['aria-label']==='Observação do lançamento').props.onChange({target:{value:'Compra planejada\nGuardar comprovante'}});tree=render();button(tree,'+ Adicionar').props.onClick();assert.equal(model.transactions.length,1);assert.equal(model.transactions[0].amount,150000);assert.equal(model.transactions[0].date,month+'-15');assert.equal(model.transactions[0].notes,'Compra planejada\nGuardar comprovante');
  tree=render();for(const [level,minWidth] of [[50,'350px'],[200,'1400px']]){walk(tree,node=>node.props['aria-label']==='Tamanho do gráfico financeiro').props.onChange({target:{value:String(level)}});tree=render();const chart=walk(tree,node=>node.type?.name==='Sankey'),svg=walk(chart.type(chart.props),node=>node.type==='svg');assert.equal(svg.props.style.width,level+'%');assert.equal(svg.props.style.minWidth,minWidth);assert.equal(svg.props.style.height,'auto','Intrinsic height lets the table follow zoom without reserved space');assert.equal(svg.props.style.transform,undefined);}button(tree,'Redefinir').props.onClick();
  tree=render();const historyRow=walk(tree,node=>node.type==='tr'&&node.props['data-transaction-id']===model.transactions[0].id);assert.ok(historyRow);button(historyRow,'Editar').props.onClick();tree=render();assert.ok(walk(tree,node=>node.props['aria-label']==='Editar data do lançamento'));button(tree,'Cancelar').props.onClick();tree=render();button(tree,'Fechar').props.onClick();
  tree=render();walk(tree,node=>node.type?.name==='Sankey').props.onSelect(model.categories[0].id);tree=render();button(tree,'Editar').props.onClick();tree=render();walk(tree,node=>node.type==='input'&&node.props.value==='R$ 1.500,00').props.onChange({target:{value:'2000,00',selectionStart:7}});tree=render();walk(tree,node=>node.type?.name==='DateInput'&&node.props['aria-label']==='Editar data do lançamento').props.onChange({target:{value:month+'-27'}});tree=render();walk(tree,node=>node.props?.['aria-label']==='Editar observação do lançamento').props.onChange({target:{value:'Observação editada'}});tree=render();button(tree,'Salvar').props.onClick();assert.equal(model.transactions[0].amount,200000);assert.equal(model.transactions[0].date,month+'-27');assert.equal(model.transactions[0].notes,'Observação editada');
  tree=render();button(tree,'Fechar').props.onClick();tree=render();button(tree,'Ano').props.onClick();tree=render();button(tree,'Hoje').props.onClick();tree=render();assert.ok(walk(tree,node=>node.type?.name==='MonthInput'&&node.props.value===month),'Hoje volta ao mês atual');walk(tree,node=>node.type?.name==='Sankey').props.onSelect(model.categories[0].id);tree=render();
  global.window={confirm:()=>false};tree=render();button(tree,'Excluir').props.onClick();assert.equal(model.transactions.length,1,'Cancelar exclusão mantém o registro');global.window.confirm=()=>true;button(tree,'Excluir').props.onClick();assert.equal(model.transactions.length,0);

  // Retiring and recreating a category preserves its identity and the historical rows.
  model.transactions=[{id:'history',name:'Salário',category:model.categories[0].id,date:month+'-10',amount:10000,notes:''}];const oldId=model.categories[0].id;
  tree=render();button(tree,'Fechar').props.onClick();tree=render();button(tree,'Gerenciar categorias').props.onClick();tree=render();button(tree,'Retirar').props.onClick();assert.equal(model.categories[0].archived,true);assert.equal(model.transactions.length,1);
  tree=render();control(label(tree,'Nome'),'input').props.onChange({target:{value:' salário '}});tree=render();button(tree,'+ Criar categoria').props.onClick();assert.equal(model.categories.length,1);assert.equal(model.categories[0].id,oldId);assert.equal(model.categories[0].archived,false);assert.equal(model.transactions.length,1);
  tree=render();button(tree,'Fechar').props.onClick();tree=render();control(label(tree,'Categoria'),'select').props.onChange({target:{value:oldId}});control(label(tree,'Valor'),'input').props.onChange({target:{value:'50,00',selectionStart:5}});walk(label(tree,'Data'),node=>node.type?.name==='DateInput').props.onChange({target:{value:'2020-01-15'}});let warning='';global.window.confirm=message=>{warning=message;return false;};tree=render();button(tree,'+ Adicionar').props.onClick();assert.equal(model.transactions.length,1);assert.ok(warning.includes('01/2020'));global.window.confirm=()=>true;button(tree,'+ Adicionar').props.onClick();assert.equal(model.transactions.length,2);
  tree=render();walk(tree,node=>node.type?.name==='Sankey').props.onSelect(oldId);tree=render();button(tree,'Editar').props.onClick();tree=render();walk(tree,node=>node.type?.name==='DateInput'&&node.props['aria-label']==='Editar data do lançamento').props.onChange({target:{value:'2020-02-01'}});tree=render();global.window.confirm=message=>{warning=message;return false;};button(tree,'Salvar').props.onClick();assert.equal(model.transactions[0].date,month+'-10');assert.ok(warning.includes('02/2020'));global.window.confirm=()=>true;button(tree,'Salvar').props.onClick();assert.equal(model.transactions[0].date,'2020-02-01');
  tree=render();walk(tree,node=>node.type?.name==='MonthInput').props.onChange('2020-02');tree=render();global.window.confirm=message=>{warning=message;return false;};button(tree,'Excluir').props.onClick();assert.equal(model.transactions.length,2);assert.ok(warning.includes('fora do mês atual'));assert.ok(warning.includes('02/2020'));
  button(tree,'Fechar').props.onClick();
  model.categories=[{id:'old-plan',name:'Plano de Saude',flow:'out',archived:true},{id:'source',name:'Consultas',flow:'out'},{id:'income',name:'Plano de saúde',flow:'in'}];
  model.transactions=[
   {id:'a',category:'old-plan',date:'2025-01-08',amount:12500,notes:'Preservar'},
   {id:'b',category:'source',date:'2026-10-09',amount:22000,notes:''},
  ];
  const planBefore=structuredClone(model);
  button(render(),'Gerenciar categorias').props.onClick();
  tree=render();const sources=walk(tree,node=>node.props?.['aria-label']==='Categorias de saídas');
  const sourceRow=walk(sources,node=>node.type==='li'&&!!walk(node,child=>child.type==='span'&&React.Children.toArray(child.props.children).includes('Consultas')));
  button(sourceRow,'Editar').props.onClick();
  control(label(render(),'Nome'),'input').props.onChange({target:{value:'PLANO de saúde!'}});
  button(render(),'Salvar categoria').props.onClick();
  assert.deepEqual(model,planBefore);assert.match(warning,/Mesclar.*todos os meses.*reativada/);
  global.window.confirm=()=>true;
  button(render(),'Salvar categoria').props.onClick();
  assert.deepEqual(model.categories,[{id:'old-plan',name:'PLANO de saúde!',flow:'out',archived:false,_mergedFrom:['source']},planBefore.categories[2]]);
  assert.deepEqual(model.transactions,[planBefore.transactions[0],{...planBefore.transactions[1],category:'old-plan'}]);
 }finally{React.useState=originalState;React.useRef=originalRef;React.useEffect=originalEffect;global.requestAnimationFrame=oldRAF;delete global.window;}
 console.log('PASSOU: mês com ano automático, valores em centavos, consolidação anual e por período, sobra e déficit automáticos, proporções do Sankey, blocos interativos e tela de configuração.');
}finally{fs.rmSync(folder,{recursive:true,force:true});}
