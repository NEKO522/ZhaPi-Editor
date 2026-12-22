'use strict'
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const A=require('../src/archive.cjs')
module.exports=async env=>{
 const {run,command,check,val,reset,menu,delay,poll,click,submit,close,open,idle,take,change,shot,pngs,root,bench,store,setSave,setOpen,results}=env
 const v=(k,x)=>val(k,x,"$('#dialogForm')")
 const savefile=(k)=>path.join(bench,k)
 const raw=await run(`(()=>{
  const c=document.createElement('canvas');c.width=780;c.height=960
  const g=c.getContext('2d'),bg=g.createLinearGradient(0,0,540,960)
  bg.addColorStop(0,'#f8f4e9');bg.addColorStop(.54,'#e5f2ee');bg.addColorStop(1,'#b4d8d9')
  g.fillStyle=bg;g.fillRect(0,0,780,960)
  g.strokeStyle='#1455640c';g.lineWidth=1;g.beginPath()
  for(let x=0;x<780;x+=26){g.moveTo(x,0);g.lineTo(x,960)}
  for(let y=0;y<960;y+=26){g.moveTo(0,y);g.lineTo(780,y)}
  g.stroke()
  g.strokeStyle='#135c701d';g.lineWidth=1.3
  for(let i=0;i<27;i++){
    g.beginPath()
    for(let x=0;x<=780;x+=2){const y=500+14*i+75*Math.sin(x*.007+i*.035)+18*Math.sin(x*.026+i*.09);if(x)g.lineTo(x,y);else g.moveTo(x,y)}
    g.stroke()
  }
  g.strokeStyle='#19526822';g.lineWidth=1
  for(const r of [36,73,110,147,184]){g.beginPath();g.arc(622,89,r,0,Math.PI*2);g.stroke()}
  return c.toDataURL().split(',')[1]
 })()`)
 const bg=path.join(root,'examples','潮汐图.png')
 fs.writeFileSync(bg,Buffer.from(raw,'base64'))
 const imagePath=path.join(root,'examples','码头警示.png'),soundPath=path.join(root,'examples','原声09末段.wav')
 await run("desktop.discard().then(()=>loadProject(Z.build('case1',true),U.base)).then(()=>true)")
 await val('p.name','港口值班 · 由血液内科改编')
 await val('pg.name','夜间调度')
 await val('duration','00:12.000')
 await val('scheme','dusk')
 for(const [key,str] of Object.entries({title:'码头调度员',phase:'第 02 次靠泊',clock:'23:30',place:'北港   /   进港航道',quote:'“雾大，\n看不清灯塔。”',body:'对讲机里响起两声短鸣。\n\n一号船正在减速。岸上回报，三号泊位已亮灯。',credit:'夜航记   /   虚构调度日志'})){
    await take('p1.'+key);await val('obj.text',str)
 }
 for(const [k,name] of [['clinic','泊位'],['ward','船只']]){
    await take('p1.'+k);await val('obj.name',name);await val('grid.cols',2);await val('obj.suffix',k==='clinic'?'号位':'号船');await val('obj.emptyTag',k==='clinic'?'待靠':'未连接');await val('obj.beds',false)
 }
 await check('从血液内科布局改为 4+4 码头',`P().template==='case1'&&ref('p1.clinic').o.cells.length===4&&ref('p1.ward').o.name==='船只'&&ref('p1.ward').o.cells.length===4`)
 await take('')
 setOpen([bg,imagePath,soundPath])
 await command('import')
 await poll("P().resources.length===3",70)
 await check('个人图像与短音效导入',`U.assetTab==='personal'&&P().resources[2].duration>=880&&U.base.length===74`)
 const [backgroundId,iconId,soundId]=await run("P().resources.map(a=>a.id)")
 await command('background')
 await val('pg.fit','contain');await val('pg.fit','cover');await val('pg.cropX',.75)
 await check('背景等比裁切',`currentPage().fit==='cover'&&currentPage().backgroundId==='${backgroundId}'&&currentPage().cropX===.75`)
 await click('[data-asset="'+iconId+'"]');await command('source');await open();await v('pair',soundId);await submit()
 await check('新配对只写入本工程',`paired('${iconId}')==='${soundId}'&&paired('face-06')==='cue-06'`)
 await command('library:base')
 await command('kind:audio')
 await click('[data-asset="cue-03"]');await command('add-music')
 await val('clip.assetId','cue-09')
 await open();await check('替换音源时明确显示缺口',`$('#dialogForm').innerText.includes('音源长度不足')`)
 await close();await check('拒绝缩短保留原声',`P().clips[0].assetId==='cue-03'`)
 await val('clip.outMs',10500)
 await val('clip.assetId','cue-04')
 await val('clip.gain',.42);await val('clip.fadeIn',550);await val('clip.fadeOut',1050)
 await check('更换音乐与增益，不自动拉伸',`P().clips[0].assetId==='cue-04'&&P().clips[0].speed===1&&P().clips[0].atMs===0&&P().clips[0].gain===.42`)
 await change("jump(2000)")
 await take('p1.ward.c01')
 await command('library:personal');await command('kind:image')
 await click('[data-asset="'+iconId+'"]');await command('apply-asset')
 await val('obj.label','减速待命')
 await check('个人素材配对试听落点',`getRuntime('p1.ward.c01').o.iconId==='${iconId}'&&P().clips[1].assetId==='${soundId}'&&P().clips[1].atMs===2000`)
 await run(`listen('${soundId}').then(()=>true)`)
 await poll("$('#audition').currentTime>0",30)
 await change(`$('#audition').pause();jump(5200);addEvent([Z.txt('p1.clock','23:41'),Z.txt('p1.quote','“看到了。\\n可以靠岸。”'),Z.txt('p1.body','三号泊位的灯在雾里闪了两下。\\n\\n海面上，一束白光缓缓转向港内。'),Z.cellAction('p1.clinic.c03','引航灯',2,'#cce5dc'),Z.select('p1.clinic.c03')],'三号位亮灯');jump(8600);addEvent([{op:'transfer',target:'p1.ward.c01',to:'p1.clinic.c03',patch:{label:'已靠泊',iconId:'face-07',fill:'#91cdc5'}},Z.select('p1.clinic.c03'),Z.txt('p1.route','01 号船  →  03 号位'),Z.txt('p1.clock','23:56'),Z.txt('p1.body','对讲机安静下来。\\n三号泊位的灯由黄转绿。')],'靠泊完成')`)
 await run('preflight(false).then(()=>true)')
 console.log('Dock issues',await run("U.errors"))
 await check('码头素材与文案预检',`U.errors.every(w=>w.level!=='error')&&P().events.length>=3`)
 await poll("!U.recoveryPending",20);await delay(1350)
 await check('修改后自动存档',"(async()=>!!(await desktop.boot()).restore)()")
 const save=async(name,action)=>{
   setSave(name)
   if(action==='save')await command('save');else await menu(action)
   await poll("$('#toasts').innerText.includes('"+name+"')",120)
 }
 await save('dock.zhp','save')
 await save('dock-packed.zhp','pack')
 const packed=fs.readFileSync(savefile('dock-packed.zhp')),plain=fs.readFileSync(savefile('dock.zhp'))
 assert(!packed.includes(Buffer.from(root)))
 const pack=A.unpack(packed);assert(pack.files.size>95&&pack.bad.length===0);assert.equal(A.unpack(plain).files.size,3)
 const moved=savefile('换机测试')
 fs.mkdirSync(moved,{recursive:true})
 const dest=path.join(moved,'泊位副本.zhp')
 fs.copyFileSync(savefile('dock-packed.zhp'),dest)
 setOpen([dest]);await menu('open');await poll("U.file==='泊位副本.zhp'",90)
 await change("jump(9500)")
 await check('打包、异目录重开、验证原配对与默认库',`U.missing.size===0&&getRuntime('p1.clinic.c03').o.label==='已靠泊'&&paired('${iconId}')==='${soundId}'&&U.base.length===74&&Z.build('case1').pages[0].objects.find(o=>o.id==='p1.ward').cells.length===8`)
 await change("$('#toasts').replaceChildren()");await delay(680)
 await shot('dock-converted')
 const damaged=A.unpack(plain);damaged.files.delete(damaged.data.project.resources[2].src)
 fs.writeFileSync(savefile('missing.zhp'),A.pack(damaged.data,damaged.files))
 setOpen([savefile('missing.zhp')]);await menu('open');await poll("U.file==='missing.zhp'")
 await run('preflight().then(()=>true)')
 await check('缺失个人声音定位',`U.missing.has('${soundId}')&&U.errors.some(w=>w.kind==='resource')`)
 setOpen([soundPath]);await run(`relink('${soundId}').then(()=>true)`)
 await check('重连个人声音',`U.missing.size===0&&!U.errors.some(w=>w.kind==='resource')`)
 await run("desktop.discard().then(()=>true)");await reset('short')
 const compare=async key=>{
   const samples=await run(`(async()=>{
     const p=P(),samples=[],c=$('#picture')
     await U.r.prepare(p)
     for(const t of [...new Set([0,...p.events.map(e=>e.atMs),Math.floor(p.duration/2),p.duration-1])]){
       jump(t)
       const pixels=c.getContext('2d').getImageData(0,0,c.width,c.height).data
       const sha256=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',pixels))).map(x=>x.toString(16).padStart(2,'0')).join('')
       samples.push({...Z.inspect(p,t),sha256,png:c.toDataURL().split(',')[1]})
     }
     jump(0)
     return samples
   })()`)
   for(const row of samples){
     fs.writeFileSync(savefile('preview-'+key+'-'+row.atMs+'.png'),Buffer.from(row.png,'base64'))
     delete row.png
   }
   fs.writeFileSync(savefile('preview-'+key+'.json'),JSON.stringify(samples,null,2))
   const encoded=JSON.parse(fs.readFileSync(savefile(key+'.check.json'))).samples
   assert.deepEqual(samples.map(r=>r.sha256),encoded.map(r=>r.sha256))
   results.push(key+' 预览与编码前画布所有事件、首帧、中段和尾帧逐像素一致')
 }
 await compare('short')
 const exportAs=async(key,type,abort=false)=>{
    setSave(key)
    await command('export');await open()
    await v('type',type)
    await submit()
    if(abort){
      await poll("!!$('#meter')&&$('#dialog').open",20)
      await close()
      await poll("!U.progress",75)
      return
    }
    await poll("$('#dialog').open&&$('#dialogForm').innerText.includes('导出完成')",480)
    await shot('export-'+type)
    await close()
    if(type==='mp4'){
      const probe=JSON.parse(require('node:child_process').execFileSync(path.join(root,'vendor','ffprobe.exe'),['-v','error','-of','json','-show_streams',savefile(key)],{windowsHide:true}))
      assert.deepEqual(probe.streams.map(s=>s.codec_name),['h264','aac'])
      assert.equal(Number(probe.streams[0].nb_frames),435)
      for(const s of probe.streams)assert(Math.abs(Number(s.duration)-14.5)<.001)
    }else assert(A.readPlayer(savefile(key)).files.size>1)
    results.push('编辑器导出 '+type.toUpperCase())
 }
 fs.writeFileSync(savefile('cancel.mp4'),'existing')
 await exportAs('cancel.mp4','mp4',true)
 assert.equal(fs.readFileSync(savefile('cancel.mp4'),'utf8'),'existing');results.push('取消导出保留原有文件')
 await exportAs('ui-short.mp4','mp4')
 await exportAs('ui-short.exe','exe')
 const single=A.readPlayer(savefile('ui-short.exe'))
 assert(!single.bad.length)
 const token=JSON.stringify(single.data)
 assert(!token.includes('providers.json')&&!token.includes('secret')&&!token.includes('MCP')&&!token.includes('no-real-credential'))
 await save('ui-short.zhp','save')
 setOpen([savefile('shape.zhp')]);await menu('open');await poll("U.file==='shape.zhp'")
 await compare('shape')
 await change("jump(5400);selectObject('p1.clinic');$('#toasts').replaceChildren()")
 await delay(550);await shot('shape-verified')
 await reset('case2')
 await take('p1.clinic')
 await val('obj.w',100)
 await run("preflight().then(()=>true)")
 await check('过小分区可定位',`U.errors.some(w=>w.id==='p1.clinic')`)
 await command('undo')
 await run("preflight().then(()=>true)")
 await check('撤销后过小分区警告消除',`!U.errors.some(w=>w.id==='p1.clinic')`)
 await reset('case2')
}

