'use strict'
const {Storage,playerStory,makePlayer}=require('../src/storage.cjs'),Z=require('../src/core'),path=require('node:path'),fs=require('node:fs')
const {readPlayer}=require('../src/archive.cjs')
require('../src/templates');require('../src/stories')
const src=path.resolve(__dirname,'../src'),assets=path.resolve(__dirname,'../assets'),dir=path.resolve(__dirname,'../vendor')
async function run(){
 const st=new Storage(assets,path.resolve(dir,'ffmpeg.exe'))
 const p=process.argv[2]?st.open(fs.readFileSync(process.argv[2])).project:Z.build('short')
 const file=path.resolve(process.argv[3]||'bench/test.exe')
 const mix=await st.sound(p)
 const story=playerStory(st,p,mix)
 makePlayer(file,dir,src,assets,story)
 const result=readPlayer(file)
 if(JSON.stringify(result.data).includes(':\\')||[...result.files.keys()].some(k=>k.includes('key')))throw Error('出现意外的元数据')
 console.log('file',path.basename(file),fs.statSync(file).size,'entries',result.files.size,'mix',mix?.out?.length,'overload',mix?.overloads)
}
run().catch(e=>{console.error(e);process.exitCode=1})
