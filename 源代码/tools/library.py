"""Build the editor's library directly from decoded video planes. Never writes source files."""
from probe_inputs import *
import cv2 as cv
cv.setNumThreads(1)
out=base/'assets'
for d in ['original','icons','thumb','sound','motion','review','extra']:
    (out/d).mkdir(exist_ok=True)
times=np.load(bench/'pts0.npy')
cuts=json.loads((bench/'cuts.json').read_text())
cuts[0]['first']=3
cuts[0]['start']=float(times[3])
# Independent audio decisions from a 10ms RMS gate, inspected silence, and listening.
# Keep small leading/trailing guard intervals. 31 -> 32 has no silent gap.
starts=[.16,10.69,19.46,34.91,48.36,59.51,70.58,78.02,89.38,93.37,103.03,112.46,116.34,119.68,123.64,133.34,145.14,152.85,158.92,168.35,174.3,177.62,187.3,197.66,207.36,219.97,230.09,244.07,254.39,266.59,276.73,285.87,298.26,306.68,318.34,328.055]
ends=[10.53,19.14,34.48,47.87,59.13,70.33,77.62,88.94,92.74,102.99,112.18,116.09,119.4,123.27,133.07,144.78,152.47,158.64,167.94,173.95,177.15,187.13,197.23,206.95,219.5,229.85,243.9,254.22,266.48,276.45,285.87,298.12,306.66,318.34,328.055,cuts[-1]['end']]
def saveim(path,img):
    cv.imencode(path.suffix,img,[cv.IMWRITE_PNG_COMPRESSION,5] if path.suffix=='.png' else [cv.IMWRITE_WEBP_QUALITY,101])[1].tofile(str(path))
def alpha(src,idx):
    # The connected exterior is the matte. Do not key inside a face.
    h,w=src.shape[:2]
    mask=np.zeros((h,w),np.uint8)
    high=np.max(src,axis=2)
    yy,xx=np.ogrid[:h,:w]
    if idx in [27,28]:
        # In the reference these two are floating features without a visible head.
        # Store an additional black-field version. No invented face silhouette.
        matte=cv.GaussianBlur((high>31).astype('uint8')*255,(3,3),.64)
        return matte
    circles={5:(319,292,256,256),6:(319,293,256,257),7:(319,290,255,256),8:(324,289,256,256),9:(319,291,257,257),10:(319,291,255,255),11:(319,296,259,262),29:(320,289,266,264),30:(317,290,264,264),31:(317,277,260,264),34:(317,286,267,271)}
    if idx in circles:
        x,y,a,b=circles[idx]
        cv.ellipse(mask,(x,y),(a,b),0,0,360,255,-1)
        return cv.GaussianBlur(mask,(5,5),1.0)
    if idx==33:
        mask[:,32:608]=255
        return mask
    if idx==36:
        # Local silhouette, including the monocle's arm. Retain black mouth, pupils and rim.
        f=(high>76).astype('uint8')*255
        f=cv.morphologyEx(f,cv.MORPH_CLOSE,cv.getStructuringElement(cv.MORPH_ELLIPSE,(11,11)))
        contours,_=cv.findContours(f,cv.RETR_EXTERNAL,cv.CHAIN_APPROX_SIMPLE)
        for c in contours:
            if cv.contourArea(c)>280:cv.drawContours(mask,[c],0,255,-1)
        f2=(high>99).astype('uint8')
        x,y,bx,by=cv.boundingRect(f2)
        cv.ellipse(mask,(round(x+bx/2),round(y+by/2)),(round(bx*.493),round(by*.492)),0,0,360,255,-1)
        return cv.GaussianBlur(cv.dilate(mask,np.ones((3,3),np.uint8)),(5,5),1.1)
    f=(high>(22 if idx==31 else 37)).astype('uint8')*255
    models={12:(320,290,253,256),13:(321,287,267,271),14:(320,291,264,265),15:(320,290,254,255),16:(321,300,258,260),17:(320,309,240,241),18:(320,317,216,216),19:(320,321,210,199),20:(320,340,218,210),22:(320,310,208,212),24:(320,311,238,231)}
    if idx in models:
        x,y,a,b=models[idx]
        cv.ellipse(f,(x,y),(a,b),0,0,360,255,-1)
        if idx==24:
            for tip in [(161,70),(478,70),(220,49),(420,49)]:
                cv.line(f,tip,(int((tip[0]+320)/2),210),255,13)
    if idx in [26,31,32]:
        if idx==26:cv.ellipse(f,(320,310),(216,195),0,0,360,255,-1)
        if idx==31:cv.ellipse(f,(316,279),(225,213),0,0,360,255,-1)
        if idx==32:cv.ellipse(f,(318,255),(203,156),0,0,360,255,-1)
    k=31 if idx in [19,20,21,22,24,25,26,32] else 15
    f=cv.morphologyEx(f,cv.MORPH_CLOSE,cv.getStructuringElement(cv.MORPH_ELLIPSE,(k,k)))
    contours,_=cv.findContours(f,cv.RETR_EXTERNAL,cv.CHAIN_APPROX_SIMPLE)
    for c in contours:
        if cv.contourArea(c)>85:cv.drawContours(mask,[c],0,255,-1)
    pad=9 if idx in [3,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,22,25,26,29,30] else 3
    mask=cv.dilate(mask,cv.getStructuringElement(cv.MORPH_ELLIPSE,(pad,pad)))
    mask=cv.medianBlur(mask,11 if idx!=25 else 7)
    return cv.GaussianBlur(mask,(5,5),1.1)
