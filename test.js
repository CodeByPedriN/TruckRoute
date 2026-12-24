const assert=require('node:assert/strict'),fs=require('node:fs'),cp=require('node:child_process')
const decode=require('./telemetry'),{graph,dist}=require('./nav')
const frame=Buffer.alloc(4401)
assert.equal(decode(frame),null)
frame[0]=frame[4300]=frame[1564]=1
frame.writeInt32LE(-2,508);frame.writeFloatLE(850,704)
frame.write('calais',2940);frame.write('cnp',3068)
frame.writeDoubleLE(-30275,2200);frame.writeDoubleLE(-5006,2216)
frame.writeFloatLE(20,948);frame.writeFloatLE(25,1068);frame.writeFloatLE(340000,1060)
frame.writeFloatLE(14520,1064);frame.write('duisburg',2684);frame.write('lkwlog',2812)
if(process.platform==='win32'){
 // Temporary simulator source. Never write to the plugin's shared memory.
 const name='Local\\TRTest'+process.pid
 const script=fs.readFileSync('bridge.ps1','utf8').replace('Local\\SCSTelemetry',name).replace('Local\\ETS2LARoute',name+'Route').replace('while ($true)','if ($true)')
 const prep="$test=[IO.MemoryMappedFiles.MemoryMappedFile]::CreateNew('"+name+"',4401);$w=$test.CreateViewAccessor();$w.WriteArray(0,[Convert]::FromBase64String('"+frame.toString('base64')+"'),0,4401);"
 const routePrep="$rt=[IO.MemoryMappedFiles.MemoryMappedFile]::CreateNew('"+name+"Route',96000);$view=$rt.CreateViewAccessor();$view.Write(0,[uint64]123456789);"
 const out=cp.execFileSync('powershell.exe',['-NoProfile','-NonInteractive','-Command',prep+routePrep+script],{encoding:'utf8',timeout:10000})
 const [line,body]=out.trim().split(/\r?\n/)
 assert.ok(line.startsWith('R:'))
 const buf=Buffer.from(line.slice(2),'base64')
 assert.equal(buf.length,96000);assert.equal(buf.readBigUInt64LE(0),123456789n)
 assert.deepEqual(Buffer.from(body,'base64'),frame)
}
const t=decode(frame)
assert.equal(t.gear,-2);assert.equal(t.capacity,850)
assert.equal(t.loaded,true);assert.equal(t.source,'calais');assert.equal(t.pickup,'cnp')
assert.equal(t.speed,72);assert.equal(t.limit,90);assert.equal(t.minutes,242);assert.equal(t.km,340);assert.equal(t.city,'duisburg');assert.equal(t.company,'lkwlog')
console.log('Leitura da telemetria de teste OK')
const data=fs.existsSync('local.json')?require('./local.json'):require('./map')(require('./game'))
const g=graph(data)
for(const type of ['Posto','Oficina','Descanso','Garagem','Pedágio','Trem','Balsa']){
 const points=g.poi.filter(([n])=>n===type)
 assert.ok(points.length,type)
 assert.ok(points.every(([,x,y])=>Number.isFinite(x)&&Number.isFinite(y)))
}
console.log('Serviços e locais de descanso OK')
// Known base-map junction. Use sector coordinates rather than iteration order.
assert.equal(data.nativeCount,data.uids.length)
assert.ok(data.pts.length>data.nativeCount&&g.bridges.size)
assert.ok(data.decor.some(item=>item[4]===4))
const pumps=data.decor.filter(item=>item[4]===5)
assert.ok(g.poi.filter(([type])=>type==='Posto').some(([,x,y])=>pumps.some(([a,b])=>a===x&&b===y)))
const ports=[[889.5,5029.7],[850.7,5063.1],[910.4,5093.2]].map(point=>data.pts.findIndex(p=>dist(p,point)<.2))
assert.ok(ports.every(id=>id>=0&&id<data.nativeCount))
const lengths=[]
for(const a of ports)for(const b of ports){
 if(a===b)continue
 const r=g.fromGame(data.pts[a],[a,b])
 const local=g.route(data.pts[a],data.pts[b])
 assert.ok(!r.approximate&&r.len<120&&Math.abs(local.len-r.len)<1)
 assert.ok(r.path.every(p=>dist(p,[886,5066])>10),'rota atravessou a ilha central')
 lengths.push(r.len)
}
assert.ok(lengths[2]>lengths[0]+25,'sentido de circulação dos acessos')
const detour=g.fromGame(data.pts[ports[0]],ports,null,[1])
assert.equal(detour.stops.length,1)
assert.deepEqual(detour.stops[0].p,data.pts[ports[1]])
console.log('Rotatória nos dois sentidos, ponto intermediário, viadutos e postos OK')
const city=n=>g.places.find(c=>c[0]===n).slice(1)
for(let [a,b] of [['calais','duisburg'],['amsterdam','rotterdam'],['berlin','paris'],['london','dover'],['duisburg','dortmund'],['duisburg','calais']]){
 let r=g.route(city(a),city(b));assert.ok(r&&r.len>=dist(r.path[0],r.path.at(-1))&&r.turns.length)
 console.log(a,b,r.path.length,'pontos')
}
assert.equal(g.snap([200000,200000]),null)
assert.ok(g.route(city('calais'),city('london'))?.crossing)
console.log('Mapa e rotas OK')

