'use strict'
const fs=require('node:fs'),path=require('node:path'),os=require('node:os')
const QR=require('./QRCode')
function addresses(interfaces=os.networkInterfaces()){
 const candidates=Object.entries(interfaces).flatMap(([name,list])=>(list||[])
  .filter(i=>i.family==='IPv4'&&!i.internal&&/^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(i.address))
  .map(i=>({address:i.address,virtual:/virtual|wsl|vpn|hyper-v|vethernet|vmware|vbox|docker/i.test(name)})))
 return [...new Set(candidates.sort((a,b)=>Number(a.virtual)-Number(b.virtual)).map(i=>i.address))]
}
function pairs(urls){
 return urls.map(url=>{
  const q=new QR(-1,1);q.addData(url);q.make()
  return [url,q.modules]
 })
}
function connection(game){
 const has=name=>!!game&&fs.existsSync(path.join(game,'bin','win_x64','plugins',name))
 return {telemetry:has('scs-telemetry.dll'),routes:has('ets2la_plugin.dll')}
}
function panel({game,port,token},emit){
 let urls=[],state='',busy=false,remote=0
 function network(){
  const next=addresses().map(a=>'http://'+a+':'+port+'/'+token+'/')
  if(next.join()===urls.join()&&state)return
  urls=next
  emit({kind:'network',links:pairs(urls).map(([url,m])=>({url,rows:m.map(row=>row.map(x=>x?'1':'0').join(''))}))})
 }
 function signal(frame){
  const next=frame?(frame.paused?'paused':frame.routeState):'idle'
  if(state!==next){state=next;emit({kind:'signal',state})}
 }
 function clients(change){
  remote=Math.max(0,remote+change);emit({kind:'clients',count:remote})
 }
 function ready(){
  network()
  emit({kind:'ready',port,...connection(game)})
  signal(null)
 }
 async function setup(){
  if(busy)return
  busy=true
  try{
   const reader=require('./rotas-offline')
   const version=reader.check()
   if(!connection(game).telemetry)await require('./install')()
   if(!connection(game).routes){
    if(!/^1\.62\./.test(version))throw Error('Telemetria disponível. O leitor de rotas exige ETS2 1.62.')
    await reader.main('ativar')
   }
   emit({kind:'setup',message:'GPS configurado. Abra o jogo e aceite o aviso do SDK.',...connection(game)})
  }catch(e){
   emit({kind:'setup',message:e.message,...connection(game)})
  }finally{busy=false}
 }
 return {ready,network,signal,clients,setup,pair:()=>pairs(urls)}
}
module.exports={addresses,pairs,panel,connection}
