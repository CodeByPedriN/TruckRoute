'use strict'
const dist=(a,b)=>Math.hypot(b[0]-a[0],b[1]-a[1])
const angle=(a,b)=>Math.atan2(b[0]-a[0],a[1]-b[1])
const wrap=x=>Math.atan2(Math.sin(x),Math.cos(x))
function project(p,a,b){
 const dx=b[0]-a[0],dy=b[1]-a[1]
 const t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/(dx*dx+dy*dy||1)))
 const q=[a[0]+dx*t,a[1]+dy*t]
 return {q,d:dist(q,p),t}
}
// Endpoint tangents from the map editor's node rotations.
function roadCurve(pts,yaw,a,b){
 const x=pts[a],y=pts[b],d=dist(x,y)
 function control(i,j){
  if(yaw[i]==null)return pts[i].map((v,k)=>v+(pts[j][k]-v)/3)
  const p=pts[i],q=pts[j],u=-Math.sin(yaw[i]),v=-Math.cos(yaw[i])
  const size=((q[0]-p[0])*u+(q[1]-p[1])*v<0?-1:1)*d/3
  return [p[0]+u*size,p[1]+v*size]
 }
 return [control(a,b),control(b,a)]
}
function graph({pts,edges,cities,companies,poi,yaw,nativeCount=pts.length,bridges=[],ports={},links=[]}){
 const curve=(a,b)=>roadCurve(pts,yaw,a,b)
 // The renderer, route endpoints and vehicle marker share this cubic.
 function geometry(a,b){
  const p=pts[a],q=pts[b],[u,v]=curve(a,b)
  function at(t){
   const s=1-t,x=s*s*s,y=3*t*s*s,z=3*s*t*t,w=t*t*t
   return [p[0]*x+u[0]*y+v[0]*z+q[0]*w,p[1]*x+u[1]*y+v[1]*z+q[1]*w]
  }
  const bend=Math.abs(wrap(angle(p,u)-angle(v,q)))
  return {at,n:Math.min(96,Math.max(4,Math.ceil(bend*9),Math.ceil(dist(p,q)/7)))}
 }
 function onCurve(p,a,b){
  const {at}=geometry(a,b)
  let best=Infinity,t=0
  // Bracket the closest part, then refine in parameter space.
  function error(u){
   const q=at(u)
   return (q[0]-p[0])**2+(q[1]-p[1])**2
  }
  for(let j=0;j<=12;j++){
   const e=error(j/12)
   if(e<best){best=e;t=j/12}
  }
  let l=Math.max(0,t-1/12),r=Math.min(1,t+1/12)
  for(let j=0;j<18;j++){
   const u=(2*l+r)/3,v=(l+2*r)/3
   if(error(u)<error(v))r=v;else l=u
  }
  if(error((l+r)/2)<best)t=(l+r)/2
  const q=at(t)
  return {a,b,t,q,d:dist(q,p),h:angle(at(Math.max(0,t-.001)),at(Math.min(1,t+.001)))}
 }
 const adj=pts.map(()=>[]),parent=pts.map((_,i)=>i)
 function root(i){while(i!==parent[i])i=parent[i]=parent[parent[i]];return i}
 for(const [a,b,dir,k] of edges){
  parent[root(a)]=root(b)
  let w=dist(pts[a],pts[b])*(k===2?.84:k===0?5:1)+(k===3&&a<nativeCount&&b<nativeCount?5:0)
  if(dir>=0)adj[a].push([b,w])
  if(dir<=0)adj[b].push([a,w])
 }
 const sizes={}
 for(let i=0;i<pts.length;i++)sizes[root(i)]=(sizes[root(i)]||0)+1
 const roads=edges.filter(e=>sizes[root(e[0])]>=3000)
 const tiles=new Map()
 for(let e of roads){
  let a=pts[e[0]],b=pts[e[1]]
  const [u,v]=curve(e[0],e[1])
  for(let i=Math.floor(Math.min(a[0],b[0],u[0],v[0])/500);i<=Math.floor(Math.max(a[0],b[0],u[0],v[0])/500);i++)
   for(let j=Math.floor(Math.min(a[1],b[1],u[1],v[1])/500);j<=Math.floor(Math.max(a[1],b[1],u[1],v[1])/500);j++){
    const k=i*10000+j
    if(!tiles.has(k))tiles.set(k,[])
    tiles.get(k).push(e)
   }
 }
 function near([x,y],r){
  if(r>30000)return roads
  let set=new Set()
  for(let i=Math.floor((x-r)/500);i<=Math.floor((x+r)/500);i++)
   for(let j=Math.floor((y-r)/500);j<=Math.floor((y+r)/500);j++)
    for(let e of tiles.get(i*10000+j)||[])set.add(e)
  return [...set]
 }
 function snap(p,h,precise=true){
  let best,score=Infinity
  for(let [a,b,dir,k] of near(p,1000)){
   const rough=project(p,pts[a],pts[b])
   if(rough.d>score+dist(pts[a],pts[b])/3)continue
   const v=precise?onCurve(p,a,b):rough
   let s=v.d+(k===0?50:0)
   if(h!=null&&dir)s+=25*(1-Math.cos((v.h??angle(pts[a],pts[b]))-h)*dir)
   if(s<score){best={...v,a,b,dir};score=s}
  }
  return best&&best.d<850?best:null
 }
 // Match only for display. Do not alter telemetry or hide a genuine departure.
 function displayPoint(p,h,route,index=0,last=null){
  let best=null,score=Infinity
  if(route){
   const end=Math.min(route.path.length-1,index+10)
   for(let i=Math.max(0,index-4);i<end;i++){
    if(route.crossing?.idx===i||route.crossings?.some(c=>c.idx===i))continue
    const a=route.path[i],b=route.path[i+1]
    if(dist(a,b)<.01)continue
    const v=project(p,a,b),cos=Math.cos(angle(a,b)-h)
    const cost=v.d+6*(1-cos)+.04*Math.abs(index-i)
    if(v.d<=13&&cos>.4&&cost<score){
     best={p:v.q,i};score=cost
    }
   }
   if(best&&score<=9)return best
  }
  for(const edge of near(p,24)){
   const [a,b,dir,k,lanes]=edge,A=pts[a],B=pts[b]
   const radius=Math.min(14,Math.max(7,(lanes||2)*2+(k===2?6:4.5)))
   if(project(p,A,B).d>radius+dist(A,B)/3)continue
   const v=onCurve(p,a,b)
   if(v.d>radius+.01)continue
   const cos=Math.cos(v.h-h),alignment=dir?cos*dir:Math.abs(cos)
   if(alignment<.5)continue
   const cost=v.d+7*(1-alignment)+(k===0?4:0)+(best?.i!=null?4:0)-(edge===last?1.4:0)
   if(cost<score){score=cost;best={p:v.q,edge}}
  }
  return best||{p}
 }
 // A* over the road network. The start and destination are projected onto edges.
 function route(p,dest,h,landOnly=false){
  const start=snap(p,h),end=snap(dest)
  if(!start||!end)return null
  if(root(start.a)!==root(end.a)){
   if(landOnly)return null
   let selected=null,score=Infinity
   for(const [a,b,minutes,km] of links){
    const from=snap(ports[a]),to=snap(ports[b])
    if(!from||!to||root(from.a)!==root(start.a)||root(to.a)!==root(end.a))continue
    const first=route(p,ports[a],h,true),second=route(ports[b],dest,null,true)
    if(!first||!second)continue
    let cost=(first.len+second.len)*.019/70*60+minutes
    if(cost>=score)continue
    score=cost
    const span=dist(first.path.at(-1),second.path[0]),offset=first.len+span
    const crossing={at:first.len,until:offset,idx:first.path.length-1,a,b,minutes,km}
    selected={path:first.path.concat(second.path),lengths:first.lengths.concat(second.lengths.map(v=>offset+v)),
     turns:[...first.turns,crossing,...second.turns.map(t=>({...t,at:t.at+offset}))],
     len:offset+second.len,crossing}
   }
   return selected
  }
  const heap=[],cost=new Float64Array(pts.length).fill(Infinity),prev=new Int32Array(pts.length).fill(-1)
  function add(i,g,last){
   if(g>=cost[i])return
   cost[i]=g;prev[i]=last
   let f=g+dist(pts[i],end.q)*.83,n=heap.length
   while(n&&heap[(n-1)>>1][0]>f){heap[n]=heap[(n-1)>>1];n=(n-1)>>1}
   heap[n]=[f,i,g]
  }
  let goal=-1,total=Infinity
  if(start.a===end.a&&start.b===end.b&&(!start.dir||dist(pts[start.a],end.q)*start.dir>=dist(pts[start.a],start.q)*start.dir))total=dist(start.q,end.q)
  for(const j of [start.a,start.b]){
   if(j===start.a&&start.dir>0||j===start.b&&start.dir<0)continue
   add(j,dist(pts[j],start.q)+(h!=null&&Math.cos(angle(start.q,pts[j])-h)<-.25?120:0),-1)
  }
  while(heap.length){
   let [f,i,g]=heap[0],last=heap.pop(),n=0
   if(f>=total)break
   if(heap.length){
    while(n*2+1<heap.length){
     let c=n*2+1
     if(heap[c+1]&&heap[c+1][0]<heap[c][0])c++
     if(last[0]<=heap[c][0])break
     heap[n]=heap[c];n=c
    }
    heap[n]=last
   }
   if(cost[i]<g)continue
   if((i===end.a&&end.dir>=0||i===end.b&&end.dir<=0)&&g+dist(pts[i],end.q)<total){goal=i;total=g+dist(pts[i],end.q)}
   for(let [j,w] of adj[i])add(j,g+w,i)
  }
  if(!isFinite(total))return null
  let ids=[]
  for(let i=goal;i>=0;i=prev[i])ids.push(i)
  ids.reverse()
  return trace(ids,start.q,end.q,start,end)
 }
 // Concatenate without losing earlier legs, manoeuvres or ferry offsets.
 function join(parts){
  if(parts.length===1)return parts[0]
  const path=[],lengths=[],turns=[],crossings=[]
  let len=0
  for(const part of parts){
   const offset=len+(path.length?dist(path.at(-1),part.path[0]):0)
   const base=path.length
   for(let j=0;j<part.path.length;j++){
    path.push(part.path[j]);lengths.push(offset+part.lengths[j])
   }
   for(const t of part.turns){
    const turn={...t,at:t.at+offset}
    if(t.a){turn.until+=offset;turn.idx+=base;crossings.push(turn)}
    turns.push(turn)
   }
   len=offset+part.len
  }
  return {path,lengths,turns,len,crossing:crossings[0],crossings}
 }
 // The game sends the sector UIDs at each end of a prefab. Insert only
 // map points from that same junction. Do not move any waypoint to a new UID.
 function inside(a,b){
  if(a===b||a>=nativeCount||b>=nativeCount||adj[a].some(([j])=>j===b))return []
  const pending=new Map([[a,0]]),prev=new Map()
  while(pending.size){
   let i,cost=Infinity
   for(const [v,w] of pending)if(w<cost){i=v;cost=w}
   pending.delete(i)
   if(i===b){
    const path=[]
    for(let j=prev.get(i);j!==a;j=prev.get(j))path.push(j)
    return path.reverse()
   }
   for(const [j,w] of adj[i]){
    if(j<nativeCount&&j!==b||!pending.has(j)&&prev.has(j))continue
    if(cost+w<(pending.get(j)??Infinity)){prev.set(j,i);pending.set(j,cost+w)}
   }
  }
  return []
 }
 function fromGame(p,ids,h,stops=[],delivery=null,tolerance=300){
  if(!ids?.length||ids.some(i=>!Number.isInteger(i)||!pts[i]))return null
  if(nativeCount<pts.length){
   const expanded=[ids[0]],indices=[0]
   for(let i=1;i<ids.length;i++){
    expanded.push(...inside(ids[i-1],ids[i]),ids[i])
    indices.push(expanded.length-1)
   }
   ids=expanded;stops=stops.map(i=>indices[i])
  }
  let best=dist(p,pts[ids[0]]),first=0,start=p,startLeg=null
  // Prefer the first matching stretch on a detour that doubles back.
  for(let i=1;i<ids.length&&best>12;i++){
   const a=pts[ids[i-1]],b=pts[ids[i]]
   if(dist(a,b)>1600)continue
   if(project(p,a,b).d>best+dist(a,b)/3)continue
   const v=onCurve(p,ids[i-1],ids[i])
   if(v.d+3<best){best=v.d;first=i;start=v.q;startLeg=v}
   if(i>=5&&best<75)break
  }
  if(best>850)return null
  if(!startLeg){
   const entry=snap(p,h)
   if(entry&&entry.d<15&&(entry.a===ids[0]||entry.b===ids[0])){
    startLeg=entry;start=entry.q
   }
  }
  const parts=[],markers=stops.filter(i=>i>=first&&i<ids.length-1).map(i=>pts[ids[i]])
  let partial=false,begin=first,repairs=0
  for(let i=first+1;i<ids.length;i++){
   const a=ids[i-1],b=ids[i]
   if(adj[a].some(e=>e[0]===b)||adj[b].some(e=>e[0]===a))continue
   partial=true
   if(dist(pts[a],pts[b])<=450)continue
   // Replace only the gap, never the remaining itinerary.
   if(++repairs>10)return null
   parts.push(trace(ids.slice(begin,i),start,pts[a],startLeg))
   const repair=route(pts[a],pts[b])
   if(!repair)return null
   parts.push(repair)
   begin=i;start=pts[b];startLeg=null
  }
  const end=pts[ids.at(-1)]
  parts.push(trace(ids.slice(begin),start,end,startLeg))
  let extended=false
  if(delivery&&dist(end,delivery)>tolerance){
   const remaining=route(end,delivery)
   if(remaining){
    markers.push(end);parts.push(remaining);extended=true;partial=true
   }
  }
  const result=join(parts)
  result.approximate=partial
  result.extended=extended
  result.stops=[]
  let from=0
  for(const point of markers){
   const i=result.path.indexOf(point,from)
   if(i<0)continue
   result.stops.push({p:point,at:result.lengths[i]});from=i+1
  }
  return result
 }
 function trace(ids,origin,target,startLeg,endLeg){
  let path=[origin,...ids.map(i=>pts[i]),target],lengths=[0],turns=[]
  for(let i=1;i<path.length;i++)lengths.push(lengths[i-1]+dist(path[i-1],path[i]))
  for(let i=1;i<path.length-1;i++){
   if(adj[ids[i-1]].length<2||lengths[i]<15||lengths.at(-1)-lengths[i]<4)continue
   let a=i-1,b=i+1
   while(a>0&&lengths[i]-lengths[a]<32)a--
   while(b<path.length-1&&lengths[b]-lengths[i]<32)b++
   let diff=wrap(angle(path[i],path[b])-angle(path[a],path[i]))
   if(Math.abs(diff)>.59&&(!turns.length||lengths[i]-turns.at(-1).at>75))turns.push({at:lengths[i],side:diff>0?1:-1})
  }
  const line=[path[0]],offsets=[0]
  let next=0
  function append(v){
   offsets.push(offsets.at(-1)+dist(line.at(-1),v));line.push(v)
  }
  function arc(a,b,from,to){
   const curve=geometry(a,b),n=Math.ceil(curve.n*Math.abs(to-from))
   for(let j=1;j<n;j++)append(curve.at(from+(to-from)*j/n))
  }
  for(let i=1;i<path.length;i++){
   if(i>=2&&i<=ids.length)arc(ids[i-2],ids[i-1],0,1)
   else if(i===1&&startLeg){
    const {a,b,t}=startLeg
    arc(a,b,t,ids.length?(ids[0]===a?0:1):endLeg.t)
   }else if(i===path.length-1&&endLeg){
    const {a,b,t}=endLeg
    arc(a,b,ids.at(-1)===a?0:1,t)
   }
   append(path[i])
   if(turns[next]?.at===lengths[i])turns[next++].at=offsets.at(-1)
  }
  return {path:line,lengths:offsets,turns,len:offsets.at(-1)}
 }
 for(let [key,p] of Object.entries(ports))if(links.some(l=>l[0]===key))poi.push([key.startsWith('tunnel')?'Trem':'Balsa',...p])
 const places=cities.filter(c=>snap(c.slice(1),null,false))
 return {near,roads,bridges:new Set(bridges.filter(([,lower])=>sizes[root(edges[lower][0])]>=3000).map(([upper])=>edges[upper])),snap,route,fromGame,places,pts,curve,displayPoint,onCurve,poi:poi.filter(c=>snap(c.slice(1),null,false)),companies:companies.filter(c=>places.some(a=>a[0]===c[0])&&snap(c.slice(2),null,false))}
}
if(typeof module!=='undefined')module.exports={graph,angle,project,dist,roadCurve}
