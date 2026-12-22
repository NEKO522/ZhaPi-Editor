'use strict';
(function(Z){
const {builders,common,track,schedule,face,txt,patch,anim,select,cellAction:cell,cellId:id,go,scene,grid:G,text:T,fresh,num,clone}=Z
const C=n=>id('clinic',n), W=n=>id('ward',n),B=n=>id('port',n),S=n=>id('ship',n)
const red='#914f53',dark='#1b1a28',deep='#151618',maroon='#714452'
function case2(){
 const p=builders.hospital()
 track(p,0,4,4700);track(p,4500,10,5450);track(p,9700,12,3500);track(p,13100,6,8900)
 schedule(p,1800,'门诊 01 · 初诊',[...scene('08:10','上午门诊','门诊叫号   /   01号','“那天车门一关，\n心脏都要停了。”','反复心悸、气促：−21','他突然害怕得要命，大口喘气，手指和嘴周发麻。'),cell(C(1),'反复心悸、气促',14,red),select(C(1))])
 schedule(p,3500,'门诊 01 · 复诊',[cell(C(1),'心悸待查',11,'#f0d8df'),txt('p1.clock','08:40')])
 schedule(p,5100,'门诊 05 · 晨起困难',[...scene('11:00','上午门诊','门诊叫号   /   05号','“我十点半就上床\n了，怎么还总赶不\n上早八？”','入睡困难、晨\n起困难：−10','大二学生，近[#ba2626]半年[/]几乎每晚都要到[#ba2626]凌晨三点[/]才睡着。早上七点闹钟响了好几遍也起不来，上课直打盹。','',true),
 ...['惊恐障碍','强迫障碍','疑似双相Ⅱ型障碍','药源性静坐不能','入睡与晨起困难'].map((v,i)=>cell(C(i+1),v,[9,11,17,9,10][i],i===2?red:'')),select(C(5))])
 schedule(p,9800,'病房 03 · 床边评估',[...scene('17:41','病房','床边评估   /   03床','他冲出病房，撞倒了走廊上的护士。','紧张性兴奋：−77','同事赶紧把护士扶到一旁。\n他冲到病区门口，还在往前冲。现场安排专人看护。'),cell(C(5),'睡眠时相延迟',4,'#dce7f0'),cell(C(6),'自闭症伴学者能力',13),cell(W(1),'产后抑郁',27,'#000000'),cell(W(2),'重度抑郁伴自杀意图',30,dark),cell(W(3),'紧张性兴奋',26,dark),select(W(3))])
 schedule(p,14600,'夜班 · 再评估',[...scene('22:28','夜间值班','夜间值班   /   06床','10分钟后，\n拍门声停了。','急性激越缓解：−40','他渐渐安静下来，背靠着墙，慢慢坐到地上，低着头哭了起来。\n你在门外蹲下来，等他开口。'),cell(W(3),'紧张症部分缓解',16,red),cell(W(4),'酒精戒断',17,red),cell(W(5),'替身妄想',21,maroon),cell(W(6),'急性激越缓解',19,maroon),select(W(6))])
 schedule(p,18900,'六周后 · 随访',[...scene('六周后','出院后随访','门诊随访   /   原病房01床','“昨晚，我又给宝宝唱了那首歌。”','产后抑郁恢复期：−8','出院后，她大多能睡到天亮，胃口也慢慢好了。'),cell(W(1),'产后抑郁恢复期',8),cell(W(3),'抗NMDA脑炎',31,dark),cell(W(6),'激越缓解伴幻听',19,maroon),select(W(1))])
 return p
}
function dock(){
 const p=fresh('码头 · 交接班');p.template='case3';p.duration=23800
 p.canvas.palette={...p.canvas.palette,bg:'#e2f8f8',header:'#c6e5e2',known:'#dfe8f2',empty:'#f8fdfa',focus:'#2ab7a5'}
 p.pages[0].name='值守'
 const add=common(p,'码头工人','早班','07:00','码头 · 早班交接','07:00，\n早班交接。','07:00 交接班。核对作业计划、泊位动态、锚地待泊船。\n\n上个班留下的待办，一条一条接。')
 let r=Z.index(p)
 r.get('p1.body').o.y=306;r.get('p1.diagnosis').o.text='早班交接';r.get('p1.credit').o.text='码头值班 · 情景示例'
 const legend=r.get('p1.legend').o;legend.items.push('radiation');legend.radius=8
 const a=G('p1.port','码头',284,165,406,270,2,2,{prefix:'泊位',suffix:'',numberSize:17,placeholderSize:40})
 const b=G('p1.ship','船只',284,451,406,270,2,2,{prefix:'锚地',suffix:'',numberSize:17,placeholderSize:40})
 for(const g of [a,b])g.cells.forEach((c,j)=>c.no=String(j+1))
 add(a,b,{id:'p1.fx',type:'effect',name:'警报边缘',x:0,y:0,w:720,h:960,z:20,opacity:0,locked:true})
 track(p,0,3,8600);track(p,8300,10,4600);track(p,12600,23,5300);track(p,17800,28,6000)
 schedule(p,0,'交班文字淡入',['place','quote','rule','diagnosis','body'].map(k=>anim('p1.'+k,{opacity:1},900,{opacity:.12})),'image')
 schedule(p,4000,'锚地 1 · 等泊',[...scene('08:15','早班','码头 · 锚地','08:15，\n锚地 1 抛锚。','津港 12 · 等泊位','「津港 12」在锚地 1 抛锚，等泊位腾出来。\n\n锚地里的船，一条挨着一条。'),cell(B(1),'靠泊',2),cell(B(2),'卸箱中',8),cell(S(1),'等泊位',4),select(S(1)),patch('p1.legend',{active:face(4)})])
 schedule(p,8800,'泊位 4 · 温度 58°C',[...scene('20:10','晚班','码头 · 特情','20:10，\n复测：58°C。','泊位 4 · 箱温 58°C','夜里又测了一遍。那只箱子，箱壁 58°C。\n\n当晚气温 30 摄氏度。'),cell(B(1),'已离泊',7),cell(B(2),'已离泊',5),cell(B(3),'停工待查',10),cell(B(4),'箱温 58°C',14,red),select(B(4)),cell(S(2),'等泊位',1),cell(S(4),'停航',13,red),patch('p1.legend',{active:face(14)})])
 schedule(p,13000,'23:00 · 火情',[...scene('23:00','晚班','码头 · 火情','23:00，\n撤到外围。','辐射热太高 · 撤出','火势猛烈，辐射热太高，人靠近不了。\n\n指挥员下令撤出。'),cell(B(1),'停工',12,red),cell(B(2),'清离未果',13,red),cell(B(3),'消防进不来',27,deep),cell(B(4),'火势猛烈',31,deep),select(B(4)),patch('p1.legend',{active:face(31)})])
 schedule(p,17600,'00:40 · 偏移与警报',[...scene('00:40','返场','码头 · 救援','00:40，\n防化团进场。','核生化侦检 · 泡沫\n干粉','多个救援小组反复侦检，深入搜救。\n\n现场散落氰化钠，侦检分队先进入。'),...['消防进场','防化团进场','被炸毁','爆炸'].flatMap((v,i)=>[cell(B(i+1),v,[33,27,'radiation','radiation'][i],deep),anim(B(i+1),{rotation:[-12,7,-14,5][i],dx:[-25,19,-4,17][i],dy:[-13,-20,18,13][i],scale:1.02,z:4+i},580)]),select(B(2)),...[1,2,3,4].map(n=>cell(S(n),'受波及','radiation',deep)),anim('p1.fx',{opacity:.9},600),patch('p1.legend',{active:face(27)})],'image')
 schedule(p,21800,'恢复对齐',[...[1,2,3,4].map((n,i)=>anim(B(n),{rotation:0,dx:0,dy:0,scale:1,z:0},700,{rotation:[-12,7,-14,5][i],dx:[-25,19,-4,17][i],dy:[-13,-20,18,13][i],scale:1.02})),anim('p1.fx',{opacity:0},720)],'image')
 return p
}
function emergency(){
 const p=fresh('急诊 · 夜班');p.template='case4';p.duration=24000;p.fps=27
 p.canvas.palette={...palette4(),line:'#30454a'}
 const pg=p.pages[0];pg.name='急诊夜班'
 const bar=(id,name,x,y,w,h,cols,rows,prefix)=>{const g=G('p1.'+id,name,x,y,w,h,cols,rows,{prefix,gap:3,radius:5,cellRadius:3,border:1.35,header:21,fontSize:12,numberSize:9,placeholderSize:15,mode:'manual'});g.cells.forEach((c,i)=>c.no=String(i+1));return g}
 const common4=[
 T('p1.lead','引题','假如你是',36,14,261,31,18,true,{ink:'#c96b13'}),
 T('p1.title','职业标题','xx妇科医院急诊医生',35,38,525,57,35,true,{weight:900}),
 T('p1.heart','标记','♥',7,43,26,42,22,true,{ink:'#c86a14'}),
 T('p1.phase','阶段','接班',573,15,118,26,15,false,{align:'right'}),
 {...T('p1.clock','剧情时间','18:40',520,36,174,54,32,true,{align:'right',weight:900}),type:'clock'},
 {id:'p1.line',name:'分隔线',type:'line',x:26,y:102,w:668,h:2,locked:true},
 {id:'p1.orange',type:'line',name:'时钟装饰线',x:599,y:82,w:95,h:4,ink:'#c76e1d',locked:true},
 T('p1.place','地点','接班',29,119,353,31,16,false,{ink:'#405963'}),
 T('p1.quote','引语','“今晚，你在产科急诊值班。”',27,150,352,43,21,true),
 {id:'p1.hr',type:'line',name:'橙色装饰线',x:27,y:193,w:45,h:2,ink:'#cf741e',locked:true},
 T('p1.body','正文','门诊已经关闭，牌子翻到了“停诊”。\n病房四张床、走廊八个位置、临时区域八个位置——这一夜急诊全部能躺下人的地方。',27,207,342,222,17,false,{leading:1.52}),
 {id:'p1.legend',type:'legend',x:26,y:825,w:668,h:92,name:'图例',rows:2,items:Array.from({length:34},(_,i)=>face(i+1)),radius:12,locked:true},
 T('p1.credit','页脚','情景演绎 · 虚构病例，仅供模板演示',27,924,665,25,13,false,{ink:'#586c6e'}),
 {id:'p1.notice',type:'notice',name:'夜班通知',text:'',x:26,y:762,w:668,h:39,fontSize:15,hidden:true,locked:true,fill:'#171d29',ink:'#ffffff'}]
 pg.objects.push(...common4,
 T('p1.closed','门诊','门诊　·　已关闭',398,120,296,51,16,true,{align:'center',fill:'#445256',ink:'#ffffff',radius:5,leading:3}),
 bar('ward','病房',399,180,294,116,4,1,'病床'),bar('hall','走廊',399,303,294,217,4,2,'走廊'),
 bar('temp','临时区域',399,527,294,217,4,2,'临时'),bar('count','临时停尸区',27,476,339,271,4,5,''))
 const count=pg.objects.at(-1)
 Object.assign(count,{mode:'auto',showCount:true,placeholder:'',header:24})
 const names=['p1',...common4.flatMap(o=>[o.id,...(o.cells||[]).map(c=>c.id)])]
 const stable=new Map(names.map(id=>[id,id.replace(/^p1/,'p2')]))
 const later={map:stable,copy:Z.remap({id:'p1',name:'数日后',objects:common4},stable)}
 const pg2=later.copy;pg2.name='数日后'
 const laterId=k=>later.map.get('p1.'+k)
 p.pages.push(pg2)
 const bed1=bar('later1','焚烧点',399,120,294,233,4,2,'灶')
 const bed2=bar('later2','乱葬坑',399,363,294,382,4,4,'坑')
 Object.assign(bed1,{value:1,capacity:4,showCount:true,progress:true})
 Object.assign(bed2,{value:0,capacity:8,showCount:true,progress:true})
 pg2.objects.push(bed1,bed2)
 for(const [k,v] of Object.entries({phase:'之后',clock:'数日后',place:'焚烧点  /  焚烧3',quote:'“再多一天抗生素，他也许还在。”',body:'他的医保快没了。\n他的名字没有被提起。'}))pg2.objects.find(o=>o.id===laterId(k)).text=v
 const fill=(g,n,v,i)=>cell(id(g,n),v,i,'#181d29')
 track(p,0,6,6400);track(p,6400,15,7300);track(p,13700,17,6000);track(p,19400,23,4600)
 const note=value=>({op:'notice',target:'p1.notice',value:'[#f19a41]在思考[/]　'+value,holdMs:3600})
 schedule(p,4400,'走廊 2 · 通知',[txt('p1.clock','01:35'),txt('p1.phase','走廊'),txt('p1.place','走廊  /  走廊2'),txt('p1.quote','“他说不出话，嘴唇都紫了。”'),txt('p1.body','**慢阻肺急性加重**\n66岁男性，慢阻肺病史，嘴唇青紫。现场只有一台呼吸机。'),fill('ward',1,'产后出血',20),fill('ward',2,'子痫前期',20),fill('hall',1,'出血',17),fill('hall',2,'慢阻肺',22),select(id('hall',2)),fill('count',1,'',33),fill('count',2,'',33),note('制氧机不能停……')])
 schedule(p,9900,'增加临时记录',[...Array.from({length:4},(_,i)=>fill('count',i+3,'',33)),...[8,16,21,20,9,10,22,12].map((n,i)=>fill('temp',i+1,'留观',n))])
 schedule(p,13300,'05:30 · 通知与图例',[txt('p1.clock','05:30'),txt('p1.place','走廊  /  走廊5'),txt('p1.quote','“她坐起来了，说想喝粥。”'),txt('p1.body','**急性腹泻·脱水**\n走廊里有人分了一小碗粥给她。'),fill('hall',5,'腹泻 · 好转',10),select(id('hall',5)),note('今晚总算有一个能笑着离开的人。')])
 schedule(p,18300,'数日后 · 清空并换页',[go(pg2.id),fill('later1',1,'待处理',33),select(id('later1',1))],'page')
 return p
}
function palette4(){return {...Z.palette(),bg:'#edf3ee',header:'#bad4cf',focus:'#df8524',legend:'#0d141d',empty:'#ffffff'}}
function build(key='case2',clean=false){
 let p=key==='blank'?fresh():key==='hospital'?builders.hospital():builders[key]()
 if(clean){p.clips=[];p.events=[];p.macros=[]}
 return p
}
Object.assign(builders,{case2,case3:dock,case4:emergency})
Z.build=build
})(typeof module!=='undefined'?require('./core'):globalThis.Z)
