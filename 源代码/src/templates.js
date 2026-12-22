'use strict';
(function(Z){
const {text:T,grid:G,clip,event,fresh,num,palette,clone,remap}=Z
const face=n=>'face-'+num(n)
const txt=(target,value)=>({op:'setText',target,value})
const patch=(target,patch)=>({op:'patch',target,patch})
const anim=(target,patch,durationMs,fromPatch)=>({op:'animate',target,patch,fromPatch,durationMs,ease:'smooth'})
const select=target=>({op:'focus',exclusive:'page',target})
const cell=(target,label,n,fill='',more={})=>({op:'setCell',target,patch:{label,iconId:n?(typeof n==='number'?face(n):n):'',fill,...more}})
const id=(g,n)=>'p1.'+g+'.c'+num(n)
const C=n=>id('clinic',n), W=n=>id('ward',n),B=n=>id('port',n),S=n=>id('ship',n)
const ink='#101c21',red='#914f53',dark='#1b1a28',maroon='#714452'
function common(p,title,phase,clock,sub,quote,body){
 const pg=p.pages[0]
 const add=(...x)=>pg.objects.push(...x)
 add(T('p1.lead','引题','假如你是今天的',27,16,474,35,22),
     T('p1.title','职业标题',title,26,50,540,55,36,true,{weight:900}),
     T('p1.phase','阶段',phase,508,16,185,30,16,true,{align:'right'}),
     {...T('p1.clock','剧情时间',clock,478,50,215,44,25,true,{align:'right'}),type:'clock'},
     {id:'p1.line',type:'line',name:'页眉横线',x:27,y:110,w:666,h:2,locked:true},
     T('p1.place','地点',sub,28,122,425,34,19,true,{ink:'#33505b'}),
     T('p1.quote','引语',quote,28,164,238,80,28,true,{leading:1.36}),
     {id:'p1.rule',type:'line',name:'引语下划线',x:28,y:249,w:231,h:1.4,locked:true},
     T('p1.diagnosis','诊断与分数','',28,257,232,63,21,true),
     T('p1.body','正文',body,28,260,233,419,21,false,{leading:1.53}),
     T('p1.route','去向','',28,698,251,81,18,true,{ink:'#31535c'}),
     {id:'p1.legend',name:'图例',type:'legend',x:27,y:809,w:666,h:98,items:Array.from({length:33},(_,i)=>face(i+1)),rows:2,locked:true},
     T('p1.credit','页脚','虚构教学病例',28,922,665,30,14,false,{ink:'#4d6a74'}))
 return add
}
function scene(clock,phase,place,quote,diagnosis,body,route='',tall=false){
 const y=tall?278:243, lines=diagnosis?diagnosis.split('\n').length:0
 return [txt('p1.clock',clock),txt('p1.phase',phase),txt('p1.place',place),patch('p1.quote',{text:quote,fontSize:25,h:y-163}),patch('p1.rule',{y}),
  patch('p1.diagnosis',{y:y+8,text:diagnosis,fontSize:20}),patch('p1.body',{y:y+13+lines*29,text:body,fontSize:20,h:680-y-lines*29,leading:1.49}),txt('p1.route',route)]
}
function hospital(eight=false){
 const p=fresh(eight?'血液内科 · 交班':'医院 · 精神科')
 p.template=eight?'case1':'case2'
 p.duration=eight?26000:22000
 p.pages[0].name=eight?'门诊与病房':'早班'
 const add=common(p,eight?'血液内科一线医生':'精神科一线医生',eight?'门诊 · 病房':'早班开始','08:00',eight?'上午门诊  /  下午病房':'门诊    /    病房    /    会诊',eight?'上午门诊，\n下午查房。':'上午出门诊，\n下午接病房。',eight?'你是今天的血液内科一线医生。第一位患者扶着腰，慢慢坐了下来。':'第一位患者坐下，递来\n一叠心脏检查报告。')
 add(G('p1.clinic','门诊',284,169,405,271,3,2,{suffix:'号',emptyTag:'候诊'}),
     G('p1.ward','病房',284,454,405,287,eight?4:3,2,{suffix:'床',beds:true,headerKey:'header2'}))
 if(eight){
  add({id:'p1.slide',name:'血涂片',type:'image',imageId:'slide',x:284,y:470,w:351,h:268,hidden:true,locked:true},
   T('p1.source','插图署名','E Osaro · CC BY-SA 4.0',28,750,490,40,14,false,{hidden:true,ink:'#45636a'}))
  for(const [i,name] of ['新入院','在院','病危','死亡'].entries())add({id:'p1.stat'+i,name,type:'counter',mode:'manual',value:0,unit:' 人',x:28+i%2*119,y:340+Math.floor(i/2)*68,w:109,h:58,fontSize:23,locked:true,hidden:true})
  add(T('p1.log','交班日志','',28,490,237,274,17,false,{hidden:true,leading:1.5}))
 }
 return p
}
function track(p,at,no,length,track='music',details={}){
 const c=clip('cue-'+num(no),at,length,{id:'clip'+num(p.clips.length+1),track,gain:track==='music'?.43:.63,fadeIn:track==='music'?120:12,fadeOut:track==='music'?240:40,...details})
 p.clips.push(c)
 return c
}
function schedule(p,t,name,actions,lane='cell',more={}){
 const e=event(t,name,actions,{id:'ev'+num(p.events.length+1),track:lane,...more})
 p.events.push(e)
 return e
}
const go=(target,more={})=>({op:'goPage',target,reset:true,...more})
const play=c=>({op:'playClip',clipId:c.id})
function short(){
 const p=hospital(true)
 p.name='收治演示 · 门诊 02 到病房 07';p.duration=14500
 const second=remap(p.pages[0],new Map([...Z.index(p).keys()].map(k=>[k,k.replace(/^p1/,'p2')])))
 second.name='交接记录';p.pages.push(second)
 const ref=Z.index(p)
 Object.entries({clock:'次晨 08:00',phase:'次晨交班',place:'交接记录  /  07床',quote:'夜间平稳，\n等待复查。',body:'门诊 02 已完成转入。\n交班时，病房 07 的记录仍然保留。',route:'门诊02号 → 病房07床'}).forEach(([key,v])=>ref.get('p2.'+key).o.text=v)
 track(p,0,4,4700,'music',{fadeOut:500})
 const snd=track(p,5000,6,4300,'music',{trigger:true,gain:.56,fadeOut:600})
 const ding=track(p,8000,9,2820,'sfx',{inMs:1930,trigger:true})
 const show=schedule(p,5000,'揭示门诊 02',[...scene('09:47','上午门诊','门诊叫号  /  02号','“这半年，经量比\n以前多了一倍。”','缺铁性贫血：−6\n铁蛋白 [#b51e2e]5[/] μg/L','检查结果已经送到。病房 07 正在准备接收。'),cell(C(2),'缺铁性贫血',6,'',{score:'−6'}),select(C(2)),play(snd)])
 const move=schedule(p,8000,'收治至病房 07',[{op:'transfer',target:C(2),to:W(7),patch:{fill:'#c3e0dd'}},select(W(7)),txt('p1.clock','10:15'),txt('p1.route','门诊02号 → 病房07床'),txt('p1.body','病房 07 已接收。\\n转床记录保留在门诊原位。'.replace('\\n','\n')),play(ding)])
 schedule(p,11000,'次晨交班',[go('p2',{stopMusic:true,inherit:[{from:C(2),to:'p2.clinic.c02'},{from:W(7),to:'p2.ward.c07'}]})],'page')
 p.macros=[{id:'admit',name:'收治',actions:clone(move.actions),clips:[clone(ding)]}]
 return p
}
function case1(){
 const p=hospital(true)
 track(p,0,3,6500);track(p,6600,1,6100);track(p,12900,6,9000);track(p,21900,8,4030)
 schedule(p,1900,'首位患者转床',[cell(C(1),'多发溶骨性病变',23,maroon),{op:'transfer',target:C(1),to:W(7)},select(W(7))])
 schedule(p,4200,'门诊 02 · 缺铁性贫血',[...scene('09:47','门诊 · 病房','门诊叫号  /  02号','“这半年，经量比\n以前多了一倍。”','缺铁性贫血：−6\n铁蛋白 [#b51e2e]5[/] μg/L','月经过多伴明确缺铁，开始补铁，安排妇科评估出血原因，并复查血红蛋白。'),cell(C(2),'缺铁性贫血',6,'#dfe6f3'),select(C(2))])
 schedule(p,7600,'血涂片替换病房',[...scene('11:36','门诊 · 病房','门诊叫号  /  04号','涂片上，\n血小板聚成团了。','假性血小板减少：−1\n换管重抽','复测后，血小板计数为 [#b51e2e]186[/] × 10⁹/L。'),cell(C(4),'假性血小板减少',1,'#efeed9'),select(C(4)),{op:'hide',target:'p1.ward'},{op:'show',target:'p1.slide'},{op:'show',target:'p1.source'}],'image')
 schedule(p,10400,'恢复病房',[{op:'show',target:'p1.ward'},{op:'hide',target:'p1.slide'},{op:'hide',target:'p1.source'},...scene('12:06','门诊 · 病房','门诊叫号  /  06号','血小板正常，\nINR 却高达 6.2。','出血伴凝血异常：−77','家属说最近换了药，医生安排住院观察。','门诊06号 → 病房08床'),cell(C(6),'出血伴凝血异常',26,dark),select(C(6)),cell(W(2),'大细胞性贫血',17,maroon),cell(W(6),'疑似 APL',30,'#111111')])
 schedule(p,13300,'交班',[{op:'transfer',target:C(6),to:W(8)},...scene('17:00','交接班','交班  /  门诊转病房','特殊交班\n06床病重患者','上午门诊 03 号','刚输过冷沉淀和血小板。严密监测病情，一旦出现出血征象，立即到床旁评估。'),cell(W(1),'维生素B12缺乏',11),cell(W(3),'急性髓系白血病',23,maroon),cell(W(4),'肿瘤溶解综合征',29,dark),cell(W(5),'疑似 TTP',31,dark),select(W(6))],'text')
 schedule(p,17000,'次晨统计和夜间日志',[...scene('次晨08:00','次晨交班','次晨交班  /  病房','夜班经过','',''),...[5,4,2,0].map((value,i)=>patch('p1.stat'+i,{value,hidden:false})),{op:'show',target:'p1.log'},...['**18:10　07床**\n骨髓报告证实多发性骨髓瘤。','**19:35　03床**\n转入重症监护。','**20:40　05床**\n确诊并继续换浆。','**21:40　06床**\n清除出血后转入重症监护。'].map(value=>({op:'log',target:'p1.log',value}))],'text')
 schedule(p,21500,'数周后随访',[...scene('数周后','病程随访','出院随访  /  06床','出院这天，\n家人搀着他练走。','APL 诱导后缓解：−45','血象恢复，复查骨髓，达到血液学完全缓解。'),...[0,1,2,3].map(i=>({op:'hide',target:'p1.stat'+i})),{op:'hide',target:'p1.log'},cell(W(6),'APL诱导后缓解',20,maroon),select(W(6))],'text')
 return p
}
const builders={hospital,short,case1}
Object.assign(Z,{builders,common,track,schedule,face,txt,patch,anim,select,cellAction:cell,cellId:id,go,scene})
})(typeof module!=='undefined'?require('./core'):globalThis.Z)
