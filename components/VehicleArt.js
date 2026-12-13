import {resolveVehicleEmoji} from '../lib/vehicleEmojis';

export default function VehicleArt({data,emoji=resolveVehicleEmoji(data)}){
 return <img className="vehicle-art vehicle-emoji" src={emoji.src} style={{filter:emoji.filter}} width="80" height="80" alt="" draggable={false}/>;
}
