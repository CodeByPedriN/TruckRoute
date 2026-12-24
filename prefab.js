'use strict'
// SCS v2 uses CityHash64 (an ordinary filename index) on the path
// relative to the game root. Only request descriptors listed in def.scs.
const mask=(1n<<64n)-1n,A=0xc3a5c85c97cb3127n,B=0xb492b66fbe98f273n,C=0x9ae16a3b2f90404fn
function pathId(name){
 const data=Buffer.from(name.replace(/^\//,'')),size=data.length,n=BigInt(size)
 const word=i=>data.readBigUInt64LE(i)
 const rot=(x,r)=>{x&=mask;return (x>>r)|(x<<(64n-r)&mask)}
 const mix=x=>(x&mask)^((x&mask)>>47n)
 const pair=(u,v,m=0x9ddfea08eb382d69n)=>mix((mix((u^v)*m)^v)*m)*m&mask
 const D=0xc949d7c7509e6557n
 if(size<=8)return null
 const first=word(0),last=word(size-8)
 if(size<=16)return pair(first,rot(last+n,n))^last
 if(size<=32){
  const x=first*B,y=word(8),z=last*C
  return pair(rot(x-y,43n)+rot(z,30n)+word(size-16)*A,x+rot(y^D,20n)-z+n)
 }
 if(size<=64){
  function half(i,x,y){
   const u=rot(x+y,52n),v=rot(x,37n)
   x+=word(i+8)
   const t=rot(x,7n)
   x+=word(i+16)
   return [x+y,v+rot(x,31n)+u+t]
  }
  const [a,b]=half(0,first+(n+word(size-16))*A,word(24))
  const [c,d]=half(size-32,word(16)+word(size-32),last)
  return mix(mix((a+d)*C+(c+b)*A)*A+b)*C&mask
 }
 function block(i,a,b){
  a+=word(i);b=rot(a+b+word(i+24),21n)
  const start=a
  a+=word(i+8)+word(i+16)
  return [(a+word(i+24))&mask,(b+rot(a,44n)+start)&mask]
 }
 let x=word(size-40),y=word(size-16)+word(size-56),z=pair(word(size-48)+n,word(size-24))
 let v=block(size-64,n,z),w=block(size-32,y+B,x)
 x=x*B+first
 for(let i=0;i+64<size;i+=64){
  x=(rot(x+y+v[0]+word(i+8),37n)*B)^w[1]
  y=rot(y+v[1]+word(i+48),42n)*B+v[0]+word(i+40)
  z=rot(z+w[0],33n)*B
  v=block(i,v[1]*B,x+w[0])
  w=block(i+32,z+w[1],y+word(i+16))
  ;[x,z]=[z,x]
 }
 return pair(pair(v[0],w[0])+mix(y)*B+z,pair(v[1],w[1])+x)
}

// A divided approach has two paths between an entrance and the ring.
// Only assign a direction to unambiguous pairs. Single arms stay two-way.
function circulation({loop,cx,cy,sense},points,group,nodes){
 const directions=new Map()
 const side=(i,j)=>Math.sign((points[i].x-cx)*(points[j].y-cy)-(points[i].y-cy)*(points[j].x-cx))*sense
 for(const i of loop)for(const j of points[i].links)if(loop.has(j))directions.set(i+':'+j,side(i,j))
 for(const i of nodes.keys()){
  const arms=points[i].links.filter(j=>group.has(j))
  if(arms.length!==2)continue
  const paths=arms.map(j=>{
   const path=[i,j]
   while(!loop.has(path.at(-1))){
    const cur=path.at(-1)
    if(nodes.has(cur))return null
    const next=points[cur].links.filter(k=>group.has(k)&&k!==path.at(-2))
    if(next.length!==1||path.includes(next[0]))return null
    path.push(next[0])
   }
   return path
  })
  if(!paths.every(Boolean)||side(i,paths[0].at(-1))*side(i,paths[1].at(-1))!==-1)continue
  for(const path of paths){
   const dir=side(i,path.at(-1))
   for(let j=1;j<path.length;j++){
    const a=path[j-1],b=path[j]
    directions.set(a+':'+b,dir);directions.set(b+':'+a,-dir)
   }
  }
 }
 return directions
}
// Read the map overlay, entrances and fuel spawn points of a v25 prefab.
// Unmatched layouts keep the original sector graph.
function descriptor(b){
 if(b.length<96||b.readUInt32LE(0)!==25)return
 const u=i=>b.readUInt32LE(i),f=i=>b.readFloatLE(i)
 function section(n,at,step,read){
  const count=u(n*4),pos=u(at*4)
  if(pos+count*step>b.length)return []
  return Array.from({length:count},(_,i)=>read(pos+i*step))
 }
 const anchors=section(1,12,104,p=>[f(p+16),f(p+24),f(p+28),f(p+36)])
 if(!anchors.length||anchors.length>10)return
 const fuel=section(5,16,36,p=>u(p+28)===3?[f(p),f(p+8),2*Math.atan2(f(p+20),f(p+12))]:null).filter(Boolean)
 const points=section(8,20,48,p=>({
  x:f(p+8),y:f(p+16),height:f(p+12),size:b[p+1]&31,flags:u(p+4),
  links:Array.from({length:Math.min(6,u(p+44))},(_,j)=>u(p+20+j*4))
 }))
 const areas=[],roads=[],seen=new Set()
 for(const [id,first] of points.entries()){
  if(seen.has(id)||!first.links.length)continue
  const polygon=first.size===13,group=new Set([id])
  for(const j of group){
   seen.add(j)
   for(const k of points[j].links)if(points[k]&&(points[k].size===13)===polygon)group.add(k)
  }
  if(polygon){
   if(!fuel.length||group.size<3)continue
   const loop=[id]
   let prev=-1,cur=id
   while(loop.length<=group.size){
    const next=points[cur].links.find(k=>k!==prev&&group.has(k))
    if(next==null||next===id)break
    loop.push(next);prev=cur;cur=next
   }
   if(loop.length===group.size&&points[cur].links.includes(id))areas.push(loop.map(k=>points[k]))
   continue
  }
  if(group.size<=anchors.length||anchors.length<2)continue
  const nodes=new Map()
  for(const i of group){
   const {x,y}=points[i]
   for(let j=0;j<anchors.length;j++){
    const [a,b]=anchors[j]
    if(Math.hypot(x-a,y-b)<2.5)nodes.set(i,j)
   }
  }
  if(new Set(nodes.values()).size!==anchors.length)continue
  const rank=[...group].some(i=>points[i].flags&512)?0:1
  roads.push({group,nodes,rank})
 }
 // Prefer the detailed hand-drawn overlay to the editor's generated star.
 const road=roads.sort((a,b)=>b.rank-a.rank||b.group.size-a.group.size)[0]
 if(!road&&!fuel.length)return
 if(road){
  // Peel the approach arms. A single closed ring is a candidate roundabout.
  const loop=new Set([...road.group].filter(i=>!road.nodes.has(i)))
  let size
  do{
   size=loop.size
   for(const i of loop)if(points[i].links.filter(k=>loop.has(k)).length<2)loop.delete(i)
  }while(size!==loop.size)
  if(size>=5&&[...loop].every(i=>points[i].links.filter(k=>loop.has(k)).length===2)){
   const cx=[...loop].reduce((a,i)=>a+points[i].x,0)/size
   const cy=[...loop].reduce((a,i)=>a+points[i].y,0)/size
   const radii=[...loop].map(i=>Math.hypot(points[i].x-cx,points[i].y-cy))
   const r=radii.reduce((a,b)=>a+b,0)/size
   if(Math.max(...radii)<1.45*r&&Math.min(...radii)>.55*r){
    // Determine circulation from the actual lane curves, including UK prefabs.
    let sense=0
    section(2,13,132,p=>{
     const x=f(p+16)-cx,y=f(p+24)-cy,a=f(p+28)-cx,b=f(p+36)-cy
     if(Math.abs(Math.hypot(x,y)-r)<.42*r&&Math.abs(Math.hypot(a,b)-r)<.42*r)sense+=x*b-y*a
    })
    if(Math.abs(sense)>r*r)road.ring={loop,cx,cy,sense:Math.sign(sense)}
   }
  }
 }
 if(road?.ring)road.directions=circulation(road.ring,points,road.group,road.nodes)
 return {road,points,anchors,areas,fuel}
}
function templates(dir,paths){
 const result=new Map(),fs=require('fs'),path=require('path'),entries=require('./archive')
 for(const file of ['base.scs','base_share.scs']){
  const src=path.join(dir,file)
  if(!fs.existsSync(src))continue
  for(const [keys,bytes] of entries(src,paths)){
   const data=descriptor(bytes)
   if(data)for(const key of keys)result.set(key,data)
  }
 }
 return result
}
function order(b,i,end){
 if(i+81>end)return
 const p=i+77+8*b.readUInt32LE(i+73)
 if(p+4>end)return
 const count=b.readUInt32LE(p)
 if(!count||count>10||p+4+count*8>end)return
 return Array.from({length:count},(_,j)=>b.readBigUInt64LE(p+4+j*8))
}
function place(model,ids,{pts,yaw,heights,edges,poi,decor}){
 const {anchors,points,road,areas,fuel}=model
 const n=anchors.length
 if(n!==ids.length||ids.some(i=>i==null)||n<2)return
 const [x0,y0]=anchors[0],[a,b]=pts[ids[0]]
 let dot=0,cross=0
 for(let i=1;i<n;i++){
  const [x,y]=anchors[i],[u,v]=pts[ids[i]]
  dot+=(x-x0)*(u-a)+(y-y0)*(v-b)
  cross+=(x-x0)*(v-b)-(y-y0)*(u-a)
 }
 const turn=Math.atan2(cross,dot),c=Math.cos(turn),s=Math.sin(turn)
 const transform=(x,y)=>[a+c*(x-x0)-s*(y-y0),b+s*(x-x0)+c*(y-y0)]
 for(let i=0;i<n;i++){
  const [x,y]=transform(...anchors[i]),[u,v]=pts[ids[i]]
  if(!(Math.hypot(x-u,y-v)<3))return
 }
 const rounded=([x,y])=>[Math.round(x*10)/10,Math.round(y*10)/10]
 if(fuel.length){
  for(const polygon of areas){
   const path=polygon.flatMap(p=>rounded(transform(p.x,p.y)))
   decor.push([path[0],path[1],0,0,4,path])
  }
  for(const [x,y,h] of fuel){
   const p=rounded(transform(x,y))
   poi.push(['Posto',...p])
   decor.push([...p,5,13,5,Math.round((turn-h)*1000)/1000])
  }
 }
 if(!road)return {fuel:fuel.length}
 const {group,nodes,ring}=road
 const local=new Map(),index=i=>{
  if(!local.has(i)){
   const p=points[i]
   local.set(i,pts.length)
   pts.push(rounded(transform(p.x,p.y)))
   heights.push(heights[ids[0]]+p.height-points[nodes.keys().next().value].height)
   // A null tangent denotes a junction with independent approach bearings.
   let links=p.links.filter(k=>group.has(k))
   if(ring?.loop.has(i))links=links.filter(k=>ring.loop.has(k))
   if(links.length===2){
    const [l,r]=links.map(j=>points[j])
    yaw.push(Math.round(1000*(Math.atan2(r.x-l.x,r.y-l.y)-turn))/1000)
   }else yaw.push(null)
  }
  return local.get(i)
 }
 for(const [i,j] of nodes)local.set(i,ids[j])
 if(ring){
  const island=[]
  let previous=-1,current=ring.loop.values().next().value
  while(island.length<ring.loop.size*2){
   const p=points[current]
   island.push(...rounded(transform(p.x,p.y)))
   const next=p.links.find(k=>ring.loop.has(k)&&k!==previous)
   previous=current;current=next
  }
  const [x,y]=rounded(transform(ring.cx,ring.cy))
  decor.push([x,y,ring.sense,0,6,island])
 }
 for(const i of group){
  const p=points[i]
  for(const j of p.links){
   if(j<=i||!group.has(j))continue
   const q=points[j]
   const dir=road.directions?.get(i+':'+j)||0
   const lanes=p.size===16||q.size===16?1:0
   edges.push([index(i),index(j),dir,3,lanes])
  }
 }
 return {road:true,fuel:fuel.length}
}
module.exports={pathId,templates,order,place}
