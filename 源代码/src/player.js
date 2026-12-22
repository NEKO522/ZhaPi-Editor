'use strict';
(async()=>{
 const $=s=>document.querySelector(s),view=$('canvas'),range=$('input'),msg=$('#msg')
 try{
  const {project:p,library,verify,sound}=await player.load()
  document.title=p.name+' · 扎啤医院模板'
  const renderer=new Z.Renderer(library)
  await renderer.prepare(p)
  const resize=()=>{
    const sc=Math.min(innerWidth/p.canvas.width,innerHeight/p.canvas.height)
    view.style.width=p.canvas.width*sc+'px';view.style.height=p.canvas.height*sc+'px'
  }
  resize();window.addEventListener('resize',resize)
  let last,hide,muted=false
  function paint(t){
    const s=Z.evaluate(p,t),key=renderer.frameKey(s)
    if(last!==key){last=key;renderer.paint(view,s,p.canvas.width,p.canvas.height)}
    range.value=t;$('time').textContent=Z.time(t).slice(0,5)+' / '+Z.time(p.duration).slice(0,5)
  }
  const clock=new Z.Transport(paint,playing=>{$('#toggle').textContent=playing?'暂停':'播放';show()})
  function show(){
    clearTimeout(hide);document.body.classList.remove('off')
    if(clock.playing)hide=setTimeout(()=>document.body.classList.add('off'),1750)
  }
  clock.duration=p.duration;range.max=p.duration;paint(0)
  await clock.setSource(sound?'zp://asset/story.wav':'')
  msg.hidden=true
  const play=()=>clock.play().catch(e=>{msg.hidden=false;msg.textContent=e.message})
  const toggle=()=>clock.playing?clock.pause():play()
  $('#toggle').onclick=toggle
  $('main').onclick=toggle
  $('#restart').onclick=()=>{clock.pause();clock.seek(0);play()}
  $('#full').onclick=()=>player.full()
  $('#mute').onclick=()=>{muted=!muted;if(clock.media)clock.media.muted=muted;$('#mute').textContent=muted?'开声':'静音'}
  $('#close').onclick=()=>player.close()
  range.oninput=()=>clock.seek(+range.value)
  window.onpointermove=show
  window.onkeydown=e=>{
    const k=e.key.toLowerCase()
    if(k===' '){e.preventDefault();toggle()}
    if(k==='f'||k==='f11'){e.preventDefault();player.full()}
    if(k==='r')$('#restart').click()
    if(k==='m')$('#mute').click()
    if(k==='escape'){if(innerWidth===screen.width&&innerHeight===screen.height)player.full();else player.close()}
    if(k==='arrowleft'||k==='arrowright'){e.preventDefault();clock.seek(clock.time+(k==='arrowleft'?-3000:3000))}
    if(k==='h')document.body.classList.toggle('off')
  }
  if(!verify){await play();return}
  const checks=[]
  if(clock.media)clock.media.muted=true
  await clock.play()
  await new Promise(resolve=>setTimeout(resolve,500))
  clock.pause()
  const playedMs=clock.time
  let missing=0
  for(const t of [...new Set([0,...p.events.map(e=>e.atMs),Math.floor(p.duration/2),p.duration-1,0])].slice(0,45)){
    clock.seek(t)
    const s=Z.evaluate(p,t)
    const warns=renderer.paint(view,s).filter(x=>x.msg.includes('尚未载入'))
    missing+=warns.length
    const rgba=view.getContext('2d').getImageData(0,0,view.width,view.height).data
    const sum=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',rgba))).map(n=>n.toString(16).padStart(2,'0')).join('')
    checks.push({...Z.inspect(p,t),sha256:sum,missing:warns})
  }
  // Keep short standalone checks end-to-end even when the window is hidden.
  const playback={complete:false,controls:false,observed:[],frames:0,changes:0}
  if(p.duration>=1000&&p.duration<=30000){
    const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms))
    range.value=300;range.dispatchEvent(new Event('input'))
    if(clock.time!==300)throw Error('定位滑块未生效')
    $('#toggle').click();await wait(380)
    if(!clock.playing||clock.time<=300)throw Error('续播未推进')
    $('#toggle').click()
    const paused=clock.time;await wait(120)
    if(clock.playing||clock.time!==paused)throw Error('无法稳定暂停')
    const press=k=>window.dispatchEvent(new KeyboardEvent('keydown',{key:k,cancelable:true}))
    press('h')
    if(!document.body.classList.contains('off'))throw Error('无法隐藏控制栏')
    press('h')
    playback.controls=true
    const times=[...new Set([0,...p.events.map(e=>e.atMs),Math.floor(p.duration/2),p.duration-1])].sort((a,b)=>a-b).slice(0,45)
    let prev=null
    const started=performance.now()
    clock.paint=t=>{
      paint(t);playback.frames++
      if(prev!==last){playback.changes++;prev=last}
      while(times.length&&t>=times[0]){
        playback.observed.push({expected:times.shift(),...Z.inspect(p,t)})
      }
    }
    $('#restart').click()
    await wait(100)
    while(clock.playing&&performance.now()-started<p.duration+8000)await wait(75)
    playback.elapsedMs=Math.round(performance.now()-started)
    playback.end=clock.time
    playback.complete=clock.time===p.duration&&!clock.playing&&!times.length
    if(!playback.complete||playback.elapsedMs<p.duration-150)throw Error('重播未到达完整片尾')
  }
  player.checked({ok:!missing&&playedMs>=Math.min(200,p.duration),playedMs,checks,playback,library:library.map(x=>x.id),audioMs:Math.round((clock.media?.duration||0)*1000)})
 }catch(e){msg.hidden=false;msg.textContent=e.message;player.checked({ok:false,error:e.message})}
})()
