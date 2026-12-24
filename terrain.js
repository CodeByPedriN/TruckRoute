'use strict'
// Square raster tiles. Keep a small, bounded set across pans and zoom levels.
function terrain(g,decor){
 const size=320,pad=12,cache=new Map(),scenery=new Map()
 let west=Infinity,east=-Infinity,north=Infinity,south=-Infinity
 for(const [x,y] of g.pts){
  west=Math.min(west,x);east=Math.max(east,x)
  north=Math.min(north,y);south=Math.max(south,y)
 }
 for(const item of decor){
  const k=Math.floor(item[0]/500)*10000+Math.floor(item[1]/500)
  if(!scenery.has(k))scenery.set(k,[])
  scenery.get(k).push(item)
 }
 function make(x,y,scale,light){
  const span=size/scale,border=pad/scale,far=scale<=.0625
  const roads=g.near([x+span/2,y+span/2],span/2+border)
  if(!roads.length)return null
  const tile=document.createElement('canvas')
  tile.width=tile.height=size+2*pad
  const c=tile.getContext('2d',{alpha:false})
  c.fillStyle=light?'#e7eee7':'#252c38';c.fillRect(0,0,tile.width,tile.height)
  c.setTransform(scale,0,0,scale,pad-x*scale,pad-y*scale)
  if(!far)for(const [,a,b] of g.places){
   if(a<x-1800||a>x+span+1800||b<y-1800||b>y+span+1800)continue
   const bg=c.createRadialGradient(a,b,0,a,b,1650)
   bg.addColorStop(0,light?'#e1e2e9':'#2b3442');bg.addColorStop(1,light?'#e1e2e900':'#2b344200')
   c.fillStyle=bg;c.fillRect(a-1650,b-1650,3300,3300)
  }
  if(scale>=.25){
   for(let i=Math.floor((x-220)/500);i<=Math.floor((x+span+220)/500);i++)
    for(let j=Math.floor((y-220)/500);j<=Math.floor((y+span+220)/500);j++)
     for(const [a,b,w,h,kind] of scenery.get(i*10000+j)||[]){
      if(kind>=3)continue
      if(kind===2){
       c.fillStyle=light?'#b3d9b478':'#2140398c'
       c.beginPath();c.ellipse(a,b,w*.6,h*.6,0,0,Math.PI*2);c.fill()
      }else{c.fillStyle=light?'#c8cdd6':'#394556';c.fillRect(a-w/2,b-h/2,w,h)}
     }
  }
  const paths=Array.from({length:6},()=>new Path2D())
  for(const edge of roads){
   const [a,b,,kind]=edge
   if(far&&(kind===0||kind===3&&scale<.0625))continue
   const u=g.pts[a],v=g.pts[b],path=paths[(kind===3?1:kind)+(!far&&g.bridges.has(edge)?3:0)]
   if(Math.max(u[0],v[0])<x-border||Math.min(u[0],v[0])>x+span+border||
      Math.max(u[1],v[1])<y-border||Math.min(u[1],v[1])>y+span+border)continue
   path.moveTo(u[0],u[1])
   if(far)path.lineTo(v[0],v[1])
   else{
    const [s,t]=g.curve(a,b)
    path.bezierCurveTo(s[0],s[1],t[0],t[1],v[0],v[1])
   }
  }
  const thick=Math.min(1.8,Math.sqrt(scale*1.85))
  c.lineCap='round';c.lineJoin='round'
  function stroke(i,color,width){c.lineWidth=width/scale;c.strokeStyle=color;c.stroke(paths[i])}
  if(!far)for(let i=0;i<3;i++)stroke(i,light?'#bdc7d2':'#141f2c',[6,11,13][i]*thick)
  const colors=light?['#f6f9fc','#fff','#ffdf9e']:['#39485a','#476178','#557590']
  for(let i=far?1:0;i<3;i++)stroke(i,colors[i],(far?[0,8,11]:[4,8,10])[i]*thick)
  if(!far){
   c.lineCap='butt'
   for(let i=0;i<3;i++)stroke(i+3,light?'#8499a9':'#111f30',[8,13,15][i]*thick)
   for(let i=0;i<3;i++)stroke(i+3,colors[i],[4,8,10][i]*thick)
  }
  return tile
 }
 // At street level keep geometry, not enlarged bitmaps. A padded local
 // scene can be reused while the camera moves, turns or changes magnification.
 // A connector in the route graph has no lane count of its own. Match the
 // narrower adjoining street for drawing only. Never infer lane directions.
 const streetWidth=(k,n)=>k===0?4.2:Math.max(6,(n||2)*3.6+(k===2?3.8:1.8))
 const ends=new Float32Array(g.pts.length),highway=new Uint8Array(g.pts.length)
 for(const [a,b,,kind,n,median=0] of g.roads){
  if(kind===3)continue
  ends[a]=ends[b]=streetWidth(kind,n)+median
  highway[a]=highway[b]=Number(kind===2)
 }
 let scene
 function buildScene(focus,radius,detail){
  const groups=new Map(),yards=new Path2D(),buildings=new Path2D(),trees=new Path2D(),canopy=new Path2D()
  const circles=new Path2D(),arrows=new Path2D(),forecourts=new Path2D(),islands=new Path2D(),pumps=new Path2D()
  const [x,y]=focus
  for(let i=Math.floor((x-radius-280)/500);i<=Math.floor((x+radius+280)/500);i++)
   for(let j=Math.floor((y-radius-280)/500);j<=Math.floor((y+radius+280)/500);j++){
    for(const [a,b,w,h,kind,data] of scenery.get(i*10000+j)||[]){
     if(Math.abs(a-x)>radius+280||Math.abs(b-y)>radius+280)continue
     if(kind===6){
      circles.moveTo(data[0],data[1])
      for(let k=2;k<data.length;k+=2)circles.lineTo(data[k],data[k+1])
      circles.closePath()
      // Space chevrons by distance on the actual ring, independent of zoom.
      if(detail){
       let spacing=0
       for(let k=0;k<data.length;k+=2){
        const x=data[k],y=data[k+1],u=data[(k+2)%data.length],v=data[(k+3)%data.length]
        const length=Math.hypot(x-u,y-v)
        spacing+=length
        if(spacing<20||length<2.5)continue
        spacing=0
        const side=Math.sign((x-a)*(v-b)-(y-b)*(u-a))*w
        const dx=(u-x)*side/length,dy=(v-y)*side/length
        const mx=(x+u)/2,my=(y+v)/2
        arrows.moveTo(mx-dx-dy,my-dy+dx);arrows.lineTo(mx+dx,my+dy);arrows.lineTo(mx-dx+dy,my-dy-dx)
       }
      }
     }else if(kind===4){
      let area=0
      for(let k=2;k<data.length;k+=2)area+=data[k-2]*data[k+1]-data[k-1]*data[k]
      area+=data.at(-2)*data[1]-data.at(-1)*data[0]
      forecourts.moveTo(data[0],data[1])
      for(let k=2;k<data.length;k+=2){
       const j=area<0?data.length-k:k
       forecourts.lineTo(data[j],data[j+1])
      }
      forecourts.closePath()
     }else if(kind===5){
      const dx=-Math.sin(data),dy=Math.cos(data)
      islands.moveTo(a-5*dx,b-5*dy);islands.lineTo(a+5*dx,b+5*dy)
      pumps.moveTo(a-2*dx,b-2*dy);pumps.lineTo(a+2*dx,b+2*dy)
     }else if(kind===3){
      if(yards.roundRect)yards.roundRect(a-w/2,b-h/2,w,h,4)
      else yards.rect(a-w/2,b-h/2,w,h)
     }else if(kind===2){
      trees.moveTo(a+w*.54,b);trees.ellipse(a,b,w*.54,h*.54,0,0,2*Math.PI)
      canopy.moveTo(a+w*.39,b);canopy.ellipse(a,b,w*.39,h*.41,0,0,2*Math.PI)
     }else{
      const dx=w*.47,dy=h*.47,s=Math.min(2,dx*.25,dy*.25)
      buildings.moveTo(a-dx+s,b-dy);buildings.lineTo(a+dx-s,b-dy)
      buildings.quadraticCurveTo(a+dx,b-dy,a+dx,b-dy+s)
      buildings.lineTo(a+dx,b+dy-s);buildings.quadraticCurveTo(a+dx,b+dy,a+dx-s,b+dy)
      buildings.lineTo(a-dx+s,b+dy);buildings.quadraticCurveTo(a-dx,b+dy,a-dx,b+dy-s)
      buildings.lineTo(a-dx,b-dy+s);buildings.quadraticCurveTo(a-dx,b-dy,a-dx+s,b-dy)
      buildings.closePath()
     }
    }
   }
  for(const edge of g.near(focus,radius)){
   const [a,b,dir,k,lanes,median=0]=edge
   const elevated=g.bridges.has(edge)
   const p=g.pts[a],q=g.pts[b],[u,v]=g.curve(a,b)
   if(Math.min(p[0],q[0],u[0],v[0])>x+radius||Math.max(p[0],q[0],u[0],v[0])<x-radius||
      Math.min(p[1],q[1],u[1],v[1])>y+radius||Math.max(p[1],q[1],u[1],v[1])<y-radius)continue
   const width=k===3?(lanes===1?5.6:Math.min(ends[a]||ends[b]||8,ends[b]||ends[a]||8)):streetWidth(k,lanes)+median
   const color=k===3&&highway[a]&&highway[b]?2:k
   const id=[k,color,width,median,elevated].join("/")
   if(!groups.has(id))groups.set(id,{k,color,width,median,elevated,path:new Path2D(),marks:new Path2D()})
   const {path,marks}=groups.get(id)
   path.moveTo(...p);path.bezierCurveTo(...u,...v,...q)
   // Offsets follow the local normal of the same Bézier used for navigation.
   // Leave junctions and unknown lane layouts unmarked.
   if(!detail||!lanes||lanes<2||k===3||k===0)continue
   const n=Math.max(4,Math.min(90,Math.ceil(dist(p,q)/6)))
   for(let lane=1;lane<lanes;lane++){
    const side=lane-lanes/2
    if(median&&!side)continue
    const offset=side*3.6+Math.sign(side)*median/2
    if(!offset){marks.moveTo(...p);marks.bezierCurveTo(...u,...v,...q);continue}
    for(let i=0;i<=n;i++){
     const t=i/n,s=1-t
     const dx=s*s*(u[0]-p[0])+2*s*t*(v[0]-u[0])+t*t*(q[0]-v[0])
     const dy=s*s*(u[1]-p[1])+2*s*t*(v[1]-u[1])+t*t*(q[1]-v[1])
     const f=offset/(Math.hypot(dx,dy)||1)
     const X=s**3*p[0]+3*s*s*t*u[0]+3*s*t*t*v[0]+t**3*q[0]-dy*f
     const Y=s**3*p[1]+3*s*s*t*u[1]+3*s*t*t*v[1]+t**3*q[1]+dx*f
     if(i)marks.lineTo(X,Y);else marks.moveTo(X,Y)
    }
   }
  }
  const ordered=[...groups.values()].sort((a,b)=>a.width-b.width)
  return {focus,radius,detail,yards,buildings,trees,canopy,circles,arrows,forecourts,islands,pumps,groups:ordered.filter(g=>!g.elevated),decks:ordered.filter(g=>g.elevated)}
 }
 function street(c,scale,focus,radius,light){
  if(!scene||scene.detail!==(scale>1.15)||dist(scene.focus,focus)+radius>scene.radius-24||scene.radius>radius*3+400)
   scene=buildScene(focus,radius*1.18+150,scale>1.15)
  const {yards,buildings,trees,canopy,circles,arrows,forecourts,islands,pumps,groups,decks}=scene
  const px=1/scale
  function stroke(path,color,width){
   c.strokeStyle=color;c.lineWidth=width;c.stroke(path)
  }
  c.save()
  c.lineJoin='round';c.lineCap='round'
  c.fillStyle=light?'#c8e2c5':'#253e40';c.fill(trees)
  c.fillStyle=light?'#bcdab9':'#294745';c.fill(canopy)
  c.fillStyle=light?'#dfe5ed':'#344054';c.fill(yards)
  stroke(yards,light?'#bdcbd8':'#4d5d74',Math.max(.45,px))
  c.save();c.translate(1.3,1.9);c.fillStyle=light?'#aab9b5':'#1f2632';c.fill(buildings);c.restore()
  c.fillStyle=light?'#d7dedd':'#303947';c.fill(buildings)
  stroke(buildings,light?'#bec9cb':'#384353',Math.max(.42,px))
  const border=light?'#a1afb8':'#162230'
  const colors=light?['#e0e6e6','#fff','#ffedbe','#fff']:['#394b60','#4b657e','#6083a1','#4b657e']
  // A small foreground lift keeps ramps readable without filling the island.
  const gain=Math.max(1,Math.min(1.85,Math.sqrt(1.06*px)))
  stroke(forecourts,light?'#98b8b2':'#56757d',Math.max(.8,1.2*px))
  c.fillStyle=light?'#d0e2e2':'#364f5a';c.fill(forecourts)
  c.fillStyle=light?'#b2d6b5':'#2b4945';c.fill(circles)
  function layer(parts,elevated){
   if(!parts.length)return
   c.save()
   if(elevated){
    c.lineCap='butt'
    c.save();c.translate(px,px*1.7)
    for(const {width,path} of parts)stroke(path,light?'#24394546':'#07111f8c',width*gain+5*px)
    c.restore()
   }
   for(const {width,path} of parts)stroke(path,border,width*gain+Math.max(1.1,(elevated?4:2)*px))
   if(elevated)for(const {width,path} of parts)stroke(path,light?'#8399a8':'#99acbc',width*gain+Math.max(.85,2*px))
   for(const {width,path,color} of parts)stroke(path,colors[color],width*gain)
   c.lineCap='butt'
   if(scale>1.15){
    c.globalAlpha=Math.min(1,(scale-1.15)/.8)
    for(const {k,path,width} of parts){
     if(k===3||k===0)continue
     stroke(path,light?'#c1cdd1':'#a5b6c4',width-1.3)
     stroke(path,colors[k],width-1.3-Math.max(.48,1.5*px))
    }
    c.setLineDash([3.4,5.6])
    for(const {marks} of parts)stroke(marks,light?'#9caeb7':'#d6e1e9',Math.max(.22,1.1*px))
    c.setLineDash([]);c.globalAlpha=1
   }
   for(const {median,path} of parts)if(median&&median*scale>.8){
    stroke(path,light?'#acbdaf':'#2b4250',median)
   }
   c.restore()
  }
  layer(groups,false)
  if(scale>1.15)stroke(arrows,light?'#859cb1':'#c5dae5',Math.max(.52,1.25*px))
  c.lineCap='round'
  stroke(islands,light?'#88b5a8':'#14373a',5.8)
  stroke(islands,light?'#eafff2':'#39746a',4.7)
  c.lineCap='butt'
  stroke(pumps,light?'#07825d':'#75e7ae',2.6)
  stroke(pumps,light?'#eafff2':'#173e39',.7)
  layer(decks,true)
  c.restore()
 }
 return function drawTerrain(c,scale,world,W,H,light){
  // Center the visible area on the tilted plane, not on the vehicle near its edge.
  const extent=Math.hypot(W,H)/(2*scale)
  if(scale>=.21&&extent<5100){
   street(c,scale,world(W/2,H/2),extent,light)
   return
  }
  // Keep a rotated viewport inside the cache even on landscape tablets.
  const density=Math.min(1.25,1500/Math.hypot(W,H))
  const level=Math.max(1/128,Math.min(4,2**Math.round(Math.log2(scale*density))))
  const span=size/level,corners=[world(0,0),world(W,0),world(W,H),world(0,H)]
  const xs=corners.map(p=>p[0]),ys=corners.map(p=>p[1])
  const l=Math.floor(Math.max(west-pad/level,Math.min(...xs))/span)
  const r=Math.floor(Math.min(east+pad/level,Math.max(...xs))/span)
  const t=Math.floor(Math.max(north-pad/level,Math.min(...ys))/span)
  const b=Math.floor(Math.min(south+pad/level,Math.max(...ys))/span)
  const extra=Math.min(pad-1,.65*level/scale)
  for(let i=l;i<=r;i++)for(let j=t;j<=b;j++){
   const key=[i,j,level,light].join(':')
   let tile=cache.get(key)
   if(tile===undefined)tile=make(i*span,j*span,level,light)
   else cache.delete(key)
   cache.set(key,tile)
   if(cache.size>72)cache.delete(cache.keys().next().value)
   if(tile)c.drawImage(tile,pad-extra,pad-extra,size+extra*2,size+extra*2,
    i*span-extra/level,j*span-extra/level,span+2*extra/level,span+2*extra/level)
  }
 }
}
