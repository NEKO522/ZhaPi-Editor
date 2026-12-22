'use strict'
const {fs,path,root,read,write,names,escape,label,link,row,table,page}=require('./presentation.cjs')
const assert=require('node:assert/strict'),os=require('node:os')
const original=read('docs/原件清单.json'),ed=read('bench/studio-report.json'),net=read('bench/agent-check.json'),sync=read('docs/编码与同步.json'),ab=read('docs/逐段音频比对.json'),ledger=read('bench/ledger-check.json'),match=read('docs/双导出对照.json'),run=read('bench/continuous.json')
const tests=fs.readFileSync(path.join(root,'bench','core.tap'),'utf8')
const count=Number(tests.match(/# pass (\d+)/)[1])
assert(tests.includes('# fail 0')&&count>=18)
assert(!ed.errors.length&&ed.results.length>=98)
assert(net.transcript.length===8&&ledger.length===36&&ab.length===36&&ab.every(x=>x.matched))
assert(match.length===2&&match.every(x=>x.checks.length===6&&x.checks.every(t=>t.rgbaExact)))
assert(sync.length===11&&sync.filter(x=>x.withinOneFrame).length===2&&run.end===527000&&!run.jumps)
const ok='<span class="badge">已通过</span>',miss='<span class="badge miss">未测试</span>',fail='<span class="badge fail">未通过</span>'
const evidence=(k,title)=>label('实测记录/'+k,title)
const rebuild=fs.existsSync(path.join(root,'bench/rebuild.json'))?read('bench/rebuild.json'):null
const dynamic=['case3','motion'].map(k=>({k,p:read('bench/player-'+k+'.json')}))
let body=`<section class="stats"><div><b>${ed.results.length}</b><span>编辑器检查</span></div><div><b>${count}</b><span>工程逻辑检查</span></div><div><b>${match.flatMap(x=>x.checks).length}</b><span>三端画面对照点</span></div><div><b>527 秒</b><span>连续播放时长</span></div></section>
<section id="status"><h2>交付范围与判定</h2>
${table(['判定','验收项目','结果与证据'],[
row(ok,'制作与保存','首次启动 6＋6，恢复预设、局部解锁及顶点变形、个人布局、重开、分区迁移、引用拦截、丢失资源重连、恢复存档与取消导出。'+evidence('studio-report.json','检查明细')),
row(ok,'时间轴','同格多次更新、同号独立、回拖、续播、三轮循环、通知、换页、成组撤销与版本校验。'+evidence('core.tap','运行记录')),
row(ok,'四套模板与改编','每套保留空白布局和短版工程，另有血液内科改港口的搬移工程。'+label('案例时间对照.html','20 个原片观察点')),
row(ok,'本机双导出','01 在编辑器中保存和导出，02 经同一离线导出模块生成。两组播放器单独复制后均能从空目录启动。'+label('双导出对照.json','关键帧与混音')),
row(ok,'长程播放和编码','527 秒连续播放，27 与 30 fps 各四个同步点均在一帧内。'+label('编码与同步.json','解码测量')),
row(ok,'素材提取与对照','36 组片源派生，黑底局部保留，原图与修复版、音频 A/B 可比较，36 号含动态序列。'+label('素材台账.html','逐组试听')),
row(ok,'四家接口与本机桥接','8 条模拟服务响应路径，实际运行编辑器、系统加密、命令行适配器和本机 MCP。'+evidence('agent-check.json','脱敏记录')),
row(fail,'同版高清与音源定版','尚未达到全部 36 组外部同版高清原图与同一录音的验收条件。现用片源修复图、原声截取和待核记录。'+label('素材说明与待核.md','逐项待核')),
row(miss,'真实模型 API','未提供有效密钥，云端模型权限、真实工具调用和实际生成质量未联调。'),
row(miss,'独立干净 Windows','已做同机隔离目录自检。现场没有可用的第二台电脑或干净虚拟机，尚未断网跨机验证。'+label('离线复测.md','独立机步骤')),
row(miss,'发布授权与签名','未做代码签名和第三方素材对外发行审查。当前目录用于本机创作与验收。')
])}
<p class="footnote"><b>请 NEKO 确认</b>　短版的文案压缩与配乐节奏，31／32 连续音的切分、36 号笑声尾音，以及准备对外使用的素材版本和许可。需要调整时可在工程副本中改动，原素材保留。</p></section>
<section id="exports"><h2>同一工程的三端对照</h2>
<p>将独立 EXE 各自复制到一个只含该 EXE 的目录，以自检模式实际启动播放器。按作品时间分别读取编辑器预览、编码前画布和播放器的 RGBA 像素摘要，并对照页、焦点和活动音频。本机播放器使用内嵌工程和运行时，启动时可在用户缓存解包。</p>
<div class="strip">${match.flatMap(x=>[5000,8000].map(t=>`<figure><a href="实测记录/preview-${x.key}-${t}.png"><img loading="lazy" src="实测记录/preview-${x.key}-${t}.png" alt="${names[x.key]} · ${t} ms"></a><figcaption>${names[x.key]} · ${t/1000} 秒</figcaption></figure>`)).join('')}</div>
${table(['工程 / 成片','时间 ms','页面','焦点','活动声音 / 源位置 ms','三端原始画面','MP4 峰值信噪比'],match.flatMap(x=>x.checks.map(c=>row(label(link(x.key),names[x.key]),c.atMs,escape(c.pageName),escape(c.focus.join('、')||'—'),escape(c.active.map(t=>t.id+' / '+t.sourceMs).join('、')||'—'),'逐像素一致',c.psnrRGB+' dB'))))}
<p>H.264 有损压缩后重新解码，与预览比较 RGB 误差。三端一致指编码前像素；成片用信噪比单独衡量。两组播放器内嵌 WAV 与各自编码器输入的 PCM 文件摘要一致。另对 01 全片逐帧计算缩小画面的平均绝对变化量，超过阈值 1 的帧为 ${sync[0].changes.map(c=>c[0]).join('、')}，对应第 5、8、11 秒。</p>
<p>两份 EXE 均操作了定位、继续、暂停、隐藏控制栏和重播，再从零连续播放到 14.5 秒末尾，实际用时 ${match.map(x=>x.continuous.elapsedMs+' ms').join('、')}。上表另按指定时刻重建画面。本机自检未覆盖跨机断网播放。${evidence('player-short.json','01 播放记录')}　${evidence('player-shape.json','02 播放记录')}　${label('双导出对照.json','工程与成品摘要')}</p></section>
<section><h2>动态素材与离线复建</h2>
<p>除交付的两个 EXE，另将码头和第 36 组动态图临时打包，分别复制到空目录运行。下面的检查同时核对播放器与编码前画布的时间指纹、嵌入声音和持续播放到尾帧。为避免重复存放运行时，另两份保留可编辑工程、MP4 和测试结果。</p>
${table(['场景','核对点','播放到','实际绘制次数','记录'],dynamic.map(({k,p})=>row(label(link(k),names[k]),p.checks.length,p.playback.end+' ms',p.playback.frames,evidence('player-'+k+'.json','自检记录'))))}
${rebuild?'<p>使用随包源码、依赖和素材在另一个空目录离线重建。重编后的编辑器应用目录有 '+rebuild.identicalApplicationFiles+' 个文件内容一致，重新导出的 '+rebuild.identicalVideoAndWav.length+' 份视频及其混音摘要相同。'+evidence('rebuild.json','重建对照记录')+'　'+evidence('工程逐个重开.json','9 份工程与 4 套布局模板重开记录')+'</p>':''}</section>
<section id="sync"><h2>连续播放与音画测量</h2>
<p>原案例 4 容器时长 ${Number(original[4].format.duration).toFixed(3)} 秒。将同一份多区急诊工程延长至 527 秒，换页位于 473.3 秒。左上角 40 × 40 区域闪白 40 毫秒，同时混入 1 kHz、40 毫秒的短音。两条长片专门用于测量，保留长时间静止的画面。</p>
<p>编辑器按音频时钟从头运行，未跳转，实际记录 ${run.paintCount} 次绘制，经过 ${run.elapsedMs} ms，最大相邻绘制间隔 ${run.maxPaintGap} ms。首次捕获闪帧的播放位置分别晚 ${run.checks.filter(q=>[1000,259000,480000,525000].includes(q.expected)).map(q=>q.actual-q.expected).join('、')} ms。此值受本机绘制调度影响。</p>
<p>MP4 通过 FFmpeg 读取呈现时间并解码，按音轨跳过信息处理编码延迟。用角标亮度大于 160 的首帧与 48 kHz 单声道振幅绝对值大于 0.18 的首采样测差。保留阈值引入的两个采样间隔。正值表示声音稍晚。</p>
${table(['帧率','目标秒','闪帧序号','声音采样序号','误差 ms','首尾误差变化 ms'],sync.filter(x=>x.sync).flatMap(x=>x.sync.map(u=>row(x.streams[0].r_frame_rate.split('/')[0],u.target,u.frame,u.audioSample,'+'+u.errorMs,x.driftMs))))}
<p>${evidence('continuous.json','连续运行数据')}　${evidence('长程同步_27fps.mp4','27 fps 长片')}　${evidence('长程同步_30fps.mp4','30 fps 长片')}　${label('../分段工程保存/09_长程同步测试.zhp','测试工程')}</p>
<details><summary>显示全部编码规格，包括高清版与动态段</summary>
${table(['成片','分辨率','帧率','视频帧数','视频时长 s','音频'],sync.map(x=>{
 const k=x.file.split('.')[0],v=x.streams[0],a=x.streams[1]
 return row(k.startsWith('long')?evidence(names[k]+'.mp4',names[k]):label(link(k),names[k]),v.width+' × '+v.height,v.r_frame_rate.split('/')[0],v.nb_frames,(+v.duration).toFixed(3),a.codec_name.toUpperCase()+' · '+a.sample_rate+' Hz')
}))}
<p>帧号和采样从零起算。时间轴的结束点若落在两帧之间，视频补足到下一整帧。08 尾段工程为 13.650 秒，视频 410 帧。</p></details></section>
<section id="library"><h2>素材范围与声音</h2>
<p>A 是保留边界余量的参考，B 为实际截段。36 组的共同区间逐样本比对通过，共 ${ab.reduce((s,x)=>s+x.sampleCount,0).toLocaleString('en-US')} 个立体声采样帧。台账中 ${ledger.reduce((s,x)=>s+x.sources.length,0)} 条可选音频均在本机 Chromium 载入并启动播放，含 09 额外候选。自动检查不等同于逐句人工听辨或曲名认证。</p>
<p>${label('素材台账.html','原图、修复图、对照试听')}　${label('36组素材台账.csv','逐项表格')}　${label('逐段音频比对.json','逐段记录')}　${evidence('ledger-check.json','音频加载记录')}　${label('原件清单.json','原件摘要与媒体信息')}</p></section>
<section id="agent"><h2>智能体与人工确认</h2>
<p>在空白 6＋8 布局使用同一指令，5 秒揭示 face-06 并触发声源，8 秒保留原格去向并转入 07 床，预览第 4–10 秒，最后一次撤销全部修改。提供方请求和响应经过本地适配器。网络层替换为固定样本，未产生模型用量。</p>
${table(['服务','填入的模型 ID','内置对话','外部适配器','真实云端'],Array.from(new Map(net.transcript.map(x=>[x.provider,x.model]))).map(([p,m])=>row(p,escape(m),'模拟通过','模拟通过 · 本机进程实测','未联调')))}
<p>另测重复提交、拒绝、无效资源、禁止路径参数、工程已变更、预览越界、换工程断开、断网、额度与异常响应。${label('智能体接入.md','接入与复测')}　${evidence('agent-check.json','脱敏调用摘要')}</p></section>
<section><h2>测试环境与清单</h2><p>Windows x64 ${escape(os.release())}　·　${escape(os.cpus()[0].model.trim())}　·　Electron 45.8.2　·　FFmpeg / FFprobe 7.0　·　Node.js ${process.version}。隐藏窗口自动检查，实际调用编辑器和本机文件系统。对话框选择文件由测试夹具提供路径。原片和导入练习使用本地文件。</p>
<details><summary>逐条展开 ${ed.results.length} 项编辑器实测</summary><ol class="columns">${ed.results.map(x=>'<li>'+escape(x)+'</li>').join('')}</ol></details>
<p>${label('../源代码/README.md','源代码与重建')}　${label('../编辑器/第三方组件.txt','依赖与许可')}　${label('设计与工程约定.md','设计与工程约定')}</p></section>`
write('验收报告.html',page('发布核验　/　1.0.0','扎啤医院模板 · 验收报告','本机创作、编辑、保存和导出流程已跑通。外部同版高清素材、真实云端和干净系统验证分开列出，可按项目查看证据。',body,'<div>'+['status','exports','sync','library','agent'].map((s,i)=>label('#'+s,['判定','双导出','长程同步','素材','智能体'][i])).join('')+'</div>'))
console.log(ed.results.length,'界面检查，',count,'逻辑检查，',sync.length,'条视频')