def trim_frame(rgb,i,repair=False):
    # 640 x 576 inner source rectangle excludes the post's UI.
    src=rgb[:,320:960].copy() if rgb.shape[1]==1280 else rgb.copy()
    mask=alpha(src,i)
    if repair:
        low=cv.GaussianBlur(src,(5,5),1.05)
        src=cv.addWeighted(src,1.18,low,-.18,0)
    result=cv.copyMakeBorder(np.dstack((src,mask)),32,32,0,0,cv.BORDER_CONSTANT,value=(0,0,0,0))
    return cv.resize(result,(960,960),interpolation=cv.INTER_LANCZOS4) if repair else result
def motion():
    start=cuts[-1]['first']
    raw=run(ff,'-v','error','-i',media(0),'-vf',f'trim=start_frame={start},crop=640:576:320:0','-an','-pix_fmt','bgr24','-fps_mode','passthrough','-f','rawvideo','-')
    frames=np.frombuffer(raw,np.uint8).reshape(-1,576,640,3)
    assert len(frames)==len(times)-start
    keyframes=[];bank=[];keys=[];log=[]
    for j,frm in enumerate(frames):
        # Consolidate repeated coded frames by their mean difference and preserve every PTS.
        thumb=cv.resize(frm[:,:,0],(128,115),interpolation=cv.INTER_AREA)
        diffs=[cv.mean(cv.absdiff(thumb,b))[0] for b in bank]
        if not bank or min(diffs)>.68:
            k=len(bank); bank.append(thumb)
            path=out/'motion'/f'm{k}.webp'
            saveim(path,trim_frame(frm,36))
            keys.append(str(path.relative_to(out)).replace('\\','/'))
        else:k=int(np.argmin(diffs))
        at=round((times[start+j]-times[start])*1000)
        if not keyframes or keyframes[-1][1]!=k:keyframes.append([at,k])
        log.append(dict(sourceFrame=j+start,at=float(times[start+j]),ms=at,key=k))
    (out/'motion'/'timing.json').write_text(json.dumps(log,indent=1),'utf-8')
    print('motion',len(keyframes),len(keys),flush=True)
    return dict(files=keys,keys=keyframes,duration=round(1000*(cuts[-1]['end']-times[start])))
def item(row):
    i=int(row['id'][-2:]); part=cuts[i-1]
    chosen=(part['first']+part['last'])//2 if i<36 else part['first']+34
    sec=times[chosen]
    orig=np.asarray(readframe(0,float(sec-.00001)))[:,:,::-1]
    face=row['id']
    file=face+'.png'
    saveim(out/'original'/file,trim_frame(orig,i))
    hi=trim_frame(orig,i,True)
    saveim(out/'icons'/file,hi)
    saveim(out/'thumb'/file,cv.resize(hi,(112,112),interpolation=cv.INTER_AREA))
    saveim(out/'review'/file,orig[:,320:960])
    a=round(starts[i-1]*44100);b=round(ends[i-1]*44100)
    sound=f'cue-{i:02}'
    dest=out/'sound'/(sound+'.flac')
    run(ff,'-v','error','-threads',1,'-i',media(0),'-vn','-af',f'atrim=start_sample={a}:end_sample={b},asetpts=PTS-STARTPTS','-sample_fmt','s32','-c:a','flac','-y',dest)
    samples=np.frombuffer(run(ff,'-v','error','-i',dest,'-ac',1,'-f','f32le','-'),np.float32)
    assert len(samples)==b-a,(face,len(samples),b-a)
    peaks=[round(float(np.max(np.abs(t))),3) for t in np.array_split(samples,220)]
    data=dict(id=face,name=row['visual'],score=row['comment_score'],kind='image',src='icons/'+file,raw='original/'+file,thumb='thumb/'+file,
        pair=sound,source='素材集合.mp4',startMs=round(part['start']*1000),endMs=round(part['end']*1000),
        first=part['first'],last=part['last'],sample=chosen,author='のTheaen森祁_（投稿）',status='本地修复 · 原始中心区域 640 × 576 → 960 × 960',hash=digest(out/'icons'/file),rawHash=digest(out/'original'/file))
    sounddata=dict(id=sound,name=row['visual']+' · 原声',kind='audio',src='sound/'+dest.name,source='素材集合.mp4',pair=face,
       candidate=row['candidate'],status='片源原声 · 曲名待核',duration=int((b-a)*1000/44100),startSample=a,endSample=b,startMs=round(a/44.1),endMs=round(b/44.1),peaks=peaks,hash=digest(dest))
    print('ready',face,flush=True)
    return [data,sounddata]
def extras():
    im=np.asarray(readframe(1,60.9))[:,:,::-1]
    saveim(out/'extra'/'slide.png',im[471:736,284:630].copy())
    return [dict(id='slide',name='血涂片 · E Osaro / CC BY-SA 4.0（按原片署名）',kind='image',src='extra/slide.png',source='案例1.mp4 · 60.90 秒 · 仅插图区域',status='用户案例局部，出处及条件待核')]
if __name__=='__main__':
    with ThreadPoolExecutor(max_workers=4) as pool:
        rows=list(pool.map(item,index()))
    rows[-1][0]['motion']=motion()
    result=[r[0] for r in rows]+[r[1] for r in rows]+extras()
    (out/'library.json').write_text(json.dumps(result,ensure_ascii=False,indent=1),'utf-8')
