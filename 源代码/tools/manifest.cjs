'use strict'
const fs=require('node:fs'),path=require('node:path'),{digest}=require('../src/archive.cjs')
const root=path.resolve(__dirname,'../release')
const file=path.join(root,'说明与验收','交付文件校验.json')
const rows=[]
function add(dir){
 for(const k of fs.readdirSync(dir).sort()){
  const f=path.join(dir,k)
  if(f===file)continue
  const stat=fs.lstatSync(f)
  if(stat.isSymbolicLink())throw Error('不支持链接 '+k)
  if(stat.isDirectory())add(f)
  else rows.push({file:path.relative(root,f).replaceAll('\\','/'),bytes:stat.size,sha256:digest(fs.readFileSync(f))})
 }
}
add(root)
fs.writeFileSync(file,JSON.stringify({description:'发布前生成，覆盖交付包本身。清单自身、原有任务书和素材以及后续实机记录另计。',total:rows.length,files:rows},null,1))
console.log('清单',rows.length,rows.reduce((n,r)=>n+r.bytes,0))

