const fs=require('fs'), z=require('zlib')
function* entries(file,paths){
 const fd=fs.openSync(file,'r')
 function read(len,pos){let b=Buffer.alloc(len); fs.readSync(fd,b,0,len,pos); return b}
 try {
 const h=read(64,0)
 if(h.toString('ascii',0,4)!=='SCS#'||h.readUInt16LE(4)!==2)return
 const [e,m]=[16,24].map((s,i)=>z.inflateSync(read(h.readUInt32LE(s),Number(h.readBigUInt64LE(28+i*8)))))
 let list=[]
 for(let i=0;i<e.length;i+=16){
 const id=paths&&e.readBigUInt64LE(i)
 if(paths&&!paths.has(id))continue
 const p=e.readUInt32LE(i+8)*4
 if(m[p+3]!==128)continue
 const a=(m.readUInt32LE(p)&0xffffff)*4
 list.push([m.readUInt32LE(a+12)*16,m.readUInt32LE(a),id])
 }
 for(const [pos,size,id] of list.sort((a,b)=>a[0]-b[0])){
 let data=read(size&0xfffffff,pos)
 if(size>>>28===1)data=z.inflateSync(data)
 else if(size>>>28)continue
 yield paths?[paths.get(id),data]:data
 }
 } finally {fs.closeSync(fd)}
}
module.exports=entries
