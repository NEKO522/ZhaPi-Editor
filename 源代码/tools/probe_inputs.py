"""Probe all five originals read-only and decode selected frames at presentation timestamps."""
import sys,os,subprocess as sp,json,hashlib,pathlib,io,csv
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image, ImageDraw
base=Path(__file__).resolve().parents[1]
os.chdir(base)
sys.path.insert(0,str(base/'tools'/'modules'))
source=Path(os.environ.get('ZP_SOURCE',base.parent))
bench=base/'bench'
bench.mkdir(exist_ok=True)
ff=base/'vendor'/'ffmpeg.exe'
fp=base/'vendor'/'ffprobe.exe'
def media(num):
    return source/'素材'/('案例'+str(num)+'.mp4' if num else '素材集合.mp4')
def run(*args,inp=None):
    return sp.check_output([str(a) for a in args],input=inp)
def digest(f):
    return hashlib.sha256(f.read_bytes()).hexdigest()
def index():
    text=next(source.glob('*开发任务书.md')).read_text('utf-8-sig')
    return list(csv.DictReader(text.split('```csv')[1].split('```')[0].strip().splitlines()))
def readframe(num,ts):
    im=Image.open(io.BytesIO(run(ff,'-v','error','-threads',2,'-ss',ts,'-i',media(num),'-frames:v','1','-f','image2pipe','-vcodec','png','-')))
    im.load()
    return im.convert('RGB')
def metainfo(num):
    p=media(num)
    meta=json.loads(run(fp,'-loglevel','error','-show_format','-show_streams','-of','json',p))
    meta['format']['filename']=p.name
    meta['sha256']=digest(p)
    timestamps=run(fp,'-loglevel','error','-select_streams','v:0','-show_entries','packet=pts_time','-of','csv=p=0',p)
    times=sorted([float(x.split(b',')[0]) for x in timestamps.splitlines() if x.strip()])
    np.save(bench/f'pts{num}.npy',times)
    run(ff,'-v','error','-threads',2,'-i',p,'-vn','-ac','1','-ar','44100','-f','f32le','-y',bench/f'a{num}.raw')
    return meta
def snapshot(arg):
    n,t=arg
    im=readframe(n,t)
    im.save(bench/f'{n}_{t}.png')
    return im
if __name__=='__main__':
    samples={1:[0,30.47,60.9,91.33,182.67,243.53,273.97,303],2:[0,8,87.47,218.63,349.77,434],3:[0,4,24.53,122.53,171.53,220.53],4:[0,4,157.85,368.33,473.56,523],0:[round((float(r['start_s'])+float(r['end_s']))/2,2) for r in index()]}
    with ThreadPoolExecutor(max_workers=5) as pool:
        (base/'docs'/'原件清单.json').write_text(json.dumps(list(pool.map(metainfo,range(5))),ensure_ascii=False,indent=2),'utf-8')
        for n,ts in samples.items():
            w,h,c=(320,144,6) if not n else (360,480,4 if n==1 else 3)
            sheet=Image.new('RGB',(w*c,(h+18)*((len(ts)+c-1)//c)))
            draw=ImageDraw.Draw(sheet)
            for ii,im in enumerate(pool.map(snapshot,[(n,t) for t in ts])):
                x=ii%c*w
                y=ii//c*(h+18)
                sheet.paste(im.resize((w,h)),(x,y))
                draw.text((x+6,y+h),f'{ii+1}   {ts[ii]}s',fill='white')
            sheet.save(bench/f'board{n}.png')
            print('Decoded',n,flush=True)

