'use strict'
const controlTabs=(items,active,group)=>items.map(([k,t,i])=>btn(group+':'+k,t,i,t,k===active?'active':'')).join('')
const sw=(items,active,group)=>'<div class="switch">'+controlTabs(items,active,group)+'</div>'
function leftPanel(keep=false){
 const b=$('#leftBody'),top=keep?$('.scroll',b)?.scrollTop||0:0
 $('#leftTabs').innerHTML=controlTabs([['assets','素材','assets'],['layers','图层','layers'],['agent','助手','magic']],U.tab,'tab')
 if(U.tab==='assets'){
   b.innerHTML=`<div class="library-head">${sw([['base','默认素材'],['personal','个人导入']],U.assetTab,'library')}
    <div class="row"><div class="inputwrap push">${icon('search',15)}${field('search',U.filter,'search','placeholder="搜索名称或编号" aria-label="搜索素材"')}</div>${btn('import','','import','导入图标或声音','soft')}</div>
    </div><div class="media-list scroll"></div><div class="library-foot"></div>`
   renderAssets()
   $('[data-k=search]',b).oninput=e=>{U.filter=e.target.value;renderAssets()}
 }else if(U.tab==='layers'){
   const pg=currentPage()
   let result=''
   for(const o of [...pg.objects].sort((a,b)=>(a.z||0)-(b.z||0)).reverse()){
    const v=ref(o.id)?.o||o
    result+=`<div class="layer ${U.sel.includes(v.id)?'sel':''}" data-layer="${v.id}">${v.cells?btn('expand:'+v.id,'',U.expanded.has(v.id)?'down':'right','展开分区','tiny'):icon(typeIcon(v.type),15)}<span class="ellipsis">${esc(v.name)}</span>${btn('visible:'+v.id,'',o.hidden?'hidden':'eye','显示或隐藏','tiny subtle')}${btn('togglelock:'+v.id,'',o.locked?'lock':'unlock','锁定位置','tiny subtle')}</div>`
    if(v.cells&&U.expanded.has(v.id))for(const a of o.cells)result+=`<div data-layer="${a.id}" class="layer child ${U.sel.includes(a.id)?'sel':''}">${icon('diamond',11)}<span class="ellipsis">${esc(a.no+(v.suffix||''))}　${esc(a.label||a.destination||'未揭示')}</span></div>`
   }
   b.innerHTML=`<div class="row library-head" style="flex-direction:row;align-items:center"><strong class="ellipsis push">${esc(pg.name)}</strong>${btn('page-lock','','unlock','锁定或解锁整页','tiny subtle')}${btn('object-menu','','plus','添加对象','tiny soft')}</div><div class="scroll push">${result||'<div class="empty">点击上方 + 添加第一个对象</div>'}</div><div class="library-foot">${btn('pages','页面管理','page','','soft')}</div>`
 }else agentPanel(b)
 if($('.scroll',b))$('.scroll',b).scrollTop=top
}
function renderAssets(){
 const list=$('.media-list')
 if(!list)return
 const keyword=U.filter.trim().toLowerCase()
 const rows=(U.assetTab==='base'?U.base:P().resources).filter(a=>[a.id,a.name,a.score,a.candidate].join(' ').toLowerCase().includes(keyword))
 const imgs=rows.filter(x=>x.kind==='image'),sounds=rows.filter(x=>x.kind==='audio')
 const items=U.kind==='image'?imgs:sounds
 list.innerHTML=`<div class="group-head">${btn('kind:image','图标 '+imgs.length,'','图标及插图','tiny '+(U.kind==='image'?'on':''))}${btn('kind:audio','声音 '+sounds.length,'','声音','tiny '+(U.kind==='audio'?'on':''))}<span class="push"></span>${btn('info','','help','素材来源与快捷操作','tiny subtle')}</div>
 ${!items.length?'<div class="empty">暂无匹配的素材</div>'+btn('import','导入素材','plus','','soft fill'):U.kind==='image'?`<div class="media-grid">${imgs.map((a,i)=>`<button class="tile ${a.id===U.assetId?'selected':''}" draggable="true" data-asset="${a.id}" title="${esc(a.id+'　'+a.name)}"><img src="${assetUrl(a.thumb||a.src)}" alt="${esc(a.name)}"><span class="number">${a.id.startsWith('face-')?a.id.slice(5):esc(a.name.slice(0,5))}</span>${a.motion?'<span class="has-motion">动</span>':''}${paired(a.id)?`<span class="listen" data-cmd="listen:${paired(a.id)}">${icon('volume',13)}</span>`:''}</button>`).join('')}</div>`:
 sounds.map(a=>`<div class="soundline row ${a.id===U.assetId?'sel':''}" draggable="true" data-asset="${a.id}">${btn('listen:'+a.id,'','play','试听','tiny')}<span class="push ellipsis">${esc(a.name)}<br><small class="mono">${fmt(a.duration)}　${a.id.slice(0,12)}</small></span>${btn('insert-sound:'+a.id,'','plus','在此刻加入音效','tiny')}</div>`).join('')}`
 const a=activeImage(),r=ref(),s=$('.library-foot')
 if(a){
   const pairId=a.kind==='audio'?a.id:paired(a.id)
   s.innerHTML=`<div class="row">${a.kind==='image'?`<img src="${assetUrl(a.thumb||a.src)}" alt="">`:icon('music',24)}<div class="push ellipsis"><b>${esc(a.name)}</b><div class="meta ellipsis">${esc(a.id)} · ${a.kind==='image'?'图标':fmt(a.duration)}</div></div>${pairId?btn('listen:'+pairId,'','volume','试听','tiny'):''}${btn('source','','more','来源与配对','tiny')}</div>
   ${a.kind==='image'?pair(btn('apply-asset',r?.parent?'应用到格子':r?.o.type==='image'?'替换插图':r?.o.type==='legend'?'加入图例':'添加插图','',null,'primary'),btn('background','设为背景','','','soft')):pair(btn('add-music','加到音乐','','','soft'),btn('apply-asset','加到音效','','','primary'))}`
 }else s.innerHTML='<div class="muted">拖到格子里，或双击素材使用</div>'
 if(U.kind==='image')s.innerHTML+=`<div class="row">${check('linked',U.linked,'联动原声')}<span class="push"></span>${btn('quality',P().canvas.quality==='raw'?'原图':'修复版','image','切换原图与修复版','tiny subtle')}</div>`
}
function assetOptions(kind,none='无'){
 return [['',none],...lib().filter(a=>a.kind===kind).map(a=>[a.id,(a.id.match(/\d\d$/)?.[0]||'')+' '+a.name])]
}
function inspectPanel(keep=false){
 if(!U.h)return
 const b=$('#inspector'),top=keep?b.scrollTop:0,open=keep?$$('details',b).map(d=>[d.querySelector('summary').textContent,d.open]):[]
 $('#rightTabs').innerHTML=controlTabs([['prop','属性','adjust'],['event','事件','diamond'],['check','检查','inspect']],U.right,'rtab')
 b.innerHTML=U.right==='event'?eventPanel():U.right==='check'?problemPanel():currentClip()?clipPanel(currentClip()):ref()?objectPanel():projectPanel()
 if(U.right==='prop'&&U.liveWarnings?.length)b.insertAdjacentHTML('afterbegin',`<div class="warnline">${btn('preflight',U.liveWarnings.length+' 处画面问题 · 查看','inspect','','tiny hot')}</div>`)
 if(keep)for(const d of $$('details',b)){
  const old=open.find(x=>x[0]===d.querySelector('summary').textContent)
  if(old)d.open=old[1]
 }
 b.scrollTop=top
}
function projectPanel(){
 const p=P(),pg=currentPage(),cv=p.canvas,colors=cv.palette,ratios=[['720x960','720 × 960　3:4'],['1080x1440','1080 × 1440　3:4'],['1080x1920','1080 × 1920　9:16'],['960x720','960 × 720　4:3'],['custom','自定义…']]
 let size=cv.width+'x'+cv.height
 if(!ratios.some(r=>r[0]===size))size='custom'
 const objects=pg.objects,grids=objects.filter(o=>o.type==='grid')
 const theme=swatch(colors)+row('配色方案',selectField('scheme','',[['','当前配色'],['original','医院原色'],['green','急诊灰绿'],['dusk','海港夜色'],...p.palettes.map((t,i)=>['personal'+i,t.name])]))
 return section('工程',row('名称',field('p.name',p.name))+row('画布尺寸',selectField('canvas-size',size,ratios))+pair(row('时长',field('duration',fmt(p.duration),'text','class="mono"')),row('帧率',selectField('p.fps',p.fps,[24,25,27,30,50,60]))))+
 section('当前页面',row('页面名',field('pg.name',pg.name))+row('背景色',color('pg.fill',pg.fill||'',colors.bg))+row('背景图',selectField('bg',pg.backgroundId||'',assetOptions('image','纯色背景')))+
 (pg.backgroundId?row('适配',selectField('pg.fit',pg.fit||'cover',[['cover','填满并裁切'],['contain','等比完整显示'],['stretch','拉伸']]))+pair(row('横向',numberField('pg.cropX',pg.cropX??.5,0,1,.05)),row('纵向',numberField('pg.cropY',pg.cropY??.5,0,1,.05))):'')+
 pair(btn('page-lock',objects.some(o=>o.locked)?'解锁整页':'锁定整页','unlock','','soft'),btn('pages','页面管理','page','','soft')))+
 section('分区布局',grids.map(g=>`<div class="gridrow row">${icon('grid',15)}<button data-cmd="object:${g.id}" class="push ellipsis">${esc(g.name)}</button><small>${g.cols} × ${g.rows}　${g.cells.length} 格</small>${btn('togglelock:'+g.id,'',g.locked?'lock':'unlock','切换位置锁定','tiny subtle')}</div>`).join('')+pair(btn('add-grid','添加分区','plus','','soft'),btn('reset-layout','恢复预设','undo','','soft')))+
 section('全局配色',theme+Object.entries({bg:'画布',ink:'文字',line:'边框',header:'主标题栏',header2:'次标题栏',empty:'格底',known:'揭示',danger:'警示',focus:'焦点',placeholder:'占位',legend:'图例'}).map(([k,v])=>row(v,color('palette.'+k,colors[k]))).join('')+btn('save-palette','保存配色预设','save','','soft'))+
 section('文字与资源',row('默认字体',selectField('canvas.font',cv.font,fontChoices))+row('默认图标',selectField('canvas.quality',cv.quality,[['src','本地修复版'],['raw','透明原图']]))+btn('inputs','核对原片','file','','soft'),'',false)
}
const fontChoices=[['NotoSC','Noto Sans SC · 内附'],['Microsoft YaHei','微软雅黑'],['SimHei','黑体'],['SimSun','宋体'],['KaiTi','楷体'],['Arial','Arial']]
const swatch=c=>'<div class="palette">'+['bg','header','header2','empty','known','focus','danger','ink'].map(k=>`<i style="background:${/^#[a-f0-9]{6}$/i.test(c[k])?c[k]:'#000'}"></i>`).join('')+'</div>'
const f=(k,v,type,extra)=>field('obj.'+k,v,type,extra)
const n=(k,v,min=0,max=5000,step=1)=>numberField('obj.'+k,v,min,max,step)
const col=(k,v,ph)=>color('obj.'+k,v||'',ph)
const so=(k,v,choices)=>selectField('obj.'+k,v,choices)
const ch=(k,v,l)=>check('obj.'+k,v,l)
function objectPanel(){
 const r=getSelection()||ref(),o=r.o,pg=currentPage(),P0=P().canvas.palette
 const mode=sw(modes,U.mode,'mode')
 let out=`<div class="pane-title"><div class="row">${icon(r.parent?'diamond':typeIcon(o.type),17)}<strong class="push ellipsis">${esc(U.sel.length>1?'已选择 '+U.sel.length+' 项':Z.desc(r))}</strong>${r.parent?btn('parent',r.parent.name,'back','','tiny soft'):btn('duplicate','','copy','复制','tiny')+btn('delete','','trash','删除','tiny subtle')}</div>${mode}<small class="ellipsis">${atTime()?fmt(tNow())+' · 修改写入时间轴':'编辑作品的初始值'}　${(r.parent?.locked??o.locked)?'位置已锁定':''}</small></div>`
 if(r.parent){
   return out+section('格子内容',row('编号',f('no',o.no))+row('名称',f('label',o.label))+row('图标',so('iconId',o.iconId||'',assetOptions('image','不显示图标')))+
    row('图标版本',so('iconMode',o.iconMode||'',[['','跟随工程'],['raw','原图'],['src','修复版'],['still','静态预览']]))+
    pair(row('分值',f('score',o.score)),row('标签',f('tag',o.tag)))+row('状态',f('state',o.state))+row('去向',area('obj.destination',o.destination,2))+
    pair(ch('revealed',o.revealed,'已揭示'),ch('focus',o.focus,'高亮'))+
    pair(btn('focus','独占焦点','diamond','','soft'),btn('transfer','转入…','arrow','','primary'))+pair(btn('reset-cell','重置格子','undo','','soft'),btn('add-event','新建事件','key','','soft')))+
    section('格子外观',row('底色',col('fill',o.fill,P0.known))+row('文字',col('ink',o.ink,P0.ink))+row('图标缩放',n('iconScale',o.iconScale??1,.1,4,.05))+pair(row('横移',n('dx',o.dx,-5000)),row('纵移',n('dy',o.dy,-5000)))+pair(row('旋转',n('rotation',o.rotation,-360,360)),row('层级',n('z',o.z,-2000)))+row('缩放',n('scale',o.scale??1,.05,6,.05))+row('透明度',n('opacity',o.opacity??1,0,1,.05))+btn('align-cell','恢复网格位置','grid','','soft'))
 }
 const type=o.type
 if(['text','clock','notice'].includes(type)){
   out+=section(type==='clock'?'剧情时间':'文字内容',area('obj.text',o.text,type==='clock'?1:4)+
   `<div class="row">${btn('bold-span','局部加粗','','对选中文字加粗','tiny soft')}${btn('color-span','局部变色','','为选中文字上色','tiny soft')}${ch('bold',o.bold,'加粗')}</div>`+
   row('字体',so('font',o.font||'',[['','跟随工程'],...fontChoices]))+pair(row('字号',n('fontSize',o.fontSize,3,300)),row('行距',n('leading',o.leading??1.4,.5,6,.05)))+
   row('对齐',so('align',o.align||'left',[['left','左对齐'],['center','居中'],['right','右对齐']]))+row('文字颜色',col('ink',o.ink,P0.ink)))
 }
 if(type==='grid'){
  out+=section('网格结构',row('标题',f('name',o.name))+pair(row('列',numberField('grid.cols',o.cols,1,100)),row('行',numberField('grid.rows',o.rows,1,100)))+
   pair(row('格数',numberField('grid.total',o.cells.length,1,1000)),row('间距',n('gap',o.gap,0,80)))+
   row('标题栏高',n('header',o.header,0,500))+row('编号前缀',f('prefix',o.prefix))+row('编号后缀',f('suffix',o.suffix))+
   pair(row('占位符',f('placeholder',o.placeholder)),row('提示',f('emptyTag',o.emptyTag)))+
   pair(ch('beds',o.beds,'床位状态栏'),ch('hideNumbers',o.hideNumbers,'隐藏编号'))+pair(ch('showCount',o.showCount,'显示计数'),ch('progress',o.progress,'进度填充'))+
   (o.showCount?counterForm(o):'')+'<small>行列和格数对本页全程生效</small>')
 }
 if(type==='counter')out+=section('统计',row('卡片名',f('name',o.name))+counterForm(o)+row('单位',f('unit',o.unit)))
 if(type==='image')out+=section('插图',row('图像',so('imageId',o.imageId,assetOptions('image')))+row('适配',so('fit',o.fit||'contain',[['contain','完整显示'],['cover','等比裁切'],['stretch','拉伸']])))
 if(type==='legend')out+=section('图例',row('行数',n('rows',o.rows,1,12))+row('高亮图标',so('active',o.active||'',assetOptions('image')))+btn('legend','排序与增减图例','layers','','soft'))
 const isGrid=type==='grid'
 out+=section('位置与轮廓',pair(row('X',n('x',o.x,-8000)),row('Y',n('y',o.y,-8000)))+pair(row('宽',n('w',o.w,.5,8000,.5)),row('高',n('h',o.h,.5,8000,.5)))+
   row('形状',so('shape',o.shape||(o.radius?'round':'rect'),[['rect','矩形'],['round','圆角矩形'],['ellipse','椭圆'],['polygon','自定多边形']]))+
   (o.shape==='polygon'?pair(btn('vertex+','增加顶点','','','soft'),btn('vertex-','减少顶点','','','soft')):row('圆角',n('radius',o.radius,0,500)))+
   pair(row('角度',n('rotation',o.rotation,-720,720)),row('层级',n('z',o.z,-5000)))+
   pair(row('缩放',n('scale',o.scale??1,.05,10,.05)),row('遮罩',n('mask',o.mask??1,0,1,.05)))+
   pair(ch('hidden',o.hidden,'隐藏'),btn('align','对齐…','align','','soft'))+
   pair(btn('lock',o.locked?'解锁位置':'锁定位置',o.locked?'lock':'unlock','','soft'),btn('animate','添加动画','magic','','soft')),btn('lock','',o.locked?'lock':'unlock','切换锁定','tiny subtle'))
 out+=section('外观',row('填充色',col('fill',o.fill,isGrid?P0.empty:P0.bg))+row('底色不透明度',n('fillAlpha',o.fillAlpha??1,0,1,.05))+
    (isGrid?row('标题栏',col('headerColor',o.headerColor,P0.header))+row('栏标题文字',col('headerInk',o.headerInk,P0.ink))+row('文字',col('ink',o.ink,P0.ink))+row('焦点框',col('highlight',o.highlight,P0.focus))+row('表头字号',n('fontSize',o.fontSize??18,4,120))+pair(row('格名',n('labelSize',o.labelSize??16,4,120)),row('编号',n('numberSize',o.numberSize??14,4,120)))+row('问号字号',n('placeholderSize',o.placeholderSize??26,4,120))+row('单格圆角',n('cellRadius',o.cellRadius,0,120))+ch('glow',o.glow,'焦点发光'):'')+
   row('边框色',col('stroke',o.stroke,P0.line))+row('边框宽',n('border',o.border,0,32,.5))+row('整体不透明度',n('opacity',o.opacity??1,0,1,.05))+row('阴影',n('shadow',o.shadow,0,60))+
   btn('follow','恢复跟随全局','undo','','soft'))
 return out
}
function counterForm(o){
 return row('模式',so('mode',o.mode||'manual',[['manual','手动填写'],['auto','自动汇总']]))+
  (o.mode==='auto'?row('来源',so('group',o.group||o.id,currentPage().objects.filter(g=>g.cells).map(g=>[g.id,g.name])))+row('状态筛选',f('filter',o.filter,'text','placeholder="已揭示且未转出"')):row('数值',f('value',o.value??0)))+
  (o.cells?row('总容量',n('capacity',o.capacity||o.cells.length,1,20000)):'')
}
