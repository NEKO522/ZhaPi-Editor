from probe_inputs import *
import cv2 as cv
im=cv.imread(str(bench/'3_220.53.png'))
if im is None: im=cv.imdecode(np.fromfile(bench/'3_220.53.png',np.uint8),cv.IMREAD_COLOR)
crop=im[533:597,353:417]
alpha=np.zeros((64,64),np.uint8)
cv.circle(alpha,(32,32),28,255,-1,lineType=cv.LINE_AA)
cv.imencode('.png',np.dstack((crop,alpha)))[1].tofile(str(base/'assets'/'extra'/'radiation.png'))
# Produce an importable sample, independent of the built-in collection.
dest=base/'examples'
dest.mkdir(exist_ok=True)
(dest/'码头警示.png').write_bytes((base/'assets'/'extra'/'radiation.png').read_bytes())
run(ff,'-v','error','-ss','1.95','-t','.90'.replace('.90','0.90'),'-i',base/'assets'/'sound'/'cue-09.flac','-c:a','pcm_s16le','-y',dest/'原声09末段.wav')
if (bench/'sneaky.mp3').exists():
    run(ff,'-v','error','-ss','0','-t','3.28','-i',bench/'sneaky.mp3','-af','adelay=20:all=1','-c:a','flac','-y',base/'assets'/'review'/'AB09.flac')
lib=base/'assets'/'library.json'
a=json.loads(lib.read_text('utf-8'))
a=[v for v in a if v['id']!='radiation']
a.append(dict(id='radiation',kind='image',src='extra/radiation.png',name='码头警示',source='案例3.mp4 · 220.53 秒 · 仅锚地 1 图标',status='案例导入 · 64 × 64'))
lib.write_text(json.dumps(a,ensure_ascii=False,indent=1),'utf-8')
print(len(a))
