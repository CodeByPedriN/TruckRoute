const fs=require('fs'),path=require('path'),http=require('http'),zlib=require('zlib'),crypto=require('crypto')
const {spawn}=require('child_process'),decode=require('./telemetry'),game=require('./game')
process.chdir(__dirname)
const port=Number(process.env.PORT||8462),token=crypto.randomBytes(12).toString('hex')
const desktop=process.argv.includes('--desktop')
const {panel,addresses}=require('./desktop')
const emit=data=>{if(desktop)process.stdout.write('@TR '+JSON.stringify(data)+'\n')}
const ui=panel({game,port,token},emit)
if(desktop){
 process.stdin.setEncoding('utf8')
 require('readline').createInterface({input:process.stdin}).on('line',line=>{
  if(line==='quit')process.exit(0)
  if(line==='setup')ui.setup()
 }).on('close',()=>process.exit(0))
}
const local='http://127.0.0.1:'+port+'/'
if(!game&&!fs.existsSync('local.json'))throw Error('Defina ETS2_DIR com a pasta do jogo.')
if(game){
 const version=['map.js','archive.js','prefab.js','nav.js'].map(f=>fs.statSync(f).mtimeMs).join(':')+'|'+fs.readdirSync(game).filter(f=>f.endsWith('.scs')).map(f=>f+fs.statSync(path.join(game,f)).mtimeMs).join()
 if(!fs.existsSync('local.json')||!fs.existsSync('local.version')||fs.readFileSync('local.version','utf8')!==version){
  console.log('Preparando o mapa local do ETS2. Aguarde...')
  const data=require('./map')(game)
  if(data.edges.length<10000)throw Error('Mapa não reconhecido. Verifique a versão do ETS2.')
  fs.writeFileSync('local.json',JSON.stringify(data));fs.writeFileSync('local.version',version)
 }
}
const {uids,...roadMap}=JSON.parse(fs.readFileSync('local.json'))
const routes=require('./routes')(uids||[])
const atlas=zlib.gzipSync(JSON.stringify(roadMap))
let current=null,last=0,bridge
const streams=new Set()
function push(data){
 const delta=data&&current&&data.revision===current.revision?{...data,nodes:undefined,stops:undefined}:data
 current=data
 ui.signal(data)
 const line='data: '+JSON.stringify(delta)+'\n\n'
 for(let res of streams)res.write(line)
}
function attach(){
 if(process.platform!=='win32'||process.env.TR_TEST)return
 const source=fs.readFileSync('bridge.ps1','utf8')
 bridge=spawn('powershell.exe',['-NoProfile','-NonInteractive','-Command',source],{windowsHide:true,stdio:['ignore','pipe','inherit']})
 require('readline').createInterface({input:bridge.stdout}).on('line',line=>{
  if(line.startsWith('R:')){routes.read(Buffer.from(line.slice(2),'base64'));return}
  let frame=decode(Buffer.from(line,'base64'))
  if(!frame)return
  if(!current)console.log('Recebendo telemetria do simulador.')
  last=Date.now()
  const next=routes.update(frame)
  if(next.routeState!==current?.routeState){
   console.log('GPS:',{absent:'sem leitor adicional',ready:'traçado recebido',partial:'traçado parcial',waiting:'aguardando nova rota',invalid:'dados incompatíveis com o mapa',empty:'leitor conectado, sem pontos',available:'leitor conectado'}[next.routeState])
  }
  push(next)
 })
 bridge.on('error',()=>emit({kind:'error',message:'Falha ao iniciar a telemetria. Verifique o PowerShell.'}))
 bridge.on('exit',()=>emit({kind:'error',message:'Leitor encerrado. Reinicie o TruckRoute.'}))
}
setInterval(()=>{if(current&&Date.now()-last>2500){routes.reset();push(null)}for(let r of streams)r.write(': heartbeat\n\n')},1500)
const files={'awake.js':'awake.js','':'index.html','style.css':'style.css','terrain.js':'terrain.js','nav.js':'nav.js','app.js':'app.js','mapview.js':'mapview.js'}
const server=http.createServer((req,res)=>{
 const self=['127.0.0.1','::1'].includes(req.socket.remoteAddress)&&['127.0.0.1:'+port,'localhost:'+port].includes(req.headers.host)
 res.setHeader('Cache-Control','no-store')
 res.setHeader('Referrer-Policy','no-referrer')
 res.setHeader('X-Content-Type-Options','nosniff')
 res.setHeader('Content-Security-Policy',"default-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'")
 let url=req.url.split('?')[0]
 if(url.startsWith('/'+token+'/'))url=url.slice(token.length+1)
 else if(!self){res.writeHead(403);return res.end('Use o QR Code do PC.')}
 let key=url.slice(1)
 if(key==='events'){
  res.writeHead(200,{'Content-Type':'text/event-stream'});res.write('retry: 1500\ndata: '+JSON.stringify(current)+'\n\n')
  streams.add(res)
  if(!self)ui.clients(1)
  res.on('close',()=>{if(streams.delete(res)&&!self)ui.clients(-1)})
  return
 }
 if(key==='sky.mp4'){
  // Byte ranges are used by mobile players, including Safari.
  const film=fs.readFileSync('sky.mp4'),size=film.length
  res.setHeader('Content-Type','video/mp4')
  res.setHeader('Accept-Ranges','bytes')
  const range=req.headers.range?.match(/^bytes=(\d+)-(\d*)$/)
  if(range){
   const first=Number(range[1]),last=range[2]?Math.min(size-1,Number(range[2])):size-1
   if(first>last){res.writeHead(416,{'Content-Range':'bytes */'+size});return res.end()}
   res.writeHead(206,{'Content-Range':'bytes '+first+'-'+last+'/'+size,'Content-Length':last-first+1})
   return res.end(film.subarray(first,last+1))
  }
  res.setHeader('Content-Length',size)
  return res.end(film)
 }
 if(key==='map'){
  res.writeHead(200,{'Content-Type':'application/json','Content-Encoding':'gzip'});return res.end(atlas)
 }
 if(key==='pair'){
  res.setHeader('Content-Type','application/json')
  if(self)ui.network()
  return res.end(JSON.stringify(self?ui.pair():[]))
 }
 if(Object.hasOwn(files,key)){
  res.setHeader('Content-Type',(key.endsWith('js')?'application/javascript':key.endsWith('.css')?'text/css':'text/html')+'; charset=utf-8')
  return res.end(fs.readFileSync(files[key]))
 }
 res.writeHead(404);res.end()
})
server.on('error',e=>{console.error(e.code==='EADDRINUSE'?'Porta ocupada. Feche a outra janela do TruckRoute e tente de novo.':e.message);process.exit(1)})
server.listen(port,process.env.TR_TEST?'127.0.0.1':'0.0.0.0',()=>{
 ui.ready()
 if(desktop)setInterval(ui.network,10000)
 else console.log('TruckRoute GPS',local,addresses().map(a=>'http://'+a+':'+port+'/'+token+'/').join(' '))
 attach()
 if(process.argv.includes('--open'))spawn('rundll32.exe',['url.dll,FileProtocolHandler',local+'?pair'],{windowsHide:true})
})
process.on('exit',()=>{if(bridge?.pid)bridge.kill()})
process.on('SIGINT',()=>process.exit())

