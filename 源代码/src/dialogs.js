'use strict'
async function actionDialog(old={},title='新建事件',newEvent=false){
 const selected=U.sel.at(-1)
 const initial=old.op||(ref()?.parent?'setCell':ref()?.o.type==='clock'?'setClock':ref()?.o.text!=null?'setText':'setCell')
 let options={}
 function render(form){
   const op=$('[data-k=op]',form).value,r=op===old.op?old:{},p=r.patch||{},ids=targetOptions(op),isSound=Z.soundOps.includes(op)
   const t=isSound?r.clipId:r.target||(ids.some(i=>i[0]===selected)?selected:ids[0]?.[0])
   let extra=''
   const obj=getRuntime(t)?.o
   if(isSound){
     const anew=op==='playClip'&&!r.clipId
     extra=row('片段',selectField('clipId',r.clipId||'',op==='playClip'?[['','从原声新建'],...ids]:ids))+
       `<div id="soundChoice" class="stack" ${anew?'':'hidden'}>${row('原声',selectField('sound',paired(U.assetId)||'cue-06',assetOptions('audio').slice(1)))}${row('轨道',selectField('lane','sfx',P().tracks.map(x=>[x.id,x.name])))}</div>`
   }else{
    extra=row('目标',selectField('target',t,ids))
    if(!ids.length)extra+='<div class="hot">请先添加对应类型的对象</div>'
   }
   if(['setText','setClock','notice','log','setCounter'].includes(op))extra+=row('内容',area('value',r.value??(op==='log'?'':obj?.text||obj?.value||''),3))
   if(op==='setImage'||op==='setBackground')extra+=row('图像',selectField('assetId',r.assetId||U.assetId,assetOptions('image',op==='setBackground'?'清空背景':'选择图像')))
   if(op==='setCell'){
     extra+=row('名称',field('label',p.label||''))+row('图标',selectField('iconId',p.iconId||U.assetId,assetOptions('image','保持现有图标')))+pair(row('分值',field('score',p.score)),row('标签',field('tag',p.tag)))+row('底色',color('fill',p.fill||'',P().canvas.palette.known))+row('状态',field('state',p.state))+pair(check('select',false,'同时高亮'),check('pair',false,'同时播放配套声音'))
   }
   if(op==='goPage')extra+=check('reset',r.reset!==false,'重新进入时恢复目标页初始值')+check('stopMusic',!!r.stopMusic,'切断上一页音乐')+row('继承来源',selectField('inheritFrom',r.inherit?.[0]?.from||'',[['','不继承'],...targetOptions('setCell')]))+row('继承至',selectField('inheritTo',r.inherit?.[0]?.to||'',[['','选择目标页的格子'],...targetOptions('setCell')]))
   if(op==='transfer')extra+=row('转入',selectField('to',r.to||'',targetOptions('setCell')))+row('去向文案',area('value',r.value||'',2,'placeholder="留空将根据目标自动填写"'))+check('keepIcon',!!r.keepIcon,'原格保留图标数据')
   if(op==='count')extra+=row('来源分区',selectField('group',r.group,targetOptions('group')))+row('匹配状态',field('filter',r.filter,'text','placeholder="留空统计已揭示且未转出"'))
   if(op==='focus')extra+=row('范围',selectField('exclusive',r.exclusive||'page',[['page','全页独占'],['group','区内独占'],['none','允许多个']]))+check('on',r.on!==false,'点亮焦点')
   if(op==='animate'||op==='patch'){
     extra+=`<div class="muted">只填写要修改的属性，留空的项目保持原值。</div>`
     const names={x:'X',y:'Y',w:'宽',h:'高',dx:'横移',dy:'纵移',rotation:'角度',scale:'缩放',opacity:'不透明度',mask:'遮罩进度',z:'层级',fontSize:'字号'}
     const keys=Object.keys(names)
     for(let i=0;i<keys.length;i+=2)extra+=pair(...keys.slice(i,i+2).map(k=>row(names[k],field('v-'+k,p[k]??'','number','step="any"'))))
     extra+=row('文字',area('extraText',p.text||'',2))+row('底色',color('fill',p.fill,'#ffffff'))+row('缓动',selectField('ease',r.ease||'smooth',[['smooth','平滑'],['linear','线性']]))
     extra+=row('起始透明度',field('initialOpacity',r.fromPatch?.opacity??'','number','min="0" max="1" step="0.01" placeholder="沿用之前状态"'))
   }
   if(['animate','patch','fadeClip'].includes(op))extra+=row('过渡 ms',numberField('durationMs',r.durationMs??(op==='patch'?0:650),0,3600000))
   if(!isSound)extra+=row('保留 ms',numberField('holdMs',r.holdMs??(op==='notice'?3200:0),0,3600000))
   extra+=row('偏移 ms',numberField('offsetMs',r.offsetMs||0,0,3600000))
   $('#actionFields',form).innerHTML=extra
   const snd=$('[data-k=clipId]',form)
   if(snd)snd.onchange=()=>$('#soundChoice',form).hidden=!!snd.value
 }
 const a=await modal(title,(newEvent?row('事件名',field('eventName','', 'text','placeholder="留空使用动作名称"'))+row('作品时间',field('at',fmt(tNow()),'text','required')):'')+
 row('动作类型',selectField('op',initial,Object.entries(opNames)))+'<div id="actionFields" class="stack"></div><small>保留 0 毫秒表示一直有效，直到下次变更。</small>',newEvent?'创建事件':'确定',form=>{
   render(form);$('[data-k=op]',form).onchange=()=>render(form)
 })
 if(!a)return
 const op=a.op,b=old.op===op?Z.clone(old):{op},actions=[b],clips=[]
 const at=newEvent?Z.ms(a.at):(currentEvent()?.atMs??tNow())
 const onset=at+(a.offsetMs||0)
 if(onset<0||onset>=P().duration)throw Error('动作偏移后的时间超出作品，请调整落点')
 const withSound=(id,track)=>{
   const sound=asset(id)
   if(!sound||sound.kind!=='audio')throw Error('请选择已登记的声音')
   const c=Z.clip(id,onset,Math.min(sound.duration,P().duration-onset),{track,trigger:true})
   clips.push(c)
   return c
 }
 if(Z.soundOps.includes(op)){
   if(!a.clipId&&op!=='playClip')throw Error('请先加入声音片段')
   b.clipId=a.clipId||withSound(a.sound,a.lane).id
 }else{
   b.target=a.target
   if(!a.target)throw Error('请先添加对应的对象')
 }
 for(const k of ['assetId','value','group','to','filter','keepIcon','reset','stopMusic','ease','exclusive','on','offsetMs','holdMs','durationMs'])if(a[k]!==undefined)b[k]=a[k]
 if(op==='goPage'){
   b.inherit=(b.inherit||[]).slice(1)
   if(a.inheritFrom)b.inherit.unshift({from:a.inheritFrom,to:a.inheritTo})
 }
 if(op==='setCell'){
   b.patch=b.patch||{}
   for(const k of ['label','tag','score','state','fill','iconId'])if(a[k]!==''||b.patch[k]!=null)b.patch[k]=a[k]
   if(a.select)actions.push({...Z.select(a.target),offsetMs:a.offsetMs,holdMs:a.holdMs})
   if(a.pair)actions.push({op:'playClip',clipId:withSound(paired(a.iconId),'sfx').id,offsetMs:a.offsetMs})
 }
 if(op==='patch'||op==='animate'){
   b.patch=b.patch||{}
   for(const [key,v] of Object.entries(a))if(key.startsWith('v-')){
     const node=$('[data-k="'+key+'"]',$('#dialogForm'))
     if(node.value!=='')b.patch[key.slice(2)]=v
     else delete b.patch[key.slice(2)]
   }
   if(a.extraText||b.patch.text!=null)b.patch.text=a.extraText
   if(a.fill||b.patch.fill)b.patch.fill=a.fill
   if($('[data-k=initialOpacity]',$('#dialogForm'))?.value)b.fromPatch={...b.fromPatch,opacity:a.initialOpacity}
   else if(b.fromPatch)delete b.fromPatch.opacity
   if(!Object.keys(b.patch).length)throw Error('请至少设置一项属性')
 }
 return {actions,clips,at,name:a.eventName||opNames[op]}
}
async function editAction(i=-1,add=false,preset={}){
 const cur=currentEvent(),fresh=!cur||add
 const data=await actionDialog(i<0?preset:cur.actions[i],fresh?'在播放头添加事件':i<0?'添加动作':'修改动作',fresh)
 if(!data)return
 let key
 change('编辑事件',p=>{
   p.clips.push(...data.clips)
   if(fresh){
     const ev=Z.event(data.at,data.name,data.actions,{track:laneOf({actions:data.actions})})
     p.events.push(ev);key=ev.id
   }else{
     const e=p.events.find(e=>e.id===cur.id)
     if(i<0)e.actions.push(...data.actions)
     else e.actions.splice(i,1,...data.actions)
     key=e.id
   }
   removeEvents(p,[])
   for(const a of data.actions.filter(a=>a.op==='playClip')){
     const clip=p.clips.find(c=>c.id===a.clipId)
     if(clip)clip.atMs=data.at+(a.offsetMs||0)
   }
 })
 chooseEvent(key)
}
async function macroMenu(){
 const rows=P().macros
 const r=await modal('事件预设',rows.length?rows.map(m=>`<div class="row"><div class="push"><b>${esc(m.name)}</b><br><small>${m.actions.map(a=>opNames[a.op]).join(' → ')}</small></div><button type="button" class="soft" data-apply="${m.id}">套用</button>${btn('drop-macro:'+m.id,'','close','移除预设','tiny')}</div>`).join('')+field('macro','','hidden'):'<div class="prose">选中时间轴事件，在事件面板点击「保存为自定义事件」。可将文案、转入目标、图标和声音一起保存。</div>',null,(form,d)=>{
  for(const b of $$('[data-apply]',form))b.onclick=()=>{$('[data-k=macro]',form).value=b.dataset.apply;d.finish('ok')}
 })
 if(!r)return
 const m=rows.find(x=>x.id===r.macro)
 const refs=[...new Set(m.actions.flatMap(a=>[a.target,a.to,a.group]).filter(Boolean))]
 const form=refs.map((key,i)=>{
   const x=ref(key)
   return row(x?Z.desc(x):key,selectField('ref'+i,key,x?.parent?targetOptions('setCell'):x?.page===x?.o?targetOptions('goPage'):targetOptions('patch')))
 }).join('')+
 m.actions.map((a,i)=>(a.patch?.iconId?row('图标 '+(i+1),selectField('icon'+i,a.patch.iconId,assetOptions('image'))):'')+
 (a.patch?.label!=null?row('格名 '+(i+1),field('label'+i,a.patch.label)):'')+
 (a.patch?.text!=null||a.value!=null?row('内容 '+(i+1),area('text'+i,a.patch?.text??a.value,2)):'')).join('')+
 (m.clips||[]).map((c,i)=>row('声音 '+(i+1),selectField('audio'+i,c.assetId,assetOptions('audio').slice(1)))).join('')
 const v=await modal('套用 · '+m.name,form+'<small>会在当前播放头生成一组可拆分的动作。</small>','应用')
 if(!v)return
 const mapping=new Map(refs.map((k,i)=>[k,v['ref'+i]]))
 const clips=(m.clips||[]).map((c,i)=>{
   const id=Z.uid('clip');mapping.set(c.id,id)
   return {...c,id,assetId:v['audio'+i],atMs:tNow(),trigger:true}
 })
 const actions=Z.remap(m.actions,mapping)
 actions.forEach((a,i)=>{
   if(v['icon'+i]!=null)a.patch.iconId=v['icon'+i]
   if(v['label'+i]!=null)a.patch.label=v['label'+i]
   if(v['text'+i]!=null){if(a.patch?.text!=null)a.patch.text=v['text'+i];else a.value=v['text'+i]}
 })
 const e=Z.event(tNow(),m.name,actions)
 change('套用预设',p=>{p.clips.push(...clips);p.events.push(e)});chooseEvent(e.id)
}
async function legendDialog(){
 const o=ref().o,rows=Z.clone(o.items)
 const v=await modal('图例顺序','<div id="legendRows" class="stack"></div>'+row('添加图标',selectField('extra','',assetOptions('image','选择后添加'))),'保存',form=>{
  const render=()=>{
   $('#legendRows',form).innerHTML=rows.map((id,i)=>`<div class="row"><span class="mono muted">${Z.num(i+1)}</span><img src="${assetUrl(asset(id)?.thumb||asset(id)?.src)}" width="28" height="28"><span class="push">${esc(asset(id)?.name||id)}</span>${['up','down','close'].map((ic,j)=>`<button type="button" class="tiny square" data-sort="${i},${j}">${icon(ic)}</button>`).join('')}</div>`).join('')
   for(const b of $$('[data-sort]',form))b.onclick=()=>{const [i,j]=b.dataset.sort.split(',').map(Number),to=i+(j===0?-1:1);if(j===2)rows.splice(i,1);else if(to>=0&&to<rows.length)[rows[i],rows[to]]=[rows[to],rows[i]];render()}
  }
  $('[data-k=extra]',form).onchange=e=>{if(e.target.value)rows.push(e.target.value);e.target.value='';render()}
  render()
 })
 if(v)editSelection({items:rows},'设置图例',true)
}
