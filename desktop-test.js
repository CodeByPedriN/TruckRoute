'use strict'
const assert=require('node:assert/strict')
const cp=require('node:child_process'),http=require('node:http'),os=require('node:os')
const {once}=require('node:events'),{PassThrough}=require('node:stream')
const {setTimeout:delay}=require('node:timers/promises')
const lines=require('node:readline')
const host='192.168.7.20'
const interfaces={VPN:[{address:'10.1.1.4',family:'IPv4'}],Ethernet:[{address:host,family:'IPv4'}]}

// The test child stays on loopback and replaces only the source of telemetry.
// No reads from or writes to the real plugins or the simulator's memory.
function testServer(){
 const listen=http.Server.prototype.listen
 http.Server.prototype.listen=function(port,addr,ready){return listen.call(this,port,'127.0.0.1',ready)}
 os.networkInterfaces=()=>interfaces
 const stdout=new PassThrough()
 cp.spawn=(name,args,options)=>{
  assert.equal(name,'powershell.exe')
  assert.ok(options.windowsHide)
  return Object.assign(new (require('node:events').EventEmitter)(),{stdout})
 }
 delete process.env.TR_TEST
 require('./server')
 process.on('message',line=>stdout.write(line+'\n'))
}

async function run(){
 assert.deepEqual(require('./desktop').addresses(interfaces),[host,'10.1.1.4'])
 const probe=http.createServer().listen(0,'127.0.0.1')
 await once(probe,'listening')
 const port=probe.address().port
 await new Promise(resolve=>probe.close(resolve))
 const proc=cp.fork(__filename,['--desktop'],{silent:true,windowsHide:true,env:{...process.env,PORT:String(port)}})
 const exited=once(proc,'exit')
 const messages=[],frames=[]
 lines.createInterface({input:proc.stdout}).on('line',line=>{
  if(line.startsWith('@TR '))messages.push(JSON.parse(line.slice(4)))
 })
 proc.stderr.pipe(process.stderr)
 async function until(check){
  for(let i=0;i<300;i++){
   if(check())return
   assert.equal(proc.exitCode,null,'Servidor encerrado durante o teste')
   await delay(50)
  }
  throw Error('Tempo excedido em '+check)
 }
 const request=path=>new Promise((resolve,reject)=>{
  http.get({hostname:'127.0.0.1',port,path,headers:{Host:host+':'+port}},resolve).on('error',reject)
 })
 try{
  await until(()=>messages.some(e=>e.kind==='ready'))
  const link=messages.find(e=>e.kind==='network').links[0]
  assert.ok(link.rows.length>20&&link.rows.every(r=>r.length===link.rows.length))
  const url=new URL(link.url)
  assert.equal(url.hostname,host)
  const forbidden=await request('/events')
  assert.equal(forbidden.statusCode,403);forbidden.resume()
  const stream=await request(url.pathname+'events')
  assert.equal(stream.statusCode,200)
  lines.createInterface({input:stream}).on('line',line=>{
   if(line.startsWith('data: '))frames.push(JSON.parse(line.slice(6)))
  })
  await until(()=>frames.length&&messages.some(m=>m.kind==='clients'&&m.count===1))
  assert.equal(frames[0],null)
  const {uids}=require('./local.json')
  const frame=Buffer.alloc(4401)
  frame[0]=1;frame.writeDoubleLE(123,2200);frame.writeFloatLE(7000,1060)
  function send(ids){
   const raw=Buffer.alloc(96000)
   for(const [i,id] of ids.entries()){
    raw.writeBigUInt64LE(BigInt('0x'+uids[id]),16*i)
    raw.writeFloatLE(500-100*i,16*i+8)
   }
   proc.send('R:'+(ids.length?raw.toString('base64'):''))
   proc.send(frame.toString('base64'))
  }
  send([1,2,3])
  await until(()=>frames.at(-1)?.routeState==='ready')
  assert.deepEqual(frames.at(-1).nodes,[1,2,3])
  await until(()=>frames.at(-1)===null)
  send([])
  await until(()=>frames.at(-1)?.routeState==='absent')
  assert.equal(frames.at(-1).nodes,null)
  send([7,8,9])
  await until(()=>frames.at(-1)?.routeState==='ready')
  assert.deepEqual(frames.at(-1).nodes,[7,8,9])
  assert.equal(messages.filter(m=>m.kind==='network').length,1)
  assert.equal(messages.filter(m=>m.kind==='clients').length,1)
  stream.destroy()
  await until(()=>messages.some(m=>m.kind==='clients'&&m.count===0))
  proc.stdin.end('quit\n')
  await until(()=>proc.exitCode!==null)
  assert.equal((await exited)[0],0)
  console.log('Painel, QR, controle de acesso, duas sessões simuladas na mesma conexão, rota básica e encerramento OK')
 }finally{if(proc.exitCode===null)proc.kill()}
}

if(process.send&&process.argv.includes('--desktop'))testServer()
else run().catch(e=>{console.error(e);process.exitCode=1})