const reader=require('./routes')(data.uids)
const lookup=new Map(data.pts.slice(0,data.uids.length).map((p,i)=>[p.join(),i]))
const ids=g.route(city('calais'),city('duisburg')).path.map(p=>lookup.get(p.join())).filter(Number.isInteger)
assert.ok(ids.length>50)
function encode(list){
 const buf=Buffer.alloc(96000)
 list.forEach((id,i)=>{
  buf.writeBigUInt64LE(BigInt('0x'+data.uids[id]),16*i)
  buf.writeFloatLE((list.length-i-1)*80,16*i+8)
 })
 return buf
}
const pos={...t,p:city('calais'),city:'',company:'',km:100}
reader.read(encode(ids))
let result=reader.update(pos)
assert.deepEqual(result.nodes,ids)
const imported=g.fromGame(pos.p,result.nodes)
assert.deepEqual(imported.path.at(-1),data.pts[ids.at(-1)])
assert.ok(imported.path.length>ids.length)
assert.equal(imported.approximate,false)
assert.equal(reader.update(pos).revision,result.revision)
const change=ids.slice(0,-12)
reader.read(encode(change))
assert.deepEqual(reader.update(pos).nodes,change)
assert.deepEqual(reader.update({...pos,paused:true,km:0}).nodes,change)
assert.equal(reader.update({...pos,km:0}).nodes,null)
assert.equal(reader.update(pos).nodes,null)
reader.read(encode(ids))
assert.deepEqual(reader.update(pos).nodes,ids)
reader.read(Buffer.alloc(42))
assert.equal(reader.update(pos).routeState,'absent')
const bad=encode(ids);bad.writeFloatLE(NaN,8)
reader.read(bad);assert.equal(reader.update(pos).routeState,'invalid')
console.log('Importação, mudança, pausa, cancelamento e descarte de rota antiga OK')

