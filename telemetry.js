module.exports=function decode(b){
 if(b.length!==4401||!b[0])return null
 const f=i=>b.readFloatLE(i),str=i=>b.toString('utf8',i,i+64).split('\0')[0]
 let data={p:[b.readDoubleLE(2200),b.readDoubleLE(2216)],h:-2*Math.PI*b.readDoubleLE(2224),paused:!!b[4],clock:b.readUInt32LE(64),speed:Math.abs(f(948))*3.6,limit:f(1068)*3.6,gear:b.readInt32LE(508),capacity:f(704),range:f(1008),fuel:f(1000),scale:f(700),km:f(1060)/1000,minutes:f(1064)/60,city:b[4300]?str(2684):'',company:b[4300]?str(2812):'',job:b[4300]?str(2748):'',cargo:str(2620)}
 if(!data.p.every(v=>Number.isFinite(v)&&Math.abs(v)<250000)||!Number.isFinite(data.h)||!data.p.some(Boolean))return null
 if(b[4300]){
  data.loaded=!!b[1564]
  data.source=str(2940)
  data.pickup=str(3068)
 }else Object.assign(data,{loaded:false,source:'',pickup:'',cargo:''})
 return data
}
