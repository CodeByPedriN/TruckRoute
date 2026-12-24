const prefab=require('./prefab')
const entries=require('./archive'),fs=require('fs'),path=require('path')
function token(x){let s='';while(x){s+=' 0123456789abcdefghijklmnopqrstuvwxyz_'[Number(x%38n)];x/=38n}return s}
function nodeTable(b){
 for(let i=0,end=b.length-4;end>=24&&i<50000;i++,end-=8){
 if(b.readUInt32LE(end)!==i)continue
 let best;for(let p=end-4;p>=20;p-=56){
 let n=(end-4-p)/56
 if(b.readUInt32LE(p)===n && (n||p===20))best=[p+4,end]
 if(p<76)break
 let q=p-32,mag=0;for(let k=0;k<16;k+=4)mag+=b.readFloatLE(q+k)**2
 if(!(mag>.8&&mag<1.2))break
 }
 if(best&&best[1]-best[0]>56)return best
 }
}
function parkingTrigger(b,start,end){
 // Tags and vertex references precede the first trigger action.
 if(start+8>end)return false
 let p=start+4+8*b.readUInt32LE(start)
 if(p+4>end)return false
 const count=b.readUInt32LE(p)
 p+=4+8*count
 return count>0&&p+12<=end&&b.readUInt32LE(p)>0&&token(b.readBigUInt64LE(p+4))==='hud_parking'
}
// Compare local heights at actual crossings, not the average height of a
// whole road. Long, gently sloping segments may pass both above and below.
function gradeCrossings(pts,heights,yaw,edges){
 const {roadCurve}=require('./nav')
 const cells=new Map(),top=new Map()
 function cross(a,b){
  if(a.index===b.index)return
  const [i,j]=edges[a.index],[k,l]=edges[b.index]
  if(i===k||i===l||j===k||j===l)return
  const d=a.dx*b.dy-a.dy*b.dx
  if(Math.abs(d)<.001)return
  const x=b.x-a.x,y=b.y-a.y
  const u=(x*b.dy-y*b.dx)/d,v=(x*a.dy-y*a.dx)/d
  if(u<0||u>1||v<0||v>1)return
  const diff=(a.h+u*a.dh)-(b.h+v*b.dh)
  if(Math.abs(diff)>=3.5){
   const upper=diff>0?a.index:b.index,lower=diff>0?b.index:a.index
   top.set(upper+":"+lower,[upper,lower])
  }
 }
 for(let index=0;index<edges.length;index++){
  const [i,j,,k]=edges[index]
  if(!k)continue
  const p=pts[i],q=pts[j],[a,b]=roadCurve(pts,yaw,i,j)
  const count=Math.min(128,Math.max(2,Math.ceil(Math.hypot(q[0]-p[0],q[1]-p[1])/16)))
  const dh=(heights[j]-heights[i])/count
  let [x,y]=p
  for(let step=1;step<=count;step++){
   const t=step/count,s=1-t,u=s*s*s,v=3*s*s*t,w=3*s*t*t,z=t*t*t
   const X=p[0]*u+a[0]*v+b[0]*w+q[0]*z,Y=p[1]*u+a[1]*v+b[1]*w+q[1]*z
   const line={x,y,dx:X-x,dy:Y-y,index,h:heights[i]+dh*(step-1),dh}
   for(let c=Math.floor(Math.min(x,X)/70);c<=Math.floor(Math.max(x,X)/70);c++)
    for(let r=Math.floor(Math.min(y,Y)/70);r<=Math.floor(Math.max(y,Y)/70);r++){
     const key=c*10000+r
     let list=cells.get(key)
     if(!list)cells.set(key,list=[])
     for(const segment of list)cross(line,segment)
     list.push(line)
    }
   x=X;y=Y
  }
 }
 return [...top.values()]
}
function build(dir){
const paths=new Map(),heights=[]
const ports={},links=[],poi=[],companyNames={}
const decor=[],models=new Map();const items=new Map(),cities=[],companies=[],roads={},services={},sets=[]
for(const b of entries(path.join(dir,'def.scs'))){
 const s=b.toString()
 for(const [,id,body] of s.matchAll(/company_permanent\s*:\s*company\.permanent\.(\w+)\s*\{([^}]+)/g)){
  const name=body.match(/\bname\s*:\s*"([^"]+)"/)?.[1]
  if(name&&!name.includes('@@'))companyNames[id]=name
 }
 for(const [,a,b,body] of s.matchAll(/ferry_connection\s*:\s*conn\.(\w+)\.(\w+)\s*\{([^}]+)/g)){
  links.push([a,b,Number(body.match(/time:\s*(\d+)/)?.[1]||90),Number(body.match(/distance:\s*(\d+)/)?.[1]||50)])
 }
 for(const [,key,def] of s.matchAll(/model_def\s*:\s*model\.(\w+)\s*\{([^}]+)/g)){let m=def.match(/model_desc:\s*"([^"]+)/)?.[1]||"";if(/house|build|industr|apartm|warehouse|skyscraper|hangar|factory|residen|village|office|shop/.test(m))models.set(key,1);else if(/forest|vegetation|tree|woodland/.test(m))models.set(key,2)}
 for(const [,key,def] of s.matchAll(/road_look\s*:\s*road\.(\w+)\s*\{([^}]+)/g)){
  let right=/lanes_right\[\]\s*:\s*traffic_lane\.road/.test(def)
  let left=/lanes_left\[\]\s*:\s*traffic_lane\.road/.test(def)
  const lanes=(def.match(/lanes_(?:left|right)\[\]\s*:\s*traffic_lane\.road/g)||[]).length
  const median=left&&right?Math.min(12,Math.max(0,Number(def.match(/\broad_offset:\s*([.0-9]+)/)?.[1])||0)):0
  roads[key]=[right&&!left?1:left&&!right?-1:0,/motorway|highway/.test(def)?2:!left&&!right?0:1,Math.min(8,lanes),median]
 }
 for(const [,key,def] of s.matchAll(/prefab_model\s*:\s*prefab\.(\w+)\s*\{([^}]+)/g)){
  let s=def.match(/prefab_desc:\s*"([^"]+)/)?.[1]||''
  if(s.endsWith('.ppd')){
   const id=prefab.pathId(s)
   if(!paths.has(id))paths.set(id,[])
   paths.get(id).push(key)
  }
  const facilities=[]
  if(/gas_station|gas_st|fuel_station|petrol|gas_parking/.test(s)&&!/parking|station_car|_company/.test(s))facilities.push('Posto')
  if(/\/service[\/_]|truck_service/.test(s))facilities.push('Oficina')
  if(/\/(rest_places|parking|hotel)\/|\/hotel_[ce]_sc|gas_parking_(big|small)|rest_area|rest_stop/.test(s))facilities.push('Descanso')
  if(/tollgate|toll_gate/.test(s))facilities.push('Pedágio')
  if(/\/garage[\/_]/.test(s))facilities.push('Garagem')
  if(facilities.length)services[key]=facilities
 }
}
for(let file of fs.readdirSync(dir).filter(s=>/^(base_map|dlc_(east|north|fr|it|balt|balkan_e|iberia|balkan_w|greece|nordic|benelux))\.scs$/.test(s))){
 for(let b of entries(path.join(dir,file))){
 if(b.length<100||b.readUInt32LE(0)<850||b.readUInt32LE(0)>940||b.readUInt32LE(12)!==3)continue
 let table=nodeTable(b)
 if(!table)continue
 const [start,end]=table
 sets.push(b.subarray(start,end))
 for(let i=20;i<start-81;i++){
 let t=b[i]
 if((t!==3&&t!==4&&t!==12&&t!==6&&t!==5&&t!==19&&t!==34&&t!==18)||b[i+1]||b[i+2]||b[i+3])continue
 let x=b.readFloatLE(i+12),z=b.readFloatLE(i+20),X=b.readFloatLE(i+32),Z=b.readFloatLE(i+40)
 if(!(x<X&&z<Z&&X-x>.1&&Z-z>.1&&X-x<15000&&Z-z<15000&&Math.abs(x)<130000&&Math.abs(z)<130000&&Math.abs(x)>0.01&&Math.abs(z)>0.01))continue
 let id=b.readBigUInt64LE(i+4),name=token(b.readBigUInt64LE(i+57)),guard=b[i+53]
 if(!id||Math.abs(b.readFloatLE(i+16))>1500||Math.abs(b.readFloatLE(i+36))>2500||!(b.readFloatLE(i+16)<b.readFloatLE(i+36)))continue
 let pos=[Math.round((x+X)/2),Math.round((z+Z)/2)]
 if(t===34&&parkingTrigger(b,i+57,start)&&Math.hypot(...pos)>100)poi.push(['Descanso',...pos])
 if(t===18&&(b[i+52]&15)===1&&Math.hypot(...pos)>100&&!(b[i+54]&1))poi.push(['Descanso',...pos])
 if(t===19&&links.some(c=>c[0]===name))ports[name]=pos
 if(t===5&&models.has(name)&&X-x>7&&Z-z>7&&X-x<280&&Z-z<280)decor.push([...pos,Math.round(X-x),Math.round(Z-z),models.get(name)])
 if(t===12&&/^[a-z_]+$/.test(name)&&Math.hypot(...pos)>500&&b[i+52]<4)cities.push([name,...pos,guard,b[i+52]])
 if(t===6&&/^[a-z_]+$/.test(name)){
  companies.push([name,token(b.readBigUInt64LE(i+73)),...pos,guard])
  if(X-x>12&&Z-z>12&&X-x<550&&Z-z<550)decor.push([...pos,Math.round(X-x),Math.round(Z-z),3])
 }
 if(t===3||t===4)items.set(id,{t,key:t===3?token(b.readBigUInt64LE(i+61)):name,nodes:new Set(),pos,order:t===4?prefab.order(b,i,start):null})
 }
 }
}
const yaw=[],ids=new Map(),pts=[],edges=[]
for(const b of sets)for(let p=0;p<b.length;p+=56){
 const a=items.get(b.readBigUInt64LE(p+36)),c=items.get(b.readBigUInt64LE(p+44))
 if(!a&&!c)continue
 const id=b.readBigUInt64LE(p),j=ids.get(id)??pts.length
 yaw[j]=Math.round(2000*Math.atan2(b.readFloatLE(p+28),b.readFloatLE(p+20)))/1000;ids.set(id,j)
 if(j===pts.length){
  pts.push([8,16].map(offset=>Math.round(b.readInt32LE(p+offset)*10/256)/10))
  heights.push(b.readInt32LE(p+12)/256)
 }
 if(a)a.nodes.add(j)
 if(c){c.nodes.add(j);c.start=j}
}
const modelsByKey=prefab.templates(dir,paths)
const context={pts,yaw,heights,edges,poi,decor}
for(const {nodes,t,key,pos,start,order} of items.values()){
 if(nodes.size>10||!nodes.size)continue
 const model=t===4&&modelsByKey.get(key)
 const placed=model&&order&&order.length===nodes.size&&order.every(id=>nodes.has(ids.get(id)))?
  prefab.place(model,order.map(id=>ids.get(id)),context):null
 if(t===4&&services[key])for(const type of services[key]){
  if(type==='Posto'&&placed?.fuel)continue
  poi.push([type,...pos])
 }
 if(placed?.road)continue
 const ns=[...nodes]
 if(ns[1]===start)ns.reverse()
 const [dir,kind,lanes,median]=t===3?roads[key]||[0,1]:[0,3]
 for(let j=0;j<ns.length;j++)for(let k=j+1;k<ns.length;k++)edges.push(median?[ns[j],ns[k],dir,kind,lanes,median]:lanes?[ns[j],ns[k],dir,kind,lanes]:[ns[j],ns[k],dir,kind])
}
// Merge neighbouring triggers describing the same parking lot or fuel island.
const facilities=[]
for(const [type,x,y] of poi){
 if(!facilities.some(([n,a,b])=>type===n&&(a-x)**2+(b-y)**2<35**2))facilities.push([type,x,y])
}
const names=new Set()
const places=cities.sort((a,b)=>a[4]-b[4]).filter(([n])=>!names.has(n)&&names.add(n)).map(a=>a.slice(0,3))
// Preserve all 64 bits. The server resolves game UIDs to compact vertex indices.
const uids=Array.from(ids.keys(),id=>id.toString(16))
return {uids,bridges:gradeCrossings(pts,heights,yaw,edges),nativeCount:uids.length,companyNames,ports,links:links.filter(([a,b])=>ports[a]&&ports[b]),yaw,decor,pts,edges,cities:places,companies:companies.filter(a=>names.has(a[0])&&/^[a-z0-9_]+$/.test(a[1])),poi:facilities}
}
module.exports=build
if(require.main===module)fs.writeFileSync('local.json',JSON.stringify(build(process.argv[2])))


