import {vehiclePaints} from '../lib/vehicleEmojis';

// Select the red or blue body panels, preserving the glass, tyres and lights.
// A luminance component keeps shadows and highlights on the original 3D emoji.
export default function VehiclePaints(){
 return <svg width="0" height="0" style={{position:'absolute'}} aria-hidden="true" focusable="false">
  <defs>{['red','blue'].flatMap(base=>vehiclePaints.filter(p=>p.key!==base).map(p=>{
   const rgb=[1,3,5].map(start=>parseInt(p.hex.slice(start,start+2),16)/255);
   const mask=base==='red'?'3 -1.6 -1.4 0 -0.28':'-2.8 0.2 2.6 0 -0.28';
   const light=base==='red'?[.6,.22,.18]:[.25,.38,.37];
   const matrix=rgb.map(channel=>{
    const slope=.24+.8*channel;
    return [...light.map(l=>l*slope),0,channel-slope*.68].join(' ');
   }).join(' ');
   return <filter key={base+p.key} id={'vehicle-'+base+'-'+p.key} colorInterpolationFilters="sRGB">
    <feColorMatrix in="SourceGraphic" type="matrix" values={'0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 '+mask} result="mask"/>
    <feColorMatrix in="SourceGraphic" type="matrix" values={matrix+' 0 0 0 1 0'} result="paint"/>
    <feComposite in="paint" in2="mask" operator="in" result="painted"/>
    <feComposite in="painted" in2="SourceGraphic" operator="over"/>
   </filter>;
  }))}</defs>
 </svg>;
}
