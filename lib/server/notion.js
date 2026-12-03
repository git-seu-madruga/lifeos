import {MEDIA_STATUS} from '../entertainment';
import {taskInsertionTime} from '../tasks';
import {databaseRouting} from './routing';
import {PRIVATE_KINDS,SHARED_KINDS,canRead,ensureAccess} from './access';
import {decodeShoppingItems} from '../shopping';
import { AppError,legacyEmail,allowedEmails } from './auth';
const API = 'https://api.notion.com/v1';
const VERSION = '2025-09-03';
export const DB = {
  reference:['NOTION_REFERENCE_DATABASE_ID',''],
  someday:['NOTION_SOMEDAY_DATABASE_ID',''],
  nutrition:['NOTION_NUTRITION_DATABASE_ID',''],
  vehicles:['NOTION_VEHICLES_DATABASE_ID',''],
  wellness:['NOTION_WELLNESS_DATABASE_ID',''],cycle:['NOTION_CYCLE_DATABASE_ID',''],
  recados:['NOTION_RECADOS_DATABASE_ID',''],
  mediaSections:['NOTION_MEDIA_SECTIONS_DATABASE_ID',''],media:['NOTION_MEDIA_DATABASE_ID',''],
  habits:['NOTION_HABITS_DATABASE_ID',''],
  habitLogs:['NOTION_HABIT_LOGS_DATABASE_ID',''],
  shopping:['NOTION_SHOPPING_DATABASE_ID',''],
  contacts:['NOTION_CONTACTS_DATABASE_ID',''],
  projects: ['NOTION_PROJECTS_DATABASE_ID', ''],
  milestones: ['NOTION_MILESTONES_DATABASE_ID', ''],
  categories: ['NOTION_FINANCE_CATEGORIES_DATABASE_ID',''],
  transactions: ['NOTION_FINANCE_TRANSACTIONS_DATABASE_ID',''],
  diary: ['NOTION_DIARY_DATABASE_ID', ''],
  inbox: ['NOTION_INBOX_DATABASE_ID', ''],
  tasks: ['NOTION_TASKS_DATABASE_ID', ''],
};
export const LABELS = {reference:'Referência Geral',someday:'Algum dia',nutrition:'Acompanhamento',vehicles:'Veículos',wellness:'Bem-estar',cycle:'Ciclo', recados:'Recados', mediaSections:'Seções de entretenimento',media:'Entretenimento', habits:'Hábitos',habitLogs:'Registros de hábitos', shopping:'Listas de compras', projects: 'Projetos', milestones: 'Marcos', tasks: 'Tarefas', inbox: 'Inbox', diary: 'Diário', contacts:'Aniversários', categories:'Categorias financeiras', transactions:'Lançamentos financeiros' };
const normalize = text => String(text).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const schemaCache = new Map();
export const TASK_STATUS = { todo: 'Não iniciada', doing: 'Em andamento', hold: 'On hold', done: 'Concluída' };
export const PROJECT_STATUS = { active: 'Ativo', paused: 'Pausado', done: 'Concluído', cancelled: 'Cancelado' };
export const PRIORITY = { high: 'Alta', medium: 'Média', low: 'Baixa' };
export const CONTEXT = { work: 'Trabalho', personal: 'Pessoal' };
const FIELDS = {
 reference:{name:['Nome','title'],type:['Tipo','rich_text'],data:['Dados','rich_text'],attachments:['Anexos','files']},
 someday:{name:['Nome','title'],type:['Tipo','rich_text'],context:['Contexto','select'],data:['Dados','rich_text'],attachments:['Anexos','files']},
 nutrition:{name:['Nome','title'],date:['Data','date'],type:['Tipo','rich_text'],data:['Dados','rich_text']},
 vehicles:{name:['Nome','title'],date:['Data','date'],type:['Tipo','rich_text'],data:['Dados','rich_text']},
 wellness:{name:['Nome','title'],date:['Data','date'],type:['Tipo','rich_text'],data:['Dados','rich_text']},
 cycle:{name:['Nome','title'],date:['Data','date'],type:['Tipo','rich_text'],data:['Dados','rich_text']},
  recados:{name:['Nome','title'],date:['Data','date'],sender:['Remetente','rich_text'],recipient:['Destinatário','rich_text'],text:['Mensagem','rich_text'],doc:['Documento','rich_text'],attachments:['Imagem','files'],sentAt:['Enviado em','date'],read:['Lido','checkbox'],readAt:['Lido em','date']},
  mediaSections:{name:['Nome','title'],type:['Tipo','rich_text'],icon:['Ícone','rich_text'],color:['Cor','rich_text']},
  media:{completedOn:['Concluído em','date'],platforms:['Plataformas','rich_text'],year:['Ano','number'],name:['Nome','title'],section:['Seção','relation'],author:['Autor','rich_text'],status:['Status','select'],rating:['Avaliação','number'],comment:['Comentário','rich_text'],coverUrl:['URL da capa','rich_text'],sourceUrl:['Link de origem','rich_text'],provider:['Fonte','rich_text'],attachments:['Capa','files']},
  habits:{archived:['Encerrado','checkbox'],name:['Nome','title'],context:['Contexto','select'],color:['Cor','rich_text'],icon:['Ícone','rich_text'],start:['Início','date']},
  habitLogs:{name:['Nome','title'],habit:['Hábito','relation'],date:['Data','date']},
  shopping:{name:['Nome','title'],context:['Contexto','select'],items:['Itens','rich_text']},
  contacts:{icon:['Ícone','rich_text'],attachments:['Foto','files'],name:['Nome','title'],day:['Dia','number'],month:['Mês','number'],year:['Ano de nascimento','number'],notes:['Observações','rich_text']},
  categories:{ archived:['Inativa','checkbox'],name:['Nome','title'],flow:['Tipo','select'] },
  transactions:{ name:['Nome','title'],category:['Categoria','relation'],date:['Data','date'],amount:['Valor','number'],notes:['Observação','rich_text'] },
  diary: { name: ['Nome','title'], date: ['Data','date'], text: ['Conteúdo','rich_text'], doc:['Documento','rich_text'], attachments: ['Anexos','files'] },
  inbox: { name: ['Nome','title'], text: ['Conteúdo','rich_text'], attachments:['Anexos','files'] },
  projects: { shared:['Compartilhado','checkbox'], name: ['Nome','title'], status: ['Status','select','status'], context: ['Contexto','select'], area: ['Área','select'], due: ['Prazo final','date'], description: ['Descrição','rich_text'],doc:['Documento','rich_text'], attachments: ['Anexos','files'] },
  milestones: { shared:['Compartilhado','checkbox'], title: ['Nome','title'], project: ['Projeto','relation'], due: ['Prazo','date'], done: ['Concluído','checkbox'], order: ['Ordem','number'] },
  tasks: { recurrence:['Recorrência','rich_text'],locked:['Edição bloqueada','checkbox'],shared:['Compartilhado','checkbox'],responsible:['Responsável','rich_text'], title: ['Nome','title'], status: ['Status','select','status'], priority: ['Prioridade','select'], context: ['Contexto','select'], project: ['Projeto','relation'], milestone: ['Marco','relation'], start: ['Início','date'], due: ['Prazo','date'], waitingOn: ['Aguardando','rich_text'], followUp: ['Cobrar em','date'], notes: ['Anotações','rich_text'],doc:['Documento','rich_text'], completedAt: ['Concluída em','date'], attachments: ['Anexos','files'] },
};
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
export async function notion(path, { method = 'GET', body, multipart = false } = {}) {
  if (!process.env.NOTION_TOKEN) throw new AppError('NOTION_TOKEN não está configurado no servidor.', 503);
  for (let attempt = 0; attempt < 4; attempt++) {
    let response;
    try {
      response = await fetch(`${API}${path}`, { method, cache: 'no-store', signal: AbortSignal.timeout(25000), headers: { Authorization: `Bearer ${process.env.NOTION_TOKEN}`, 'Notion-Version': VERSION, ...(!multipart ? { 'Content-Type': 'application/json' } : {}) }, ...(body !== undefined ? { body: multipart ? body : JSON.stringify(body) } : {}) });
    } catch { throw new AppError('A conexão com o Notion falhou. Suas alterações continuam no navegador; tente salvar novamente.', 502); }
    if (response.status === 429 && attempt < 3) { await pause(Math.min(Number(response.headers.get('retry-after') || 1) * 1000, 5000)); continue; }
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      const error = response.status === 401
        ? new AppError('O token do Notion é inválido. Verifique NOTION_TOKEN na Vercel.', 502)
        : response.status === 403 || response.status === 404
          ? new AppError('O Notion não permitiu acessar o banco ou registro. Confira o acesso da conexão LifeOS e os bancos configurados.', 502)
          : new AppError(`Notion: ${data.message || 'não foi possível concluir a operação'}`, response.status === 429 ? 429 : 502);
      // Internal classification only; do not confuse an explicit rejection with a lost response.
      error.notionStatus = response.status;
      throw error;
    }
    return data;
  }
}
export async function schema(kind, tracking = false) {
  const routing=await databaseRouting();
  const cached = schemaCache.get(kind);
  if (cached && cached.routingVersion===(routing.version||'') && cached.until > Date.now() && (!tracking || cached.tracking)) return cached;
  const databaseId = routing.banks?.[kind]?.databaseId || process.env[DB[kind][0]] || DB[kind][1];
  if (!databaseId) throw new AppError(`Configure ${DB[kind][0]} na Vercel com o ID do banco ${LABELS[kind]}.`, 503);
  const database = await notion(`/databases/${databaseId}`);
  const explicit = process.env[kind==='reference'?'NOTION_REFERENCE_DATA_SOURCE_ID':kind==='someday'?'NOTION_SOMEDAY_DATA_SOURCE_ID':kind==='nutrition'?'NOTION_NUTRITION_DATA_SOURCE_ID':kind==='vehicles'?'NOTION_VEHICLES_DATA_SOURCE_ID':kind==='wellness'?'NOTION_WELLNESS_DATA_SOURCE_ID':kind==='cycle'?'NOTION_CYCLE_DATA_SOURCE_ID':kind==='media'?'NOTION_MEDIA_DATA_SOURCE_ID':kind==='mediaSections'?'NOTION_MEDIA_SECTIONS_DATA_SOURCE_ID':`NOTION_${kind === 'projects' ? 'PROJECTS' : kind === 'tasks' ? 'TASKS' : kind === 'inbox' ? 'INBOX' : kind === 'diary' ? 'DIARY' : kind === 'categories' ? 'FINANCE_CATEGORIES' : kind === 'transactions' ? 'FINANCE_TRANSACTIONS' : kind === 'habits' ? 'HABITS' : kind === 'habitLogs' ? 'HABIT_LOGS' : kind === 'shopping' ? 'SHOPPING' : kind === 'contacts' ? 'CONTACTS' : kind==='recados'?'RECADOS':'MILESTONES'}_DATA_SOURCE_ID`];
  const sourceId = routing.banks?.[kind]?.sourceId || explicit || (database.data_sources?.length === 1 ? database.data_sources[0].id : null);
  if (!sourceId) throw new AppError(`O banco ${LABELS[kind]} tem mais de uma fonte de dados. Configure seu DATA_SOURCE_ID na Vercel.`, 422);
  let source = await notion(`/data_sources/${sourceId}`);
  if (tracking && !Object.values(source.properties).some(property => property.name === 'LifeOS ID')) {
    source = await notion(`/data_sources/${sourceId}`, { method: 'PATCH', body: { properties: { 'LifeOS ID': { rich_text: {} } } } });
  }
  if(kind==='transactions' && tracking && !Object.values(source.properties).some(property=>normalize(property.name)==='observacao')) source=await notion(`/data_sources/${sourceId}`,{method:'PATCH',body:{properties:{'Observação':{rich_text:{}}}}});
  const additions={};
  if(kind==='tasks'&&!Object.values(source.properties).some(p=>normalize(p.name)==='recorrencia'))additions['Recorrência']={rich_text:{}};
  if(['diary','recados','tasks','projects'].includes(kind)&&!Object.values(source.properties).some(p=>normalize(p.name)==='documento'))additions.Documento={rich_text:{}};
  if(kind==='inbox'&&!Object.values(source.properties).some(p=>normalize(p.name)==='anexos'))additions.Anexos={files:{}};
  if(kind==='contacts')for(const [name,type] of [['Observações','rich_text'],['Ícone','rich_text'],['Foto','files']])if(!Object.values(source.properties).some(p=>normalize(p.name)===normalize(name)))additions[name]={[type]:{}};
  if(['projects','tasks','milestones'].includes(kind)&&!Object.values(source.properties).some(p=>normalize(p.name)==='compartilhado'))additions.Compartilhado={checkbox:{}};
  if(kind==='tasks'&&!Object.values(source.properties).some(p=>normalize(p.name)==='edicao bloqueada'))additions['Edição bloqueada']={checkbox:{}};
  if(kind==='tasks'&&!Object.values(source.properties).some(p=>normalize(p.name)==='responsavel'))additions['Responsável']={rich_text:{}};
  if(kind==='categories'&&!Object.values(source.properties).some(p=>normalize(p.name)==='inativa'))additions.Inativa={checkbox:{}};
  if(kind==='media'&&!Object.values(source.properties).some(p=>normalize(p.name)==='concluido em'))additions['Concluído em']={date:{}};
  if(kind==='habits'&&!Object.values(source.properties).some(p=>normalize(p.name)==='encerrado'))additions.Encerrado={checkbox:{}};
  if(kind==='media'&&!Object.values(source.properties).some(p=>normalize(p.name)==='plataformas'))additions.Plataformas={rich_text:{}};
  if(kind==='media'&&!Object.values(source.properties).some(p=>normalize(p.name)==='ano')) additions.Ano={number:{}};
  if(kind==='transactions')for(const [name,type] of [['LifeOS Inserido por','rich_text'],['LifeOS Inserido em','date'],['LifeOS Modificado em','date']]){const existing=Object.values(source.properties).find(p=>p.name===name);if(!existing)additions[name]={[type]:{}};else if(existing.type!==type)throw new AppError(`O campo ${name} deve ser ${type==='date'?'Data':'Texto'}.`,422);}
  for(const [name,type] of (PRIVATE_KINDS.includes(kind)?[['LifeOS Usuário','rich_text']]:[['LifeOS Último editor','rich_text'],['LifeOS Editado em','date']])){
    const existing=Object.values(source.properties).find(p=>p.name===name);if(!existing)additions[name]={[type]:{}};else if(existing.type!==type)throw new AppError(`O campo ${name} deve ser ${type==='date'?'Data':'Texto'}.`,422);
  }
  if(Object.keys(additions).length)source=await notion(`/data_sources/${sourceId}`,{method:'PATCH',body:{properties:additions}});
  const fields = {};
  for (const [key, [label, ...types]] of Object.entries(FIELDS[kind])) {
    const property = Object.values(source.properties).find(property => normalize(property.name) === normalize(label) || (kind==='transactions' && key==='date' && normalize(property.name)==='mes'));
    if (!property && kind==='transactions' && key==='notes' && !tracking) continue;
    if (!property || !types.includes(property.type)) throw new AppError(`No banco ${LABELS[kind]}, crie ou ajuste “${label}” para o tipo ${types.map(type => ({title:'Título',rich_text:'Texto',select:'Selecionar',status:'Status',relation:'Relação',date:'Data',number:'Número',checkbox:'Caixa de seleção',files:'Arquivos e mídia'}[type])).join(' ou ')}.`, 422);
    fields[key] = property;
  }
  const trackingProperty = Object.values(source.properties).find(property => property.name === 'LifeOS ID');
  if (trackingProperty && trackingProperty.type !== 'rich_text') throw new AppError(`“LifeOS ID” em ${LABELS[kind]} deve ser do tipo Texto.`, 422);
  const result = { modified:kind==='transactions'?Object.values(source.properties).find(p=>p.name==='LifeOS Modificado em'):undefined,insertedBy:kind==='transactions'?Object.values(source.properties).find(p=>p.name==='LifeOS Inserido por'):undefined,insertedAt:kind==='transactions'?Object.values(source.properties).find(p=>p.name==='LifeOS Inserido em'):undefined,routingVersion:routing.version||'',owner:Object.values(source.properties).find(p=>p.name==='LifeOS Usuário'),editor:Object.values(source.properties).find(p=>p.name==='LifeOS Último editor'),edited:Object.values(source.properties).find(p=>p.name==='LifeOS Editado em'),id: sourceId, databaseId, fields, tracking: trackingProperty, until: Date.now() + 60000 };
  schemaCache.set(kind, result);
  return result;
}
export async function queryAll(sourceId,filter=null) {
  const result = []; let cursor;
  do {
    const page = await notion(`/data_sources/${sourceId}/query`, { method: 'POST', body: { ...(filter?{filter}:{}), page_size: 100, ...(cursor ? { start_cursor: cursor } : {}) } });
    result.push(...page.results.filter(row => !row.in_trash && !row.archived));
    cursor = page.has_more ? page.next_cursor : null;
  } while (cursor);
  return result;
}
export const plain = list => (list || []).map(item => item.plain_text ?? item.text?.content ?? '').join('');
function read(page, property) {
  const value = page.properties[property.name];
  switch (property.type) {
    case 'title': return plain(value?.title);
    case 'rich_text': return plain(value?.rich_text);
    case 'select': return value?.select?.name || '';
    case 'status': return value?.status?.name || '';
    case 'date': return value?.date?.start || null;
    case 'relation': return value?.relation?.[0]?.id || null;
    case 'checkbox': return !!value?.checkbox;
    case 'number': return value?.number ?? 0;
    case 'files': return value?.files || [];
    default: return null;
  }
}
function reverse(map, label, field) {
  if (!label) return Object.keys(map)[0];
  const match = Object.entries(map).find(([, value]) => normalize(value) === normalize(label));
  if (!match) throw new AppError(`A opção “${label}” no campo ${field} não existe na v3. Use: ${Object.values(map).join(', ')}.`, 422);
  return match[0];
}
export function decode(kind, page, source) {
  const object = { id: page.id, _notionId: page.id, _editedAt: page.last_edited_time };
  for (const [key, property] of Object.entries(source.fields)) object[key] = read(page, property);
  if(kind==='habits'&&source.tracking)object._orderId=plain(page.properties[source.tracking.name]?.rich_text)||page.id;
  const originalCreated=page.properties['LifeOS Criado originalmente']?.date?.start||page.created_time;
  if(kind==='media')object._createdAt=originalCreated?Date.parse(originalCreated):0;
  if(kind==='tasks')object._createdAt=taskInsertionTime({id:source.tracking?plain(page.properties[source.tracking.name]?.rich_text):''})||(originalCreated?Date.parse(originalCreated):0);
  if (kind === 'inbox') { object.createdAt = originalCreated ? Date.parse(originalCreated) : 0; object.legacyId = source.tracking ? plain(page.properties[source.tracking.name]?.rich_text) : ''; }
  if(['reference','someday','vehicles','wellness','cycle','nutrition'].includes(kind)){try{object.data=JSON.parse(object.data||'{}');}catch{throw new AppError('Dados estruturados inválidos no Notion.',422);}}
  if(kind==='vehicles'&&object.type==='vehicle')object.data={...object.data,context:'personal'};
  if(kind==='tasks'){try{object.recurrence=object.recurrence?JSON.parse(object.recurrence):null;}catch{throw new AppError('Recorrência da tarefa inválida no Notion.',422);}}
  if(['diary','recados','tasks','projects'].includes(kind)){try{object.doc=object.doc?JSON.parse(object.doc):null;}catch{throw new AppError('Documento inválido no Notion.',422);}}
  if(kind==='shopping')object.items=decodeShoppingItems(object.items);
  if (kind==='contacts'||kind==='media') object.year=object.year || null;
  if (kind === 'categories') object.flow=reverse({in:'Entrada',out:'Saída'},object.flow,'Tipo');
  if(kind==='transactions'){
    const creator=source.insertedBy?plain(page.properties[source.insertedBy.name]?.rich_text):'',editor=source.editor?plain(page.properties[source.editor.name]?.rich_text):'';
    object._createdAt=Date.parse((source.insertedAt?page.properties[source.insertedAt.name]?.date?.start:null)||originalCreated||'')||0;
    const actualEdit=source.modified?page.properties[source.modified.name]?.date?.start:null;
    const lastSave=source.edited?page.properties[source.edited.name]?.date?.start:null;
    // Old pages only prove an edit if Notion's original creation and last edit differ.
    const historicalEdit=originalCreated&&page.last_edited_time&&Date.parse(page.last_edited_time)>Date.parse(originalCreated)&&lastSave&&Date.parse(lastSave)>object._createdAt?lastSave:null;
    object._createdBy=creator||null;object._modifiedAt=actualEdit||historicalEdit||null;
    object._modifiedBy=object._modifiedAt&&editor?editor.replace(/ <[^<>]+>$/,''):null;
  }
  if (kind === 'transactions') { object.date=object.date?.slice(0,10) || '';object.amount=Math.round(object.amount*100);object.notes=object.notes || ''; }
  if (object.status !== undefined) object.status = reverse(kind === 'media' ? MEDIA_STATUS : kind === 'tasks' ? TASK_STATUS : PROJECT_STATUS, object.status, 'Status');
  if (object.context !== undefined) object.context = reverse(CONTEXT, object.context, 'Contexto');
  if (object.priority !== undefined) object.priority = object.priority ? reverse(PRIORITY, object.priority, 'Prioridade') : 'medium';
  if (object.completedAt !== undefined) object.completedAt = object.completedAt ? Date.parse(object.completedAt) : null;
  for (const key of ['due','start','followUp','date']) if (object[key]) object[key] = object[key].slice(0,10);
  if (object.attachments) object.attachments = object.attachments.map((file, index) => ({ id: `notion_${index}_${file.name}`, name: file.name, url: file[file.type]?.url || '', notion: file, index, pageId: page.id, kind }));
  return object;
}
export async function readSnapshot(tracking = false,user = null, selectedKinds = null, selection = null) {
  const schemas = {}, rows = {}, objects = {};
  for (const kind of ['reference','someday','projects','milestones','tasks','inbox','diary','categories','transactions','contacts','shopping','habits','habitLogs','mediaSections','media','vehicles','wellness','cycle','nutrition']) {
    if(['reference','someday','vehicles','wellness','cycle','nutrition'].includes(kind)&&!process.env[DB[kind][0]]){rows[kind]=[];objects[kind]=[];continue;}
    if (['media','mediaSections'].includes(kind) && !(process.env.NOTION_MEDIA_DATABASE_ID && process.env.NOTION_MEDIA_SECTIONS_DATABASE_ID)) {rows[kind]=[];objects[kind]=[];continue;}
    if (selectedKinds && !selectedKinds.has(kind)) { rows[kind]=[];objects[kind]=[];continue; }
    if(['habits','habitLogs'].includes(kind)&&!(process.env.NOTION_HABITS_DATABASE_ID&&process.env.NOTION_HABIT_LOGS_DATABASE_ID)){rows[kind]=[];objects[kind]=[];continue;}
    if(kind==='shopping'&&!process.env.NOTION_SHOPPING_DATABASE_ID){rows.shopping=[];objects.shopping=[];continue;}
    if(kind==='contacts' && !process.env.NOTION_CONTACTS_DATABASE_ID){rows.contacts=[];objects.contacts=[];continue;}
    if (['categories','transactions'].includes(kind) && !(process.env.NOTION_FINANCE_CATEGORIES_DATABASE_ID && process.env.NOTION_FINANCE_TRANSACTIONS_DATABASE_ID)) { rows[kind]=[];objects[kind]=[];continue; }
    if (kind === 'diary' && !process.env.NOTION_DIARY_DATABASE_ID) { rows.diary=[];objects.diary=[];continue; }
    schemas[kind] = await schema(kind, tracking);
    if(!selection) rows[kind] = await queryAll(schemas[kind].id);
    else {
      const records=[selection.base,selection.next].flatMap(state=>kind==='milestones'?(state.projects||[]).flatMap(p=>p.milestones||[]):state[kind]||[]);
      const pageIds=[...new Set(records.map(item=>item._notionId||item.id).filter(id=>/^[\da-f-]{32,36}$/i.test(id)))];
      const fetched=[];
      if(kind==='categories'){
        const previous=new Map((selection.base.categories||[]).map(item=>[item.id,item]));
        if((selection.next.categories||[]).some(item=>{
          const before=previous.get(item.id);
          return !before||before.name!==item.name||before.flow!==item.flow;
        }))fetched.push(...await queryAll(schemas[kind].id));
      }
      if(kind==='transactions'){
        const kept=new Set((selection.next.categories||[]).map(item=>item.id));
        const removed=(selection.base.categories||[]).filter(item=>!kept.has(item.id));
        if(removed.length){
          // Read each affected category in bulk, including rows already moved by a retry.
          const categories=[...removed,...(selection.next.categories||[])];
          const categoryIds=new Set(categories.map(item=>item._notionId||item.id).filter(id=>/^[\da-f-]{32,36}$/i.test(id)));
          for(const id of categoryIds)fetched.push(...await queryAll(schemas[kind].id,{property:schemas[kind].fields.category.name,relation:{contains:id}}));
        }
      }
      // Direct page reads have bounded cost, independent of the size of the bank.
      const alreadyFetched=new Set(fetched.map(row=>row.id));
      for(const id of pageIds){if(alreadyFetched.has(id))continue;const row=await notion(`/pages/${id}`);ensureAccess(kind,row,schemas[kind],user);if(row.parent?.data_source_id!==schemas[kind].id)throw new AppError('O registro mudou de banco. Atualize os dados.',409);if(!row.in_trash&&!row.archived)fetched.push(row);}
      const clauses=[];
      if(['tasks','milestones'].includes(kind))for(const project of selection.base.projects||[]){
        const after=(selection.next.projects||[]).find(p=>p.id===project.id);
        if(after&&!!after.shared===!!project.shared&&!(['done','cancelled'].includes(after.status)&&project.status!==after.status))continue;
        const id=project._notionId||project.id;
        if(/^[\da-f-]{32,36}$/i.test(id))clauses.push({property:schemas[kind].fields.project.name,relation:{contains:id}});
      }
      for(const item of records){if(!pageIds.includes(item._notionId||item.id)&&schemas[kind].tracking)clauses.push({property:schemas[kind].tracking.name,rich_text:{equals:item.id}});}
      if(kind==='reference'){
        clauses.push({property:schemas[kind].fields.type.name,rich_text:{equals:'category'}});
        for(const uid of new Set(records.flatMap(item=>[item.data?.uid,item.data?.category]).filter(Boolean)))clauses.push({property:schemas[kind].fields.data.name,rich_text:{contains:JSON.stringify(uid)}});
      }
      if(kind==='someday'){
        // Areas are small; ideas are fetched only by their IDs/stable references.
        clauses.push({property:schemas[kind].fields.type.name,rich_text:{equals:'area'}});
        for(const uid of new Set(records.flatMap(item=>[item.data?.uid,item.data?.area]).filter(Boolean)))clauses.push({property:schemas[kind].fields.data.name,rich_text:{contains:JSON.stringify(uid)}});
      }
      // Fetch only the vehicle and dependent rows referenced by this delta.
      if(kind==='vehicles'){
        const contains=uid=>({property:schemas[kind].fields.data.name,rich_text:{contains:uid}}),typed=(type,uid)=>({and:[{property:schemas[kind].fields.type.name,rich_text:{equals:type}},contains(uid)]});
        const dependent=new Set(records.map(item=>item.data?.vehicle).filter(Boolean)),parents=new Map();
        for(const item of records){
          if(item.data?.category)parents.set('category:'+item.data.category,typed('category',item.data.category));
          if(['vehicle','category'].includes(item.type)){
            const deleted=(selection.base.vehicles||[]).some(p=>p.id===item.id)&&!(selection.next.vehicles||[]).some(p=>p.id===item.id);
            if(deleted)dependent.add(item.data.uid);else parents.set(item.type+':'+item.data.uid,typed(item.type,item.data.uid));
          }
        }
        if(records.some(item=>item.type==='station'))clauses.push({property:schemas[kind].fields.type.name,rich_text:{equals:'station'}});
        clauses.push(...[...dependent].map(contains),...parents.values());
      }
      if(kind==='nutrition')for(const item of selection.next.nutrition||[]){
        const type={property:schemas[kind].fields.type.name,rich_text:{equals:item.type}};
        if(item.type==='day')clauses.push({and:[type,{property:schemas[kind].fields.date.name,date:{equals:item.date}}]});
        if(item.type==='settings')clauses.push(type);
        clauses.push({and:[type,{property:schemas[kind].fields.data.name,rich_text:{contains:JSON.stringify(item.data.uid)}}]});
      }
      // Natural keys protect daily uniqueness and retries after a partial write.
      if(['diary','habitLogs','wellness','cycle'].includes(kind))for(const date of new Set((selection.next[kind]||[]).map(item=>item.date)))clauses.push({property:schemas[kind].fields.date.name,date:{equals:date}});
      for(let offset=0;offset<clauses.length;offset+=50)fetched.push(...await queryAll(schemas[kind].id,{or:clauses.slice(offset,offset+50)}));
      rows[kind]=[...new Map(fetched.map(row=>[row.id,row])).values()];
    }
    rows[kind]=rows[kind].filter(row=>canRead(kind,row,schemas[kind],user));
    objects[kind] = rows[kind].map(row => {const item=decode(kind,row,schemas[kind]);if(user&&['projects','tasks'].includes(kind)){const owner=plain(row.properties[schemas[kind].owner.name]?.rich_text);item._ownerEmail=!owner?legacyEmail():owner===user.id?user.email:allowedEmails().find(email=>email!==user.email);}return item;});
  }
  if(user){
    const sectionIds=new Set(objects.mediaSections.map(p=>p.id));objects.media=objects.media.filter(p=>sectionIds.has(p.section));const mediaIds=new Set(objects.media.map(p=>p.id));rows.media=rows.media.filter(p=>mediaIds.has(p.id));
    const projectIds=new Set(objects.projects.map(p=>p.id)),milestoneIds=new Set(objects.milestones.filter(p=>projectIds.has(p.project)).map(p=>p.id)),habitIds=new Set(objects.habits.map(p=>p.id));
    objects.milestones=objects.milestones.filter(p=>projectIds.has(p.project));objects.tasks=objects.tasks.filter(p=>(!p.project||projectIds.has(p.project))&&(!p.milestone||milestoneIds.has(p.milestone)));objects.habitLogs=objects.habitLogs.filter(p=>habitIds.has(p.habit));
    for(const kind of ['milestones','tasks','habitLogs']){const ids=new Set(objects[kind].map(p=>p.id));rows[kind]=rows[kind].filter(p=>ids.has(p.id));}
  }
  const projects = objects.projects.map(project => ({ ...project, milestones: objects.milestones.filter(milestone => milestone.project === project.id).sort((a,b) => a.order - b.order).map(({project:_,order:__,...milestone}) => milestone) }));
  const tasks = objects.tasks.map(task => ({ ...task, context: projects.find(project => project.id === task.project)?.context || task.context }));
  for (const [kind,key,target] of [['media','section','mediaSections'],['milestones','project','projects'],['tasks','project','projects'],['tasks','milestone','milestones']]) {
    if (!schemas[kind] || !schemas[target]) continue;
    const relation = schemas[kind].fields[key].relation;
    if (relation.data_source_id ? relation.data_source_id !== schemas[target].id : relation.database_id !== schemas[target].databaseId) throw new AppError(`A relação “${schemas[kind].fields[key].name}” em ${LABELS[kind]} precisa apontar para ${LABELS[target]}.`,422);
  }
  if (schemas.transactions) { const relation=schemas.transactions.fields.category.relation;if (relation.data_source_id ? relation.data_source_id!==schemas.categories.id : relation.database_id!==schemas.categories.databaseId) throw new AppError('A relação Categoria dos lançamentos precisa apontar para Categorias financeiras.',422); }
  return { state: { reference:objects.reference,referenceConfigured:!!schemas.reference,someday:objects.someday,somedayConfigured:!!schemas.someday,nutrition:objects.nutrition,nutritionConfigured:!!schemas.nutrition,vehicles:objects.vehicles,vehiclesConfigured:!!schemas.vehicles,wellness:objects.wellness,cycle:objects.cycle,wellnessConfigured:!!schemas.wellness,cycleConfigured:!!schemas.cycle,mediaSections:objects.mediaSections,media:objects.media,mediaConfigured:!!schemas.media&&!!schemas.mediaSections,projects, tasks, habits:objects.habits,habitLogs:objects.habitLogs,habitsConfigured:!!schemas.habitLogs, shopping:objects.shopping,shoppingConfigured:!!schemas.shopping, contacts:objects.contacts,contactsConfigured:!!schemas.contacts, categories:objects.categories,transactions:objects.transactions,financeConfigured:!!schemas.transactions, diary:objects.diary, diaryConfigured:!!process.env.NOTION_DIARY_DATABASE_ID, inbox: objects.inbox.sort((a,b) => b.createdAt - a.createdAt || b.id.localeCompare(a.id)) }, schemas, rows };
}
export const entityFields = kind => Object.keys(FIELDS[kind]);
export function encode(kind, object, source, keys = entityFields(kind)) {
  if (kind === 'transactions') {object={...object,name:object.name || 'Lançamento'};}
  if (kind === 'diary') {
    object = {...object,name:object.date ? object.date.split('-').reverse().join('/') : 'Diário'};
    if (keys.includes('date') && !keys.includes('name')) keys=[...keys,'name'];
  }
  if (kind === 'inbox') {
    object = { ...object, name: String(object.text || '').split('\n')[0].trim().slice(0,200) || 'Entrada do Inbox' };
    if (keys.includes('text') && !keys.includes('name')) keys = [...keys,'name'];
  }
  const properties = {};
  for (const key of keys) {
    const property = source.fields[key];
    let value = object[key];
    if(['reference','someday','vehicles','wellness','cycle','nutrition'].includes(kind)&&key==='data')value=JSON.stringify(value||{});
    if(kind==='tasks'&&key==='recurrence')value=value?JSON.stringify(value):'';
    if(['diary','recados','tasks','projects'].includes(kind)&&key==='doc')value=value?JSON.stringify(value):'';
    if(kind==='shopping'&&key==='items')value=JSON.stringify(value||[]);
    if (key === 'flow') value={in:'Entrada',out:'Saída'}[value];
    if (key === 'amount') value=value/100;
    if (key === 'status') value = (kind === 'media' ? MEDIA_STATUS : kind === 'tasks' ? TASK_STATUS : PROJECT_STATUS)[value];
    if (key === 'priority') value = PRIORITY[value];
    if (key === 'context') value = CONTEXT[value];
    if (key === 'completedAt') value = value ? new Date(value).toISOString() : null;
    switch(property.type) {
      case 'title': case 'rich_text': {
        const text = String(value || '');
        const chunks = text.match(/[\s\S]{1,2000}/g) || [];
        properties[property.name] = { [property.type]: chunks.map(content => ({ text: { content } })) };
        break;
      }
      case 'select': case 'status': properties[property.name] = { [property.type]: value ? { name: value } : null }; break;
      case 'date': properties[property.name] = { date: value ? { start: value } : null }; break;
      case 'relation': properties[property.name] = { relation: value ? [{ id: value }] : [] }; break;
      case 'checkbox': properties[property.name] = { checkbox: !!value }; break;
      case 'number': properties[property.name] = { number: (kind==='contacts'||kind==='media')&&key==='year'&&!value?null:Number(value || 0) }; break;
      case 'files': properties[property.name] = { files: (value || []).map(item => item.uploadId ? { name: item.name, type: 'file_upload', file_upload: { id: item.uploadId } } : item.notion?.type === 'file' ? { name:item.name, type:'file', file:{url:item.notion.file.url} } : { name:item.name, type:'external', external:{url:item.notion.external.url} }) }; break;
    }
  }
  return properties;
}
export async function ownedPage(kind, id,user=null) {
  const source = await schema(kind);
  const page = await notion(`/pages/${id}`);
  if (page.parent?.data_source_id ? page.parent.data_source_id !== source.id : page.parent?.database_id !== source.databaseId) throw new AppError('Esse registro não pertence ao banco configurado.', 403);
  ensureAccess(kind,page,source,user);
  return { page, source };
}
export async function uploadFile(file,limit=4*1024*1024) {
  if (!file || typeof file.arrayBuffer !== 'function') throw new AppError('Selecione um arquivo.');
  if (file.size > limit) throw new AppError('O limite de envio pelo app é 4 MB por arquivo. Envie arquivos maiores diretamente no Notion.', 413);
  const created = await notion('/file_uploads', { method: 'POST', body: { mode: 'single_part', filename: file.name, content_type: file.type || 'application/octet-stream' } });
  const form = new FormData(); form.append('file', file, file.name);
  const result = await notion(`/file_uploads/${created.id}/send`, { method: 'POST', body: form, multipart: true });
  if (result.status !== 'uploaded') throw new AppError('O Notion não concluiu o envio do arquivo.', 502);
  return { uploadId: created.id, name: file.name };
}
