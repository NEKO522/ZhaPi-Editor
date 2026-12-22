# 扎啤医院模板 · 源代码 1.0.0

Windows x64 本地编辑器。日常创作打开上一级的 [编辑器启动器](../编辑器/扎啤医院模板.exe)，参考 [使用说明](../编辑器/使用说明.html)。本目录供维护与离线重建。完整软件不需要运行 npm install。

## 构建

1. 保留「源代码」与「编辑器」的同级结构。开发环境采用 Windows x64、Node.js 26.13.0 与系统 .NET Framework 4.x 的 Framework64 C# 编译器。预留约 2 GB 可用空间，完整渲染复测建议留 5 GB 以上。
2. 在「源代码」目录的 PowerShell 执行 `.\build.ps1`。脚本先从同级编辑器的「程序文件\resources」取回已打包的资源库、字体、原始 Electron 压缩包、FFmpeg 与 FFprobe，校验锁定的三个依赖摘要，再在本目录解压、检查 JS 语法并编译 C# 引导程序。无需联网。版本和许可见 [第三方组件](../编辑器/第三方组件.txt)。
3. 新构建在本目录的 `release\编辑器`。复制整份文件夹即可运行。外层启动器定位旁边的「程序文件」。成品 EXE 内使用独立运行时和播放代码。开发目录中的 `vendor`、`bench`、`release` 是生成物，不能放入唯一的工程原件。
4. 更改程序逻辑后再次运行 `.\build.ps1`。已生成的 `assets` 与 `vendor` 优先使用本地版本。若修改库文件，应同步更新 library.json 并保留原始映射。更换依赖时应核对版本、许可和哈希后维护 tools/build.cjs。源码没有服务密钥。不要复制个人配置或缓存进发布目录。

## 常用测试

```powershell
.\build.ps1
node --test tests/core.cjs tests/edits.cjs
.\retest.ps1
```

默认复测会在开发目录准备样例、启动隐藏的编辑器、验证保存和导出、执行四家模拟接入，最后运行单文件自检与对照。需要端到端的长测时加 `-Long`。测试写入本目录的 bench，会重建同名测试文件。不要同时在日常编辑器开启 MCP，以免两个进程争用同一连接。测试账户不读取个人 API 配置，云端由固定响应代替。独立 EXE 自检在本机用户目录缓存运行时。

- `tests/core.cjs` 与 `tests/edits.cjs` 检查模板、命令、引用、撤销、时间和数据边界。
- `tests/studio.cjs` 运行真实窗口中的 DOM 交互，配合 interactions、integration、connectors。自动选择本地测试路径。附加参数 docs、base、io、api、continuous 可以单独跑相应任务。
- `tests/render.cjs` 生成与预览同源的编码文件和帧指纹。`tests/compare.cjs` 对照核心的两组双导出。`tests/ledger.cjs` 逐组检查台账，需传入发布目录中「素材台账.html」的绝对路径，或先生成开发目录台账和音频 A。
- `tools/measure.py` 对 11 份 MP4 逐一探测，解码 01 的画面跳点以及两份长程测试的闪帧与声音。需要 Python 3.12、NumPy 和 Pillow。先运行长测再执行此脚本。
- `tools/cases.cjs`、`tools/report.cjs` 与 `tools/assemble.cjs` 是本次验收资料的生成脚本。需完整测量数据、观察帧和素材分析文件。它们不参与编辑器的日常构建。发布用复制脚本只用于本次固定目录，拒绝覆盖已存在且摘要不同的文件。

## 结构

| 文件 | 作用 |
|---|---|
| src/main.cjs、preload.cjs、index.html | 桌面窗口、工程和对话框桥接、受限资源协议 |
| src/core.js、model.js、commands.js | 按时间求值、约束、冲突、批量命令、版本与撤销 |
| src/templates.js、stories.js | 初始页面、四案时间轴与短片，均通过通用命令构成 |
| src/canvas.js、timeline.js、panels.js、actions.js | 选择、顶点、变形、轨道、面板和操作入口 |
| src/render.js、transport.js、audio.cjs | 公用画布、音频时钟、离线混音 |
| src/storage.cjs、archive.cjs、video.cjs、export-frames.js | 封装工程、资源校验、编码与播放器打包 |
| src/player*、tools/Playback.cs | 只读播放、运行时校验与展开，不打包助手和编辑器 |
| src/providers.cjs、assistant.js、bridge.cjs、tools/Bridge.cs | 四家模型、变更确认、MCP stdio 和本机管道 |
| tools/Launcher.cs、build.cjs、build.ps1 | Windows 编辑器入口和离线构建 |

## 素材与分析复现

软件依赖的素材已附在同级编辑器资源中，不用重新裁切原件。下列步骤供研究来源或重新选点。请在开发副本操作，部分脚本会重新生成本地资源库。

- Python 3.12.14、NumPy 2.3.5、SciPy 1.15.3、OpenCV 4.11.0、Pillow 13.0.0。设置环境变量 `ZP_SOURCE` 指向包含任务书及「素材」目录的项目根，使用 UTF-8。先构建，确保 vendor 内有编解码工具。
- 依次运行 tools 下的 probe_inputs.py、timing.py、events_check.py、library.py、extra.py、ab.py。前几步会写入较大的中间文件。额外的 09 外部候选来源与待核情况见 [素材说明](../说明与验收/素材说明与待核.md)。仅在本人取得对应音频并存为 bench\sneaky.mp3 时才能重新拟合 compare09.py。已随附对照短段，保留原声作为默认值。
- `node tools/ledger.cjs` 核对原图、修复图和声音的文件摘要、生成试听台账与 CSV。需要 docs\边界试听 和逐段音频比对结果。脚本不会改写五份原片。
- 应用图标已随 src 提供。只在需要重新绘制图标时使用 tools/logo.cjs 和可选模块 sharp。工程开发、本机发布和播放均不依赖该模块。
- [使用手册](../编辑器/使用说明.html)、[验收报告](../说明与验收/验收报告.html)、[接入命令](../说明与验收/智能体接入.md) 提供操作、结果和剩余限制。

