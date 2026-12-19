const assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),swc=require('next/dist/build/swc');
const root=path.resolve('.recados-test');fs.mkdirSync(path.join(root,'lib/server'),{recursive:true});
for(const dir of ['lib','components']){const compile=folder=>{for(const entry of fs.readdirSync(folder,{withFileTypes:true})){const name=path.join(folder,entry.name);if(entry.isDirectory()){compile(name);continue;}if(!name.endsWith('.js'))continue;const dest=path.join(root,name);fs.mkdirSync(path.dirname(dest),{recursive:true});fs.writeFileSync(dest,swc.transformSync(fs.readFileSync(name,'utf8'),{filename:name,jsc:{parser:{syntax:'ecmascript',jsx:true},transform:{react:{runtime:'automatic'}},target:'es2022'},module:{type:'commonjs'}}).code);}};compile(dir);}
process.env.LIFEOS_SESSION_SECRET='x'.repeat(48);process.env.LIFEOS_ALLOWED_GOOGLE_EMAILS='primary.example@gmail.com,secondary.example@gmail.com';process.env.NOTION_RECADOS_DATABASE_ID='bank';
const auth=require(path.join(root,'lib/server/auth')),dates=require(path.join(root,'lib/recados'));const a={id:'google:a',email:'primary.example@gmail.com'},b={id:'google:b',email:'secondary.example@gmail.com'};
const rows=[],source={id:'source',databaseId:'bank',fields:{date:{name:'Data'}},tracking:{name:'LifeOS ID'}};let writes=0,tail=Promise.resolve(),lastFilter;
require.cache[path.join(root,'lib/server/coordination.js')]={exports:{withWriteLock:fn=>{const run=tail.then(()=>fn(async()=>{}));tail=run.catch(()=>{});return run;}}};
require.cache[path.join(root,'lib/server/notion.js')]={exports:{schema:async()=>source,plain:r=>r?.map(x=>x.text.content).join('')||'',decode:(kind,row)=>({...row.properties,id:row.id}),encode:(kind,value,src,keys)=>keys?Object.fromEntries(keys.map(k=>[k,value[k]])):{...value},notion:async(url,options={})=>{if(url.includes('/query')){lastFilter=options.body.filter;return {results:rows,has_more:false};}if(url==='/pages'){writes++;const row={id:'12345678-1234-1234-1234-123456789012',parent:{data_source_id:'source'},properties:options.body.properties};rows.push(row);return row;}const row=rows.find(r=>url==='/pages/'+r.id);assert.ok(row);if(options.method==='PATCH'){writes++;Object.assign(row.properties,options.body.properties);}return row;}}};
const api=require(path.join(root,'lib/server/recados'));
(async()=>{try{
 assert.equal(dates.recadoToday(new Date('2026-10-06T02:59:00Z')),'2026-10-05');assert.equal(dates.recadoToday(new Date('2026-10-06T03:00:00Z')),'2026-10-06');assert.deepEqual(dates.recadoMonthBounds('2026-12'),['2026-12-01','2027-01-01']);
 const today=dates.recadoToday();await assert.rejects(()=>api.sendRecado(a,{date:'2000-01-01',text:'Oi'}),e=>e.status===409);await assert.rejects(()=>api.sendRecado(a,{date:today,text:' '}));
 const proof=auth.seal({user:b.id,uploadId:'upload',kind:'recados-image',exp:Date.now()+10000});await assert.rejects(()=>api.sendRecado(a,{date:today,text:'Oi',attachment:{name:'other.webp',uploadId:'upload',uploadProof:proof}}),e=>e.status===403);
 const richDoc={type:'doc',content:[{type:'paragraph',content:[{type:'text',text:'Bom dia ',marks:[{type:'bold'}]},{type:'ideaEmoji',attrs:{id:'art-3d-filament-blue'}}]},{type:'ideaImage',attrs:{attachmentId:'foto.webp',alt:'Imagem colada'}}]};
 richDoc.content.push({type:'taskList',content:[{type:'taskItem',attrs:{checked:true},content:[{type:'paragraph',content:[{type:'text',text:'Conferido',marks:[{type:'strike'}]}]}]}]});
 const domain=require(path.join(root,'lib/someday'));const mine=auth.seal({user:a.id,uploadId:'mine',kind:'recados-image',exp:Date.now()+10000}),image={name:'foto.webp',uploadId:'mine',uploadProof:mine};
 await assert.rejects(()=>api.sendRecado(a,{date:today,text:'não corresponde',doc:richDoc,attachments:[image]}),/não corresponde/);
 const badDoc=structuredClone(richDoc);badDoc.content[0].content[1].attrs.id='../../evil';await assert.rejects(()=>api.sendRecado(a,{date:today,text:'Oi',doc:badDoc,attachments:[image]}),/Emoji inválido/);
 await assert.rejects(()=>api.sendRecado(a,{date:today,text:domain.ideaText(richDoc),doc:richDoc,attachments:[]}),/sem anexo/);
 await assert.rejects(()=>api.sendRecado(a,{date:today,text:'Oi',attachments:[image,image]}),/nomes únicos/);
 await assert.rejects(()=>api.sendRecado(a,{date:today,text:'Oi',attachments:Array(101).fill(image)}),/100 imagens/);
 const invalidLink={type:'doc',content:[{type:'paragraph',content:[{type:'text',text:'Oi',marks:[{type:'link',attrs:{href:'javascript:alert(1)'}}]}]}]};await assert.rejects(()=>api.sendRecado(a,{date:today,text:'Oi',doc:invalidLink}),/Link/);
 const input={date:today,title:'Para você',text:domain.ideaText(richDoc),doc:richDoc,attachments:[image],sender:b.email,recipient:a.email};const [first,retry]=await Promise.all([api.sendRecado(a,input),api.sendRecado(a,input)]);assert.equal(writes,1);assert.equal(first.id,retry.id);assert.equal(first.sender,a.email);assert.equal(first.recipient,b.email);assert.equal(first.read,false);assert.equal(first.name,'Para você');assert.deepEqual(first.doc,richDoc);assert.equal(first.attachments[0].uploadId,'mine');const differentFormatting=structuredClone(input);differentFormatting.doc.content[0].content[0].marks=[{type:'italic'}];await assert.rejects(()=>api.sendRecado(a,differentFormatting),e=>e.status===409);await assert.rejects(()=>api.sendRecado(a,{...input,title:'Outro título'}),e=>e.status===409);
 await assert.rejects(()=>api.sendRecado(a,{date:today,text:'Outro texto'}),e=>e.status===409);await assert.rejects(()=>api.markRecadoRead(a,first.id),e=>e.status===403);const read=await api.markRecadoRead(b,first.id);assert.equal(read.read,true);assert.ok(read.readAt);assert.equal(read.text,first.text);const again=await api.markRecadoRead(b,first.id);assert.equal(again.readAt,read.readAt);assert.equal(writes,2);
 const legacy=await api.sendRecado(b,{date:today,text:'Mensagem simples antiga'});assert.equal(legacy.doc,null);assert.equal(legacy.text,'Mensagem simples antiga');
 rows.push({id:'other',parent:{data_source_id:'source'},properties:{sender:'stranger@example.com',recipient:b.email,date:today,text:'Private'}});const list=await api.listRecados(b,today.slice(0,7));assert.equal(list.items.length,2);assert.equal(lastFilter.and[0].date.on_or_after,today.slice(0,7)+'-01');await assert.rejects(()=>api.listRecados(a,'2026-99'));delete process.env.NOTION_RECADOS_DATABASE_ID;assert.equal((await api.listRecados(a)).configured,false);

 // Sent messages render rich content with the Recados endpoint, while legacy text/images stay readable.
 const React=require('react'),{renderToStaticMarkup}=require('react-dom/server'),view=require(path.join(root,'components/RecadosView'));
 const richMarkup=renderToStaticMarkup(React.createElement(view.Recado,{item:{...first,attachments:[{name:'foto.webp',pageId:first.id,index:0}]},user:b,incoming:true,onRead(){}}));
 assert.match(richMarkup,/<strong>Bom dia /);assert.match(richMarkup,/sd-inline-emoji/);assert.match(richMarkup,/filament-blue.webp/);assert.match(richMarkup,/kind=recados/);assert.doesNotMatch(richMarkup,/kind=diary|Retirar imagem/);
 const legacyMarkup=renderToStaticMarkup(React.createElement(view.Recado,{item:{...legacy,attachments:[{name:'old.png'}]},user:a,onRead(){}}));assert.match(legacyMarkup,/Mensagem simples antiga/);assert.match(legacyMarkup,/old.png/);
 // Consecutive image/document callbacks before a render must not discard the new file.
 const hooks={useState:React.useState,useRef:React.useRef,useEffect:React.useEffect,useCallback:React.useCallback};let states=[],refs=[],si=0,ri=0;
 React.useState=initial=>{const i=si++;if(!(i in states))states[i]=typeof initial==='function'?initial():initial;return [states[i],next=>states[i]=typeof next==='function'?next(states[i]):next];};React.useRef=initial=>refs[ri++]||(refs[ri-1]={current:initial});React.useEffect=()=>{};React.useCallback=fn=>fn;
 try{
  const find=(node,test)=>{if(!node||typeof node!=='object')return null;if(test(node))return node;for(const child of [node.props?.children].flat(Infinity)){const found=find(child,test);if(found)return found;}return null;};
  const render=()=>{si=ri=0;return view.default({user:a});};let tree=render(),editor=find(tree,node=>node.props?.label==='Texto do recado');assert.ok(editor.props.emojiPicker);assert.equal(editor.props.uploadEndpoint,'/api/recados/image');
  editor.props.onImage({...image,file:new File(['photo'],'foto.webp',{type:'image/webp'})});editor.props.onChange(richDoc);tree=render();editor=find(tree,node=>node.props?.label==='Texto do recado');assert.deepEqual(editor.props.doc,richDoc);assert.equal(states[8].length,1,'Image remains in draft before the next render');
  const removed={type:'doc',content:[richDoc.content[0]]};editor.props.onChange(removed);render();assert.equal(states[8].length,0,'Removing image removes its backing file');
  // A confirmed send must remove Inbox exactly once even if local draft cleanup fails.
  const originalFetch=global.fetch,originalWindow=global.window;let sentInbox=[],cleanup=0,requests=0;
  try{
   global.window={confirm:()=>true};global.fetch=async()=>{requests++;return Response.json({item:{id:'sent-ui',date:today,sender:a.email}});};
   // useDateRollover owns ref 0; the Recados draft session owns ref 3.
   refs[3].current={saveNow:async()=>{cleanup++;return false;}};
   states[13]=true;states[14]=true;states[16]='inbox-entry';
   si=ri=0;tree=view.default({user:a,onInboxSent:id=>sentInbox.push(id)});
   const sendButton=find(tree,node=>node.type==='button'&&node.props.className==='recado-send'&&String(node.props.children).includes('Enviar'));
   assert.ok(sendButton);assert.equal(sendButton.props.disabled,false);await sendButton.props.onClick();
   assert.equal(requests,1);assert.equal(cleanup,1);assert.deepEqual(sentInbox,['inbox-entry']);assert.equal(states[6],'');assert.equal(states[12],'');assert.equal(states[10],false);assert.ok(states[3].some(item=>item.id==='sent-ui'));
   states[3]=[];states[6]='Cannot send unread draft';states[14]=false;tree=render();const blocked=find(tree,node=>node.type==='button'&&node.props.className==='recado-send'&&String(node.props.children).includes('Enviar'));assert.equal(blocked.props.disabled,true);await blocked.props.onClick();assert.equal(requests,1,'Handler also blocks sending before draft recovery');
  }finally{global.fetch=originalFetch;global.window=originalWindow;}

 }finally{Object.assign(React,hooks);}
 // Rich drafts retain encrypted image bytes, document and signed upload metadata after reload.
 const {indexedDB}=require('fake-indexeddb');global.indexedDB=indexedDB;
 const storage=require(path.join(root,'lib/storage')),draftSecret=Buffer.alloc(32,7).toString('base64'),draft={doc:richDoc,text:input.text,attachments:[{...image,file:new File(['picture-bytes'],'foto.webp',{type:'image/webp'})}]};
 await storage.savePrivateDraft(draft,'rich-recado',draftSecret);const restored=await storage.readPrivateDraft('rich-recado',draftSecret);assert.deepEqual(restored.doc,richDoc);assert.equal(restored.attachments[0].uploadProof,mine);assert.equal(await restored.attachments[0].file.text(),'picture-bytes');assert.equal(restored.attachments[0].file.type,'image/webp');assert.doesNotMatch(JSON.stringify(await storage.readState('rich-recado')),/picture-bytes|Bom dia|foto.webp/);
 console.log('PASSOU: recados ricos, emojis validados, imagens autenticadas, rascunho cifrado com bytes, callbacks consecutivos, legados, envio concorrente/idempotente, limite diário e leitura exclusiva.');
}finally{fs.rmSync(root,{recursive:true,force:true});}})().catch(e=>{console.error(e);process.exitCode=1;});
