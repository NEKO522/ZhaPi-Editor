from probe_inputs import *
def check(k):
    p=bench/(k+'.mp4')
    streams=json.loads(run(fp,'-v','error','-show_entries','stream=codec_name,sample_rate,channels,r_frame_rate,width,height,nb_frames,start_time,duration','-of','json',p))['streams']
    v,a=streams
    fps=int(v['r_frame_rate'].split('/')[0])
    assert v['codec_name']=='h264' and a['codec_name']=='aac' and a['sample_rate']=='48000'
    assert int(v['nb_frames'])==round(float(v['duration'])*fps)
    measured=dict(file=p.name,sha256=digest(p),streams=streams)
    if k.startswith('long'):
        vals=np.frombuffer(run(ff,'-v','error','-i',p,'-an','-vf','crop=16:16:12:12,scale=1:1:flags=area,format=gray','-fps_mode','passthrough','-f','rawvideo','-'),np.uint8)
        assert len(vals)==527*fps
        audio=np.frombuffer(run(ff,'-v','error','-i',p,'-vn','-ac',1,'-ar',48000,'-f','f32le','-'),np.float32)
        evidence=[]
        for t in [1,259,480,525]:
            lo,hi=(t-1)*fps,(t+1)*fps
            frame=int(np.flatnonzero(vals[lo:hi]>160)[0])+lo
            cut=t*48000-4800
            sample=int(np.flatnonzero(np.abs(audio[cut:cut+9600])>.18)[0])+cut
            evidence.append(dict(target=t,frame=frame,audioSample=sample,flashMs=1000*frame/fps,toneMs=sample/48,errorMs=round(sample/48-1000*frame/fps,5),peak=int(vals[frame])))
        measured['sync']=evidence
        measured['withinOneFrame']=all(abs(e['errorMs'])<=1000/fps for e in evidence)
        measured['driftMs']=round(evidence[-1]['errorMs']-evidence[0]['errorMs'],5)
    if k=='short':
        # Determine each visual transition from decoded frames, independently of the event plan.
        arr=np.frombuffer(run(ff,'-v','error','-i',p,'-an','-vf','scale=180:240:flags=area','-pix_fmt','rgb24','-f','rawvideo','-'),np.uint8).reshape(-1,240,180,3)
        d=np.abs(np.diff(arr.astype(np.int16),axis=0)).mean(axis=(1,2,3))
        measured['changes']=[(int(i+1),round((i+1)*1000/fps,4),round(float(d[i]),4)) for i in np.where(d>1.0)[0]]
        measured['strongestNonEventMAD']=round(float(np.max(np.delete(d,[149,239,329]))),5)
        measured['strongestNonEventFrame']=int(np.argmax(np.where(np.isin(np.arange(len(d)),[149,239,329]),0,d)))+1
        assert [row[0] for row in measured['changes']]==[150,240,330],measured['changes']
    print(k,measured.get('sync') or measured.get('changes') or v['nb_frames'],flush=True)
    return measured
if __name__=='__main__':
    files=['short','case1','case2','case3','case4','hd','shape','long27','long30','motion','converted']
    with ThreadPoolExecutor(max_workers=2) as pool: results=list(pool.map(check,files))
    (base/'docs'/'编码与同步.json').write_text(json.dumps(results,ensure_ascii=False,indent=1),'utf-8')
