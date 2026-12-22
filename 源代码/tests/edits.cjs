'use strict'
const assert=require('node:assert/strict'),test=require('node:test')
const Z=require('../src/core');for(const n of ['model','templates','stories','commands'])require('../src/'+n)
const lib=require('../assets/library.json')
const example=require('../docs/联调示例.json').params.arguments.commands
test('文档中的离线联调 · 先审阅再提交，重复确认不重复建事件',()=>{
 const h=new Z.History(Z.build('case1',true),lib)
 const offer=h.propose(example,h.revision)
 assert.equal(h.p.events.length,0)
 assert.equal(offer.summary.length,3)
 h.apply(offer.id,offer.revision,true)
 assert.equal(h.apply(offer.id,offer.revision,true).duplicate,true)
 assert.equal(h.p.events.length,2)
 assert.equal(Z.inspect(h.p,5200).active[0].id,'cue-test')
 assert.match(Z.evaluate(h.p,8100).refs.get('p1.clinic.c02').o.destination,/07/)
 assert.equal(Z.inspect(h.p,8000).focus[0],'p1.ward.c07')
 assert.ok(h.undo());assert.equal(h.p.clips.length,0);assert.equal(h.p.events.length,0)
})
test('缩减保留的分区 · 引用迁移需显式选择',()=>{
 const h=new Z.History(Z.build('short'),lib)
 const resize={op:'resizeGrid',target:'p1.ward',cols:3,rows:2,count:6}
 assert.throws(()=>h.propose([resize]),/migrateTo/)
 assert.equal(Z.index(h.p).get('p1.ward').o.cells.length,8)
 const plan=h.propose([{...resize,migrateTo:'p1.ward.c06'}])
 h.apply(plan.id,plan.revision,true)
 assert.equal(Z.index(h.p).get('p1.ward').o.cells.length,6)
 assert.equal(Z.inspect(h.p,8000).focus[0],'p1.ward.c06')
 assert.ok(h.undo());assert.equal(Z.inspect(h.p,8000).focus[0],'p1.ward.c07')
})
test('拒绝、版本过期和撤销后旧提案均不生效',()=>{
 const h=new Z.History(Z.build('case1',true),lib)
 const p=h.propose(example)
 assert.throws(()=>h.apply(p.id,p.revision,false),/CANCELLED/)
 assert.throws(()=>h.apply(p.id,p.revision,true))
 const q=h.propose(example)
 h.change('改名',x=>x.name='新名称')
 assert.throws(()=>h.apply(q.id,q.revision,true),/STALE_REVISION/)
 h.undo()
 assert.throws(()=>h.apply(q.id,q.revision,true),/STALE_REVISION/)
 assert.equal(h.p.events.length,0)
})
test('未登记属性、无效资源和越界编辑整批回滚',()=>{
 const h=new Z.History(Z.build('case1',true),lib)
 const original=JSON.stringify(h.p)
 for(const patch of [{file:'some.txt'},{iconId:'missing-face'},{x:Infinity},{width:-200},{id:'bad'},{type:'cell'},{constructor:'modified'}]){
   assert.throws(()=>h.propose([...example,{op:'patch',target:'p1.clinic.c02',patch}]),JSON.stringify(patch))
   assert.equal(JSON.stringify(h.p),original)
 }
 assert.equal(h.offers.size,0)
})
test('范围数据 · 只给出所选正文及区间内事件，不带媒体路径',()=>{
 const p=Z.build('short')
 const q=Z.context(p,lib,5200,'p1.body',{mode:'object',startMs:4800,endMs:7900})
 assert.deepEqual(q.objects.map(o=>o.id),['p1.body'])
 assert(q.objects[0].text)
 assert.equal(q.events.length,1)
 assert(!q.assets.some(a=>a.src||a.raw||a.path||a.hash))
})

