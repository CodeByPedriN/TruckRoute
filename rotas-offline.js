'use strict'
const fs=require('fs'),path=require('path'),cp=require('child_process'),crypto=require('crypto')
const game=require('./game')
const expected='db6a902beaaceaebedd8cd4962405c8afc40130866e8bf8d931332748e1cddc5'
const rev='d61efcba2f5f4501f6f7914d014ed5e516878311'
const url='https://raw.githubusercontent.com/ETS2LA/ETS2LA/'+rev+'/Assets/SDKs/1.62/Windows/ets2la_plugin.dll'
function verify(data){
 const sha=crypto.createHash('sha256').update(data).digest('hex')
 if(data.length!==416768||sha!==expected||data.readUInt16LE(data.readUInt32LE(60)+4)!==0x8664)throw Error('Arquivo diferente da versão de referência. Operação cancelada.')
}
function check(){
 if(!game)throw Error('Defina ETS2_DIR com a pasta do jogo.')
 const cmd="if(Get-Process -Name eurotrucks2 -ErrorAction SilentlyContinue){'running'}else{(Get-Item -LiteralPath $env:TR_EXE -ErrorAction Stop).VersionInfo.ProductVersion}"
 const version=cp.execFileSync('powershell.exe',['-NoProfile','-NonInteractive','-Command',cmd],{windowsHide:true,encoding:'utf8',env:{...process.env,TR_EXE:path.join(game,'bin','win_x64','eurotrucks2.exe')}}).trim()
 if(version==='running')throw Error('Feche o ETS2 e tente novamente.')
 return version
}
async function main(action){
 const version=check()
 const dir=path.join(game,'bin','win_x64','plugins')
 const dll=path.join(dir,'ets2la_plugin.dll'),disabled=dll+'.truckroute-off'
 if(action==='desativar'){
  if(!fs.existsSync(dll))return console.log('ets2la_plugin.dll não está na pasta de plugins.')
  verify(fs.readFileSync(dll))
  if(fs.existsSync(disabled))throw Error('Já existe uma cópia desativada. Nenhum arquivo alterado.')
  fs.renameSync(dll,disabled)
  return console.log('Componente de rotas desativado. A telemetria básica continua disponível.')
 }
 if(action!=='ativar')throw Error('Escolha ativar ou desativar.')
 if(!/^1\.62\./.test(version))throw Error('Esta integração é específica para ETS2 1.62. Versão atual '+version)
 if(fs.existsSync(dll)){
  verify(fs.readFileSync(dll))
  return console.log('Componente já instalado.')
 }
 if(fs.existsSync(disabled)){
  verify(fs.readFileSync(disabled))
  fs.renameSync(disabled,dll)
 }else{
  const local=path.join(__dirname,'ets2la_plugin.dll')
  let data
  if(fs.existsSync(local))data=fs.readFileSync(local)
  else{
   console.log('Baixando o componente para ETS2 1.62 de',url)
   const res=await fetch(url,{signal:AbortSignal.timeout(30000),redirect:'error'})
   if(!res.ok)throw Error('Falha ao baixar. HTTP '+res.status)
   data=Buffer.from(await res.arrayBuffer())
  }
  verify(data)
  if(check()!==version)throw Error('A versão do jogo mudou.')
  fs.mkdirSync(dir,{recursive:true})
  fs.writeFileSync(dll,data,{flag:'wx'})
 }
 console.log('Leitor de rotas instalado em',dll)
}
if(require.main===module)main(process.argv[2]).catch(e=>{console.error(e.message,e.cause?.message||'');process.exitCode=1})
module.exports={check,verify,url,main}
