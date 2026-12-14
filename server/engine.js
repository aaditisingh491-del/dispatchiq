export function haversine(a,b){const rad=x=>x*Math.PI/180, dLat=rad(b.lat-a.lat),dLon=rad(b.lng-a.lng);const h=Math.sin(dLat/2)**2+Math.cos(rad(a.lat))*Math.cos(rad(b.lat))*Math.sin(dLon/2)**2;return 6371*2*Math.atan2(Math.sqrt(h),Math.sqrt(1-h))}
// Synthetic straight-line distance, 1.3 road factor and 35 km/h average speed.
export function estimateMinutes(a,b){return Math.max(1,Math.ceil(haversine(a,b)*1.3/35*60))}
export function chooseVehicle(vehicles,order){return vehicles.filter(v=>v.available&&Number(v.capacity)>=Number(order.weight)).map(v=>({...v,distance:haversine(v,order)})).sort((a,b)=>a.distance-b.distance||Number(a.id)-Number(b.id))[0]||null}
export const transitions={Pending:['Assigned','Cancelled'],Assigned:['In Transit','Cancelled'],'In Transit':['Delivered','Cancelled'],Delivered:[],Cancelled:[]};
