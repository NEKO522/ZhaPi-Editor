from probe_inputs import *
import scipy.signal as sig
from scipy.ndimage import uniform_filter1d
def frames(num):
    path=bench/f'scenes{num}.npy'
    if path.exists():return np.load(path)
    fil='crop=640:576:320:0,scale=112:100' if num==0 else 'scale=90:120'
    width,height=(112,100) if num==0 else (90,120)
    raw=run(ff,'-v','error','-threads','3','-i',media(num),'-an','-vf',fil+':flags=area','-pix_fmt','rgb24','-fps_mode','passthrough','-f','rawvideo','-')
    imgs=np.frombuffer(raw,np.uint8).reshape(-1,height,width,3)
    dif=np.zeros((len(imgs),3))
    for start in range(1,len(imgs),100):
        block=imgs[start-1:start+100].astype(np.int16)
        d=np.abs(np.diff(block,axis=0))
        for j,r in enumerate([d,d[:,:,:width//2],d[:,:,width//2:]]):
            dif[start:start+len(r),j]=np.mean(r,axis=(1,2,3))
    np.save(path,dif)
    return dif
def sound(n):
    # Two adjacent 60 ms windows. The transient score is independent of video.
    rate=44100;hop=441
    snd=np.fromfile(bench/f'a{n}.raw',np.float32)
    snd=np.pad(snd,(4*hop,4*hop))
    y=np.lib.stride_tricks.sliding_window_view(snd,hop*4)[::hop]
    spec=np.abs(np.fft.rfft(y*np.hanning(y.shape[1]),axis=1))[:,1:641]
    rms=np.sqrt(np.mean(y**2,axis=1))
    dc=np.log(1+spec.reshape(len(y),80,8).mean(axis=2)*12)
    ma=uniform_filter1d(dc,7,axis=0)
    score=np.linalg.norm(np.roll(ma,4,axis=0)-np.roll(ma,-4,axis=0),axis=1)
    return score,rms
def segments(n):
    d=frames(n)
    pts=np.load(bench/f'pts{n}.npy')
    assert len(d)==len(pts),(len(d),len(pts))
    if n:
        lim=.24 if n<4 else .1
        peaks=sig.find_peaks(d[:,0],height=lim,distance=6)[0]
        events=[{'frame':int(i),'before':pts[i-1],'time':pts[i],'whole':round(d[i,0],4),'left':round(d[i,1],4),'right':round(d[i,2],4)} for i in peaks]
        (base/'docs'/f'案例{n}_变化帧.json').write_text(json.dumps(events,indent=1),'utf-8')
        return
    cuts=[0]
    for item in index()[1:]:
        s=float(item['start_s'])
        ids=np.where((pts>s-.8)&(pts<s+.8))[0]
        cuts.append(int(ids[d[ids,0].argmax()]))
    score,rms=sound(n)
    cuts.append(len(pts))
    pts=np.r_[pts,len(np.fromfile(bench/'a0.raw',np.float32))/44100]
    rows=[]
    for i,(a,b) in enumerate(zip(cuts,cuts[1:])):
        t=pts[a]
        mid=np.max(d[a+2:b-1,0])
        peaks=sig.find_peaks(d[a+1:b,0],height=.4,distance=4)[0]+a+1
        u=round(t*100)
        ix=np.arange(max(0,u-42),u+43)
        peaks2=sig.find_peaks(score[ix],distance=7)[0]
        candidates=ix[peaks2]
        candidates=candidates[np.argsort(-score[candidates]*np.exp(-abs(candidates-u)/24))][:4]
        quiet=ix[rms[ix].argmin()]
        candidate=[(round(float(k/100-.02),3),round(float(score[k]),1),round(float(20*np.log10(max(1e-6,rms[k]))))) for k in candidates]
        print('%02d'% (i+1),round(t,4),a,'diff',round(float(d[a,0]),1),'inside',round(float(mid),1),len(peaks),'audio',candidate,'min',round(float(quiet/100-.02),3),round(float(20*np.log10(max(1e-6,rms[quiet])))))
        rows.append(dict(first=a,last=b-1,start=t,end=pts[b],midPeaks=pts[peaks].tolist(),candidates=candidate))
    (bench/'cuts.json').write_text(json.dumps(rows,indent=2),'utf-8')
if __name__=='__main__':
    segments(0)
    with ThreadPoolExecutor(max_workers=2) as pool:
        list(pool.map(segments,range(1,5)))
