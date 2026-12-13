import {createHash} from 'node:crypto';
import {AppError} from './auth';
import {captureIdentity} from './capture';
import {redis,withWriteLock,saveSharedActivity} from './coordination';
import {schema,notion,queryAll,decode,encode} from './notion';
import {databaseRouting,withDatabaseRouting} from './routing';

const hash=value=>createHash('sha256').update(value).digest('hex');
const rich=content=>({rich_text:[{text:{content}}]});
async function authorize(request){
 const identity=await captureIdentity(request);
 if(!identity.finance)throw new AppError('Autorize Finanças no LifeOS Captura.',403);
 return identity.user;
}
async function catalog(){
 const source=await schema('categories');
 const rows=await queryAll(source.id);
 const categories=rows.map(row=>decode('categories',row,source)).map(({id,name,flow,archived})=>({id,name,flow,archived}));
 return {source,categories};
}
export async function captureCategories(request){
 await authorize(request);
 return withDatabaseRouting(await databaseRouting(),async()=>{
  const {categories}=await catalog();
  return {categories:categories.filter(c=>!c.archived).map(({id,name,flow})=>({id,name,flow})).sort((a,b)=>a.name.localeCompare(b.name,'pt-BR'))};
 });
}
async function resolveCategory(id,flow,source,categories){
 const seen=new Set();
 while(id&&!seen.has(id)&&seen.size<32){
  const match=categories.find(c=>c.id===id);
  if(match)return !match.archived&&match.flow===flow?match:null;
  seen.add(id);
  id=await redis(['GET','lifeos:finance:merge:'+source.id+':'+id]);
 }
 return null;
}
export async function captureTransaction(request,input){
 const user=await authorize(request);
 const {id,category,flow,amount,date,notes=''}=input||{};
 const uuid=value=>typeof value==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(value);
 if(!uuid(id)||!uuid(category)||!['in','out'].includes(flow)||!Number.isSafeInteger(amount)||amount<1||amount>1e12||
    typeof notes!=='string'||notes.length>10000||typeof date!=='string'||!/^([1-9]\d{3})-\d\d-\d\d$/.test(date)||
    !Number.isFinite(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date)throw new AppError('Confira os dados do lançamento.',422);
 const tracking='finance:'+hash(user.id+':'+id),key='lifeos:capture:receipt:'+tracking;
 const digest=hash(JSON.stringify([category,flow,amount,date,notes]));
 return withWriteLock(async guard=>withDatabaseRouting(await databaseRouting(),async()=>{
  const receipt=JSON.parse(await redis(['GET',key])||'null');
  if(receipt&&receipt.digest!==digest)throw new AppError('Identificador já utilizado.',422);
  if(receipt?.status==='saved')return {id,saved:true};
  const source=await schema('transactions',true);
  const found=await notion('/data_sources/'+source.id+'/query',{method:'POST',body:{page_size:1,filter:{property:source.tracking.name,rich_text:{equals:tracking}}}});
  if(!found.results.length){
   if(receipt&&receipt.status!=='retryable')throw new AppError('Aguardando confirmação do lançamento anterior.',409);
   const {source:cats,categories}=await catalog();
   const relation=source.fields.category.relation;
   if(relation.data_source_id?relation.data_source_id!==cats.id:relation.database_id!==cats.databaseId)throw new AppError('Confira a relação de categorias.',503);
   const target=await resolveCategory(category,flow,cats,categories);
   if(!target)return {id,saved:false,review:true};
   const properties=encode('transactions',{category:target.id,name:target.name,date,amount,notes},source);
   const stamp={date:{start:new Date().toISOString()}};
   properties[source.tracking.name]=rich(tracking);
   properties[source.insertedBy.name]=rich(user.name||user.email);
   properties[source.insertedAt.name]=stamp;
   properties[source.editor.name]=rich(user.name+' <'+user.email+'>');
   properties[source.edited.name]=stamp;
   await guard();
   await redis(['SET',key,JSON.stringify({status:'sending',digest})]);
   try{
    const saved=await notion('/pages',{method:'POST',body:{parent:{type:'data_source_id',data_source_id:source.id},properties}});
    if(!saved?.id)throw new AppError('Aguardando confirmação.',409);
   }catch(error){
    if([400,401,403,404,413,422,429].includes(error.notionStatus))await redis(['SET',key,JSON.stringify({status:'retryable',digest})]);
    throw error;
   }
  }
  await guard();
  await saveSharedActivity(['transactions'],user);
  await redis(['SET',key,JSON.stringify({status:'saved',digest})]);
  return {id,saved:true};
 }));
}
