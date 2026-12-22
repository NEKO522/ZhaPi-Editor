'use strict';
(function(Z){
const {clamp,gridBox}=Z
const fontFace=(o,cv)=>o.font||cv.font||'NotoSC'
const round=(ctx,x,y,w,h,r=0)=>{ctx.beginPath();ctx.roundRect(x,y,w,h,Math.max(0,Math.min(r,Math.abs(w)/2,Math.abs(h)/2)))}
function path(ctx,o){
 const {x,y,w,h}=o
 if(o.shape==='ellipse'){ctx.beginPath();ctx.ellipse(x+w/2,y+h/2,w/2,h/2,0,0,Math.PI*2)}
 else if(o.shape==='polygon'){
  ctx.beginPath()
  ;(o.points||[[0,0],[1,0],[1,1],[0,1]]).forEach(([a,b],i)=>ctx[i?'lineTo':'moveTo'](x+a*w,y+b*h));ctx.closePath()
 }else round(ctx,x,y,w,h,o.shape==='rect'?0:o.radius||0)
}
function setFont(c,o,cv,sz,weight){
 c.font=(weight||o.weight||(o.bold?750:400))+' '+sz+'px "'+fontFace(o,cv)+'", "Microsoft YaHei", sans-serif'
 c.textBaseline='middle'
}
function label(c,v,o,cv,x,y,sz,max,ink,weight=600,align='center'){
 if(v==null||v==='')return
 c.textAlign=align
 setFont(c,o,cv,sz,weight)
 c.fillStyle=ink
 c.fillText(String(v),x,y,Math.max(1,max))
}
function layout(c,o,cv,defaultInk){
 const size=o.fontSize||22,lh=size*(o.leading||1.4),pad=o.padding||0
 const max=o.w-2*pad
 let ink=o.ink||defaultInk,bold=o.bold,weight=o.weight
 const rows=[]
 let line={runs:[],width:0}
 function newline(){rows.push(line);line={runs:[],width:0}}
 const spans=String(o.text??'').split(/(\*\*|\[#[0-9a-fA-F]{6}\]|\[\/\]|\n)/gu)
 for(const span of spans){
   if(span==='**'){bold=!bold;continue}
   if(span==='[/]'){ink=o.ink||defaultInk;continue}
   if(/^\[#[\da-f]{6}\]$/i.test(span)){ink=span.slice(1,-1);continue}
   if(span==='\n'){newline();continue}
   const w=bold===o.bold&&weight?weight:(bold?760:400)
   setFont(c,o,cv,size,w)
   for(const char of span.replace(/\r/g,'')){
     const wide=c.measureText(char).width
     if(line.width+wide>max+.05&&line.width>0){
       const punctuation=/^[，。！？、；：”’）》】…,.!?]$/u.test(char)
       if(!punctuation||line.width+wide>max*1.13)newline()
     }
     if(!line.width&&char===' ')continue
     let r=line.runs.at(-1)
     if(!r||r.ink!==ink||r.weight!==w){r={text:'',x:line.width,weight:w,ink};line.runs.push(r)}
     r.text+=char
     line.width+=wide
   }
 }
 newline()
 return {rows,size,lh,pad,max,overflow:rows.length*lh>o.h-pad*2+.8||rows.some(l=>l.width>max*1.13)}
}
function drawText(c,o,cv,ink,warn){
 if(!o.text)return
 c.save()
 const {rows,size,lh,pad,max,overflow}=layout(c,o,cv,ink)
 if(overflow)warn(o,'文字超出文本框')
 path(c,o);c.clip()
 c.textAlign='left'
 const top=o.valign==='middle'?o.y+(o.h-lh*rows.length)/2:o.y+pad
 rows.forEach((l,i)=>{
  const x=o.x+pad+(o.align==='center'?Math.max(0,max-l.width)/2:o.align==='right'?Math.max(0,max-l.width):0)
  if(o.shape==='ellipse'||o.shape==='polygon'){
    const y=top+i*lh+lh*.5
    const m=c.getTransform(),inside=px=>{const t=new DOMPoint(px,y).matrixTransform(m);return c.isPointInPath(t.x,t.y)}
    if(l.width&&(!inside(x)||!inside(x+l.width)))warn(o,'文字靠近或超出轮廓')
  }
  c.save();c.translate(x,top+i*lh+lh*.48);c.scale(Math.min(1,max/(l.width||1)),1)
  for(const r of l.runs){setFont(c,o,cv,size,r.weight);c.fillStyle=r.ink;c.fillText(r.text,r.x,0)}
  c.restore()
 })
 c.restore()
}
function trans(c,o,b=o){
 const x=b.x+b.w/2,y=b.y+b.h/2
 if(o.rotation||o.scale){c.translate(x,y);c.rotate((o.rotation||0)*Math.PI/180);c.scale(o.scale??1,o.scale??1);c.translate(-x,-y)}
 c.globalAlpha*=clamp(o.opacity??1,0,1)
 if(o.mask!=null&&o.mask<1){c.beginPath();c.rect(b.x,b.y,b.w*clamp(o.mask,0,1),b.h);c.clip()}
 if(o.shadow){c.shadowColor='rgba(8,20,36,.32)';c.shadowBlur=o.shadow;c.shadowOffsetY=o.shadow*.36}
}
function fill(c,o,col,stroke,border=0,alpha=1){
 path(c,o)
 const old=c.globalAlpha
 c.globalAlpha*=alpha
 if(col){c.fillStyle=col;c.fill()}
 c.globalAlpha=old
 if(border>0){c.strokeStyle=stroke;c.lineWidth=border;c.stroke()}
}
// Available horizontal scanline for a label inside a shaped container.
function band(g,py){
  const {x,y,w,h}=g,t=clamp((py-y)/h,0,1)
  if(g.shape==='ellipse'){
    const r=Math.sqrt(Math.max(0,1-(2*t-1)**2))
    return [x+w*(1-r)/2,x+w*(1+r)/2]
  }
  if(g.shape==='polygon'&&Array.isArray(g.points)){
    const hits=[]
    for(let i=0;i<g.points.length;i++){
      const [x0,y0]=g.points[i],[x1,y1]=g.points[(i+1)%g.points.length]
      if(y0===y1||t<Math.min(y0,y1)||t>Math.max(y0,y1))continue
      hits.push(x+w*(x0+(t-y0)*(x1-x0)/(y1-y0)))
    }
    if(hits.length)return [Math.min(...hits),Math.max(...hits)]
  }
  const r=clamp(g.radius||0,0,Math.min(w,h)/2)
  const d=Math.max(0,r-Math.min(t,1-t)*h),offset=r-Math.sqrt(r*r-d*d)
  return [x+offset,x+w-offset]
}
function light(col){
 if(!/^#[a-f0-9]{6}/i.test(col))return true
 return .24*parseInt(col.slice(1,3),16)+.66*parseInt(col.slice(3,5),16)+.1*parseInt(col.slice(5,7),16)>140
}
function sprite(asset,t){
 if(!asset?.motion||t<0)return asset?.src
 const m=asset.motion
 let index=0
 for(const [at,k] of m.keys){if(at>t)break;index=k}
 return m.files[index]
}
class Renderer {
 constructor(lib=[],source=key=>'zp://asset/'+key){
   this.source=source;this.cache=new Map();this.setLibrary(lib)
 }
 setLibrary(lib){this.lib=new Map(lib.map(a=>[a.id,a]))}
 async load(keys){
   await Promise.all([...new Set(keys)].filter(Boolean).map(path=>{
    if(this.cache.has(path))return this.cache.get(path).promise
    const im=new Image();if(this.source(path).startsWith('zp:'))im.crossOrigin='anonymous'
    const promise=new Promise(resolve=>{im.onload=()=>resolve(true);im.onerror=()=>resolve(false);im.src=this.source(path)})
    this.cache.set(path,{im,promise});return promise
   }))
 }
 get(key){const im=this.cache.get(key)?.im;return im?.naturalWidth?im:null}
 async prepare(p){
   await document.fonts.load('400 24px NotoSC')
   await document.fonts.load('750 26px NotoSC')
   const files=[]
   for(const id of Z.assets(p)){
     const a=this.lib.get(id)
     if(a?.kind==='image'){files.push(a.src,a.raw,a.thumb);if(a.motion)files.push(...a.motion.files)}
   }
   return this.load(files)
 }
 frameKey(s){
   let keys=''
   const background=this.lib.get(s.page.backgroundId)
   if(background?.motion)keys+='|bg'+sprite(background,s.t-(s.page.iconAt||0))
   for(const o of s.page.objects){
     if(o.hidden)continue
     for(const c of o.cells||[o]){
       const a=this.lib.get(c.iconId||c.imageId)
       if(a?.motion&&c.iconMode!=='still')keys+='|'+sprite(a,s.t-(c.iconAt||0))
     }
   }
   return JSON.stringify(s.page)+keys
 }
 paint(canvas,s,w,h){
   const cv=s.canvas,P=cv.palette,pg=s.page
   if(w&&canvas.width!==w)canvas.width=w
   if(h&&canvas.height!==h)canvas.height=h
   const c=canvas.getContext('2d',{alpha:false,willReadFrequently:true})
   c.setTransform(canvas.width/cv.width,0,0,canvas.height/cv.height,0,0)
   c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';c.lineJoin='round';c.lineCap='round'
   const warnings=[]
   const warn=(o,msg)=>{if(!warnings.some(q=>q.id===o.id&&q.msg===msg))warnings.push({id:o.id,at:Math.floor(s.t),msg,level:'warn',kind:'visual'})}
   const image=(id,b,fit='contain',o={},mode='',thumb=false)=>{
      const a=this.lib.get(id)
      const m=mode||cv.quality
      let key=m==='raw'&&a?.raw?a.raw:a?.src
      if(!thumb&&a?.motion&&mode!=='still')key=sprite(a,s.t-(o.iconAt||0))
      const im=this.get(thumb&&a?.thumb?a.thumb:key)||this.get(key)||this.get(a?.src)
      if(!im){if(id)warn(o,'图像尚未载入 '+id);return}
      const k=fit==='cover'?Math.max(b.w/im.naturalWidth,b.h/im.naturalHeight):Math.min(b.w/im.naturalWidth,b.h/im.naturalHeight)
      const dw=fit==='stretch'?b.w:k*im.naturalWidth,dh=fit==='stretch'?b.h:k*im.naturalHeight
      c.save();c.beginPath();c.rect(b.x,b.y,b.w,b.h);c.clip()
      c.drawImage(im,b.x+(b.w-dw)*(o.cropX??.5),b.y+(b.h-dh)*(o.cropY??.5),dw,dh);c.restore()
   }
   c.fillStyle=pg.fill||P.bg;c.fillRect(0,0,cv.width,cv.height)
   if(pg.backgroundId)image(pg.backgroundId,{x:0,y:0,w:cv.width,h:cv.height},pg.fit||'cover',pg)
   const order=[...pg.objects].sort((a,b)=>(a.z||0)-(b.z||0))
   for(const o of order){
     if(o.hidden||o.opacity===0)continue
     const {x,y,w,h}=o
     if((x<-.5||y<-.5||x+w>cv.width+.5||y+h>cv.height+.5)&&o.type!=='effect')warn(o,'窗口超出画布')
     c.save();trans(c,o)
     const ink=o.ink||P.ink,stroke=o.stroke||P.line
     if(o.type==='grid')this.grid(c,o,cv,image,warn)
     else if(o.type==='line')fill(c,o,o.ink||P.line)
     else if(o.type==='image'){
       fill(c,o,o.fill,stroke,o.border,o.fillAlpha)
       path(c,o);c.clip();image(o.imageId,o,o.fit,o,o.iconMode)
     }else if(o.type==='counter'){
       fill(c,{radius:5,...o},o.fill||'#f2fbfc',o.stroke||'#7da9af',o.border??1,o.fillAlpha)
       label(c,o.name,o,cv,x+8,y+13,14,w-14,ink,650,'left')
       label(c,String(o.value??0)+(o.unit||''),o,cv,x+8,y+h*.67,o.fontSize||24,w-15,ink,800,'left')
     }else if(o.type==='legend'){
       fill(c,o,o.fill||P.legend,stroke,o.border,o.fillAlpha)
       path(c,o);c.clip()
       const rows=Math.max(1,o.rows||2),n=Math.ceil(o.items.length/rows)
       const cw=(w-10)/n,ch=(h-12)/rows,sz=Math.min(cw*.98,ch*.93)
       if(sz<13)warn(o,'图例项目过密')
       o.items.forEach((key,i)=>{
          const row=Math.floor(i/n),len=Math.min(n,o.items.length-row*n)
          const cx=x+w/2+((i%n)-(len-1)/2)*cw,cy=y+6+ch*(row+.5)
          if(o.active===key){c.beginPath();c.arc(cx,cy,sz/2+1,0,Math.PI*2);c.strokeStyle=o.highlight||P.focus;c.lineWidth=3;c.stroke()}
          image(key,{x:cx-sz/2,y:cy-sz/2,w:sz,h:sz},'contain',o,'still',true)
       })
     }else if(o.type==='effect'){
       fill(c,o,o.fill||'rgba(0,0,0,.32)')
       const grad=c.createLinearGradient(x,0,x+w,0)
       for(const [u,v] of [[0,'#ff696986'],[.18,'#ff666600'],[.83,'#529bff00'],[1,'#538cffb0']])grad.addColorStop(u,v)
       fill(c,o,grad)
     }else{
       if(o.fill||o.border)fill(c,o,o.fill,stroke,o.border,o.fillAlpha)
       c.shadowColor='transparent'
       drawText(c,o.type==='notice'?{...o,x:x+14,w:w-28,valign:'middle'}:o,cv,ink,warn)
     }
     c.restore()
   }
   return warnings
 }
 grid(c,g,cv,image,warn){
   const {x,y,w,h}=g,head=g.header??28,P=cv.palette,bw=g.border??2,stroke=g.stroke||P.line
   const bg=g.fill||P.empty,ink=g.ink||P.ink
   const alpha=g.fillAlpha??1
   c.save()
   const shaped=g.shape==='polygon'||g.shape==='ellipse'||g.shape==='round'||g.clip
   if(g.shadow){
     c.save()
     path(c,g);c.rect(x-g.shadow*5,y-g.shadow*5,w+g.shadow*10,h+g.shadow*10);c.clip('evenodd')
     fill(c,g,bg,null,0,alpha)
     c.restore();c.shadowColor='transparent'
   }
   if(shaped){path(c,g);c.clip()}
   if(head>0){
     fill(c,{x,y,w,h:head,radius:g.gap?g.radius:0},g.headerColor||P[g.headerKey||'header'],stroke,g.gap?bw:0,alpha)
     const cap=g.capacity||g.cells.length
     if(g.progress)fill(c,{x,y,w:w*clamp((g.value||0)/cap,0,1),h:head},g.highlight||P.focus,null,0,.38)
     label(c,g.name,g,cv,x+w/2,y+head*.51,Math.min(head*.68,g.fontSize||18),w*(g.showCount?.66:.95),g.headerInk||ink,750)
     if(g.showCount)label(c,(g.value||0)+'/'+cap,g,cv,x+w-6,y+head/2,Math.min(13,head*.48),w*.25,g.headerInk||ink,550,'right')
   }
   c.shadowColor='transparent'
   const cells=g.cells.map((a,i)=>({a,b:gridBox(g,i)})).sort((u,v)=>(u.a.z||0)-(v.a.z||0)||Number(!!u.a.focus)-Number(!!v.a.focus))
   for(const {a,b} of cells){
    if(a.hidden||b.w<=0||b.h<=0)continue
    c.save()
    const {x,y,w,h}=b,cx=x+w/2,cy=y+h/2
    if(shaped&&(g.shape==='ellipse'||g.shape==='polygon')){
     path(c,g)
     const extent=(a.iconId||a.label||a.destination) ? .38 : .16
     const top=y+h*(a.iconId||a.label ? .27 : .35)
     for(const [sx,sy] of [[cx-w*extent,top],[cx+w*extent,top],[cx-w*extent,y+h*.87],[cx+w*extent,y+h*.87]]){
       const d=new DOMPoint(sx,sy).matrixTransform(c.getTransform())
       if(!c.isPointInPath(d.x,d.y)){warn(a,'格内文字或图标可能被轮廓裁切');break}
     }
    }
    trans(c,a,b)
    const known=a.revealed||a.iconId||a.label||a.destination
    const color=a.fill||(known?(g.known||P.known):bg)
    const pen=a.ink||(light(color)?ink:'#ffffff')
    const r={...b,radius:g.cellRadius||0}
    fill(c,r,color,stroke,bw,alpha)
    path(c,r);c.clip()
    const nsize=Math.min(g.numberSize??14,h*.19,w*.24)
    const no=(g.prefix||'')+a.no+(g.suffix||'')
    if(!g.hideNumbers){
      let left=x+Math.min(7,w*.057),right=x+w-4
      if(shaped){
        for(const py of [y+nsize*.25,y+nsize*1.55]){
          const [l,r]=band(g,py)
          left=Math.max(left,l+bw+4);right=Math.min(right,r-bw-4)
        }
        if(right-left<Math.max(12,nsize*1.5))warn(a,'轮廓内没有足够的编号空间')
      }
      if(right>left)label(c,no,g,cv,left,y+nsize*.89,nsize,Math.min(w-10,right-left),pen,700,'left')
    }
    if(!known){
      const placeholder=g.placeholder??'?'
      label(c,placeholder,g,cv,cx,cy+h*.05,Math.min(g.placeholderSize||26,h*.45),w*.7,g.muted||P.placeholder,700)
      if(g.beds){
        const w2=Math.min(36,w*.45),yb=y+h*.845
        c.strokeStyle=g.muted||P.placeholder;c.lineWidth=1
        c.strokeRect(cx-w2/2,yb-h*.04,w2,h*.08);c.strokeRect(cx-w2*.42,yb-h*.024,w2*.25,h*.048)
        for(const a of [-1,1]){c.beginPath();c.moveTo(cx+a*(w2/2+2),yb-h*.052);c.lineTo(cx+a*(w2/2+2),yb+h*.052);c.stroke()}
      }else if(g.emptyTag)label(c,g.emptyTag,g,cv,cx,y+h*.86,Math.min(11,h*.14),w-6,g.muted||P.placeholder,400)
    }else if(a.destination&&(a.label||a.iconId||a.tag||a.score!=null)){
       const text=[a.label,a.score,a.tag].filter(v=>v!==''&&v!=null).join('  ')
       const d=Math.min(w*.65,h*.36)*(a.iconScale||1)
       if(d>w*.95||d>h*.47)warn(a,'图标可能遮住去向')
       if(text)label(c,text,g,cv,cx,y+h*.29,Math.min(15,h*.15),w-12,pen,710)
       if(a.iconId)image(a.iconId,{x:cx-d/2,y:y+h*.535-d/2,w:d,h:d},'contain',a,a.iconMode)
       label(c,String(a.destination).replace(/\s*\n\s*/g,' '),g,cv,cx,y+h*.855,Math.min(15,h*.17),w-12,pen,750)
    }else if(a.destination){
       const lines=String(a.destination).split('\n')
       if(lines.length>3)warn(a,'去向文字超过三行，可能裁切')
       lines.forEach((v,i)=>label(c,v,g,cv,cx,cy+9+(i-(lines.length-1)/2)*Math.min(22,h*.23),Math.min(15,h*.18),w-12,pen,680))
    }else{
       const str=a.label||'',f=Math.min(g.labelSize||16,h*.16,w*.21)
       if(str){
         setFont(c,g,cv,f,710)
         if(c.measureText(str).width>(w-9)*1.48)warn(a,'格名过长，已压缩显示')
         label(c,str,g,cv,cx,y+h*.31,f,w-11,pen,730)
       }
       const tag=[a.score,a.tag].filter(v=>v!=null&&v!=='').join('  ')
       const d=Math.min(w*.77,h*(str?(tag?.49:.56):.68))*(a.iconScale||1)
       if(a.iconId){
         if(d>w||d>h*(str?(tag?.54:.63):.82))warn(a,'图标可能超出格子或覆盖文字')
         image(a.iconId,{x:cx-d/2,y:y+h*(str?(tag?.61:.65):.56)-d/2,w:d,h:d},'contain',a,a.iconMode)
       }
       if(tag)label(c,tag,g,cv,cx,y+h*.91,Math.min(14,h*.12),w-8,pen,720)
    }
    if(a.focus){
     const pad=Math.min(3.3,w*.05)
     const fc=g.highlight||P.focus
     if(g.glow){c.shadowColor=fc;c.shadowBlur=12}
     fill(c,{x:x+pad,y:y+pad,w:w-2*pad,h:h-2*pad,radius:g.cellRadius},null,fc,g.focusWidth||4)
    }
    c.restore()
   }
   c.restore()
   if((!g.gap||shaped)&&!g.cells.some(a=>a.dx||a.dy||a.rotation))fill(c,g,null,stroke,bw+.4)
 }
}
Object.assign(Z,{Renderer,path,trans,layout,sprite})
})(globalThis.Z)
