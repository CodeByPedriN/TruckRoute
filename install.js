const fs=require('fs'),path=require('path'),cp=require('child_process'),os=require('os'),crypto=require('crypto')
const game=require('./game')
async function install(){
 if(!game)throw Error('Defina ETS2_DIR com a pasta do jogo.')
 const plugins=path.join(game,'bin','win_x64','plugins'),out=path.join(plugins,'scs-telemetry.dll')
 if(fs.existsSync(out)){console.log('Plugin já instalado. Nenhum arquivo alterado.');return}
 console.log('Baixando RenCloud scs-sdk-plugin 1.12.1 pelo GitHub...')
 const res=await fetch('https://api.github.com/repos/RenCloud/scs-sdk-plugin/releases',{signal:AbortSignal.timeout(20000)})
 if(!res.ok)throw Error('GitHub HTTP '+res.status)
 const rel=(await res.json()).find(r=>r.tag_name.replace(/^v\.?/i,'')==='1.12.1')
 const asset=rel?.assets.find(a=>/\.zip$/i.test(a.name)&&!/client|source/i.test(a.name))
 if(!asset?.browser_download_url.startsWith('https://github.com/RenCloud/scs-sdk-plugin/releases/download/'))throw Error('Pacote não localizado')
 const response=await fetch(asset.browser_download_url,{signal:AbortSignal.timeout(40000)})
 if(!response.ok)throw Error('Falha no download')
 const zip=Buffer.from(await response.arrayBuffer())
 const checksum='sha256:'+crypto.createHash('sha256').update(zip).digest('hex')
 if(zip.length!==asset.size||asset.digest&&checksum!==asset.digest)throw Error('Falha de integridade')
 const temp=fs.mkdtempSync(path.join(os.tmpdir(),'TruckRoute-'))
 fs.writeFileSync(path.join(temp,'release.zip'),zip)
 cp.execFileSync('powershell.exe',['-NoProfile','-Command','Expand-Archive -LiteralPath release.zip -DestinationPath dados'],{cwd:temp,windowsHide:true})
 for(const file of fs.readdirSync(temp,{recursive:true})){
  if(!/^scs[-_]telemetry\.dll$/i.test(path.basename(file)))continue
  const dll=fs.readFileSync(path.join(temp,file))
  if(dll.readUInt16LE(dll.readUInt32LE(60)+4)!==0x8664)continue
  fs.mkdirSync(plugins,{recursive:true})
  fs.writeFileSync(out,dll,{flag:'wx'})
  console.log('Instalado em',out,'\nAbra o ETS2 e aceite o aviso do SDK.')
  return
 }
 throw Error('DLL de 64 bits não localizada')
}
module.exports=install
if(require.main===module)install().catch(e=>{console.error(e.message,e.cause?.message||'','\nInstalação manual em https://github.com/RenCloud/scs-sdk-plugin/releases\nCopie scs-telemetry.dll de win_x64 para',game,'\\bin\\win_x64\\plugins');process.exitCode=1})
