from probe_inputs import *
from scipy.signal import correlate
x=np.fromfile(bench/'a0.raw',np.float32)
y=np.frombuffer(run(ff,'-v','error','-i',bench/'sneaky.mp3','-ac',1,'-ar',44100,'-f','f32le','-'),np.float32)
step=4410
obs=x[round(89.4*44100):round(92.7*44100)]
a=np.diff(obs)
b=np.diff(y[:4*44100])
p=np.arange(len(a))
def score(r):
    g=np.interp(p*r,p,a)
    c=correlate(b[:len(g)+2400],g,mode='valid',method='fft')/(np.linalg.norm(g)*np.linalg.norm(b[:len(g)]))
    i=abs(c).argmax()
    return float(c[i]),int(i),float(r)
coarse=[score(r) for r in np.arange(.99,1.0101,.00025)]
m=max(coarse,key=lambda row:abs(row[0]))[2]
fine=[score(r) for r in np.arange(m-.00025,m+.000251,.000005)]
val,offset,r=max(fine,key=lambda row:abs(row[0]))
print('best',val,offset,r)
matches=[]
for j in range(0,len(a)-step,step):
    t=a[j:j+step]
    xi=max(0,j-2400)
    z=b[xi:j+step+2400].astype(np.float64)
    cs=np.r_[0,np.cumsum(z*z)]
    c=correlate(z,t,mode='valid')/(np.linalg.norm(t)*np.sqrt(1e-10+cs[len(t):]-cs[:-len(t)]))
    i=abs(c).argmax()
    matches.append((round(j/44100,3),int(i+xi-j),round(float(c[i]),3)))
print(matches)
(bench/'source09-fit.json').write_text(json.dumps(dict(value=val,offset=offset,ratio=r,windows=matches),indent=2))
