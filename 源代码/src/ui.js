'use strict'
const $=(sel,el=document)=>el.querySelector(sel),$$=(sel,el=document)=>[...el.querySelectorAll(sel)]
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const paths={
 down:'M6 9l6 6 6-6',right:'M9 6l6 6-6 6',back:'M15 6l-6 6 6 6',up:'M6 15l6-6 6 6',
 undo:'M9 5L3 11l6 6M3 11h11a6 6 0 0 1 6 6v2',redo:'M15 5l6 6-6 6m6-6H10a6 6 0 0 0-6 6v2',
 open:'M2 6h8l2 3h10l-3 11H2zM2 8V4h7l2 2h9v3',save:'M4 3h13l4 4v14H3V3zM7 3v7h9V3M7 21v-7h10v7',
 file:'M5 3h10l5 5v13H5zM14 3v6h6M9 13h7m-7 4h5',
 plus:'M5 12h14M12 5v14',minus:'M5 12h14',check:'M4 12l5 5L20 6',
 export:'M12 15V3m-5 5 5-5 5 5M4 14v6h16v-6',
 import:'M12 3v12m-5-5 5 5 5-5M4 14v6h16v-6',
 search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0m-2 5 6 6',
 grid:'M3 4h18v16H3zM3 9h18m-12 0v11m6-11v11M3 14h18',
 image:'M3 4h18v16H3zM3 16l5-5 5 5 3-3 5 5M16 8a1 1 0 1 0 .1 0',
 layers:'M2 8l10-5 10 5-10 5zM2 12l10 5 10-5M2 16l10 5 10-5',
 assets:'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
 magic:'M11 2l2.2 7.5L21 12l-7.8 2.5L11 22l-2.3-7.5L1 12l7.7-2.5zM19 2v5m-2.5-2.5h5',
 close:'M5 5l14 14M5 19 19 5',grip:'M9 5h.1M15 5h.1M9 12h.1M15 12h.1M9 19h.1M15 19h.1',
 dock:'M3 4h18v16H3zM15 4v16',float:'M14 3h7v7m0-7L11 13M9 5H4v15h15v-5',
 music:'M9 17V5l12-2v12M9 8l12-2M9 17a3 3 0 1 1-6 0 3 3 0 1 1 6 0M21 15a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
 volume:'M3 9h4l5-4v14l-5-4H3zM16 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14',
 mute:'M3 9h4l5-4v14l-5-4H3zM16 9l6 6m-6 0 6-6',
 pencil:'M4 20l1-5L17 3l4 4L9 19zM14 6l4 4',
 play:'M7.5 4.5v15L20 12z',pause:'M7 5h3v14H7zM14 5h3v14h-3z',
 start:'M5 5v14M19 5v14L8 12z',next:'M19 5v14M5 5v14l10-7z',
 loop:'M19 4l3 3-3 3M2 12v-2a3 3 0 0 1 3-3h17M5 20l-3-3 3-3M22 12v2a3 3 0 0 1-3 3H2',
 expand:'M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6',
 lock:'M5 10h14v11H5zM8 10V7a4 4 0 1 1 8 0v3M12 15v2',
 unlock:'M5 10h14v11H5zM8 10V7a4 4 0 1 1 8 0M12 15v2',
 line:'M4 12h16',text:'M4 8V5h16v3M12 5v15m-4 0h8',
 clock:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l4 2',
 copy:'M8 8h12v13H8zM4 16H3V3h12v1',
 trash:'M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7',
 eye:'M1.7 12q10.3-15 20.6 0-10.3 15-20.6 0M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
 hidden:'M2 12q10-15 20 0-10 15-20 0M3 3l18 18',
 diamond:'M12 2l10 10-10 10L2 12z',key:'M12 2l10 10-10 10L2 12zM8 12h8m-4-4v8',
 inspect:'M4 12l5 5 11-12M20 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9',
 adjust:'M3 6h4m4 0h10M3 12h10m4 0h4M3 18h4m4 0h10M7 4h4v4H7zM13 10h4v4h-4zM7 16h4v4H7z',
 settings:'M12 8a4 4 0 1 0 .01 0M9 2h6l1 3 3 1 2 4-2 3 1 4-4 3h-3l-3 2-4-3-1-3-3-2 1-5 3-1z',
 align:'M12 3v18M4 7h16v4H4zM7 15h10v3H7z',
 more:'M5 12h.01M12 12h.01M19 12h.01',send:'M3 4l18 8-18 8 3-8zM6 12h9',
 arrow:'M5 12h14m-5-5 5 5-5 5',pin:'M8 3h8v10a4 4 0 0 1-8 0zM5 12v1a7 7 0 0 0 14 0v-1M12 20v2',
 magnet:'M4 4v9a8 8 0 0 0 16 0V4h-5v9a3 3 0 0 1-6 0V4zM4 8h5m6 0h5',
 wave:'M3 10v4m4-8v12m5-16v20m5-16v12m4-9v6',
 help:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M9 9a3 3 0 1 1 5 2c-2 1-2 2-2 3m0 3h.1',
 page:'M3 4h18v16H3zM3 9h18M9 9v11',
 link:'M10 14l4-4m-6 2-2 2a4 4 0 0 0 6 6l3-3m1-5 2-2a4 4 0 0 0-6-6L9 7'
}
const icon=(name,size=16)=>name?`<svg class="ico" width="${size}" height="${size}" viewBox="0 0 24 24" fill="${['play','pause'].includes(name)?'currentColor':'none'}" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="${['more','grip'].includes(name)?3.6:1.75}"><path d="${paths[name]||paths.diamond}"/></svg>`:''
const btn=(cmd,label='',ic='',title='',cls='',more='')=>`<button type="button" data-cmd="${esc(cmd)}" class="${cls} ${!label?'square':''}" title="${esc(title||label)}" aria-label="${esc(title||label)}" ${more}>${icon(ic)}${esc(label)}</button>`
const opts=(pairs,value)=>pairs.map(v=>{const [key,label]=Array.isArray(v)?v:[v,v];return `<option value="${esc(key)}" ${String(key)===String(value)?'selected':''}>${esc(label)}</option>`}).join('')
const selectField=(k,value,list,more='')=>`<select data-k="${k}" ${more}>${opts(list,value)}</select>`
const field=(k,v,type='text',extra='')=>`<input type="${type}" data-k="${k}" value="${esc(v)}" ${extra}>`
const numberField=(k,v,min=0,max=100000,step=1)=>field(k,Math.round((v??0)*1000)/1000,'number',`min="${min}" max="${max}" step="${step}"`)
const check=(k,v,label)=>`<label class="toggle"><input data-k="${k}" type="checkbox" ${v?'checked':''}>${esc(label)}</label>`
const color=(k,v,ph='#ffffff')=>`<div class="color">${field(k,/^#[0-9a-f]{6}$/i.test(v)?v:ph,'color')}${field(k,v||'','text',`placeholder="${ph}" maxlength="7" pattern="^#[A-Fa-f0-9]{6}$"`)}</div>`
const area=(k,v,n=3,extra='')=>`<textarea data-k="${k}" rows="${n}" ${extra}>${esc(v)}</textarea>`
const row=(label,control)=>`<div class="formrow"><span>${esc(label)}</span>${control}</div>`
const section=(name,content,trailing='',open=true)=>`<details class="section" ${open?'open':''}><summary>${icon('down',13)}${esc(name)}<span class="push"></span>${trailing}</summary><div class="section-body">${content}</div></details>`
const pair=(...x)=>'<div class="row equal">'+x.join('')+'</div>'
const val=e=>e.type==='checkbox'?e.checked:e.type==='number'||e.type==='range'?Number(e.value):e.value
function toast(message,error=false){
 if(!message)return
 const t=document.createElement('div')
 t.className='toast'+(error?' bad':'');t.textContent=String(message).replace(/^Error invoking remote method '[^']+': (Error: )?/,'')
 $('#toasts').append(t);setTimeout(()=>t.remove(),error?6400:2800)
 while($('#toasts').children.length>3)$('#toasts').firstChild.remove()
}
const fail=e=>{if(e?.message!=='已取消')toast(e?.message||e,true)}
function popup(anchor,items){
 const e=$('#popup')
 e.innerHTML=items.map(item=>item==='-'?'<hr>':`<button type="button" data-cmd="${esc(item[0])}" ${item[4]?'disabled':''}>${icon(item[2])}<span>${esc(item[1])}</span><small>${esc(item[3]||'')}</small></button>`).join('')
 e.hidden=false
 const b=anchor.getBoundingClientRect?anchor.getBoundingClientRect():{left:anchor.x,bottom:anchor.y,top:anchor.y}
 e.style.left=Z.clamp(b.left,6,innerWidth-e.offsetWidth-6)+'px'
 e.style.top=Z.clamp(b.bottom+5,6,innerHeight-e.offsetHeight-6)+'px'
}
function closeMenu(){$('#popup').hidden=true}
function modal(title,body,ok='确定',init=null,wide=false,cancel='取消'){
 const d=$('#dialog'),f=$('#dialogForm')
 if(d.open)d.finish('cancel')
 d.className=wide?'wide':''
 f.innerHTML=`<header><strong>${esc(title)}</strong><span class="push"></span>${btn('dismiss','','close','关闭')}</header><article class="scroll">${body}</article><footer><span class="push"></span>${cancel?btn('dismiss',cancel):''}${ok?`<button class="primary" type="submit" value="ok">${esc(ok)}</button>`:''}</footer>`
 return new Promise(resolve=>{
  let closed=false
  d.finish=code=>{
    if(closed)return
    closed=true
    const data={}
    if(code==='ok')for(const e of $$('[data-k]',f))data[e.dataset.k]=val(e)
    if(d.open)d.close(code)
    resolve(code==='ok'?data:null)
  }
  f.onsubmit=e=>{e.preventDefault();d.finish('ok')}
  d.oncancel=e=>{e.preventDefault();d.finish('cancel')}
  d.onclose=()=>{if(!d.open&&!closed)d.finish(d.returnValue)}
  f.oninput=e=>{
    const c=e.target
    if(c.type==='color'&&c.nextElementSibling)c.nextElementSibling.value=c.value
    if(c.type==='text'&&c.previousElementSibling?.type==='color'&&/^#[0-9a-f]{6}$/i.test(c.value))c.previousElementSibling.value=c.value
  }
  d.returnValue='cancel'
  d.showModal()
  init?.(f,d)
  const first=$('input:not([type=checkbox]):not([type=color]),textarea',f)
  if(first&&first.type!=='range'){first.focus();first.select()}
 })
}
const ask=(title,detail,ok='确认')=>modal(title,`<div class="prose">${esc(detail)}</div>`,ok)
const textPrompt=async(title,label,v,ok)=>{const a=await modal(title,row(label,field('input',v,'text','required maxlength="120"')),ok);return a?.input?.trim()}
function getLocal(key,def={}){try{return JSON.parse(localStorage.getItem(key))??def}catch{return def}}
function setLocal(k,v){localStorage.setItem(k,JSON.stringify(v))}
