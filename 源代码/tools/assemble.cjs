'use strict'
const {fs,path,root,names,read}=require('./presentation.cjs')
const assert=require('node:assert/strict')
const {Storage}=require('../src/storage.cjs'),Z=require('../src/core')
require('../src/templates');require('../src/stories')
const A=require('../src/archive.cjs')
process.chdir(root)
const target=path.join(root,'release')
const editor=path.join(target,'编辑器'),films=path.join(target,'成品'),projects=path.join(target,'分段工程保存'),docs=path.join(target,'说明与验收'),source=path.join(target,'源代码')
const proof=path.join(docs,'实测记录')
function make(dir){fs.mkdirSync(dir,{recursive:true});return dir}
function copy(a,b){
 if(fs.lstatSync(a).isSymbolicLink())throw Error('不复制链接 '+a)
 if(fs.statSync(a).isDirectory()){
   make(b)
   for(const v of fs.readdirSync(a))copy(path.join(a,v),path.join(b,v))
 }else{
   make(path.dirname(b))
   fs.copyFileSync(a,b)
 }
}
function writeSame(file,buf){
 if(!fs.existsSync(file)||!fs.readFileSync(file).equals(buf))fs.writeFileSync(file,buf)
}
for(const dir of [films,projects,docs,proof,source])make(dir)
assert(fs.existsSync(path.join(editor,'扎啤医院模板.exe')))
const program=path.join(editor,'程序文件','resources','app')
for(const f of fs.readdirSync('src'))assert(fs.readFileSync(path.join('src',f)).equals(fs.readFileSync(path.join(program,f))),'请重新构建程序 '+f)
const st=new Storage(path.join(program,'assets'),path.join(editor,'程序文件','resources','tools','ffmpeg.exe'))
assert.equal(st.base.length,74);assert(!st.base.some(x=>x.missing))
const tests=read('docs/双导出对照.json'),measures=read('docs/编码与同步.json')
const digestFile=f=>A.digest(fs.readFileSync(f))
const inventory=[]
function checkProject(file,key,template=false){
 const {project:p,library,bad}=st.open(fs.readFileSync(file))
 assert.equal(bad.length,0,file)
 assert(!library.some(a=>a.missing),file)
 Z.assertValid(p,st.base)
 const expected=read('bench/'+key+'.check.json')
 assert.equal(p.duration,expected.settings.duration,file)
 if(template)assert(!p.events.length&&!p.clips.length&&!p.macros.length)
 if(!template)for(const s of expected.samples){
   const now=Z.inspect(p,s.atMs)
   assert.equal(now.page,s.page)
   assert.deepEqual(now.focus,s.focus)
   assert.deepEqual(now.active,s.active)
 }
 inventory.push({file:path.relative(target,file).replaceAll('\\','/'),name:p.name,pages:p.pages.length,durationMs:p.duration,template,events:p.events.length,clips:p.clips.length,personal:p.resources.length,bad,sha256:digestFile(file)})
 return p
}
for(const [key,name] of Object.entries(names)){
 const b=key==='short'?'ui-short':key
 const movie='bench/'+b+'.mp4'
 const hash=measures.find(x=>x.file===key+'.mp4').sha256
 assert.equal(digestFile(movie),hash,key)
 const out=key.startsWith('long')?proof:films
 copy(movie,path.join(out,name+'.mp4'))
 if(!['hd','long30'].includes(key)){
   const projectName=key==='long27'?'09_长程同步测试':name
   const dst=path.join(projects,projectName+'.zhp')
   const file='bench/'+(key==='converted'?'dock-packed':b)+'.zhp'
   copy(file,dst)
   const p=checkProject(dst,key)
   if(key.startsWith('case')){
     const clean=Z.clone(p);clean.events=[];clean.clips=[];clean.macros=[];clean.revision=0
     const dst=path.join(make(path.join(projects,'四套布局模板')),name.slice(3)+'.zht')
     writeSame(dst,st.saveBuffer(clean))
     checkProject(dst,key,true)
   }
 }
 const compare=tests.find(x=>x.key===key)
 if(compare){
  assert(compare.continuous.complete)
  assert.equal(compare.mp4SHA256,hash)
  assert.equal(compare.projectSHA256,digestFile(path.join(projects,name+'.zhp')))
  assert.equal(compare.exeSHA256,digestFile('bench/'+b+'.exe'))
  copy('bench/'+b+'.exe',path.join(films,name+'.exe'))
 }
}
assert.equal(inventory.length,13)
copy('examples',path.join(projects,'导入练习'))
for(const f of fs.readdirSync('docs')){
 if(['help','使用说明.html','第三方组件.txt'].includes(f))copy(path.join('docs',f),path.join(editor,f==='help'?'使用图解':f))
 else copy(path.join('docs',f),path.join(docs,f))
}
for(const f of fs.readdirSync('bench')){
 if(/^(?:(?:case[1-4]|long27|long30|shape|short|hd|motion|converted)\.check|player-(?:case3|motion|short|shape)|continuous|agent-check|studio-report(?:-io)?|ledger-check|source09(?:-fit)?|AB09|cuts)\.json$/.test(f)||/^preview-(?:short|shape)(?:-\d+\.png|\.json)$/.test(f)||['core.tap','dock-converted.png','shape-verified.png','review-ai.png','rebuild.json','manual-verified.json'].includes(f)){
   copy(path.join('bench',f),path.join(proof,f))
 }
}
for(const k of ['case3','motion']){
 const demo=read('bench/player-'+k+'.json'),test=read('bench/'+k+'.check.json')
 assert(demo.playback.complete&&demo.playback.controls)
 assert.equal(demo.playback.end,test.settings.duration)
 for(const c of demo.checks)assert.equal(test.samples.find(s=>s.atMs===c.atMs).sha256,c.sha256)
 assert.equal(A.digest(A.readPlayer('bench/'+k+'.exe').files.get('story.wav')),test.mixSha)
}
fs.writeFileSync(path.join(proof,'工程逐个重开.json'),JSON.stringify(inventory,null,2))
for(const f of ['src','tests','examples','build.ps1','retest.ps1','README.md'])copy(f,path.join(source,f))
for(const f of fs.readdirSync('tools'))if(/\.(?:py|cjs|cs|html)$/.test(f))copy(path.join('tools',f),path.join(source,'tools',f))
for(const f of fs.readdirSync('docs'))if(f==='help'||['使用说明.html','第三方组件.txt','逐段音频比对.json','原片观察点.json','原件清单.json','联调示例.json','MCP示例.json','智能体接入.md','离线复测.md','设计与工程约定.md'].includes(f))copy(path.join('docs',f),path.join(source,'docs',f))
console.log('重开成功',inventory.length,'份工程或模板，导出',fs.readdirSync(films).length,'份成品')

