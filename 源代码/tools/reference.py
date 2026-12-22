from probe_inputs import *
import scipy.signal as ss
def compare(a,b,rate=44100):
    pieces=[]
    for offset,seg in [(0,len(a)),(0,rate),(rate,rate),(len(a)-rate,rate)]:
        t=a[offset:offset+seg].astype('float64')
        y=b.astype('float64')
        cs=np.r_[0,np.cumsum(y*y)]
        denom=np.sqrt(np.maximum(0.01,cs[len(t):]-cs[:-len(t)])*(t@t))
        c=ss.correlate(y,t,mode='valid',method='fft')/denom
        p=abs(c).argmax()
        pieces.append([int(offset),int(p),float(c[p]),round((p-offset)/rate,6)])
    return pieces
if __name__=='__main__':
    x=np.fromfile(bench/'a0.raw',np.float32)
    y=np.frombuffer(run(ff,'-v','error','-i',bench/'sneaky.mp3','-ac',1,'-ar',44100,'-f','f32le','-'),np.float32)
    a=x[round(89.4*44100):round(92.70*44100)]
    checks={'raw':compare(a,y),'highpass':compare(np.diff(a),np.diff(y))}
    print(checks)
    checks['sourceSha256']=digest(bench/'sneaky.mp3')
    (bench/'AB09.json').write_text(json.dumps(checks,indent=2))
    print('repeat',compare(x[round(328.1*44100):round(333.9*44100)],x[round(334.1*44100):]))
    print('same12-14',compare(x[round(112.5*44100):round(115.9*44100)],x[round(119.4*44100):round(123.5*44100)]))
    print('same17-28',compare(x[round(145.2*44100):round(152.34*44100)],x[round(243.8*44100):round(254.4*44100)]))
