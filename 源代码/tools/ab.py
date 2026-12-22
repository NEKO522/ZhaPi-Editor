"""Generate a context handle A for each sound B, and measure the decoded difference."""
from probe_inputs import *
lib=json.loads((base/'assets'/'library.json').read_text('utf-8'))
sounds=[q for q in lib if q['kind']=='audio']
times=np.load(bench/'pts0.npy')
def decode(p):
    return np.frombuffer(run(ff,'-v','error','-i',p,'-map','0:a:0','-vn','-ac','2','-ar','44100','-f','s32le','-'),'<i4').reshape(-1,2)
pcm=decode(media(0))
out=base/'docs'/'边界试听'
out.mkdir(exist_ok=True)
def work(q):
    start,end=q['startSample'],q['endSample']
    a,b=max(0,start-22050),min(len(pcm),end+22050)
    src=out/(q['id']+'-A.flac')
    sp.run([ff,'-v','error','-f','s32le','-ar','44100','-ac','2','-i','pipe:0','-c:a','flac','-sample_fmt','s32','-y',src],input=pcm[a:b].tobytes(),check=True)
    decoded=decode(base/'assets'/q['src'])
    A=decode(src)[start-a:end-a]
    assert len(decoded)==end-start and np.array_equal(decoded,A), q['id']
    idx=int(q['id'][-2:])-1
    face=lib[idx]
    def pos(no):
        return round(float(times[no]),6) if no<len(times) else 341.70551
    return dict(id=q['id'],file=src.name,sha256=digest(src),sampleCount=len(decoded),start=a/44100,end=b/44100,pre=(start-a)/44100,post=(b-end)/44100,channels=2,rate=44100,precision=24,matched=True,visualIn=pos(face['first']),visualOut=pos(face['last']+1),refFrame=pos(face['sample']),peak=float(abs(decoded.astype(np.float64)).max()/2147483648))
with ThreadPoolExecutor(max_workers=3) as pool: report=list(pool.map(work,sounds))
(base/'docs'/'逐段音频比对.json').write_text(json.dumps(report,ensure_ascii=False,indent=1),'utf-8')
print('PCM exact after 24-bit FLAC on A vs B:',len(report),'total stereo sample frames:',sum(q['sampleCount'] for q in report))