// A new route can precede the corresponding distance update.
const freight={...pos,city:'duisburg',company:'lkwlog',loaded:true}
const via=n=>g.route(city('calais'),city(n)).path.map(p=>lookup.get(p.join())).filter(Number.isInteger)
const paris=via('paris'),returnLeg=g.route(city('paris'),city('duisburg')).path.map(p=>lookup.get(p.join())).filter(Number.isInteger)
const combined=[...paris,...returnLeg]
reader.reset()
reader.read(encode(ids),1000)
reader.update(freight,1100)
const twoLegs=encode(combined)
for(let i=0;i<paris.length;i++)twoLegs.writeFloatLE((paris.length-i-1)*80,i*16+8)
reader.read(twoLegs,5000)
const newPath=reader.update(freight,5100)
const delayed=reader.update({...freight,km:760},5300)
assert.deepEqual(delayed.nodes,newPath.nodes)
assert.deepEqual(delayed.stops,[paris.length-1])
const viaParis=g.fromGame(pos.p,delayed.nodes,0,delayed.stops,city('duisburg'))
assert.ok(dist(viaParis.stops[0].p,city('paris'))<350)
assert.ok(dist(viaParis.path.at(-1),city('duisburg'))<350)
assert.equal(viaParis.extended,false)
const spaced=Buffer.alloc(96000)
twoLegs.copy(spaced,0,0,16*paris.length)
twoLegs.copy(spaced,16*(paris.length+1),16*paris.length,16*combined.length)
reader.read(spaced,5600)
assert.deepEqual(reader.update({...freight,km:760},5650).nodes,delayed.nodes)
const partial=g.fromGame(pos.p,paris,0,[],city('duisburg'))
assert.ok(partial.extended&&partial.stops.length===1)
assert.ok(dist(partial.stops[0].p,city('paris'))<350)
assert.ok(dist(partial.path.at(-1),city('duisburg'))<350)
const broken=[...paris,...returnLeg.slice(40)]
const repaired=g.fromGame(pos.p,broken,0,[],city('duisburg'))
assert.ok(repaired.approximate&&repaired.path.some(p=>dist(p,city('paris'))<350))
assert.ok(dist(repaired.path.at(-1),city('duisburg'))<350)
console.log('Frete com parada, atualização atrasada e reparo de trecho OK')

// Exercise a bend on the actual Calais–Duisburg road, in both navigation modes.
const edge=g.roads.find(([a,b])=>dist(g.pts[a],[-21554,-3807])<1&&dist(g.pts[b],[-21379,-3835])<1)
assert.ok(edge)
const [A,B]=edge
const bend=g.onCurve([-21462,-3793],A,B),h=bend.h
const shift=m=>[bend.q[0]+Math.cos(h)*m,bend.q[1]+Math.sin(h)*m]
const curveRoute=g.fromGame(g.pts[A],[A,B],h)
const nearby=curveRoute.path.reduce((best,q,i)=>dist(q,bend.q)<dist(curveRoute.path[best],bend.q)?i:best,0)
for(const offset of [-8,-4,0,4,8]){
 const p=shift(offset),raw=p.slice()
 const free=g.displayPoint(p,h,null)
 assert.ok(dist(free.p,bend.q)<.05,'posição sem rota')
 const guided=g.displayPoint(p,h,curveRoute,nearby)
 assert.ok(dist(guided.p,bend.q)<.35,'posição com rota')
 assert.deepEqual(p,raw)
 const leg=g.fromGame(p,[A,B],h)
 assert.ok(dist(leg.path[0],bend.q)<.05)
 for(const q of leg.path)assert.ok(g.onCurve(q,A,B).d<.05,'trecho inicial da curva')
}
// 17 m is between the two roads. At 30 m the parallel ramp is closer.
const outside=shift(17)
const ramp=g.displayPoint(shift(30),h,curveRoute,nearby)
assert.ok(ramp.edge&&ramp.edge!==edge&&dist(ramp.p,shift(30))<4)
assert.deepEqual(g.displayPoint(outside,h,curveRoute,nearby).p,outside)
assert.deepEqual(g.displayPoint(shift(5),h+Math.PI,null).p,shift(5))
const partialBend=g.route(shift(4),g.pts[B],h)
assert.ok(partialBend&&partialBend.path.length>5)
assert.ok(partialBend.path.every(p=>g.onCurve(p,A,B).d<.06))
console.log('Curva real, desvios laterais, sentido, saída de pista e posição bruta OK')
