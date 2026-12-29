import {lookup} from 'node:dns/promises';
import {isIP} from 'node:net';
import {createHash} from 'node:crypto';
import {AppError} from './auth';
function trustedAsset(url){let u;try{u=new URL(url);}catch{throw new AppError('Endereço de anexo inválido.');}const h=u.hostname.toLowerCase();if(u.protocol!=='https:'||u.username||u.password||u.port&&u.port!=='443'||!['amazonaws.com','notion.so','notion.com','notion-static.com','notionusercontent.com','prod-files-secure.s3.us-west-2.amazonaws.com'].some(d=>h===d||h.endsWith('.'+d)))throw new AppError('Um anexo externo não está hospedado no Notion. Envie uma cópia ao Notion antes de copiar.',422);return u.href;}
function publicAddress(ip){if(isIP(ip)===4){const n=ip.split('.').map(Number);return !(n[0]===0||n[0]===10||n[0]===127||n[0]>=224||n[0]===169&&n[1]===254||n[0]===172&&n[1]>=16&&n[1]<=31||n[0]===192&&(n[1]===168||n[1]===0)||n[0]===100&&n[1]>=64&&n[1]<=127||n[0]===198&&(n[1]===18||n[1]===19));}if(isIP(ip)===6){const first=parseInt(ip.split(':')[0],16);return first>=0x2000&&first<=0x3fff&&!ip.toLowerCase().startsWith('2001:db8:');}return false;}
export async function checkedAsset(url){const safe=trustedAsset(url);const addresses=await lookup(new URL(safe).hostname,{all:true});if(!addresses.length||addresses.some(a=>!publicAddress(a.address)))throw new AppError('O endereço do arquivo aponta para uma rede não permitida.',403);return safe;}

export async function readAsset(file){
  let url=await checkedAsset(file[file.type]?.url),response;
  for(let i=0;i<4;i++){
    response=await fetch(url,{redirect:'manual',signal:AbortSignal.timeout(20000),cache:'no-store'});
    if(![301,302,303,307,308].includes(response.status))break;
    url=await checkedAsset(new URL(response.headers.get('location'),url).href);
  }
  if(!response?.ok || !response.body)throw new AppError('Não foi possível baixar um anexo para a cópia. Retome a operação.',502);
  const limit=20*1024*1024;
  if(Number(response.headers.get('content-length')||0)>limit)throw new AppError('Esta versão copia arquivos de até 20 MB.',413);
  const reader=response.body.getReader(),chunks=[];
  let size=0;
  while(true){
    const {done,value}=await reader.read();
    if(done)break;
    size+=value.length;
    if(size>limit){
      await reader.cancel();
      throw new AppError('Arquivo maior que 20 MB.',413);
    }
    chunks.push(value);
  }
  const bytes=Buffer.concat(chunks);
  return {bytes,type:response.headers.get('content-type')||'application/octet-stream',sha256:createHash('sha256').update(bytes).digest('hex')};
}
