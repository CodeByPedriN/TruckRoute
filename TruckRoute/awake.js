'use strict'
// A LAN address over HTTP is normally outside the secure contexts allowed
// to request a screen wake lock. Use the small, silent sky layer there.
function screenKeeper(notify){
 const video=document.getElementById('sky')
 const native=window.isSecureContext&&typeof navigator.wakeLock?.request==='function'
 const preference=localStorage.getItem('keepScreen')
 let enabled=preference===null?navigator.maxTouchPoints>0||matchMedia('(pointer:coarse)').matches:preference==='on'
 let active=null,pending=false,away=false,retry=0,requestedAgain=false
 let status='Desligada',menuState=null,message=null
 const visible=()=>enabled&&!away&&!document.hidden
 function show(value){
  status=value
  if(menuState?.isConnected)menuState.textContent=status
  if(message?.isConnected){
   message.textContent=({
    'Desligada':'O aparelho usa o tempo de bloqueio normal.',
    'Ativa':'A tela permanece acesa enquanto o GPS está visível.',
    'Alternativa':'Este navegador usa uma camada de vídeo local sem som. O sistema ainda pode apagar a tela.',
    'Toque para ativar':'Toque no mapa para permitir a reprodução local.',
    'Indisponível':'O navegador ou a economia de bateria pode impedir a tela de ficar acesa. Desative e ative de novo para tentar.'
   })[status]||'Solicitando ao navegador que mantenha a tela acesa.'
  }
 }
 function stop(){
  clearTimeout(retry)
  if(active){
   const handle=active;active=null
   handle.release().catch(()=>{})
  }
  video.pause()
  video.hidden=true
  show(enabled?'Pausada':'Desligada')
 }
 function suspended(){
  if(!visible()||pending)return
  show('Indisponível')
  if(requestedAgain)return
  requestedAgain=true
  retry=setTimeout(start,1200)
 }
 async function start(){
  if(!visible()||active||pending||!video.paused)return
  pending=true
  clearTimeout(retry)
  show('Ativando…')
  try{
   if(native){
    const lock=await navigator.wakeLock.request('screen')
    if(!visible()){await lock.release();return}
    active=lock
    lock.addEventListener('release',()=>{
     if(active!==lock)return
     active=null;suspended()
    },{once:true})
    show('Ativa')
   }else{
    if(!video.hasAttribute('src'))video.src='sky.mp4'
    video.hidden=false
    video.muted=true
    await video.play()
    if(visible()&&!video.paused)show('Alternativa')
    else if(!visible())stop()
   }
  }catch(e){
   if(!visible())return
   video.hidden=true
   if(!native&&e.name==='NotAllowedError'){
    show('Toque para ativar')
    notify('Toque no mapa para manter a tela acesa')
   }else{
    show('Indisponível')
    notify('Não foi possível manter a tela acesa')
   }
  }finally{
   pending=false
   if(visible()&&status==='Pausada')start()
  }
 }
 function resume(){
  if(!visible())return
  requestedAgain=false
  start()
 }
 function toggle(){
  enabled=!enabled
  localStorage.setItem('keepScreen',enabled?'on':'off')
  if(enabled)resume();else stop()
 }
 function attach(state,description){
  menuState=state;message=description;show(status)
 }
 document.addEventListener('visibilitychange',()=>document.hidden?stop():resume())
 window.addEventListener('pagehide',()=>{away=true;stop()})
 window.addEventListener('pageshow',()=>{away=false;resume()})
 window.addEventListener('focus',resume)
 document.addEventListener('click',e=>{
  if(e.target.closest('#keepScreen'))return
  if(status==='Toque para ativar'||status==='Indisponível'&&!native&&!video.error)resume()
 },true)
 video.addEventListener('pause',()=>{if(!video.hidden&&video.paused)suspended()})
 video.addEventListener('playing',()=>{if(visible()&&!video.hidden)show('Alternativa')})
 resume()
 return {attach,toggle,get status(){return status},get enabled(){return enabled}}
}
