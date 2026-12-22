'use strict';
(function(Z){
class Transport{
 constructor(paint,changed=()=>{}){
  this.paint=paint;this.changed=changed;this.time=0;this.duration=1000;this.playing=false;this.loop=null;this.segmentEnd=null
  this.media=null;this.raf=0;this.token=0;this.src='';this.anchor=0
 }
 reset(duration){this.stopSound();this.duration=duration;this.time=0;this.loop=null;this.segmentEnd=null}
 stopSound(){
  this.pause();if(this.media){this.media.removeAttribute('src');this.media.load()}
  this.media=null;this.src=''
 }
 async setSource(url){
   if(this.src===url)return
   this.stopSound()
   if(!url)return
   const a=this.media=new Audio()
   a.preload='auto'
   const ready=new Promise((resolve,reject)=>{
     const fail=()=>{clearTimeout(to);reject(Error('音轨无法载入，请检查声音素材'))}
     const to=setTimeout(fail,30000)
     a.onloadedmetadata=()=>{clearTimeout(to);resolve()};a.onerror=fail
   })
   a.src=url;await ready
   this.src=url
 }
 seek(value){
   const t=Z.clamp(Math.round(value),0,this.duration)
   this.time=t;this.anchor=performance.now()-t
   if(this.media&&this.media.readyState>=1)this.media.currentTime=t/1000
   this.paint(t)
 }
 async play(end=null){
   if(this.playing)return
   const token=++this.token
   this.segmentEnd=end
   if(this.loop&&(this.time<this.loop[0]||this.time>=this.loop[1]))this.seek(this.loop[0])
   else if(this.time>=this.duration)this.seek(0)
   this.anchor=performance.now()-this.time
   if(this.media){this.media.currentTime=this.time/1000;await this.media.play()}
   if(token!==this.token){if(!this.playing)this.media?.pause();return}
   this.playing=true;this.changed(true)
   const tick=()=>{
     if(!this.playing||token!==this.token)return
     clearTimeout(this.timer);cancelAnimationFrame(this.raf)
     const pos=this.media?(this.media.ended?this.duration:this.media.currentTime*1000):(performance.now()-this.anchor)
     if(this.segmentEnd!=null&&pos>=this.segmentEnd){const e=this.segmentEnd;this.pause();this.seek(e);return}
     if(this.loop&&pos>=this.loop[1]){
       this.seek(this.loop[0]);if(this.media?.paused)this.media.play().catch(()=>this.pause())
     }else if(pos>=this.duration){
       this.pause();this.seek(this.duration);return
     }else{this.time=Math.floor(pos);this.paint(this.time)}
     // A minimized or occluded window can get only one animation callback per second.
     // A single watchdog recomputes from the same media clock, never from a tick counter.
     this.timer=setTimeout(tick,22)
     if(!document.hidden)this.raf=requestAnimationFrame(tick)
   }
   tick()
 }
 pause(){
   if(this.playing&&this.media&&Number.isFinite(this.media.currentTime))this.time=Math.min(this.duration,Math.floor(this.media.currentTime*1000))
   this.token++;this.playing=false;clearTimeout(this.timer);cancelAnimationFrame(this.raf);this.media?.pause();this.segmentEnd=null;this.changed(false)
 }
}
Z.Transport=Transport
})(globalThis.Z)
