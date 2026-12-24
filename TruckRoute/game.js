const fs=require('fs'),path=require('path'),os=require('os')
const paths=[process.env.ETS2_DIR, 'F:\\SteamLibrary\\steamapps\\common\\Euro Truck Simulator 2']
for(let dir of [path.join(os.homedir(),'Documents'),path.join(os.homedir(),'OneDrive','Documents')]){
 try{
 const log=fs.readFileSync(path.join(dir,'Euro Truck Simulator 2','game.log.txt'),'utf8')
 paths.push(log.match(/Command line:\s*"?(.+?)\\bin\\win_x64\\eurotrucks2.exe/i)?.[1])
 }catch{}
}
paths.push('C:\\Program Files (x86)\\Steam\\steamapps\\common\\Euro Truck Simulator 2')
for(let d of 'DEFGHIJK')paths.push(d+':\\SteamLibrary\\steamapps\\common\\Euro Truck Simulator 2')
module.exports=paths.find(p=>p&&fs.existsSync(path.join(p,'base_map.scs')))

