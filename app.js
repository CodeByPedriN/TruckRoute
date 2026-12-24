'use strict'
const $=id=>document.getElementById(id),icons={
 Balsa:'M2 20q3 2 5 0t5 0 5 0 5 0M6 17l-3-5 9-4 9 4-3 5M6 10V5h12v5M12 2v3',
 Trem:'M5 5q0-3 3-3h8q3 0 3 3v10q0 3-3 3H8q-3 0-3-3ZM5 11h14M9 18l-3 4M15 18l3 4M9 14v1M15 14v1',
 Descanso:'M3 5v15M21 13v7M3 16h18M3 12h9V9h6a3 3 0 0 1 3 3v4M8 8.5a1.5 1.5 0 1 1-3 0 1.5 1.5 0 1 1 3 0',
 Garagem:'M3 20V8l9-5 9 5v12M7 20V10h10v10M7 14h10M7 18h10',
 view:'M3 20 9 4h6l6 16H3M12 6v2M12 11v5',
 search:'M20 20l-5-5M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0',
 plus:'M5 12h14M12 5v14',minus:'M5 12h14',close:'M5 5l14 14M19 5L5 19',
 follow:'M12 2v4M2 12h4M18 12h4M12 18v4M19 12a7 7 0 1 1-14 0 7 7 0 1 1 14 0M14 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
 Empresa:'M3 21V8l9-5 9 5v13H3M7 21V11h10v10M7 14h10M7 17h10',
 menu:'M9.5 2h5l.6 2.7 1.8 1 2.7-.8 2.4 4.2-2.1 1.9v2l2.1 1.9-2.4 4.2-2.7-.8-1.8 1-.6 2.7h-5l-.6-2.7-1.8-1-2.7.8L2 14.9 4.1 13v-2L2 9.1l2.4-4.2 2.7.8 1.8-1ZM15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0',overview:'M8 18h8a3 3 0 0 0 0-6H8a3 3 0 0 1 0-6h8M8 18a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0M21 6a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0',
 audio:'M3 9h4l5-4v14l-5-4H3ZM16 9q3 3 0 6M19 6q6 6 0 12',
 mute:'M3 9h4l5-4v14l-5-4H3ZM16 10l5 5M21 10l-5 5',
 straight:'M12 21V3M5 10l7-7 7 7',right:'M5 21V12Q5 8 9 8H21M15 2l6 6-6 6',left:'M19 21V12Q19 8 15 8H3M9 2L3 8l6 6',
 pin:'M12 22Q4 14 4 10a8 8 0 0 1 16 0q0 4-8 12M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
 Posto:'M3 21h12M5 21V4q0-1 1-1h6q1 0 1 1v17M5 10h8M13 12h2q2 0 2 2v3a2 2 0 0 0 4 0V8l-4-4M19 6v4h2',
 Oficina:'M20 3l-4 4 2 2 4-4q1 8-6 8l-8 8q-5 2-5-3l8-8q0-8 9-7Z',
 'Pedágio':'M5 7h14v12H5zM3 4h18M8 11h8M10 19v-4h4v4',
 screen:'M3 9V3h6M15 3h6v6M21 15v6h-6M9 21H3v-6',
 phone:'M7 2h10q2 0 2 2v16q0 2-2 2H7q-2 0-2-2V4q0-2 2-2M11 19h2',
 theme:'M21 14A9 9 0 0 1 10 3a9 9 0 1 0 11 11',
 play:'M6 3l15 9-15 9z',pause:'M7 4v16M17 4v16',flag:'M5 22V3h15l-4 5 4 5H5'
}
const icon=k=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+icons[k]+'"/></svg>'
const pretty=s=>({munchen:'München',koln:'Köln',duisburg:'Duisburg',dusseldorf:'Düsseldorf',brussel:'Bruxelas',antwerp:'Antuérpia',london:'Londres',prague:'Praga',wien:'Viena',nurnberg:'Nürnberg',zurich:'Zürich',liege:'Liège',berlin:'Berlim',rotterdam:'Roterdã',amsterdam:'Amsterdã'}[s]||s.replaceAll('_',' ').replace(/(^|\s)\p{L}/gu,c=>c.toUpperCase()))
const fmt=n=>Math.round(n).toString().padStart(2,'0')
const clock=m=>fmt(Math.floor(m/60)%24)+':'+fmt(Math.floor(m)%60)
const dur=m=>m>=60?Math.floor(m/60)+'h '+fmt(Math.floor(m)%60)+'min':Math.ceil(m)+' min'
const metric=m=>m<1000?Math.round(m)+' m':(m/1000).toLocaleString('pt-BR',{maximumFractionDigits:m<10000?1:0})+' km'
const views=[0,35,70],viewNames=['Vista de cima','Navegação · 35°','Câmera baixa · 70°']
if(localStorage.pitch==='55')localStorage.pitch='70'
let keeper
let companyNames={}
const business=id=>companyNames[id]||pretty(id)
const facilities={
 Empresa:['Empresa','#aa6cde','empresa carga depósito'],
 Posto:['Posto de combustível','#0d9960','gasolina diesel abastecer combustivel'],
 Descanso:['Área de descanso','#7c53db','hotel dormir sono repouso estacionamento'],
 Oficina:['Oficina','#dc7928','conserto reparo manutencao'],
 Garagem:['Garagem','#3175cc','garagens'],
 'Pedágio':['Pedágio','#bd6410','pedagio'],
 Balsa:['Balsa','#087d99','porto ferry'],
 Trem:['Trem','#476077','eurotunel trem']
}
const S={pitch:views.includes(Number(localStorage.pitch))?Number(localStorage.pitch):35,p:[-30275,-5006],speed:0,h:Math.PI,limit:50,clock:870,range:815,fuel:310,capacity:500,gear:0,light:localStorage.theme==='light',dynamic:localStorage.dynamicZoom!=='off',north:localStorage.fixedNorth==='on',mode:'demo',voice:false,route:null,index:0,at:0}
let g,map,lastJob='',manual=false,dest,notice,lastCall='',demoMoving=false,server=false,disconnect=false,off=0,arrival=false
const sheet=$('sheet'),body=$('content')
function toast(msg){$('toast').textContent=msg;$('toast').hidden=false;clearTimeout(notice);notice=setTimeout(()=>$('toast').hidden=true,3200)}
function openSheet(title,settings=false){
 sheet.classList.toggle('settings',settings)
 sheet.querySelector('h2').textContent=title;body.replaceChildren()
 if(!sheet.open)sheet.showModal()
 sheet.scrollTop=0
}
function add(tag,text,cls='',parent=body){
 let el=document.createElement(tag);el.textContent=text;el.className=cls;parent.append(el);return el
}
function row(symbol,text,fn,right='',parent=body){
 let btn=add('button','','row',parent);btn.innerHTML=icon(symbol);add('span',text,'',btn)
 if(right)add('small',right,'',btn)
 btn.onclick=()=>{sheet.close();fn()};return btn
}
function speak(text){
 if(!S.voice||!window.speechSynthesis)return
 speechSynthesis.cancel();let u=new SpeechSynthesisUtterance(text);u.lang='pt-BR';speechSynthesis.speak(u)
}
function routeTo(name,p,auto=false){
 let r=g.route(S.p,p,S.h)
 if(!r){
  toast('Sem caminho terrestre disponível até esse ponto.')
  if(!auto)return false
  demoMoving=false
 }
 dest={name,p};manual=!auto;lastCall='';off=0;arrival=false
 Object.assign(S,{route:r,index:0,at:0,projection:null})
 if(auto)map.refreshRoute();else map.follow()
 render();return !!r
}
function stop(){
 manual=true;dest=null;S.route=null;arrival=false;demoMoving=false;S.at=0
 if(S.mode==='demo')S.speed=0
 window.speechSynthesis?.cancel();map.refreshRoute();render()
}
let routeSource='',retryAt=0
function syncRoute(){
 manual=false;retryAt=0
 const pickup=S.loaded===false&&S.source
 const city=pickup||S.city, company=pickup?S.pickup:S.company
 const place=g.places.find(c=>c[0]===city),depot=g.companies.find(c=>c[0]===city&&c[1]===company)
 const point=depot?.slice(2,4)||place?.slice(1)
 const label=city?((pickup?'Coleta · ':'')+(depot?business(company)+' · ':'')+pretty(city)):''
 if(S.nodes?.length&&S.km>0){
  const r=g.fromGame(S.p,S.nodes,S.h,S.stops,point,depot?300:1400)
  if(r){
   const end=r.path.at(-1)
   const name=point&&(r.extended||dist(point,end)<(depot?750:1800))?label:'Ponto do ETS2'
   const same=dest&&dist(dest.p,end)<5&&!manual&&S.route
   if(!same){lastCall='';window.speechSynthesis?.cancel()}
   routeSource=r.approximate||S.routeState==='partial'?'approx':'game'
   dest={name,p:end};arrival=false;off=0
   Object.assign(S,{route:r,index:0,at:0,projection:null})
   map.refreshRoute()
   return
  }
 }
 if(point){
  routeSource='job'
  if(!routeTo(label,point,true))retryAt=Date.now()+5000
  return
 }
 if(city)toast('Destino fora do mapa disponível')
 stop();manual=false;routeSource=''
 if(S.nodes?.length)retryAt=Date.now()+3000
}
function syncInfo(){
 if(manual)return 'Destino escolhido neste aparelho. Use “Seguir rota do jogo” para sincronizar.'
 if(S.route?.extended)return 'O jogo forneceu o caminho até a parada. O trecho seguinte até o frete foi calculado pelo TruckRoute.'
 if(routeSource==='game')return 'Traçado recebido do ETS2. As curvas e instruções são calculadas no aparelho.'
 if(routeSource==='approx')return 'Parte do traçado não está no mapa local. O caminho mostrado é aproximado.'
 const explanation={absent:'O jogo não enviou o traçado. Confira o painel do TruckRoute no PC.',waiting:'Aguardando novos pontos do ETS2. Se necessário, remova e refaça a marcação.',invalid:'Os pontos recebidos não correspondem ao mapa local.',empty:'O leitor de rotas está conectado, aguardando pontos.'}
 return (routeSource==='job'?'Rota calculada para o frete. ':'')+(explanation[S.routeState]||'Aguardando traçado compatível do ETS2.')
}
function track(){
 const r=S.route
 if(!r||arrival||S.paused)return
 let best={d:Infinity}
 for(let i=Math.max(0,S.index-5);i<Math.min(r.path.length-1,S.index+40);i++){
  let v=project(S.p,r.path[i],r.path[i+1]);if(v.d<best.d)best={...v,i}
 }
 if(best.d>65){
  if(++off>=12){off=0;if(!manual&&S.nodes?.length){syncRoute();return}let prev=manual;routeTo(dest.name,dest.p,true);manual=prev}
  return
 }
 off=0;S.index=best.i;S.projection=best.q;S.at=r.lengths[best.i]+best.t*(r.lengths[best.i+1]-r.lengths[best.i])
 if(r.len-S.at<18&&best.d<40&&(manual||!(S.km>0.4))){arrival=true;speak('Você chegou ao destino')}
}
function render(){

 const demo=S.mode==='demo',rt=S.route,live=!demo&&!disconnect
 $('mode').textContent=demo?(server?'Demonstração':'Demo · sem conexão'):disconnect?'Sinal perdido':S.paused?'Jogo pausado':'ETS2 ao vivo'
 if(live&&!S.paused&&!manual&&rt)$('mode').textContent=routeSource==='game'?'Rota do ETS2':routeSource==='approx'?'Rota aproximada':'Frete · rota local'
 $('status').classList.toggle('live',live&&!S.paused)
 $('speed').textContent=live||demo?Math.round(S.speed):'–'
 $('speed').style.color=S.limit>0&&Math.round(S.speed)>Math.round(S.limit)?'#ff6374':''
 $('sign').textContent=S.limit>0?Math.round(S.limit):'–'
 $('sign').hidden=!(S.limit>0)||disconnect
 $('clock').textContent=clock(S.clock)
 $('gear').textContent=disconnect||!Number.isInteger(S.gear)?'–':S.gear===0?'N':S.gear<0?'R'+Math.abs(S.gear):S.gear
 const fuel=Number.isFinite(S.fuel)&&S.fuel>=0&&!disconnect?Math.round(S.fuel):null
 const level=fuel!=null&&S.capacity>0?Math.min(100,Math.max(0,100*S.fuel/S.capacity)):null
 $('litres').textContent=fuel==null?'–':fuel+' L'
 $('tank').setAttribute('stroke-dasharray',(level||0)+' 100')
 $('tank').style.color=level!=null&&level<16?'#ffad4a':''
 const cargo=!demo&&S.cargo?pretty(S.cargo):''
 $('load').hidden=!cargo
 $('load').textContent=cargo?'Carga · '+cargo:''

 const turn=rt?.turns.find(t=>t.a?S.at<t.until-1:t.at>S.at+4),left=rt?Math.max(0,rt.len-S.at):0
 const remain=turn?Math.max(0,turn.at-S.at):left
 const crossing=turn?.a?(turn.a.startsWith('tunnel')?'Trem':'Balsa'):null
 const action=arrival?'Destino alcançado':!rt?'Escolha um destino':crossing?(crossing==='Trem'?'Use o Eurotúnel':'Embarque na balsa'):turn?(turn.side>0?'Vire à direita':'Vire à esquerda'):'Siga até o destino'
 const key=arrival?'flag':!rt?'pin':crossing||(!turn?'straight':turn.side>0?'right':'left')
 if($('arrow').dataset.key!==key){$('arrow').innerHTML=icon(key);$('arrow').dataset.key=key}
 let value=arrival?'Chegada':rt?metric(remain):'Para onde?'
 $('maneuver').textContent=action
 const following=turn&&rt.turns[rt.turns.indexOf(turn)+1]
 $('then').hidden=!following||arrival||disconnect
 if(following){
  const k=following.a?(following.a.startsWith('tunnel')?'Trem':'Balsa'):following.side>0?'right':'left'
  if($('secondArrow').dataset.key!==k){$('secondArrow').innerHTML=icon(k);$('secondArrow').dataset.key=k}
  $('secondDistance').textContent=metric(Math.max(0,following.at-(turn.until||turn.at)))
 }
 if(rt&&!arrival&&!disconnect&&remain<350&&(demo?demoMoving:!S.paused)){
  let id=(turn?.at||rt.len)+(remain<60?':now':':soon')
  if(lastCall!==id){lastCall=id;speak((remain<60?'':('Em '+Math.round(remain)+' metros, '))+action)}
 }
 let official=!demo&&!manual&&S.km>0
 let km=official?S.km:arrival?0:((left/1000)*19)
 let minutes=official?S.minutes:arrival?0:km/70*60
 if(!official&&rt?.crossing&&S.at<=rt.crossing.at){
  const {at,until,km:sea,minutes:delay}=rt.crossing
  km-=(until-at)*.019;minutes=km/70*60+delay;km+=sea
 }
 const pending=rt?.stops?.filter(stop=>stop.at>S.at+8).length||0
 $('target').textContent=(pending?pending+(pending===1?' parada · ':' paradas · '):'')+(dest?.name||(!demo&&S.job)||'Navegação livre')
 if(official&&!rt){
  $('target').textContent='GPS do ETS2 · sem traçado'
  value=metric(S.km*1000)
  $('maneuver').textContent=S.routeState==='absent'?'Leitor de rotas ausente':'Aguardando traçado'
 }
 if($('distance').textContent!==value){
  const measure=value.match(/^([0-9.,]+) (km|m)$/)
  $('distance').classList.toggle('long',!measure||value.length>7)
  $('distance').textContent=measure?measure[1]+' ':value
  if(measure)add('small',measure[2],'',$('distance'))
 }
 $('progress').parentElement.hidden=!rt
 $('eta').textContent=rt||official?clock(S.clock+minutes):clock(S.clock)
 $('time').textContent=rt||official?dur(minutes):'Hora do jogo'
 $('km').textContent=rt||official?(official?'':'≈ ')+metric(km*1000):''
 $('progress').style.width=(arrival?100:rt?100*S.at/(rt.len||1):0)+'%'
 if(!document.hidden&&!sheet.open)map.draw()
}
function menu(){
 openSheet('Configurações',true)
 const heading=add('h3','Ângulo de visão')
 const cameras=add('div','','cameras')
 cameras.setAttribute('role','group');cameras.setAttribute('aria-label',heading.textContent)
 for(const [i,v] of views.entries()){
  const button=add('button','','camera',cameras)
  button.setAttribute('aria-label',viewNames[i])
  button.setAttribute('aria-pressed',String(v===S.pitch))
  button.dataset.pitch=v
  const top=[27,16,7][i],line=[13,18,24][i]
  button.innerHTML='<svg aria-hidden="true" viewBox="0 0 96 50"><path d="M4 50L'+(48-top)+' 0H'+(48+top)+'L92 50Z" fill="currentColor" opacity=".14"/><path d="M14 50L'+(52-top)+' 0M82 50L'+(44+top)+' 0" stroke="currentColor" stroke-width="1.2" opacity=".52"/><path d="M48 50V'+line+'Q48 '+(line-7)+' 57 '+(line-7)+'H96" fill="none" stroke="currentColor" stroke-width="3.5"/><path d="M48 20L37 43L48 38L59 43Z" stroke="var(--paper)" stroke-width="2" stroke-linejoin="round" fill="currentColor"/></svg>'
  add('span',v?v+'°':'2D','',button)
  button.onclick=()=>{
   setView(v)
   for(const item of cameras.children)item.setAttribute('aria-pressed',String(item===button))
  }
 }
 function section(title){
  add('h3',title)
  return add('div','','preferences')
 }
 const screen=section('Mapa e tela')
 function toggle(id,symbol,label,checked,change){
  const btn=add('button','','row toggle',screen)
  btn.id=id;btn.innerHTML=icon(symbol)
  btn.setAttribute('role','switch')
  const text=add('span',label,'',btn)
  const description=add('small','','',text)
  const track=add('i','','switch',btn);track.setAttribute('aria-hidden','true')
  const update=()=>btn.setAttribute('aria-checked',String(checked()))
  btn.onclick=()=>{change();update()}
  update()
  return {update,description}
 }
 toggle('darkMap','theme','Tema escuro',()=>!S.light,()=>{
  S.light=!S.light;localStorage.theme=S.light?'light':'dark'
  document.body.classList.toggle('light',S.light);map.draw()
 })
 toggle('autoZoom','follow','Zoom automático',()=>S.dynamic,()=>{
  S.dynamic=!S.dynamic;localStorage.dynamicZoom=S.dynamic?'on':'off';map.draw()
 }).description.textContent='Ajustar à velocidade do caminhão'
 const keep=toggle('keepScreen','phone','Manter tela acesa',()=>keeper.enabled,()=>keeper.toggle())
 const note=add('p','','keepNote',screen)
 keeper.attach(keep.description,note)
 if(document.fullscreenEnabled){
  const full=toggle('fullScreen','screen','Tela cheia',()=>!!document.fullscreenElement,()=>{
   const action=document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()
   action.then(()=>{full.description.textContent='';full.update()}).catch(()=>{full.description.textContent='Indisponível neste navegador'})
  })
  document.onfullscreenchange=full.update
 }
 const tools=section('Viagem e conexão')
 function link(symbol,label,action){return row(symbol,label,action,'',tools)}
 link('search','Buscar destino',search)
 link('overview','Detalhes da viagem',details)
 const drive=link('flag','',()=>{
  if(S.mode!=='demo'){syncRoute();render();return}
  if(!S.route||arrival){S.p=[-30275,-5006];S.h=Math.PI;routeTo('Duisburg',[-13802,-6487])}
  demoMoving=!demoMoving;S.gear=demoMoving?6:0;S.speed=demoMoving?46:0;render()
 })
 drive.id='driveAction'
 driveLabel()
 link('phone','Conectar ao ETS2',pair)
}
function driveLabel(){
 const button=$('driveAction')
 if(!button)return
 const demo=S.mode==='demo'
 button.innerHTML=icon(demo?(demoMoving?'pause':'play'):'flag')
 add('span',demo?(demoMoving?'Pausar demonstração':'Simular viagem'):'Seguir rota do jogo','',button)
}
async function pair(){
 openSheet('Conectar ao ETS2')
 add('p','Abra o TruckRoute.exe no PC e entre na cabine pelo ETS2 ou pelo TruckersMP. A demonstração termina quando o sinal chega.')
 let pairs=await fetch('pair').then(r=>r.json()).catch(()=>[])
 if(sheet.querySelector('h2').textContent!=='Conectar ao ETS2')return
 if(pairs.length)add('p','Na mesma rede Wi-Fi, leia o código com a câmera do celular ou tablet.')
 for(let [url,m] of pairs){
  let cv=add('canvas','','qr');cv.width=cv.height=(m.length+8)*6;let c=cv.getContext('2d');c.fillStyle='#fff';c.fillRect(0,0,cv.width,cv.height);c.fillStyle='#000'
  m.forEach((r,y)=>r.forEach((v,x)=>{if(v)c.fillRect(24+x*6,24+y*6,6,6)}));add('div',url,'link')
 }
 if(!pairs.length)add('p','Use o QR Code exibido no PC ao iniciar o GPS. Mantenha o servidor aberto durante a viagem.')
 add('button','Ver mapa','action').onclick=()=>sheet.close()
}
function details(){
 openSheet(dest?.name||'Viagem')
 if(S.mode==='demo')add('p','Demonstração com dados simulados. A rota usa as estradas do mapa local.')
 add('p','Hora do jogo '+clock(S.clock)+' · Autonomia '+Math.round(S.range)+' km · '+Math.round(S.fuel)+' L')
 if(S.mode!=='demo'&&S.job)add('p','Frete para '+S.job+(S.cargo?' · '+S.cargo:''))
 if(S.mode==='live')add('p',syncInfo())
 if(S.route){
  add('p',!manual&&S.mode!=='demo'&&S.km>0?'Tempo e distância do GPS do jogo. O trajeto sugerido aqui pode ser diferente.':'Chegada e distância estimadas na escala rodoviária de 1:19. As manobras usam metros do cenário.')
  for(const [i,stop] of (S.route.stops||[]).entries()){
   if(stop.at>S.at+8)add('div','Parada '+(i+1)+' · '+metric(stop.at-S.at),'row')
  }
  row('overview','Ver rota completa',map.fit)
  for(let t of S.route.turns.filter(t=>t.at>S.at+4).slice(0,3))add('div',metric(t.at-S.at)+' · '+(t.a?(t.a.startsWith('tunnel')?'Eurotúnel':'Balsa para '+pretty(t.b)):t.side===1?'Vire à direita':'Vire à esquerda'),'row')
  row('close','Encerrar rota',stop).classList.add('danger')
 }
 row('search','Escolher destino',search)
}
function setView(degrees){
 S.pitch=degrees;localStorage.pitch=String(degrees)
 if(degrees){S.north=false;localStorage.fixedNorth='off'}
 map.follow()
 if(!sheet.open)toast(viewNames[views.indexOf(degrees)])
}
function nearTown(p){
 let nearest,score=Infinity
 for(const [name,x,y] of g.places){
  const d=(x-p[0])**2+(y-p[1])**2
  if(d<score){score=d;nearest=name}
 }
 return nearest?pretty(nearest):''
}
function showFacility([type,x,y,company,city]){
 const [title,color]=facilities[type],name=company?business(company)+' · '+pretty(city):title
 openSheet(name)
 const info=add('div','','row')
 const badge=add('span','','facility',info)
 badge.style.background=color;badge.innerHTML=icon(type)
 add('span',nearTown([x,y])+' · '+metric(dist(S.p,[x,y]))+' em linha reta','',info)
 if(S.route)add('p','Navegar até aqui substitui a rota apenas neste aparelho. O GPS do jogo permanece igual.')
 add('button','Navegar até aqui','action').onclick=()=>{sheet.close();routeTo(name,[x,y])}
}
function search(){
 openSheet('Para onde?')
 let input=add('input','');input.placeholder='Buscar cidade, empresa ou serviço';input.type='search';input.setAttribute('aria-label','Buscar local')
 const categories=add('div','','categories')
 let filter=''
 for(const type of Object.keys(facilities)){
  const button=add('button','','',categories)
  button.innerHTML=icon(type);button.append(type);button.setAttribute('aria-pressed','false')
  button.onclick=()=>{
   filter=filter===type?'':type
   for(const b of categories.children)b.setAttribute('aria-pressed',String(b===button&&!!filter))
   input.value='';show()
  }
 }
 let list=add('div','')
 const clean=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
 let places=[...g.places.map(([id,...p])=>[pretty(id),p,'pin',id]),...g.companies.map(([city,n,x,y])=>[business(n)+' · '+pretty(city),[x,y],'Empresa',city+' '+n]),...g.poi.map(([n,...p])=>[facilities[n][0],p,n,facilities[n][2]+' '+n])]
 places.sort((a,b)=>dist(a[1],S.p)-dist(b[1],S.p))
 function show(){
  let term=clean(input.value.trim());list.replaceChildren()
  let matches=filter?places.filter(([,p,k])=>k===filter):term?places.filter(([n,,,id])=>clean(n+' '+id).includes(term)).sort((a,b)=>Number(b[2]==='pin')-Number(a[2]==='pin')):[...places.filter(a=>a[2]==='pin').slice(0,5),...places.filter(a=>a[2]!=='Empresa'&&a[2]!=='pin').slice(0,5)]
  if(!matches.length)add('p','Nenhum local encontrado.','',list)
  for(let [name,p,k] of matches.slice(0,35)){
   const service=k!=='Empresa'&&facilities[k]
   const button=row(k,service?name+' · '+nearTown(p):name,()=>service?showFacility([k,...p]):routeTo(name,p),metric(dist(S.p,p)),list)
   if(facilities[k])button.querySelector('svg').style.color='color-mix(in srgb,'+facilities[k][1]+' 60%,var(--ink))'
  }
 }
 input.oninput=()=>{filter='';for(const b of categories.children)b.setAttribute('aria-pressed','false');show()};show();input.focus()
}
function frame(data){
 if(!data){disconnect=S.mode==='live';window.speechSynthesis?.cancel();render();return}
 const first=S.mode!=='live'||disconnect
 const previous=S.nodes,oldKm=S.km,oldStops=S.stops
 const updated=Object.hasOwn(data,'nodes')&&(first||S.revision!==data.revision)
 Object.assign(S,data,{mode:'live'});disconnect=false
 if(first){
  if(!('gear' in data))S.gear=null
  if(!('fuel' in data))S.fuel=null
  demoMoving=false;stop();manual=false
  if(sheet.open&&sheet.classList.contains('settings'))driveLabel()
  else if(!location.search.includes('pair'))sheet.close()
  toast('Telemetria conectada')
 }
 const id=[S.city,S.company,S.cargo,S.loaded,S.source,S.pickup].join('|')
 const jobChange=id!==lastJob
 const newTarget=S.nodes?.length&&S.nodes.at(-1)!==previous?.at(-1)
 const started=S.km>0&&!(oldKm>0)
 const trimmed=updated&&!newTarget&&!S.stops?.length&&!oldStops?.length&&previous?.length>S.nodes?.length&&
  S.nodes.every((v,i)=>v===previous[previous.length-S.nodes.length+i])&&routeSource==='game'&&S.route
 if(first||jobChange&&!!S.city||updated&&S.nodes?.length&&!trimmed||started&&!S.city||
    !manual&&(jobChange||updated&&!trimmed||retryAt&&Date.now()>=retryAt))syncRoute()
 lastJob=id
 track();render()
}
function step(){
 if(!demoMoving||!S.route||S.mode!=='demo')return
 let r=S.route
 S.at=Math.min(r.len,S.at+S.speed/36);S.clock+=.1*19/60
 if(r.crossing&&S.at>=r.crossing.at&&S.at<r.crossing.until){S.at=r.crossing.until;S.clock+=r.crossing.minutes}
 while(S.index<r.path.length-2&&r.lengths[S.index+1]<=S.at)S.index++
 let j=S.index,a=r.path[j],b=r.path[j+1],f=(S.at-r.lengths[j])/(dist(a,b)||1)
 S.p=S.projection=a.map((v,k)=>v+(b[k]-v)*f)
 if(dist(a,b)>.01)S.h=angle(a,b)
 if(S.at>=r.len){demoMoving=false;arrival=true;S.speed=0;speak('Você chegou ao destino')}
 render()
}
async function start(){
 document.body.classList.toggle('light',S.light)
 for(let id of ['plus','minus','follow','overview','search','menu','close'])$(id).innerHTML=icon(id)
 $('pump').innerHTML=icon('Posto');$('flag').innerHTML=icon('flag')
 $('fuelBox').onclick=details
 $('audio').innerHTML=icon('mute')
 const data=await fetch('map').then(r=>r.json());companyNames=data.companyNames||{};g=graph(data)
 map=createMap($('map'),g,data.decor||[],S,p=>{
  openSheet('Ponto no mapa')
  let road=g.snap(p)
  if(!road)return add('p','Nenhuma estrada disponível por perto.')
  add('p','Navegar até a estrada mais próxima do ponto marcado?')
  add('button','Iniciar rota','action').onclick=()=>{sheet.close();routeTo('Ponto marcado',road.q)}
 },showFacility)
 $('loading').hidden=true;document.querySelector('main').hidden=false
 sheet.addEventListener('close',()=>{document.onfullscreenchange=null;render()})
 $('close').onclick=()=>sheet.close()
 $('menu').onclick=menu;$('trip').onclick=details;$('search').onclick=search
 $('plus').onclick=()=>map.change(1.5);$('minus').onclick=()=>map.change(1/1.5)
 $('follow').onclick=map.follow;$('overview').onclick=()=>S.route?map.fit():search()
 $('view').onclick=()=>setView(!map.following()||S.north?S.pitch||35:views[(views.indexOf(S.pitch)+1)%views.length])
 $('compass').onclick=()=>{S.north=!S.north;localStorage.fixedNorth=S.north?'on':'off';map.follow();toast(S.north?'Norte para cima':'Seguindo o caminhão')}
 $('audio').onclick=()=>{
  if(!window.speechSynthesis)return toast('Voz indisponível neste navegador')
  S.voice=!S.voice;$('audio').setAttribute('aria-pressed',String(S.voice));$('audio').innerHTML=icon(S.voice?'audio':'mute');lastCall=''
  if(S.voice)speak('Orientação por voz ativada');else speechSynthesis.cancel()
  toast(S.voice?'Voz ativada':'Voz desativada')
 }
 keeper=screenKeeper(toast)
 routeTo('Duisburg',[-13802,-6487])
 const stream=new EventSource('events')
 stream.onmessage=e=>{server=true;frame(JSON.parse(e.data))}
 stream.onerror=()=>{server=false;frame(null)}
 setInterval(step,100)
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)render()})
 if(location.search.includes('pair'))pair()
}
start().catch(e=>{console.error(e);$('loading').textContent='Não foi possível carregar o mapa. Abra o TruckRoute.exe e leia o QR Code atual.'})
