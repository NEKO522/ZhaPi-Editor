'use strict'
// One-time, additive delivery. A different existing file always stops the operation.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict')
const origin=path.resolve(__dirname,'..','release')
const destination=path.resolve('E:/AI/小工具、游戏/扎啤医院模板')
const allowed=['编辑器','成品','分段工程保存','说明与验收','源代码']
const action=process.argv[2]||'--check'
if(!['--publish','--check','--verify'].includes(action))throw Error('参数无效')
const digest=f=>{
 const h=crypto.createHash('sha256'),fd=fs.openSync(f,'r'),buf=Buffer.alloc(1<<20)
 try{let n=0;while((n=fs.readSync(fd,buf,0,buf.length,null))>0)h.update(buf.subarray(0,n))}finally{fs.closeSync(fd)}
 return h.digest('hex')
}
function checkFolder(d){
 const stat=fs.lstatSync(d)
 if(stat.isSymbolicLink()||!stat.isDirectory())throw Error('目录不是普通文件夹 '+d)
 if(path.resolve(fs.realpathSync.native(d)).toLowerCase()!==d.toLowerCase())throw Error('目标为重解析路径 '+d)
}
function under(parent,file){
 const r=path.relative(parent,file)
 if(!r||r==='..'||r.startsWith('..'+path.sep)||path.isAbsolute(r))throw Error('路径不在指定目录 '+file)
}
checkFolder(destination)
const input=path.join(destination,'素材')
checkFolder(input)
const originals=JSON.parse(fs.readFileSync(path.join(origin,'编辑器','程序文件','resources','app','assets','inputs.json'),'utf8'))
assert.equal(originals.length,5)
for(const file of originals){
 if(file.name!==path.basename(file.name))throw Error('输入文件名无效')
 assert.equal(digest(path.join(input,file.name)),file.sha256,'输入版本已改变 '+file.name)
}
const book=path.join(destination,'Codex_扎啤医院模板_开发任务书.md')
const bookDigest=digest(book)
const files=[],folders=new Set()
let bytes=0,add=0
function scan(s,d){
 under(origin,s);under(destination,d)
 const st=fs.lstatSync(s)
 if(st.isSymbolicLink())throw Error('来源有链接 '+s)
 const exists=fs.existsSync(d)
 if(st.isDirectory()){
    if(exists)checkFolder(d)
    else folders.add(d)
    for(const sub of fs.readdirSync(s).sort())scan(path.join(s,sub),path.join(d,sub))
    return
 }
 if(!st.isFile())throw Error('来源不是文件 '+s)
 const sha=digest(s)
 if(exists){
   const other=fs.lstatSync(d)
   if(!other.isFile()||other.isSymbolicLink()||st.size!==other.size||sha!==digest(d))throw Error('保留原有文件，未覆盖 '+d)
 }else add++
 bytes+=st.size
 files.push({s,d,exists,sha,bytes:st.size})
}
for(const dir of allowed)scan(path.join(origin,dir),path.join(destination,dir))
assert(files.length>500)
if(action==='--verify'&&add)throw Error('交付缺少 '+add+' 个文件')
console.log('输入摘要 5/5 一致，交付文件',files.length,'新增',add,'字节',bytes)
if(action==='--publish'){
 for(const d of folders){
    checkFolder(path.dirname(d))
    if(!fs.existsSync(d))fs.mkdirSync(d)
    checkFolder(d)
 }
 for(const {s,d,exists} of files){
    if(exists)continue
    checkFolder(path.dirname(d))
    fs.copyFileSync(s,d,fs.constants.COPYFILE_EXCL)
 }
 for(const {d,sha} of files)assert.equal(digest(d),sha,'复制后摘要不符 '+d)
}
if(action!=='--check'){
 for(const file of originals)assert.equal(digest(path.join(input,file.name)),file.sha256,'原件变化 '+file.name)
 assert.equal(digest(book),bookDigest)
 console.log('全部交付文件逐项核对完成，任务书与五份输入未变化。')
}

