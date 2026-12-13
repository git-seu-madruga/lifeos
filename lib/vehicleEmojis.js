// Stable catalog IDs. The old model/color fields are retained for older clients.
export const vehicleShapes=[
 ['car','automobile','Carro','sedan','sedã lateral'],
 ['car','oncoming-automobile','Carro de frente','hatch','compacto frontal'],
 ['car','sport-utility-vehicle','SUV','suv','utilitário esportivo'],
 ['car','pickup-truck','Picape','pickup','caminhonete pickup'],
 ['car','racing-car','Carro de corrida','sedan','fórmula 1 esportivo'],
 ['moto','motorcycle','Moto','street','motocicleta esportiva trail'],
 ['moto','motor-scooter','Scooter','scooter','motoneta vespa'],
].map(([kind,slug,label,model,keywords])=>({kind,slug,label,model,keywords}));

export const vehiclePaints=[
 ['red','Vermelho','#ec6c70','#ef384c'],
 ['blue','Azul','#58a6ff','#328aff'],
 ['green','Verde','#62c9a0','#25c67b'],
 ['yellow','Amarelo','#f6c85f','#ffca19'],
 ['orange','Laranja','#f6c85f','#ff8021'],
 ['purple','Roxo','#b69bf5','#9657ff'],
 ['pink','Rosa','#ec6c70','#ff5bba'],
 ['white','Branco','#e8edf5','#f5f7ff'],
 ['silver','Prata','#7b8798','#a8b6c7'],
 ['black','Preto','#303947','#363948'],
].map(([key,label,legacy,hex])=>({key,label,legacy,hex}));

export const vehicleEmojiCatalog=vehicleShapes.flatMap(shape=>vehiclePaints.map(paint=>{
 const original=shape.slug==='sport-utility-vehicle'?'blue':'red';
 const base=paint.key===original;
 return {
  id:'art-'+shape.slug+(base?'':'-'+paint.key),
  label:shape.label+' · '+paint.label,category:'travel',
  keywords:[shape.kind==='car'?'carro automóvel':'moto motocicleta',shape.keywords,'viagem estrada',paint.label.replace(/o$/,'a')].join(' '),
  src:'/emoji/fluent-expanded/'+shape.slug+'.webp',
  filter:base?undefined:'url(#vehicle-'+original+'-'+paint.key+')',
  shape,paint,
 };
}));
const byId=new Map(vehicleEmojiCatalog.map(icon=>[icon.id,icon]));
export const vehicleEmojiById=id=>byId.get(id);
export function resolveVehicleEmoji(data){
 const saved=byId.get(data.icon);
 if(saved&&saved.shape.kind===data.kind)return saved;
 const shape=vehicleShapes.find(s=>s.kind===data.kind&&s.model===data.model)||vehicleShapes.find(s=>s.kind===data.kind)||vehicleShapes[0];
 const paint=vehiclePaints.find(p=>p.legacy===data.color);
 return vehicleEmojiCatalog.find(i=>i.shape===shape&&(paint?i.paint===paint:!i.filter));
}
