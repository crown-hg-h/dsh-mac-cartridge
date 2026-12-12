# DSH 卡带 · 产品短片

[40 秒成片](../media/DSH-Cartridge.mp4)　·　[横屏封面](../media/cover.jpg)　·　[分镜表](storyboard.md)

短片从「所有应用」开始，依次展示无边记作图、WPS 做表格、微信起草回复和同花顺筛选自选股。每段在画面右侧给出任务要求，左侧展示执行过程，再让观众核对结果。片长 40 秒，16∶9 横屏，1920 × 1080，30 fps。中文字幕直接合成在画面里，配原创器乐和交互声，无旁白。

## 静帧

[选择应用](../media/apps.jpg)　·　[作图](../media/draw.jpg)　·　[做表格](../media/sheet.jpg)　·　[回消息](../media/chat.jpg)　·　[看股票](../media/stocks.jpg)

## 制作与素材

- `src/Workspace.jsx` 根据卡带 0.2.16 的主屏、应用抽屉、返回桌面按钮和专属对话区编排界面。应用图标取自本机。第三方名称、图标归各自权利人所有。
- `src/Draw.jsx` 用矢量图形逐层绘制海岸、落日和帆船。微信画面复用这张海报作为聊天中已有的图片。
- `src/Sheet.jsx` 根据 5 笔支出和 1 条重复记录计算汇总结果。`src/Messages.jsx` 中的名字、消息和回复均为虚构，演示止于输入框。`src/Stocks.jsx` 使用虚构标的与模拟行情，显示条件筛选和日 K 对比。
- `src/Film.jsx` 控制镜头、字幕与转场。`src/Design.jsx` 绘制手柄标志与指针。`score.py` 在本地合成立体声配乐和提示音。
- 全片为预先编排的界面动画。各段单独向当前应用下达指令，未录制私人窗口，也未自动跨应用传递文件。操作时间和应答只用于说明任务流程。

## 在 Mac 上重新导出

安装 Node.js、Chrome、Python 3 和 FFmpeg。进入本目录执行以下命令。素材已随工程保存，重新导出无需启动 DSH。

```sh
npm ci
python3 -m venv build/venv
source build/venv/bin/activate
python3 -m pip install numpy
bash export.sh
python3 qa.py ../media/DSH-Cartridge.mp4
```

用 `npx remotion studio src/index.jsx` 预览。运行 `node audit.mjs` 导出 32 张 720p 检查帧，再运行 `bash sheet.sh` 查看 `build/sheet.jpg`。也可以执行 `node audit.mjs 375 603 783 1017` 单独查看四个结果。导出脚本会更新视频、封面和五张静帧。

## 发布用简介

**Mac 上的复杂任务，交给 AI。**

活动预算总额刚好够用，为什么设备费还超了 500 元？让 AI 在 WPS 里排查重复单据，再逐项核对。想做海报、回微信、看股票，也从同一个入口开始。在 DeepSeek Harness 的「卡带」打开「所有应用」，选你常用的 App，把要求写在右边。

片中为任务演示，AI 操作需启用 Computer Use。消息与行情均为虚构数据。
