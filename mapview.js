// Navigation stays on the original telemetry. Only the rendered pose is filtered.
function steering(){
 let last=null
 return function update(point,heading,snapped,speed,gear,now,animate){
  const dt=last?now-last.time:0
  const delta=[snapped[0]-point[0],snapped[1]-point[1]]
  if(!last||!animate||dt>420||dt<0||dist(last.raw,point)>25){
   last={time:now,raw:point,offset:delta,p:snapped,marker:heading,camera:heading}
   return {...last,moving:false}
  }
  const gain=ms=>-Math.expm1(-dt/ms)
  // Blend changes of matched road (ramps, lanes), not forward travel.
  const offset=delta.map((v,i)=>last.offset[i]+(v-last.offset[i])*gain(105))
  if(dist(offset,delta)<.04)offset.splice(0,2,...delta)
  const p=point.map((v,i)=>v+offset[i])
  let target=heading
  // Use the direction of travel for small lateral corrections. Never turn the
  // icon around when reversing or let GPS jitter steer a stopped vehicle.
  if(speed>=2&&!(gear<0)&&dist(last.p,p)>.018){
   const course=wrap(angle(last.p,p)-heading)
   if(Math.abs(course)<1.5)target+=Math.max(-.36,Math.min(.36,course*.60))
  }
  function ease(from,to,ms,limit){
   const error=wrap(from-to)
   if(Math.abs(error)<.001)return to
   return to+Math.max(-limit,Math.min(limit,error*(1-gain(ms))))
  }
  const marker=ease(last.marker,target,46,.21)
  const camera=ease(last.camera,heading,245,.39)
  const moving=dist(offset,delta)>.03||Math.abs(wrap(marker-heading))>.001||Math.abs(wrap(camera-heading))>.001
  last={time:now,raw:point,offset,p,marker,camera}
  return {...last,moving}
 }
}
function createMap(canvas,g,decor,state,onPin,onFacility){
 const ground=document.getElementById('ground'),labels=canvas.getContext('2d')
 const view=document.getElementById('view')
 const symbols=new Map(Object.keys(facilities).map(k=>[k,new Path2D(icons[k])]))
 let bands=[],pins=[],cameraKey='',origin,planeW,planeH,ratio,cosine=1,depth=0
 // Only the map surface is tilted. Labels and markers stay in screen coordinates.
 function setCamera(degrees){
  const key=[W,H,D,degrees,...center].join(':')
  if(key===cameraKey)return
  cameraKey=key
  const angle=degrees*Math.PI/180
  const [cx,cy]=center
  cosine=Math.cos(angle)
  const stretch=degrees===70?.52:degrees===35?.25:0
  const distance=stretch?cy*Math.tan(angle)/stretch:0
  depth=distance?Math.sin(angle)/distance:0
  const far=1/(1-stretch)
  origin=[cx*far,cy*far/cosine]
  planeW=W*far
  planeH=origin[1]+(H-cy)/(cosine+(H-cy)*depth)
  ratio=Math.min(D,Math.sqrt(3200000/(planeW*planeH)),4096/Math.max(planeW,planeH))
  // A single phone-sized view can need a 4,000 px tall road surface.
  // Project small canvases independently so the near end cannot be cropped
  // by a mobile compositor. Neighbours share the same pixel grid and overlap.
  const maxSide=1536
  const width=Math.ceil(planeW*ratio),height=Math.ceil(planeH*ratio)
  const cols=Math.ceil(width/maxSide),rows=Math.ceil(height/(maxSide-4))
  const sx=planeW/width,sy=planeH/height
  const next=[]
  for(let row=0;row<rows;row++)for(let col=0;col<cols;col++){
   const left=Math.floor(col*width/cols),top=Math.floor(row*height/rows)
   const right=Math.min(width,Math.floor((col+1)*width/cols)+4)
   const bottom=Math.min(height,Math.floor((row+1)*height/rows)+4)
   const tile=bands[next.length]?.tile||document.createElement('canvas')
   if(!tile.parentNode)ground.append(tile)
   tile.width=right-left;tile.height=bottom-top
   // Use projectFlat's exact homography. The transform starts at the
   // tile's own top left, rather than an origin thousands of px away.
   const x=left*sx-origin[0],y=top*sy-origin[1],k=1-y*depth
   const matrix=[sx,0,0,0, -cx*depth*sy,(cosine-cy*depth)*sy,0,-depth*sy,
    0,0,1,0, cx*k+x,cy*k+cosine*y,0,k]
   tile.style.transform=degrees?'matrix3d('+matrix.join(',')+')':
    'matrix('+[sx,0,0,sy,left*sx,top*sy].join(',')+')'
   next.push({tile,c:tile.getContext('2d',{alpha:false}),left,top,sx,sy})
  }
  for(let i=next.length;i<bands.length;i++)bands[i].tile.remove()
  bands=next
  document.getElementById('haze').style.opacity=degrees===70?'1':degrees?'.55':'0'
  view.textContent=degrees?degrees+'°':'2D'
  view.setAttribute('aria-label','Mudar ângulo de visão, atual '+view.textContent)
 }
 // Single, flat pointer. Its centre stays on the same projected road point.
 const pointer70=new Path2D('M-2.1 -22 Q0 -26 2.1 -22 L19 16 Q20.4 19.8 16.2 18.2 L0 11.5 L-16.2 18.2 Q-20.4 19.8 -19 16 Z')
 function rearMarker(c){
  c.lineJoin='round'
  c.lineWidth=3
  c.fillStyle='#1479fa'
  c.strokeStyle='#fff'
  c.fill(pointer70);c.stroke(pointer70)
 }
 function projectFlat(x,y){
  const k=1-y*depth
  if(k<=0)return [-1e6,-1e6]
  return [center[0]+x/k,center[1]+y*cosine/k]
 }
 function planeWorld(x,y){
  return add(focus,rotate([x-origin[0],y-origin[1]],-rot,1/scale))
 }
 const background=terrain(g,decor)
 let queued=false,previous=[],routeCache=null
 const steer=steering()
 let pose=null,transition=null,lastEdge=null
 const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)')
 // Keep tap targets clear of the floating instruments. Recalculate on layout changes only.
 let controls=[]
 function layout(){
  controls=Array.from(document.querySelectorAll('main > :not(#toast)')).map(el=>{
   const {x,y,width:w,height:h}=el.getBoundingClientRect()
   return [x+w/2,y+h/2,w+6,h+6]
  }).filter(r=>r[2]>6&&r[3]>6)
  previous=[];schedule()
 }
 const observer=new ResizeObserver(layout)
 document.querySelectorAll('main > :not(#toast)').forEach(el=>observer.observe(el))
 const stored=Number(localStorage.driveZoom)
 let driveZoom=stored>=.006&&stored<=12.4?stored:null
 const preferred=()=>driveZoom??(state.pitch===70?1.55:1)
 let W,H,D,scale,rot,center,base,auto=true,zoom=preferred(),focus=null,overview=false
 let saveTimer
 function saveZoom(){
  if(driveZoom!=null)localStorage.driveZoom=String(driveZoom)
 }
 window.addEventListener('pagehide',saveZoom)
 function resize(){
  W=canvas.clientWidth;H=canvas.clientHeight;D=Math.min(devicePixelRatio,2,Math.sqrt(2600000/(W*H)));previous=[]
  canvas.width=W*D;canvas.height=H*D
  base=Math.min(620,W,H)*.00118
  if(overview)fit()
  draw()
 }
 const add=(a,b)=>[a[0]+b[0],a[1]+b[1]]
 function rotate([x,y],a,k){return [(x*Math.cos(a)-y*Math.sin(a))*k,(x*Math.sin(a)+y*Math.cos(a))*k]}
 function screen(p){return projectFlat(...rotate([p[0]-focus[0],p[1]-focus[1]],rot,scale))}
 function world(x,y){
  const dy=y-center[1],v=dy/(cosine+dy*depth)
  return add(focus,rotate([(x-center[0])*(1-v*depth),v],-rot,1/scale))
 }
 function fit(){
  if(!state.route)return follow()
  let pp=state.route.path,x=pp.map(p=>p[0]),y=pp.map(p=>p[1])
  let l=Math.min(...x),r=Math.max(...x),t=Math.min(...y),b=Math.max(...y)
  auto=false;overview=true;focus=[(l+r)/2,(t+b)/2]
  zoom=Math.min(2,Math.min((W-140)/(r-l||1),Math.max(H-285,H*.32)/(b-t||1))/base)
  draw()
 }
 // Overview and free panning have a temporary scale. A new route, a camera
 // switch or the follow button always restores the same driving magnification.
 function follow(){auto=true;overview=false;zoom=preferred();draw()}
 function change(k){
  if(!Number.isFinite(k)||k<=0)return
  overview=false
  zoom=Math.max(.006,Math.min(12.4,zoom*k))
  if(auto){
   driveZoom=zoom
   clearTimeout(saveTimer);saveTimer=setTimeout(saveZoom,180)
  }
  schedule()
 }
 function refreshRoute(){if(overview)fit();else schedule()}
 // Draw sparse telemetry immediately when idle. Coalesce gestures and animation.
 let lastPaint=-Infinity
 function schedule(){
  if(queued)return
  queued=true
  requestAnimationFrame(paint)
 }
 function draw(){
  if(queued)return
  if(performance.now()-lastPaint>=14)paint()
  else schedule()
 }
 function paint(){
  queued=false
  if(!state.p||!W)return
  // Smooth the roughly 10 Hz samples without changing navigation coordinates.
  const now=performance.now()
  const smooth=(state.mode==='live'||(state.mode==='demo'&&state.speed>0))&&!state.paused&&auto&&zoom>.15&&
   !reducedMotion.matches&&!document.hidden&&pose&&dist(pose.p,state.p)<25
  if(!smooth)transition=null
  else if(transition?.to!==state.p&&(dist(pose.p,state.p)>.05||Math.abs(wrap(pose.h-state.h))>.001)){
   transition={to:state.p,start:now,from:pose}
  }
  if(transition){
   const u=Math.min(1,(now-transition.start+12)/90),from=transition.from
   pose={p:from.p.map((v,i)=>v+(state.p[i]-v)*u),h:from.h+wrap(state.h-from.h)*u}
   if(u<1)schedule();else transition=null
  }else pose={p:state.p,h:state.h}
  const vehicle=g.displayPoint(pose.p,pose.h,state.route,state.index,lastEdge)
  lastEdge=vehicle.edge
  const heading=steer(pose.p,pose.h,vehicle.p,state.speed,state.gear,now,!!smooth)
  vehicle.p=heading.p
  if(heading.moving)schedule()
  if(auto)focus=vehicle.p
  const light=state.light
  const narrow=W<650&&H>W
  scale=zoom*base*(auto&&state.dynamic?Math.max(.54,1.08-state.speed*.005):1)
  rot=auto&&!state.north?-heading.camera:0
  const degrees=auto&&!state.north&&zoom>.13?state.pitch:0
  const landscape=H<560&&W>H
  center=[W*(landscape&&auto?.56:.5),H*(auto?(degrees?(landscape?.565:.665):(narrow?.595:.60)):.5)]
  if(degrees===70)center[1]=Math.min(H*(landscape?.66:.744),H-132)
  setCamera(degrees)
  const signature=[W,H,degrees,light,scale,rot,...focus,...vehicle.p,heading.marker,auto,state.route,state.index,state.at]
  if(signature.every((v,i)=>v===previous[i]))return
  previous=signature;lastPaint=now
  const r=Math.hypot(Math.max(origin[0],planeW-origin[0]),Math.max(origin[1],planeH-origin[1]))/scale
  const rt=state.route
  if(!rt)routeCache=null
  for(const {c,left,top,sx,sy} of bands){
   c.setTransform(1/sx,0,0,1/sy,-left,-top)
   c.fillStyle=light?'#e7eee7':'#252c38';c.fillRect(0,0,planeW,planeH)
   c.save();c.translate(...origin);c.rotate(rot);c.scale(scale,scale);c.translate(-focus[0],-focus[1])
   background(c,scale,planeWorld,planeW,planeH,light)
   c.lineCap='round';c.lineJoin='round'
   const thick=Math.min(1.6,Math.max(.13,Math.sqrt(scale*1.7)))
   function stroke(p,color,width){c.lineWidth=width/scale;c.strokeStyle=color;c.stroke(p)}
   if(rt){
    const width=Math.min(17,Math.max(5,thick*13.6))
    // Keep the first stroke attached to the moving marker, including mid-curve.
    const first=vehicle.i==null?state.index:vehicle.i+1
    const level=Math.floor(Math.log2(scale))
    const crossings=rt.crossings||(rt.crossing?[rt.crossing]:[])
    if(routeCache?.rt!==rt||routeCache.level!==level||routeCache.index!==first){
     const path=new Path2D(),limit=(.55/2**level)**2
     const gaps=new Set(crossings.map(t=>t.idx+1))
     let [x,y]=rt.path[first]
     path.moveTo(x,y)
     for(let j=first+1;j<rt.path.length;j++){
      const point=rt.path[j]
      if(gaps.has(j))path.moveTo(point[0],point[1])
      else{
       if(j<rt.path.length-1&&!gaps.has(j+1)&&(point[0]-x)**2+(point[1]-y)**2<limit)continue
       path.lineTo(point[0],point[1])
      }
      x=point[0];y=point[1]
     }
     routeCache={rt,index:first,level,path}
    }
    let path=routeCache.path
    if(vehicle.i!=null){
     path=new Path2D(path);path.moveTo(...vehicle.p);path.lineTo(...rt.path[first])
    }
    for(const t of crossings){
     if(t.idx<first)continue
     c.setLineDash([8/scale,7/scale]);c.lineWidth=4/scale;c.strokeStyle='#43baff'
     c.beginPath();c.moveTo(...rt.path[t.idx]);c.lineTo(...rt.path[t.idx+1]);c.stroke();c.setLineDash([])
    }
    stroke(path,light?'#005696':'#0c344b',width+3.5)
    stroke(path,light?'#0498f8':'#28dbf9',width)
   }
   c.restore()
  }
  const c=labels
  c.setTransform(D,0,0,D,0,0);c.clearRect(0,0,W+1,H+1)
  const taken=controls.slice()
  function circle(x,y,r,color){c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill()}
  const [cx,cy]=screen(vehicle.p)
  // Draw direction marks in screen space, following the projected route at every pitch.
  if(rt&&scale>.115&&!overview){
   const start=Math.max(0,(vehicle.i??state.index))
   const turn=rt.turns.find(t=>t.a?state.at<t.until-1:t.at>state.at+4)
   const cuts=new Set((rt.crossings||(rt.crossing?[rt.crossing]:[])).map(t=>t.idx+1))
   const line=[],lengths=[]
   let total=0,pivot=-1
   for(let i=start;i<rt.path.length&&rt.lengths[i]<state.at+r*1.6;i++){
    if(cuts.has(i)&&line.length)break
    const p=screen(rt.path[i])
    if(p[0]===-1e6)break
    if(line.length)total+=dist(line.at(-1),p)
    if(pivot<0&&turn&&!turn.a&&rt.lengths[i]>=turn.at-.001)pivot=total
    lengths.push(total);line.push(p)
    if(total>Math.hypot(W,H)*1.6)break
   }
   // Reserve the cyan ribbon for the route, even between white arrows.
   let lastMark=-20
   for(let j=0;j<line.length;j++){
    if(lengths[j]-lastMark<16)continue
    const [x,y]=line[j]
    if(x>=0&&x<=W&&y>=0&&y<=H)taken.push([x,y,16,16])
    lastMark=lengths[j]
   }
   function sample(d){
    let lo=0,hi=lengths.length-1
    while(hi-lo>1){const mid=(lo+hi)>>1;if(lengths[mid]<d)lo=mid;else hi=mid}
    const t=(d-lengths[lo])/(lengths[hi]-lengths[lo]||1)
    return line[lo].map((v,k)=>v+(line[hi][k]-v)*t)
   }
   function pointer(from,to,bold){
    if(to-from<16||from<0||to>total)return
    const end=sample(to),begin=sample(from)
    if(end[0]<8||end[0]>W-8||end[1]<8||end[1]>H-8||dist([cx,cy],end)<39)return
    const d=angle(sample(to-6),end),h=bold?9:7,w=bold?5.3:4.2
    const path=new Path2D()
    path.moveTo(...begin)
    for(let i=from+3;i<to-5;i+=3){
     const pt=sample(i);path.lineTo(...pt)
     if(Math.floor((i-from)/3)%4===1)taken.push([...pt,18,18])
    }
    path.lineTo(...add(end,rotate([0,h*.4],d,1)))
    const tip=new Path2D()
    tip.moveTo(...end)
    tip.lineTo(...add(end,rotate([-w,h],d,1)))
    tip.lineTo(...add(end,rotate([w,h],d,1)));tip.closePath()
    c.lineCap='round';c.lineJoin='round'
    c.strokeStyle='#101f30';c.lineWidth=bold?8:6;c.stroke(path)
    c.lineWidth=4;c.stroke(tip)
    c.strokeStyle='#fff';c.lineWidth=bold?4.5:3;c.stroke(path)
    c.fillStyle='#fff';c.fill(tip);c.lineWidth=1;c.stroke(tip)
    taken.push([...end,20,20])
   }
   if(pivot>=0)pointer(Math.max(32,pivot-39),Math.min(total-10,pivot+34),true)
   for(let d=114;d<total-24;d+=151)if(pivot<0||Math.abs(pivot-d)>76)pointer(d-27,d,false)
  }
  const available=(x,y,w,h)=>x>-20&&x<W+20&&y>-20&&y<H+20&&Math.hypot(Math.max(0,Math.abs(cx-x)-w/2),Math.max(0,Math.abs(cy-y)-h/2))>34&&!taken.some(([a,b,l,t])=>Math.abs(a-x)<(w+l)/2&&Math.abs(b-y)<(h+t)/2)
  c.textAlign='center';c.textBaseline='middle';c.lineJoin='round'
  function label(name,x,y,font,color,w=100,h=32){
   if(!available(x,y,w,h)||x<w/2||x>W-w/2||y<h/2||y>H-h/2)return false
   taken.push([x,y,w,h]);c.font=font;c.lineWidth=4;c.strokeStyle=light?'#f5f8fb':'#1b2735';c.strokeText(name,x,y);c.fillStyle=color;c.fillText(name,x,y);return true
  }
  pins=[]
  const candidates=[]
  function include(entry){
   const [type,a,b]=entry
   if(Math.abs(a-focus[0])>r||Math.abs(b-focus[1])>r)return
   const [x,y]=screen([a,b])
   if(x<0||x>W||y<0||y>H)return
   const rank=['Posto','Oficina','Descanso'].includes(type)?0:type==='Empresa'?2:1
   candidates.push({entry,x,y,score:rank*W+Math.hypot(x-cx,y-cy)})
  }
  if(scale>.034)for(const entry of g.poi)include(entry)
  if(scale>.135)for(const [city,id,a,b] of g.companies)include(['Empresa',a,b,id,city])
  candidates.sort((a,b)=>a.score-b.score)
  if(rt)for(const p of [rt.path.at(-1),...(rt.stops||[]).filter(t=>t.at>state.at+8).map(t=>t.p)])taken.push([...screen(p),32,32])
  for(const {entry,x,y} of candidates){
   if(pins.length>=25)break
   const type=entry[0],company=type==='Empresa',radius=scale<.08?11:company?13:15
   let tx=x,ty=y
   const fits=(a,b)=>a>radius+2&&a<W-radius-2&&b>radius+2&&b<H-radius-2&&available(a,b,36,36)
   // At street level keep the fuel island visible below its pin.
   const lift=type==='Posto'&&scale>2&&fits(x,y-34)
   if(lift||!fits(x,y)){
    if(scale<.10||Math.hypot(x-cx,y-cy)<25)continue
    const shift=[[0,-34],[34,0],[-34,0],[0,34],[25,-25],[-25,-25],[25,25],[-25,25]].find(([u,v])=>fits(x+u,y+v))
    if(!shift)continue
    tx+=shift[0];ty+=shift[1]
    c.beginPath();c.moveTo(x,y);c.lineTo(tx,ty);c.lineWidth=1.5;c.strokeStyle=light?'#52677a':'#a0b6cb';c.stroke()
    circle(x,y,2.5,c.strokeStyle)
   }
   pins.push({entry,x:tx,y:ty});taken.push([tx,ty,38,38])
   const badge=new Path2D()
   if(badge.roundRect)badge.roundRect(-radius,-radius,radius*2,radius*2,7)
   else badge.rect(-radius,-radius,radius*2,radius*2)
   c.save();c.translate(tx,ty)
   c.translate(0,1.5);c.lineWidth=4;c.strokeStyle='#0b132780';c.stroke(badge)
   c.translate(0,-1.5);c.lineWidth=2;c.strokeStyle=light?'#fff':'#ffffffa0';c.stroke(badge)
   c.fillStyle=company?(light?'#4b6381':'#526786'):facilities[type][1];c.fill(badge)
   c.scale(radius/17,radius/17);c.translate(-12,-12)
   c.lineWidth=2.35;c.lineCap='round';c.strokeStyle='#fff';c.stroke(symbols.get(type));c.restore()
  }
  for(const {entry,x,y} of pins){
   if(entry[0]!=='Empresa')continue
   const name=business(entry[3]).replace(/ (GmbH|SRL|SAS|Ltd\.?)$/i,''),font='bold 12px "Segoe UI",sans-serif'
   c.font=font
   const w=c.measureText(name).width+5
   for(const [a,b] of [[x,y+29],[x,y-29],[x+w/2+19,y],[x-w/2-19,y],[x-10,y+42],[x+10,y+42]]){
    if(a-w/2<4||a+w/2>W-4||!available(a,b,w,17))continue
    label(name,a,b,font,light?'#334961':'#dfe9f8',w,17)
    break
   }
  }
  for(let [name,a,b] of g.places){
   if(Math.abs(a-focus[0])>r||Math.abs(b-focus[1])>r)continue
   let [x,y]=screen([a,b])
   const large=scale>.09
   if(x<0||x>W||y<0||y>H)continue
   const font=large?'bold 18px "Segoe UI",sans-serif':'bold 13px "Segoe UI",sans-serif'
   c.font=font
   const city=pretty(name),w=c.measureText(city).width+10
   const offsets=large?[[0,-23],[w/2+15,-12],[0,34],[-w/2-15,-12]]:[[0,-15]]
   for(const [u,v] of offsets){
    if(label(city,x+u,y+v,font,light?'#374858':'#e8eef8',w,27))break
   }
  }
  if(rt){
   for(const [i,stop] of (rt.stops||[]).entries()){
    if(stop.at<=state.at+8)continue
    const [x,y]=screen(stop.p)
    circle(x,y,13,'white');circle(x,y,11,'#ce6506')
    c.fillStyle='#fff';c.font='bold 14px Segoe UI,sans-serif';c.fillText(String(i+1),x,y)
   }
   let [x,y]=screen(rt.path.at(-1))
   circle(x,y,13,'white');circle(x,y,10,'#ef5262');circle(x,y,4,'white')
  }
  c.save();c.translate(cx,cy);c.rotate(heading.marker+rot)
  const radius=W<360||H<410?23:W>650?31:27
  c.scale(radius/27,radius/27)
  if(degrees===70)rearMarker(c)
  else{
  circle(0,0,37,'#1e98ff26')
  c.shadowColor='#071429a6';c.shadowBlur=7*D;c.shadowOffsetY=3*D
  circle(0,0,28,'#f2f8ff');c.shadowBlur=0;c.shadowOffsetY=0
  const blue=c.createLinearGradient(0,-23,0,26)
  blue.addColorStop(0,'#1488ff');blue.addColorStop(1,'#0050dd')
  circle(0,0,26.3,blue)
  const arrow=new Path2D('M-1.6 -17 Q0 -20 1.6 -17 L15 13 Q16 16 13 15 L0 8 L-13 15 Q-16 16 -15 13 Z')
  c.fillStyle='white';c.fill(arrow)
  }
  c.restore()
  document.getElementById('compass').style.setProperty('--bearing',rot+'rad')
  document.querySelector('#follow').classList.toggle('active',auto)
 }
 const pointers=new Map()
 const zoomControl=document.getElementById('zoom')
 let fade
 function showZoom(){
  zoomControl.classList.add('reveal')
  clearTimeout(fade)
  fade=setTimeout(()=>zoomControl.classList.remove('reveal'),4600)
 }
 zoomControl.addEventListener('pointerdown',showZoom)
 let hold,delta=0,tap=null,activation=null,pinching=false
 canvas.onpointerdown=e=>{
  canvas.setPointerCapture(e.pointerId)
  pointers.set(e.pointerId,[e.clientX,e.clientY]);clearTimeout(hold)
  tap=null;activation=null
  if(pointers.size===1){
   tap=pins.find(pin=>Math.hypot(pin.x-e.clientX,pin.y-e.clientY)<21)
   if(!tap)showZoom()
   if(!tap)hold=setTimeout(()=>onPin(world(e.clientX,e.clientY)),650)
  }else{pinching=true;delta=dist(...pointers.values())}
 }
 canvas.onpointermove=e=>{
  let a=pointers.get(e.pointerId)
  if(!a)return
  const b=[e.clientX,e.clientY]
  if(dist(a,b)<(tap?8:2))return
  tap=null
  clearTimeout(hold)
  pointers.set(e.pointerId,b)
  if(pointers.size>1){let n=dist(...pointers.values());if(delta&&n)change(n/delta);delta=n;return}
  if(pinching)return
  const anchor=world(...a)
  auto=false;overview=false
  const after=zoom*base
  focus=[anchor[0]-(b[0]-W*.5)/after,anchor[1]-(b[1]-H*.5)/after]
  scale=after;center=[W*.5,H*.5];rot=0;setCamera(0)
  schedule()
 }
 canvas.onpointerup=canvas.onpointercancel=e=>{
  const pin=tap
  tap=null;pointers.delete(e.pointerId);clearTimeout(hold)
  if(!pointers.size)pinching=false
  if(pin&&e.type==='pointerup'&&Math.hypot(pin.x-e.clientX,pin.y-e.clientY)<24)activation=pin.entry
 }
 // Open after the synthesized touch click so it cannot also press a dialog button.
 canvas.onclick=()=>{
  if(activation)onFacility(activation)
  activation=null
 }
 canvas.onwheel=e=>{e.preventDefault();change(e.deltaY>0?.78:1.28)}
 canvas.oncontextmenu=e=>e.preventDefault()
 window.addEventListener('resize',resize);resize()
 return {draw,fit,follow,change,refreshRoute,following:()=>auto,zoomLevel:()=>zoom}
}
