'use strict'
const path=require('node:path'),fs=require('node:fs')
const {digest}=require('../src/archive.cjs')
const root=path.resolve(__dirname,'..')
process.chdir(root)
const read=f=>JSON.parse(fs.readFileSync(f,'utf8'))
const library=read('assets/library.json'),check=read('docs/逐段音频比对.json')
const post='https://www.bilibili.com/video/BV1rBUYzKEKi/'
const refs={
 3:[['Tobu 频道','https://www.youtube.com/watch?v=bQOmKD-sMt8'],['发行页线索','https://www.qobuz.com/us-en/album/life-tobu/omurdh1zsg8rc']],
 4:[['Outernote · 2015 发行页','https://www.qobuz.com/us-en/album/trip-axero/lhm38ihzf5ycb']],
 5:[['第 4 曲复刻线索','https://www.douyin.com/video/7657001942187304354']],
 9:[['Kevin MacLeod · USUAN1100644','https://www.incompetech.com/music/royalty-free/index.html?isrc=USUAN1100644'],['CC BY 4.0','https://creativecommons.org/licenses/by/4.0/']],
 15:[['八音盒翻奏线索','https://www.youtube.com/watch?v=Rd5h7mNC2ic'],['另一改编线索','https://www.youtube.com/watch?v=BHpI-55rtv0']],
 19:[['Lu Wu 同名条目','https://music.apple.com/us/album/thrill-chills-single/1821096481']],
 20:[['daniel.mp3','https://music.apple.com/us/song/1630098087'],['降速混响版','https://music.apple.com/us/album/green-to-blue-slowed-reverbed-single/1646603938'],['另一降速版','https://music.apple.com/us/album/green-to-blue-super-slowed-version-single/1713532744']],
 23:[['INDRAGERSN 发行页','https://www.supraphonline.cz/album/837631-when-memories-break-music-box'],['BadWabbitz 同名八音盒','https://www.youtube.com/watch?v=0ewQiU3q5jM']],
 24:[['Mad Father 同名曲线索','https://www.youtube.com/watch?v=FE67_QIqE3c']],
 32:[['变调版线索','https://www.bilibili.com/video/BV1XSVhz4EBn/']]
}
const why=[
 '0 至 0.101938 秒先闪过深蓝笑脸，取第 3 帧之后的金边图。未锁定歌手、版本或原曲入点。',
 '曲名过于宽泛，缺作者与录音标识。保留火焰边缘和青色轮廓。',
 '作者频道有同名作品。未取得可逐样本比对的同版音源，无法确认具体拍位和剪辑速度。',
 '发行页有 2015 年 Original Mix 线索。付费下载未购买，未核实音频相位与起止。',
 'SEIKO 闹钟铃声有多种曲号和复刻录制。缺曲号及版本证据，不能把片头闪现的脸等同这一段音乐。',
 '评论提供林瑾与平台线索，未确认发行版本。蓝脸与分值分开，示例用此脸显示 −6。',
 '可能为游戏原曲、重录或改编。缺准确游戏版本、录制条件与使用许可。',
 '同名曲较多，无唯一作者或混音名。头尾均按实际原声保留。',
 '作者页与 ISRC 可查。开头音型与片源接近，局部波形相关峰有漂移和符号变化，不能证明完全同版。保留第三路试听，不自动替换。',
 '缺演唱或翻唱版本，无法只凭歌名确定切点与速度。',
 '未核实原唱、翻唱与混音版本，保留当前片段。',
 '动画名仅为场景线索。与 14 分别切段，缺可定位到同集同场的音源。',
 '置顶未识别。回复从网易云改指可能为剪映的“恐怖害怕情绪”，缺资源 ID。',
 '与 12 的评论指向相同，但长度和位置独立。无同一录音证据，未复用 12 的入出点。',
 '同名八音盒、歌曲和改编并存。原速、调性与音效叠加未核实。',
 '保留 Roin of sadness 原拼写，未凭近似标题改名。评论 −6 不限定剧情图标。',
 '电影片头曲线索。缺明确专辑母版与同步位置，和 28 独立保留。',
 'Halloween 主题存在多种录制与改编，缺 St Halloween 对应录音与准确入点。',
 '同名发行条目不唯一，无法仅以 Lu Wu 等同名录音认定来源。',
 '检索到多个原速或降速版本，片源使用哪一版及是否二次处理待核。',
 '短段有跳吓感。ΛnimatrøniquΛ 与梦魇跳杀两条线索并存，未分离或移除叠音。',
 '只知 Remix，缺混音作者与调速参数。未套用通行原版。',
 '置顶初写 Hide，回复改指 INDRAGERSN。另有 BadWabbitz 的同名八音盒录音，仍缺一致的头、中、尾比对。',
 'Mad Father 同名曲是检索线索。原奏、钢琴和翻唱版本未能排除。',
 '缺确切 Remix 和片源内二次剪切记录。原段转折保留。',
 '游戏不同世代与重制录音存在音色差异。暗部采用局部保护遮罩。',
 '难以锁定游戏录音或二次处理。图中仅见浮动尖牙，未人为补画头形。',
 '与 17 分别定位。无共同剪辑点证据。仅保留发光红眼，黑场另见原帧。',
 '可能涉及游戏曲目版本差异，缺明确版本和可比原录音。灰脸内的黑色保留。',
 '保留 Amazing Graze 原拼写。没有将其自行更正为近名曲。',
 '优先保留 Crimson The Bat 的 Untitled 线索。Hill Act 1 的更正后来被撤回，倒放关系未证实。与 32 在 285.870 秒连续转场，无可靠静音切点。',
 '变调版与另一首歌末 15 秒两说并存。未确定变调幅度或最终录音，保留从 285.870 秒起的参考声音。',
 '英文短句无法唯一确定出处。白色方形区域属于图像，原样保留。',
 '置顶未识别。缺作者与可比录音。“蓝脸”和“Eggman”仍为未归属线索。',
 '未绑定“Eggman”等词。和 34、36 交界均保留上下文试听。',
 '原画 394 帧，按时间戳映射到 158 次画面取值和 58 张无损 WEBP。保留后段变化、重复笑声和尾声。未确认可独立拆段，不拆出新编号。'
]
const rows=[],flat=[]
const hash=f=>digest(fs.readFileSync(f))
for(let i=1;i<=36;i++){
 const n=String(i).padStart(2,'0'),f=library.find(x=>x.id==='face-'+n),s=library.find(x=>x.id===f.pair),t=check[i-1]
 if(t.id!==s.id||f.hash!==hash('assets/'+f.src)||f.rawHash!==hash('assets/'+f.raw)||s.hash!==hash('assets/'+s.src)||t.sha256!==hash('docs/边界试听/'+t.file)||!t.matched)throw Error('库校验未通过 '+f.id)
 const delta=+(s.startSample/44.1-t.visualIn*1000).toFixed(3)
 const row={f,s,t,n,delta,why:why[i-1],sources:refs[i]||[]}
 rows.push(row)
 const attribution='投稿者为任务书线索，画师、音频作者与再分发许可待核。仅用于本地项目核对。'
 const links=[post,...row.sources.map(r=>r[1])].join(' | ')
 flat.push([f.id,s.id,'透明图标',f.name,f.score,f.source,t.visualIn,t.visualOut,t.refFrame,f.first,f.last,f.sample,'','','','',f.author,'视频剪辑版，未找到同版高清透明原图',post,'原片局部取帧','640×576 内容，透明补边至 640×640，修复 960×960，缩略图 112×112','局部遮罩，轻微锐化，Lanczos 放大，保留原帧','修复版',f.src,f.hash,f.raw,f.rawHash,attribution,why[i-1]])
 flat.push([s.id,f.id,'音频',s.name,'',s.source,+(s.startSample/44100).toFixed(6),+(s.endSample/44100).toFixed(6),'','','','',s.startSample,s.endSample,delta,s.candidate,({3:'Tobu',4:'Axero',6:'林瑾',7:'近藤浩治',9:'Kevin MacLeod',29:'増田顺一',31:'Crimson The Bat'})[i]||'候选见线索','外部同录音待核',links,'从用户片源解码','源 AAC，44100 Hz 双声道，片段为 24 位 FLAC','按实际听辨与 10 ms 短时能量取样，保留速度与音高',i===9?'候选可试听，未替换':'参考音，未替换',s.src,s.hash,'边界试听/'+t.file,t.sha256,attribution,why[i-1]])
}
const columns=['ID','配对','类型','名称','评论分值','用户来源','起点秒','终点秒（不含）','取样秒','源首帧','源末帧（含）','取样帧','源起样点','源止样点（不含）','声音相对画面毫秒','评论候选','作者线索','版本与状态','证据与线索链接','获取方式','规格','处理','当前版本','输出文件','SHA256','透明原版或试听 A','对照 SHA256','署名及分发状态','判断依据与待确认项']
const csv=data=>'\ufeff'+data.map(row=>row.map(v=>'"'+String(v??'').replaceAll('"','""')+'"').join(',')).join('\r\n')+'\r\n'
fs.writeFileSync('docs/36组素材台账.csv',csv([columns,...flat]))
const html=fs.readFileSync('tools/review.html','utf8').replace('/*DATA*/[]',JSON.stringify(rows).replaceAll('<','\\u003c'))
fs.writeFileSync('docs/素材台账.html',html)
const pending=`# 素材说明与待核

[对照图和试听台账](素材台账.html)　·　[36 组逐项记录](36组素材台账.csv)　·　[逐样本对照](逐段音频比对.json)

## 可以直接使用的部分

- 编辑器内的 36 组图像和声音从指定的「素材集合.mp4」分离。每组图标保留原取样、透明版、修复版与缩略图。图形内容来自 640 × 576 的半幅，透明补边至 640 × 640 后保守放大到 960 × 960。不能据此认定已获得同版高清原画。
- 声音 B 以实际声段为准。44.1 kHz、双声道、24 位 FLAC 保留片源解码结果。A 额外带有前后环境，便于听清边界。下表中的秒数都是用户文件的入出点。除 09 的 C 候选以外，尚未确定外部母带的精确入出点、调速或混音比例。
- 台账中的名称来自所附索引、评论修订与候选页面。在线评论未能完整核实。[指定投稿](${post})、[参考投稿](https://www.bilibili.com/video/BV19MkUzJEBk/)、[相关合集](https://www.bilibili.com/video/BV1UpUHz2EVP/) 与 [RobTop 评级说明](https://www.robtopgames.com/files/GDRating.pdf#page=6) 用于追溯。不能据此将变体、分值和音乐归入游戏官方资源。
- 案例 1 的涂片插图从本机案例片截取，按画面保留 E Osaro · CC BY-SA 4.0 字样，需另行核实原始出处与许可条件。码头辐射标记来自案例 3。两项在图标库中单独登记，未挤占 36 个编号。素材仅作项目内部试作，公开前须核实每项使用范围。

## 优先请 NEKO 核对

1. 09 的候选 C 来自 Kevin MacLeod 的 [Sneaky Adventure，USUAN1100644](https://www.incompetech.com/music/royalty-free/index.html?isrc=USUAN1100644)，[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)，署名随此说明保留。试听文件对开头约 3.28 秒作截取和对齐，调速拟合的局部峰值仍不一致。见 [逐窗比对](实测记录/source09-fit.json)。默认继续使用所给素材中的原声。
2. 21、23 的候选来自不同回复。31、32 在 285.870 秒连续过渡，边界可用 A 试听确认。若作者曾对整段变调、倒放或叠音，请优先提供对应的剪辑版本。
3. 34–36 尚无可靠曲名。36 的声音比主要动态画面先进入，笑声与尾声一并保留。可打开 [08 尾段动态](../成品/08_尾段动态_36.mp4) 核对。
4. 01–36 均未确认为可对外分发的整套授权资源。如有同版原始透明图、音源或明确许可，请使用个人导入及工程配对作对比，避免改动默认库。

## 每段的定位与缺口

| 编号 | 片源秒数 | 线索，均待核 | 处理与缺口 |
|---|---|---|---|
${rows.map(({n,s,why})=>'| '+n+' | '+(s.startSample/44100).toFixed(3)+'–'+(s.endSample/44100).toFixed(3)+' | '+s.candidate+' | '+why+' |').join('\n')}
`
fs.writeFileSync('docs/素材说明与待核.md',pending)
console.log('36 组、72 项摘要核验成功')

