"""Inspect original frames around large changes preceding the observation points. No example frame is used for playback."""
from probe_inputs import *
observations={
1:[(30.47,804,4.2),(60.7,1818,7.6),(60.9,1827,7.6),(68.3,2040,10.4),(91.33,2646,10.4),(182.67,5418,13.3),(243.53,7158,17),(273.97,8202,21.5)],
2:[(87.47,2469,5.1),(218.63,6336,9.8),(349.77,10299,14.6)],
3:[(24.53,631,4),(122.53,3570,8.8),(171.53,5040,13),(210.1,6300,17.6),(220.53,6610,17.6)],
4:[(157.85,4102,4.4),(368.33,9858,13.3),(467.5,12616,18.3),(473.56,12770,18.3)]}
target=base/'docs'/'观察帧'
target.mkdir(exist_ok=True)
def capture(r):
    i,t,n,u=r
    pts=np.load(bench/f'pts{i}.npy')
    shot=(i,str(t),n)
    out=dict(case=i,observe=t,cutFrame=n,before=float(pts[n-1]),after=float(pts[n]),demo=u)
    for suffix,at in [('a',out['before']),('b',out['after']),('c',float(pts[np.searchsorted(pts,t,side='right')-1]))]:
        name=f'{i}_{t}_{suffix}.png'
        run(ff,'-v','error','-threads','2','-ss',max(0,at-.00004),'-i',media(i),'-vf','scale=234:312:flags=lanczos','-frames:v','1','-y',target/name)
        out[suffix]=name
    return out
tasks=[(i,t,n,u) for i,records in observations.items() for t,n,u in records]
with ThreadPoolExecutor(max_workers=3) as pool: info=list(pool.map(capture,tasks))
(base/'docs'/'原片观察点.json').write_text(json.dumps(info,ensure_ascii=False,indent=1),'utf-8')
for i in observations:
    files=[target/r[k] for r in info if r['case']==i for k in ['a','b','c']]
    data=b''.join(f.read_bytes() for f in files)
    run(ff,'-v','error','-f','image2pipe','-vcodec','png','-i','pipe:0','-vf','tile=3x'+str(len(files)//3)+':padding=2','-frames:v','1','-y',bench/f'cuts{i}.png',inp=data)
print('checked',len(info))

