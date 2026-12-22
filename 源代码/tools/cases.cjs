'use strict'
const {fs,path,root,read,write,names,escape,label,link,page}=require('./presentation.cjs')
const {execFileSync}=require('node:child_process')
const entries=read('docs/原片观察点.json')
const notes=[
 '09:47，门诊 02 缺铁性贫血，保留 01 转至 07 的去向。单独的收治演示改用 02 转入 07。',
 '门诊 04 与涂片开始切换。短版合并相距 0.3 秒的变化。',
 '11:36，临时隐藏病房，显示血涂片及原署名。',
 '恢复病房。短版将恢复和 12:06 的文案合并到一个动作组。',
 '病房再次可见，既有格子状态延续。',
 '进入交班，门诊 06 转入 08 床。',
 '次晨 08:00，新入院 5、在院 4、病危 2、死亡 0，左栏显示夜间记录。',
 '数周后随访，文字阶段代替时钟。',
 '11:00，门诊 05 获得焦点。同页的 01 已多次更新。',
 '17:41，病房 03 床边评估，独立于同号门诊。',
 '22:28，夜间值班，焦点移到病房 06。后续还可回拖核对 03。',
 '08:15，船只区的锚地 1 等泊，早班交接文字已经淡入。',
 '20:10，泊位 4 标红，箱温 58°C。',
 '23:00，火情阶段。焦点、图例和码头状态同步改变。',
 '警报阶段邻近变化。短版把警报、卡片偏移和跨午夜叙事合并到后一个状态。',
 '00:40，错位卡片、辐射标记与红蓝边缘。此处原片在持续变化，左侧两帧只展示局部差别。短版 21.8 秒起恢复对齐。',
 '01:35，走廊 2 与底部通知，图例独立保留。',
 '05:30，临时通知和图例同时可见。通知到期自动消失。',
 '转场附近的布局变化。示例把它并入数日后页面。',
 '数日后，新页面重排，上下计数分别为 1/4 与 0/8。'
]
if(notes.length!==entries.length)throw Error('观察点数量变化')
const desc=['血液内科 · 门诊与交班','精神科 · 同一格多次更新','码头 · 偏移与复位','多区急诊 · 通知与换页']
const fig=(src,title)=>`<figure><a href="观察帧/${src}"><img loading="lazy" width="234" height="312" src="观察帧/${src}" alt="${escape(title)}"></a><figcaption>${title}</figcaption></figure>`
const toSeconds=n=>n.toFixed(3)+' 秒'
let body=`<section><h2>如何读这张对照表</h2><p>每组左侧两帧按原视频时间戳提取，展示观察点附近的一次实际变化。第三帧是指定观察点所在的原片画面。第四帧由短版 MP4 解码，在演示事件约 0.8 秒后取样，让动画有时间完成。点击缩略图可看单图。</p>
<p>观察点只说明当时能看到的状态。渐变、连续抖动和合并的动作可能没有唯一的起始帧。短版保留关键叙事状态，压缩文案与节奏，音乐采用所给素材库示范编排。${label('原片观察点.json','查看精确时间戳')}　${label('原件清单.json','查看片源参数')}</p>
<p class="muted">点“看短版”在当前页面定位播放。如果浏览器不支持本地 H.264，请用系统播放器打开对应 MP4。原片播放链接使用上级目录的「素材」。</p></section>`
let idx=0
for(let n=1;n<=4;n++){
 const key='case'+n,rows=entries.filter(x=>x.case===n)
 const check=read('bench/'+key+'.check.json')
 body+=`<section id="case${n}"><div class="heading"><h2>0${n}　${desc[n-1]}</h2><div>${label(link(key),'短版 MP4')}${label(link(key,'zhp'),'编辑工程')}${label('../素材/案例'+n+'.mp4','原片')}</div></div>
 <p class="muted">${rows.length} 个观察点　·　短版 ${check.settings.duration/1000} 秒　·　${check.settings.fps} fps　·　${names[key]}</p>`
 for(const r of rows){
   const loc='观察帧/'+r.c.replace('_c.png','_demo.png')
   const file=path.join(root,'docs',loc),video=path.join(root,'bench',key+'.mp4')
   const at=(Math.ceil((r.demo+.8)*check.settings.fps-1e-5))/check.settings.fps
   if(!fs.existsSync(file)||fs.statSync(file).mtimeMs<fs.statSync(video).mtimeMs)execFileSync(path.join(root,'vendor','ffmpeg.exe'),['-v','error','-ss',String(at-.00004),'-i',video,'-vf','scale=234:312:flags=lanczos','-frames:v','1','-y',file],{windowsHide:true})
   const title=`原片 ${r.observe} 秒　→　短版 ${r.demo} 秒`
   body+=`<article class="compare"><div class="heading"><h3>${title}</h3><button type="button" data-seconds="${r.demo}" data-file="${link(key)}" data-title="${title}">看短版　▶</button></div><p>${notes[idx++]}</p><div class="strip">${fig(r.a,'变化前 · '+toSeconds(r.before))}${fig(r.b,'相邻帧 · '+toSeconds(r.after))}${fig(r.c,'原片 · '+r.observe+' 秒')}${fig(path.basename(file),'短版 · '+toSeconds(at))}</div></article>`
 }
 body+='</section>'
}
body+=`<dialog><div class="heading"><b></b><button type="button" id="close">关闭</button></div><video controls playsinline></video><p class="muted" role="status"></p></dialog>
<script>
const d=document.querySelector('dialog'),v=d.querySelector('video'),s=d.querySelector('p')
for(const el of document.querySelectorAll('[data-file]'))el.onclick=()=>{
 d.querySelector('b').textContent=el.dataset.title
 s.textContent='';d.showModal();v.src=el.dataset.file;v.currentTime=Number(el.dataset.seconds)
 v.play().catch(()=>{if(d.open)s.textContent='点播放键，或用系统播放器打开上方的 MP4。'})
}
document.querySelector('#close').onclick=()=>d.close()
d.onclose=()=>{v.pause();v.removeAttribute('src');v.load()}
</script>`
write('案例时间对照.html',page('04 套布局　/　20 个观察点','从原片定位到可编辑的事件','每段示例都可以在工程中改写。先在这里找到想要的画面，再在对应工程的时间轴跳到短版标出的秒数。',body,'<div>'+desc.map((s,i)=>label('#case'+(i+1),s.split(' · ')[0])).join('')+'</div>'))
console.log(idx,'个观察点，原片三帧与短版一帧')

