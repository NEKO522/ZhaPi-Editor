'use strict'
// No online installer. Restores only the supplied pinned offline dependencies.
const path=require('node:path'),fs=require('node:fs'),cp=require('node:child_process')
const {digest}=require('../src/archive.cjs')
const root=path.resolve(__dirname,'..')
process.chdir(root)
const out=path.join(root,'release','编辑器'),program=path.join(out,'程序文件')
const app=path.join(program,'resources','app'),tools=path.join(program,'resources','tools')
const prior=path.join(root,'..','编辑器','程序文件','resources')
const pins={
 'runtime.zip':'995589212d0daceb6e37e828dcc565765c343aba9bf2b7acbc4f912c8b1be3b3',
 'ffmpeg.exe':'e8de88d0fc5993b76af6337a68f886abc8a052bbbe437b1d2c1b0fde0534582a',
 'ffprobe.exe':'d977e435e402e4004adc4dc4ae9537e5f720d6cefc6ec91e24f6e2de3e26aa5b'
}
const mkdir=dir=>fs.mkdirSync(dir,{recursive:true})
function copy(f,d){
 mkdir(path.dirname(d))
 if(fs.statSync(f).isDirectory())fs.cpSync(f,d,{recursive:true})
 else fs.copyFileSync(f,d)
}
for(const dir of ['vendor','bench','release'])mkdir(dir)
for(const [f,hash] of Object.entries(pins)){
 const dest=path.join('vendor',f)
 if(!fs.existsSync(dest))copy(path.join(prior,'tools',f),dest)
 if(digest(fs.readFileSync(dest))!==hash)throw Error('依赖版本或摘要不一致 '+f)
}
if(!fs.existsSync('assets/library.json'))copy(path.join(prior,'app','assets'),'assets')
if(!fs.existsSync('vendor/COPYING.GPLv3.txt'))copy(path.join(prior,'tools','COPYING.GPLv3.txt'),'vendor/COPYING.GPLv3.txt')
if(process.argv.includes('--prepare'))process.exit(0)
const run=(exe,args)=>cp.execFileSync(exe,args,{windowsHide:true,stdio:'inherit'})
const csc=path.join(process.env.WINDIR,'Microsoft.NET','Framework64','v4.0.30319','csc.exe')
const compile=(name,dest,refs,gui=true)=>{
 const flags=['/nologo','/platform:x64','/codepage:65001','/optimize+','/target:'+(gui?'winexe':'exe'),'/out:'+path.resolve(dest),'/win32icon:'+path.resolve('src/logo.ico'),...refs.map(n=>'/r:System.'+n+'.dll'),path.resolve('tools',name+'.cs')]
 run(csc,flags)
}
for(const f of fs.readdirSync('src'))if(/\.c?js$/.test(f))run(process.execPath,['--check',path.join('src',f)])
mkdir(out)
compile('Launcher',path.join(out,'扎啤医院模板.exe'),['Windows.Forms'])
compile('Playback','vendor/Playback.exe',['Windows.Forms','IO.Compression','IO.Compression.FileSystem'])
compile('Bridge','vendor/ZhaPiMCP.exe',['Web.Extensions'],false)
copy('vendor/ZhaPiMCP.exe',path.join(out,'ZhaPiMCP.exe'))
const runtime=path.resolve('vendor/electron')
if(fs.readFileSync(path.join(runtime,'version'),'utf8').trim()!=='45.8.2')throw Error('请使用 Electron 45.8.2')
for(const name of fs.readdirSync(runtime)){
 if(name==='resources')continue
 copy(path.join(runtime,name),path.join(program,name==='electron.exe'?'Studio.exe':name))
}
for(const name of ['ffmpeg.exe','ffprobe.exe','Playback.exe','runtime.zip','COPYING.GPLv3.txt'])copy(path.join('vendor',name),path.join(tools,name))
copy('src',app)
copy('assets',path.join(app,'assets'))
fs.writeFileSync(path.join(app,'package.json'),JSON.stringify({name:'zhapi-studio',productName:'扎啤医院模板',version:'1.0.0',main:'main.cjs',private:true},null,2))
for(const f of ['使用说明.html','第三方组件.txt'])if(fs.existsSync(path.join('docs',f)))copy(path.join('docs',f),path.join(out,f))
if(fs.existsSync('docs/help'))copy('docs/help',path.join(out,'使用图解'))
console.log('已构建',out)

