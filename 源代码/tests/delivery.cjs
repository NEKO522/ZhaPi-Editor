'use strict'
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const root=path.resolve(process.argv[2]||path.join(__dirname,'../release'))
const app=path.join(root,'编辑器','程序文件','resources','app')
const {Storage}=require(path.join(app,'storage.cjs')),A=require(path.join(app,'archive.cjs'))
const Z=require(path.join(app,'core.js'))
const read=(...items)=>fs.readFileSync(path.join(root,...items))
const json=(...items)=>JSON.parse(read(...items))
const report=json('说明与验收','实测记录','工程逐个重开.json')
const storage=new Storage(path.join(app,'assets'),path.join(app,'..','tools','ffmpeg.exe'))
assert.equal(storage.base.length,74)
const results=[]
for(const row of report){
 const buf=read(row.file)
 assert.equal(A.digest(buf),row.sha256)
 const {project,library,bad}=storage.open(buf)
 assert(!bad.length&&!library.some(x=>x.missing))
 Z.assertValid(project,storage.base)
 assert.equal(project.pages.length,row.pages)
 assert.equal(project.events.length,row.events)
 assert.equal(project.clips.length,row.clips)
 const first=Z.inspect(project,0),last=Z.inspect(project,project.duration-1)
 results.push({file:row.file,hasTimeline:Boolean(project.events.length||project.clips.length),first:first.pageName,last:last.pageName,duration:project.duration})
}
assert.equal(results.length,13)
assert.equal(results.filter(x=>x.hasTimeline).length,9)
const pair=json('说明与验收','双导出对照.json')
for(const [i,record] of pair.entries()){
 const basename=['01_收治演示','02_梯形门诊'][i]
 const file=path.join(root,'成品',basename+'.exe')
 const pkg=A.readPlayer(file)
 assert(!pkg.bad.length)
 assert.equal(A.digest(pkg.files.get('story.wav')),record.mixPCM)
 assert.equal(A.digest(read('成品',basename+'.mp4')),record.mp4SHA256)
 assert.equal(A.digest(read('分段工程保存',basename+'.zhp')),record.projectSHA256)
 assert.equal(A.digest(read('成品',basename+'.exe')),record.exeSHA256)
 assert.equal(pkg.data.project.duration,record.mediaMs)
}
for(const a of storage.base){
 for(const [k,hash] of [[a.src,a.hash],[a.raw,a.rawHash]])if(k&&hash)assert.equal(A.digest(fs.readFileSync(path.join(app,'assets',k))),hash,'资源校验失败 '+k)
}
for(const f of ['MCP示例.json','联调示例.json','逐段音频比对.json'])json('说明与验收',f)
for(const [folder,items] of [['说明与验收',['智能体接入.md','离线复测.md','素材说明与待核.md','设计与工程约定.md']],['源代码',['README.md']]]){
 for(const f of items){
  const data=read(folder,f).toString('utf8')
  for(const m of data.matchAll(/\[[^\]]+\]\(([^)]+)\)/g)){
    if(/^https?:/i.test(m[1]))continue
    const link=path.resolve(root,folder,m[1].split('#')[0])
    assert(fs.existsSync(link),f+' → '+m[1])
  }
 }
}
const mf=path.join(root,'说明与验收','交付文件校验.json')
let checked=0
if(fs.existsSync(mf)){
 const m=JSON.parse(fs.readFileSync(mf))
 for(const row of m.files){
   const file=path.resolve(root,row.file)
   assert(!path.relative(root,file).startsWith('..'))
   assert.equal(fs.statSync(file).size,row.bytes,file)
   assert.equal(A.digest(fs.readFileSync(file)),row.sha256,file)
   checked++
 }
 assert.equal(checked,m.total)
}
console.log(JSON.stringify({ok:true,checked,projects:results.length,editable:results.filter(x=>x.hasTimeline).length,library:storage.base.length,players:pair.length}))

