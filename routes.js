'use strict'
// ETS2LA publishes 6000 slots of (uint64 node UID, float metres, float seconds).
function routeReader(uids){
 const index=new Map(uids.map((id,i)=>[id,i]))
 let raw=null,active=null,blocked=null,lastJob='',lastKm=0,revision=0,status='absent',changedAt=0
 function read(b,now=Date.now()){
  if(b.length!==96000){raw=null;status='absent';return}
  const rows=[]
  let gap=false,increases=0,decreases=0,missing=0
  for(let i=0;i<b.length;i+=16){
   const uid=b.readBigUInt64LE(i)
   // A zero may delimit legs. Padding at the end has no following vertex.
   if(!uid){gap=true;continue}
   const d=b.readFloatLE(i+8),t=b.readFloatLE(i+12)
   if(!Number.isFinite(d)||!Number.isFinite(t)||d<0||t<0){raw=null;status='invalid';return}
   const last=rows.at(-1)
   if(last&&!gap){
    if(d>last.d)increases++
    if(d<last.d)decreases++
   }
   const id=index.get(uid.toString(16))
   if(id===undefined)missing++
   rows.push({id,d,gap});gap=false
  }
  if(!rows.length){raw=null;blocked=null;status='empty';return}
  const reversed=increases>decreases
  if(reversed)rows.reverse()
  if(missing>rows.length*.15||rows.at(-1).id===undefined||
   rows.length===6000&&rows.at(-1).d>500){raw=null;status='invalid';return}
  const ids=[],stops=[]
  for(let i=0;i<rows.length;i++){
   const {id,d}=rows[i],prev=rows[i-1]
   if(prev&&ids.length&&((reversed?prev.gap:rows[i].gap)||(prev.d<150&&d>prev.d+250))){
    if(stops.at(-1)!==ids.length-1)stops.push(ids.length-1)
   }
   if(id!==undefined&&ids.at(-1)!==id)ids.push(id)
  }
  const key=ids.join(',')+'|'+stops.join(',')+'|'+!!missing
  if(raw?.key!==key){
   raw={ids,key,stops,partial:missing>0}
   changedAt=now
  }
  status='available'
 }
 function update(frame,now=Date.now()){
  const job=[frame.city,frame.company,frame.source,frame.pickup,frame.loaded,frame.cargo].join('|')
  const km=frame.km
  if(!frame.paused){
   // Distance and geometry arrive on separate clocks. A change in distance
   // shortly AFTER a new path must not invalidate that new path.
   const stale=now-changedAt>2000&&Math.abs(lastKm-km)>1.5
   const change=lastJob!==''&&job!==lastJob
   if(active&&(change||km<=0||stale))blocked=active.key
   lastJob=job;lastKm=km
  }
  let next=frame.paused?active:km>0?raw:null
  if(next&&next.key===blocked)next=null
  if(next)blocked=null
  if(next?.key!==active?.key){active=next;revision++}
  const state=active?(active.partial?'partial':'ready'):raw&&blocked===raw.key?'waiting':status
  return {...frame,routeState:state,revision,nodes:active?.ids||null,stops:active?.stops||[]}
 }
 function reset(){
  raw=null;active=null;blocked=null;lastJob='';lastKm=0;revision++;status='absent';changedAt=0
 }
 return {read,update,reset}
}
module.exports=routeReader
