const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const http=require('node:http');
const fs=require('node:fs')
if(!fs.existsSync('local.json'))fs.writeFileSync('local.json',JSON.stringify(require('./map')(require('./game'))))
process.env.PORT='8463'
process.env.TR_TEST='1'
let handler
const listen=http.Server.prototype.listen
http.Server.prototype.listen=function(){handler=this.listeners('request')[0]}
require('./server')
http.Server.prototype.listen=listen
function request(url,remoteAddress='127.0.0.1',range){
 let res={headers:{},setHeader(k,v){this.headers[k]=v},writeHead(s,h){this.status=s;Object.assign(this.headers,h)},end(body){this.body=body}}
 handler({socket:{remoteAddress},headers:{range,host:'127.0.0.1:8463'},url},res)
 return res
}
assert.equal(request('/map','192.168.1.2').status,403)
assert.equal(request('/sky.mp4','192.168.1.2').status,403)
const bytes=request('/sky.mp4','127.0.0.1','bytes=0-1')
assert.equal(bytes.status,206);assert.equal(bytes.body.length,2)
assert.equal(request('/sky.mp4','127.0.0.1','bytes=999999-').status,416)
const pairs=JSON.parse(request('/pair').body)
if(pairs.length)assert.equal(request(new URL(pairs[0][0]).pathname+'map','192.168.1.2').status,200)
;(async()=>{
const browser=await chromium.launch({executablePath:'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',headless:true,args:['--disable-gpu']})
try{
const bench=process.argv.includes('--bench')
const mobile=process.argv.includes('--bands')
const p=await browser.newPage({hasTouch:true,isMobile:mobile,deviceScaleFactor:mobile?2.625:bench?2:1})
let errors=[]
p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
await p.addInitScript(()=>{window.EventSource=class {constructor(){window.feed=this;setTimeout(()=>this.onmessage({data:'null'}),10)}}})
await p.route('**/*',async r=>{
let key=new URL(r.request().url()).pathname.slice(1)
if(key==='events')return r.fulfill({contentType:'text/event-stream',body:'data: null\n\n'})
if(key==='favicon.ico')return r.abort()
let res=request('/'+key)
return r.fulfill({contentType:res.headers['Content-Type'],body:key==='map'?require('node:zlib').gunzipSync(res.body):res.body})
})
await p.goto('http://127.0.0.1:8463/',{waitUntil:'domcontentloaded'})
await p.waitForSelector('#menu',{timeout:9000})
if(process.argv.includes('--settings')){
 for(const [width,height] of [[320,568],[568,320],[390,844],[844,390],[768,1024],[1024,768]]){
  await p.setViewportSize({width,height})
  await p.click('#menu')
  assert.equal(await p.innerText('#sheet h2'),'Configurações')
  const verify=async()=>{
   assert.ok(await p.isVisible('#sheet[open].settings'))
   assert.ok(await p.evaluate(()=>sheet.scrollWidth<=sheet.clientWidth+1))
  }
  for(const [id,field] of [['#darkMap','theme'],['#autoZoom','dynamicZoom'],['#keepScreen','keepScreen']]){
   const value=await p.getAttribute(id,'aria-checked')
   await p.click(id)
   await verify()
   assert.notEqual(await p.getAttribute(id,'aria-checked'),value)
   assert.ok(await p.evaluate(k=>localStorage.getItem(k),field))
   if(id==='#darkMap'&&width===844){await p.waitForTimeout(210);await p.screenshot({path:'check-settings-light.png'})}
   await p.click(id)
   assert.equal(await p.getAttribute(id,'aria-checked'),value)
  }
  for(const v of [70,0,35]){
   await p.click('.camera[data-pitch="'+v+'"]')
   await verify()
   assert.equal(await p.evaluate(()=>S.pitch),v)
  }
  if(width===390&&await p.locator('#fullScreen').count()){
   await p.click('#fullScreen')
   await p.waitForFunction(()=>document.fullscreenElement!=null,null,{timeout:2500})
   await verify()
   await p.click('#fullScreen')
   await p.waitForFunction(()=>!document.fullscreenElement)
   await verify()
  }
  await p.click('#close')
  console.log(width,height,'Ajustes sem fechar OK')
 }
 await p.click('#menu')
 await p.evaluate(()=>window.feed.onmessage({data:JSON.stringify({p:[-30275,-5006],h:Math.PI,speed:0,km:0,loaded:false})}))
 assert.ok(await p.isVisible('#sheet[open].settings'))
 assert.equal(await p.innerText('#driveAction'),'Seguir rota do jogo')
 await p.click('#close')
 assert.deepEqual(errors,[])
 return
}
if(process.argv.includes('--atlas')){
 await p.setViewportSize({width:480,height:480})
 for(const [kind,point,level] of [['round',[886,5066],4],['station',[1788,1784],3.1],['deck',[3775,5783],2.3]]){
  await p.evaluate(({point,level})=>{
   S.p=point;S.route=null;S.pitch=0;S.north=true;S.dynamic=false;S.speed=0
   map.follow();map.change(level/map.zoomLevel()/(480*.00118));map.draw()
  },{point,level})
  await p.waitForTimeout(180)
  await p.screenshot({path:'check-'+kind+'.png',style:'#map,main{visibility:hidden!important}'})
 }
 assert.deepEqual(errors,[])
 return
}
if(process.argv.includes('--camera')){
 await p.setViewportSize({width:410,height:758})
 const zoom=()=>p.evaluate(()=>map.zoomLevel())
 const feed=frame=>p.evaluate(data=>window.feed.onmessage({data:JSON.stringify(data)}),frame)
 await p.click('#menu')
 await p.click('#autoZoom')
 assert.equal(await p.getAttribute('#autoZoom','aria-checked'),'false')
 await p.click('#darkMap')
 assert.ok(await p.evaluate(()=>S.light))
 await p.click('#darkMap')
 await p.click('#close')
 await p.evaluate(()=>map.change(2.25))
 for(const label of ['70°','2D','35°','70°']){
  await p.click('#view');await p.waitForTimeout(100)
  assert.equal(await p.innerText('#view'),label)
  assert.equal(await zoom(),2.25)
 }
 await p.click('#overview');assert.notEqual(await zoom(),2.25)
 await p.evaluate(()=>map.change(1.3))
 await p.click('#follow');assert.equal(await zoom(),2.25)
 const job={city:'duisburg',company:'lkwlog',p:[-30275,-5006],speed:60,limit:90,h:Math.PI,minutes:80,km:102,clock:900,loaded:true,nodes:null,revision:0}
 await feed(job)
 assert.equal(await zoom(),2.25)
 const offRoute=await p.evaluate(()=>g.places.find(c=>c[0]==='paris').slice(1))
 await p.evaluate(()=>window.oldRoute=S.route)
 for(let i=0;i<13;i++)await feed({p:offRoute})
 assert.ok(await p.evaluate(()=>S.route&&S.route!==window.oldRoute))
 assert.equal(await zoom(),2.25)
 await feed({city:'',company:'',loaded:false,km:0,speed:0})
 assert.equal(await p.evaluate(()=>S.route),null)
 assert.equal(await zoom(),2.25)
 await p.click('#compass')
 await p.reload();await p.waitForSelector('#view')
 assert.deepEqual(await p.evaluate(()=>[map.zoomLevel(),S.north,S.dynamic,S.pitch]),[2.25,true,false,70])
 await p.click('#compass');await p.waitForTimeout(120)
 assert.equal(await p.innerText('#view'),'70°')
 const steer=await p.evaluate(()=>{
  const f=steering()
  const step=(x,y,h,ms,gear=4,match=[x,y])=>f([x,y],h,match,35,gear,ms,true)
  step(0,0,0,0)
  const right=step(.4,-1,.32,60)
  let straight
  for(let i=1;i<110;i++)straight=step(.4,-1,.32,60+16*i)
  const lane=step(.4,-2,.32,1840,4,[6,-2])
  const reset=step(500,-2,Math.PI-.01,1860)
  const seam=step(500,-1,-Math.PI+.01,1880)
  const reverse=step(500,-2,Math.PI,1900,-1)
  return {right,straight,lane,reset,seam,reverse}
 })
 assert.ok(steer.right.marker>steer.right.camera+.08)
 assert.ok(Math.abs(steer.straight.marker-steer.straight.camera)<.003)
 assert.ok(steer.lane.p[0]>.4&&steer.lane.p[0]<4&&steer.lane.marker>.32)
 assert.equal(steer.reset.p[0],500)
 assert.ok(Math.abs(steer.seam.marker-steer.seam.camera)<.05)
 assert.ok(Math.cos(steer.reverse.marker)<-.99)
 assert.deepEqual(errors,[])
 console.log('Zoom, visão geral, câmeras, recálculo, entrega, preferência e alinhamento da seta OK')
 return
}
if(process.argv.includes('--awake')){
 const ready=state=>p.waitForFunction(s=>keeper.status===s,state,{timeout:5500})
 const suspend=()=>p.evaluate(()=>window.dispatchEvent(new Event('pagehide')))
 const resume=()=>p.evaluate(()=>window.dispatchEvent(new Event('pageshow')))
 // Actual Chrome Screen Wake Lock request in a trustworthy loopback context.
 await ready('Ativa')
 await suspend();await ready('Pausada')
 await resume();await ready('Ativa')
 await p.click('#menu');await p.click('#keepScreen')
 await ready('Desligada')
 await p.reload();await p.waitForSelector('#menu');await ready('Desligada')
 await p.click('#menu');await p.click('#keepScreen');await ready('Ativa')
 console.log('Wake Lock nativo, reativação e preferência salva OK')
 // All requests to the example LAN origin are intercepted by p.route above.
 await p.goto('http://192.168.7.20:8463/',{waitUntil:'domcontentloaded'})
 await p.waitForSelector('#menu')
 assert.equal(await p.evaluate(()=>window.isSecureContext),false)
 await ready('Alternativa')
 await p.waitForFunction(()=>$('sky').currentTime>.1)
 const media=await p.evaluate(()=>{const v=$('sky');return [v.muted,v.playsInline,v.loop,v.videoWidth,v.paused]})
 assert.deepEqual(media,[true,true,true,640,false])
 // Force the end of the media to check actual looping, without waiting 17 s.
 await p.evaluate(()=>{$('sky').currentTime=$('sky').duration-.25})
 await p.waitForFunction(()=>$('sky').currentTime<2&&!$('sky').paused,null,{timeout:4000})
 await p.evaluate(()=>{
  Object.defineProperty(document,'hidden',{value:true,configurable:true})
  document.dispatchEvent(new Event('visibilitychange'))
 })
 await ready('Pausada')
 assert.ok(await p.evaluate(()=>$('sky').paused&&$('sky').hidden))
 await p.evaluate(()=>{
  delete document.hidden
  document.dispatchEvent(new Event('visibilitychange'))
 })
 await ready('Alternativa')
 await p.click('#menu');await p.click('#keepScreen')
 await ready('Desligada')
 assert.equal(await p.evaluate(()=>$('sky').paused),true)
 await p.evaluate(()=>{
  const v=$('sky')
  v.play=()=>{delete v.play;return Promise.reject(new DOMException('gesture','NotAllowedError'))}
 })
 await p.click('#keepScreen');await ready('Toque para ativar')
 await p.click('#close');await ready('Alternativa')
 await p.setViewportSize({width:390,height:844})
 await p.click('#menu');await p.screenshot({path:'check-awake.png'})
 assert.deepEqual(errors,[])
 console.log('HTTP local, reprodução sem som, repetição, pausa, retorno e autorização por toque OK')
 return
}
if(process.argv.includes('--drive')){
 await p.setViewportSize({width:390,height:844})
 await p.evaluate(()=>{
  // Test a sampled point of the Calais–Duisburg route near a fuel stop.
  window.feed.onmessage({data:JSON.stringify({p:[-20297.1583,-5160.092],h:1.719106,speed:82,gear:11,limit:90,fuel:241,capacity:820,range:790,city:'duisburg',company:'lkwlog',cargo:'materiais de construção',clock:1193,km:374,minutes:283,loaded:true,routeState:'absent'})})
 })
 await p.waitForTimeout(400)
 await p.screenshot({path:'check-drive.png'})
 await p.touchscreen.tap(230,473)
 await p.waitForSelector('#sheet[open]',{timeout:2000})
 assert.equal(await p.innerText('#sheet h2'),'Posto de combustível')
 await p.click('#close')
 await p.touchscreen.tap(94,286)
 await p.waitForSelector('#zoom',{timeout:2000})
 await p.click('#plus');await p.click('#minus')
 for(const [width,height] of [[320,568],[568,320],[390,844],[844,390],[1024,768],[768,1024]]){
  await p.setViewportSize({width,height})
  await p.waitForTimeout(100)
  const overflow=await p.evaluate(()=>{
   const elements=['.turn','#heading','#speedBox','#fuelBox','#dock','#tools','#zoom'].map(s=>document.querySelector(s).getBoundingClientRect())
   return elements.some(({x,y,right,bottom,width},i)=>width>0&&(x<0||y<0||right>innerWidth||bottom>innerHeight||elements.slice(i+1).some(b=>Math.min(right,b.right)>Math.max(x,b.x)&&Math.min(bottom,b.bottom)>Math.max(y,b.y))))
  })
  assert.equal(overflow,false,'Instrumentos sobrepostos '+width)
 }
 assert.deepEqual(errors,[])
 console.log('Posto, carga, zoom e instrumentos sem sobreposição OK')
 return
}
// Inspect the composited road pixels, including the projection and all seams.
async function sampleRoad(x,y,route){
 const bytes=await p.screenshot({scale:'css',style:'#map,main,#sheet{visibility:hidden!important}'})
 return p.evaluate(async({x,y,route,image})=>{
  const pixels=Uint8Array.from(atob(image),v=>v.charCodeAt(0))
  const bitmap=await createImageBitmap(new Blob([pixels],{type:'image/png'}))
  const cv=document.createElement('canvas')
  cv.width=cv.height=7
  const ctx=cv.getContext('2d')
  ctx.drawImage(bitmap,Math.round(x)-3,Math.round(y)-3,7,7,0,0,7,7)
  bitmap.close()
  const rgba=ctx.getImageData(0,0,7,7).data
  return rgba.some((v,i)=>i%4===2&&(route?v>222&&rgba[i-1]>140:v>89&&rgba[i-1]>70))
 },{x,y,route,image:bytes.toString('base64')})
}
if(process.argv.includes('--bands')){
 await p.setViewportSize({width:410,height:758})
 await p.evaluate(()=>{
  const r=S.route
  const i=r.path.reduce((j,v,k)=>dist(v,[-21462,-3793])<dist(r.path[j],[-21462,-3793])?k:j,0)
  window.poses=[i,i+6,i+14,i+25].map(j=>({p:r.path[j],h:angle(r.path[j-1],r.path[j+1])}))
  S.pitch=70
  window.feed.onmessage({data:JSON.stringify({...poses[0],speed:0,paused:true,km:0,city:'',company:'',nodes:null,gear:0,limit:0,fuel:581,capacity:800,clock:412})})
  map.follow();map.change(3)
  $('toast').hidden=true
 })
 // Emulate the cutoff at backing row 2560 measured on the reported screen.
 await p.addStyleTag({content:'#ground canvas{clip-path:inset(0 0 max(0px,100% - 2560px) 0)}'})
 for(const [i,width,height] of [[0,410,758],[1,410,758],[2,410,758],[3,758,410],[1,768,1024],[0,320,568]]){
  await p.setViewportSize({width,height})
  await p.evaluate(i=>window.feed.onmessage({data:JSON.stringify({...poses[i],speed:i?54:0,paused:i===0})}),i)
  await p.waitForTimeout(230)
  const sizes=await p.locator('#ground canvas').evaluateAll(tiles=>tiles.map(t=>[t.width,t.height]))
  assert.ok(sizes.length&&sizes.every(s=>Math.max(...s)<=1536))
  const landscape=width>height&&height<560
  const x=width*(landscape?.56:.5),y=Math.min(height*(landscape?.66:.744),height-132)
  assert.equal(await sampleRoad(x,y,false),true,'Via sob o caminhão em '+width+'×'+height)
  if(!i&&width===410)await p.screenshot({path:'check-free70.png',scale:'css'})
 }
 assert.deepEqual(errors,[])
 console.log('Câmera baixa, navegação livre, movimento, recorte simulado e rotação de tela OK')
 return
}
if(process.argv.includes('--detail')){
 await p.setViewportSize({width:390,height:844})
 await p.waitForTimeout(200)
 const info=await p.evaluate(()=>{
  const r=S.route
  let i=r.path.reduce((j,v,k)=>dist(v,[-21462,-3793])<dist(r.path[j],[-21462,-3793])?k:j,0)
  const q=r.path[i],h=angle(r.path[i-1],r.path[i+1])
  Object.assign(S,{index:i,at:r.lengths[i],h,p:[q[0]+8*Math.cos(h),q[1]+8*Math.sin(h)],projection:q})
  render()
  return {q,h}
 })
 console.log(info)
 for(const pitch of [0,35,70]){
  await p.evaluate(degrees=>{S.pitch=degrees;render();map.follow();map.change(8*(degrees===70?1.55:1)/map.zoomLevel())},pitch)
  await p.waitForTimeout(180)
  await p.screenshot({path:'check-detail-'+pitch+'.png'})
  const y=844*({0:.595,35:.665,70:.744})[pitch]
  const onLine=await sampleRoad(195,y,true)
  assert.ok(onLine,'A rota deve passar por baixo da seta em '+pitch+'°')
 }
 await p.setViewportSize({width:768,height:1024})
 await p.evaluate(()=>{
  Object.assign(S,{h:Math.PI,p:[-30275,-5006],index:0,at:0,projection:null,pitch:35,light:true})
  document.body.classList.add('light')
  render();map.follow();map.change(4/map.zoomLevel())
 })
 await p.waitForTimeout(200)
 await p.screenshot({path:'check-detail-city.png'})
 assert.deepEqual(errors,[])
 return
}
if(bench){
 await p.setViewportSize({width:390,height:844})
 console.log(await p.evaluate(async()=>{
  const tick=()=>new Promise(resolve=>requestAnimationFrame(resolve))
  const runs=[]
  await tick()
  for(const [pitch,factor] of [[0,1],[35,1],[70,1],[35,.08],[35,.006],[0,8],[35,8],[70,8]]){
   S.pitch=pitch
   map.follow();map.change(factor*(pitch===70?1.55:1)/map.zoomLevel());await tick()
   const samples=[]
   for(let i=0;i<15;i++){
    await tick()
    const t=performance.now()
    S.h+=.012; S.p=[S.p[0]+1,S.p[1]+1]
    map.draw()
    await tick()
    for(const tile of document.querySelectorAll('#ground canvas'))tile.getContext('2d').getImageData(0,0,1,1)
    samples.push(performance.now()-t)
   }
   samples.sort((a,b)=>a-b)
   runs.push({pitch,zoom:factor,medianMs:samples[7],p90Ms:samples[13]})
  }
  return runs
 }))
 assert.deepEqual(errors,[])
 return
}
for(let [width,height] of [[390,844],[844,390],[1024,768],[320,568],[768,1024],[1280,720]]){
 await p.setViewportSize({width,height})
 await p.waitForTimeout(180)
 assert.equal(await p.evaluate(()=>document.querySelector('#trip').scrollWidth-document.querySelector('#trip').clientWidth),0)
 console.log(width,height,'OK')
 await p.screenshot({path:'check'+width+'.png'})
}
await p.setViewportSize({width:390,height:844})
await p.waitForTimeout(150)
assert.equal(await p.innerText('#view'),'35°')
const between=await p.evaluate(()=>S.route.turns[1].at-S.route.turns[0].at)
assert.ok(between>0&&between<1000)
assert.equal(await p.innerText('#secondDistance'),Math.round(between)+' m')
assert.equal(await p.innerText('#clock'),'14:30')
assert.equal(await p.innerText('#gear'),'N')
assert.equal(await p.innerText('#litres'),'310 L')
await p.touchscreen.tap(154,516)
await p.waitForSelector('#sheet[open]',{timeout:2000})
assert.match(await p.innerText('#sheet h2'),/NBFC.*Calais/)
await p.click('#close')
await p.touchscreen.tap(219,433)
await p.waitForSelector('#sheet[open]',{timeout:2000})
assert.equal(await p.innerText('#sheet h2'),'Área de descanso')
await p.click('#close')
await p.click('#view');await p.waitForTimeout(100)
assert.equal(await p.innerText('#view'),'70°')
assert.ok(await p.locator('#ground canvas').first().evaluate(c=>new DOMMatrix(c.style.transform).m24<0))
await p.reload();await p.waitForSelector('#view');assert.equal(await p.innerText('#view'),'70°')
await p.waitForTimeout(200)
await p.screenshot({path:'check70.png'})
await p.click('#menu')
assert.deepEqual(await p.locator('.camera').allTextContents(),['2D','35°','70°'])
for(const v of [35,0,70]){
 await p.click('.camera[data-pitch="'+v+'"]')
 assert.equal(await p.locator('.camera[aria-pressed=true]').getAttribute('data-pitch'),String(v))
 assert.ok(await p.isVisible('#sheet[open]'))
}
await p.click('#close')
await p.evaluate(()=>localStorage.setItem('pitch','55'))
await p.reload();await p.waitForSelector('#view')
assert.equal(await p.innerText('#view'),'70°')
assert.equal(await p.evaluate(()=>localStorage.pitch),'70')
console.log('Menu com três câmeras e migração de 55° para 70° OK')
await p.setViewportSize({width:844,height:390})
await p.waitForTimeout(200)
await p.screenshot({path:'check70-landscape.png'})
await p.click('#overview');await p.waitForTimeout(80)
assert.equal(await p.innerText('#view'),'2D')
await p.click('#follow');await p.waitForTimeout(80)
assert.equal(await p.innerText('#view'),'70°')
await p.setViewportSize({width:390,height:844})
await p.click('#view');await p.waitForTimeout(100)
assert.equal(await p.innerText('#view'),'2D')
assert.ok(await p.locator('#ground canvas').first().evaluate(c=>new DOMMatrix(c.style.transform).is2D))
await p.click('#view');await p.waitForTimeout(100)
assert.equal(await p.innerText('#view'),'35°')
await p.click('#search')
for(const category of ['Empresa','Posto','Oficina','Garagem','Descanso']){
 await p.locator('.categories button').filter({hasText:category}).click()
 assert.ok(await p.locator('#content .row').count())
}
await p.screenshot({path:'check-search.png'})
await p.locator('#content .row').first().click()
assert.equal(await p.innerText('#sheet h2'),'Área de descanso')
await p.getByRole('button',{name:'Navegar até aqui'}).click()
assert.match(await p.innerText('#target'),/descanso/)
await p.reload()
await p.waitForSelector('#menu')
assert.equal(await p.innerText('#view'),'35°')
console.log('Perspectiva, ícones tocáveis, busca por serviços e navegação até descanso OK')
await p.click('#search');await p.fill('input','paris');await p.locator('#content .row').first().click()
console.log(await p.locator('body').innerText())
await p.click('#overview');await p.click('#follow');await p.click('#menu');await p.getByText('Simular viagem').click();await p.waitForTimeout(600)
await p.click('#menu');await p.getByText('Conectar ao ETS2').click()
if(pairs.length){await p.waitForSelector('.qr',{timeout:3000});console.log('QR ok')}
await p.evaluate(()=>window.feed.onmessage({data:JSON.stringify({city:'duisburg',company:'lkwlog',p:[-30275,-5006],speed:72,limit:90,gear:9,fuel:380,capacity:760,cargo:'peças',h:Math.PI,minutes:80,km:102,clock:900})}))
assert.equal(await p.innerText('#speed'),'72')
assert.equal(await p.innerText('#gear'),'9')
assert.equal(await p.innerText('#litres'),'380 L')
assert.equal(await p.getAttribute('#tank','stroke-dasharray'),'50 100')
assert.match(await p.innerText('#load'),/Peças/)
assert.match(await p.innerText('#target'),/LkwLog/)
await p.click('#fuelBox')
assert.match(await p.innerText('#content'),/380 L/)
await p.click('#close')
assert.equal(await p.innerText('#eta'),'16:20')
assert.match(await p.innerText('#target'),/Duisburg/)
const feed=data=>p.evaluate(d=>window.feed.onmessage({data:JSON.stringify(d)}),data)
await feed({city:'',company:'',km:0,nodes:null,revision:0,routeState:'absent'})
assert.equal(await p.evaluate(()=>!!S.route),false)
await feed({km:75})
assert.equal(await p.innerText('#maneuver'),'Leitor de rotas ausente')
await p.evaluate(()=>routeTo('Paris',[-30427,6866]))
await feed({city:'duisburg',company:'lkwlog',km:90,source:'calais',pickup:'cnp',loaded:false})
assert.match(await p.innerText('#target'),/Coleta.*Calais/)
await feed({loaded:true})
assert.match(await p.innerText('#target'),/Duisburg/)
const scenario=await p.evaluate(()=>{
 const pos=g.places.find(c=>c[0]==='calais').slice(1)
 const target=g.places.find(c=>c[0]==='duisburg').slice(1)
 const idx=new Map(g.pts.map((pt,i)=>[pt.join(),i]))
 const nodes=g.route(pos,target).path.map(p=>idx.get(p.join())).filter(Number.isInteger)
 return {p:pos,nodes,city:'',company:'',loaded:false,source:'',km:120,revision:1,routeState:'ready'}
})
await feed(scenario)
assert.equal(await p.innerText('#mode'),'Rota do ETS2')
assert.equal(await p.innerText('#target'),'Ponto do ETS2')
const original=await p.evaluate(()=>dest.p)
await feed({revision:1,km:119.99})
assert.deepEqual(await p.evaluate(()=>dest.p),original)
await feed({revision:2,nodes:scenario.nodes.slice(0,-15)})
assert.notDeepEqual(await p.evaluate(()=>dest.p),original)
await feed({revision:3,nodes:null,km:0})
assert.equal(await p.evaluate(()=>S.route),null)
assert.equal(request('/gps').status,404)
assert.equal(request('/captura').status,404)
console.log('Coleta, entrega, rota nativa simulada, troca de destino e cancelamento OK')
await p.evaluate(()=>window.feed.onerror())
assert.equal(await p.innerText('#mode'),'Sinal perdido')
await feed(scenario)
assert.equal(await p.innerText('#mode'),'Rota do ETS2')
assert.deepEqual(await p.evaluate(()=>dest.p),original)
const job=await p.evaluate(()=>{
 const city=n=>g.places.find(c=>c[0]===n).slice(1)
 const idx=new Map(g.pts.map((pt,i)=>[pt.join(),i]))
 const toIds=(a,b)=>g.route(a,b).path.map(p=>idx.get(p.join())).filter(Number.isInteger)
 const company=g.companies.find(c=>c[0]==='duisburg'&&c[1]==='lkwlog').slice(2,4)
 const first=toIds(city('calais'),city('paris'))
 const second=toIds(city('paris'),company)
 return {first,second,direct:toIds(city('calais'),company),paris:city('paris'),company}
})
await feed({revision:4,loaded:true,km:350,city:'duisburg',company:'lkwlog',nodes:job.direct,stops:[]})
assert.match(await p.innerText('#target'),/Duisburg/)
await feed({revision:5,km:760,nodes:job.first.concat(job.second),stops:[job.first.length-1]})
assert.match(await p.innerText('#target'),/1 parada.*Duisburg/)
const inspect=()=>p.evaluate(({company,paris})=>({
 via:S.route.path.some(pt=>dist(pt,paris)<350),
 arrival:dist(S.route.path.at(-1),company)<350
}),job)
assert.deepEqual(await inspect(),{via:true,arrival:true})
await p.setViewportSize({width:390,height:844})
await p.click('#overview')
await p.waitForTimeout(400)
await p.screenshot({path:'check-stop.png'})
await feed({revision:6,nodes:job.first,stops:[]})
assert.equal(await p.evaluate(()=>S.route.extended),true)
assert.deepEqual(await inspect(),{via:true,arrival:true})
await feed({revision:7,nodes:job.direct,km:350,stops:[]})
assert.deepEqual(await inspect(),{via:false,arrival:true})
assert.doesNotMatch(await p.innerText('#target'),/parada/)
await p.evaluate(()=>map.change(.001))
await p.waitForTimeout(350)
await p.screenshot({path:'check-far.png'})
await p.click('#follow')
await p.waitForTimeout(150)
const cdp=await p.context().newCDPSession(p)
const gesture=(type,points)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:points.map(([x,y],id)=>({x,y,id}))})
const captureMap=()=>p.evaluate(()=>document.getElementById('map').toDataURL().slice(-8000))
const beforePinch=await captureMap()
await gesture('touchStart',[[110,360],[270,360]])
for(let n=1;n<=6;n++)await gesture('touchMove',[[110+n*10,360],[270-n*10,360]])
await gesture('touchEnd',[])
await p.waitForTimeout(180)
assert.notEqual(await captureMap(),beforePinch)
await gesture('touchStart',[[190,430]])
await gesture('touchMove',[[205,455]])
await gesture('touchMove',[[250,495]])
await gesture('touchEnd',[])
await p.waitForTimeout(100)
assert.ok(!await p.locator('#follow').evaluate(b=>b.classList.contains('active')))
await p.click('#follow')
await p.waitForTimeout(100)
assert.ok(await p.locator('#follow').evaluate(b=>b.classList.contains('active')))
console.log('Pinça, arraste e retorno ao caminhão OK')
console.log('Parada intermediária adicionada e removida no mesmo frete OK')
assert.deepEqual(errors,[])
console.log('Transição e perda de sinal OK')
}finally{await browser.close()}
})().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)})


