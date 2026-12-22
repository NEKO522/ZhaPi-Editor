'use strict'
const assert=require('node:assert/strict'),test=require('node:test')
const Z=require('../src/core');for(const n of ['model','templates','stories'])require('../src/'+n)
const lib=require('../assets/library.json')
const state=(p,t,k)=>Z.evaluate(p,t).refs.get(k).o
for(const key of ['case1','case2','case3','case4','short','hospital','blank'])test('所有引用与时长 '+key,()=>{Z.assertValid(Z.build(key),lib)})
test('6+6 初始值和副本彼此独立',()=>{
 const p=Z.build('case2')
 for(const g of p.pages[0].objects.filter(o=>o.cells)){assert.deepEqual(g.cells.map(c=>c.no),['01','02','03','04','05','06']);assert.ok(g.cells.every(c=>!c.revealed));assert.equal(g.cols,3)}
 p.canvas.palette.bg='#000000';p.pages[0].objects.at(-1).cells.length=0
 assert.equal(Z.build('case2').canvas.palette.bg,'#e0f6fa');assert.equal(Z.build('case2').pages[0].objects.at(-1).cells.length,6)
})
test('5 秒揭示、8 秒转床、11 秒继承、回拖三次，无重复音效',()=>{
 const p=Z.build('short'),c='p1.clinic.c02',w='p1.ward.c07'
 const q=Z.clone(p)
 for(let i=0;i<3;i++){
   assert.equal(state(p,4999,c).iconId,undefined)
   assert.equal(state(p,5000,c).iconId,'face-06')
   assert.equal(state(p,7999,c).score,'−6')
   assert.equal(state(p,8000,w).iconId,'face-06')
   assert.match(state(p,8010,c).destination,/07床/)
   assert.equal(Z.inspect(p,8000).active.length,2)
   assert.equal(Z.inspect(p,8890).active.length,1)
   assert.equal(Z.inspect(p,11000).page,'p2')
   assert.equal(state(p,11000,'p2.ward.c07').iconId,'face-06')
   assert.equal(state(p,4999,w).focus,undefined)
 }
 assert.deepEqual(q,p)
})
test('同格多次修改、独立格号、显隐恢复、通知、计数与换页',()=>{
 const p=Z.build('case2')
 assert.deepEqual([0,2300,3600,5500,3300].map(t=>state(p,t,'p1.clinic.c01').iconId),[undefined,'face-14','face-11','face-09','face-14'])
 assert.notEqual(state(p,10340,'p1.clinic.c03').iconId,state(p,10340,'p1.ward.c03').iconId)
 const q=Z.build('case1')
 assert.ok(state(q,8200,'p1.ward').hidden);assert.ok(!state(q,11400,'p1.ward').hidden)
 assert.equal(state(q,9200,'p1.ward.c07').iconId,'face-23')
 const e=Z.build('case4')
 assert.equal(state(e,4400,'p1.count').value,2);assert.equal(state(e,10200,'p1.count').value,6)
 assert.equal(state(e,7999,'p1.notice').hidden,false);assert.equal(state(e,8000,'p1.notice').hidden,true)
 assert.equal(Z.evaluate(e,18750).page.name,'数日后')
})
test('时间区间、遮罩、转动与还原',()=>{
 const p=Z.build('case3')
 assert.equal(state(p,17890,'p1.port.c01').rotation,-6)
 assert.equal(state(p,22500,'p1.port.c01').rotation,0)
 assert.equal(state(p,18180,'p1.port.c01').dx,-25)
 assert.equal(Z.ms('01:02.003'),62003)
})
test('减格前返回受影响事件，修复后能重开',()=>{
 const p=Z.build('short')
 const a=Z.resizeGrid(p,'p1.ward',3,2,6)
 assert.equal(a.length,2)
 assert.equal(Z.index(p).get('p1.ward').o.cells.length,8)
 Z.resizeGrid(p,'p1.ward',3,2,6,'p1.ward.c06')
 Z.assertValid(Z.clone(p),lib)
})
test('按源时钟续播 / 越界与无效引用定位',()=>{
 const p=Z.fresh()
 p.clips.push(Z.clip('cue-06',0,9800,{id:'sound',speed:2,inMs:200}))
 for(const [t,op] of [[1000,'pauseClip'],[2800,'resumeClip'],[3800,'fadeClip']])p.events.push(Z.event(t,op,[{op,clipId:'sound',durationMs:500}]))
 assert.equal(Z.inspect(p,1999).active.length,0)
 assert.equal(Z.inspect(p,3000).active[0].sourceMs,2600)
 assert.equal(Z.inspect(p,4300).active.length,0)
 p.clips[0].outMs=29000;assert.ok(Z.validate(p,lib).some(x=>x.kind==='range'))
 p.clips[0].assetId='no';assert.throws(()=>Z.assertValid(p,lib),/缺少声音/)
})
