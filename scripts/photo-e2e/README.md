# LittleFish 图片压缩浏览器回归

从 NotionNext 仓库根目录运行。覆盖 `c32d7b1` 的低质量搜索和原文件大小限制。Node.js 22 或 24。使用仓库里已有的静态页，无需启动 Next.js。浏览器测试使用独立的 npm 锁文件，不改根项目的 Yarn 依赖或原有检查命令。

## 安装与运行

首次安装需要下载 Playwright 和浏览器。在已经具备系统依赖的机器上执行以下命令。

```sh
npm ci --prefix scripts/photo-e2e
node scripts/photo-e2e/node_modules/playwright/cli.js install chromium firefox webkit
npm run tools:check
REPORT=results.json npm run tools:photo
```

在缺少系统库的 Linux 测试机上，可按环境要求为 Playwright 安装系统依赖。已装好浏览器的机器可跳过下载步骤。默认串行执行三个引擎，单项失败会继续检查其他用例，最终退出码非零。指定的引擎无法启动也会失败。以下为 POSIX shell 用法。

```sh
BROWSERS=chromium FAIL_FAST=1 npm run tools:photo
BROWSERS=firefox,webkit REPORT=other.json node scripts/photo-e2e/run.cjs
```

可传入 `CHROMIUM_EXECUTABLE_PATH`、`FIREFOX_EXECUTABLE_PATH`、`WEBKIT_EXECUTABLE_PATH`。Firefox 和 WebKit 请使用与 Playwright 兼容的构建。设置 `REPORT` 后，每个引擎完成时更新指定文件，默认只打印控制台结果。请为不同进程指定不同的报告文件。先检查 `error` 和 `skips`，再统计通过数。不要把未执行的用例算作通过。

## 检查内容

- 从磁盘读取目标大小工具、普通压缩工具和尺寸调整工具的 HTML、样式、字体、脚本及真实 CSP 头。在 Playwright 内拦截请求并直接返回文件，无需启动 HTTP 服务。测试不访问生产站点。
- 点击 Choose image，通过浏览器文件选择器载入本地素材。操作预设、自定义 KB、格式、缩放及预览，点击下载，读取临时文件并独立解码。检查文件签名、文件名、字节数、尺寸、预览以及三个色块的 RGBA。完成后删除下载并关闭独立上下文。
- 两个压缩页默认检查下载字节数不超过输入，KB 目标仍要求严格小于。100 KB 预设下的 61,306 字节 JPEG 样本用于复现旧版增大问题。另测宽松的 500 KB、手动 100% 质量、WebP 输入、无法变小的 PNG、8×8 小图主动允许变大后重新启用限制，以及尺寸调整页不受此限制。
- 低质量用例用原生 Canvas 实测 Q7，取严格大于该值的最小整数 KB，先确认 Q42 达不到该限制。禁止和允许缩放两种模式都要保留原尺寸。12 KB 实拍照片另作固定目标。1 KB 噪声图和 2 KB 人像验证必要缩放。
- `exact-1000` 用已知种子寻找 Q0 恰为 1,000 字节的 JPEG，通过页面验证拒绝。不同编码器若没有匹配会记录跳过。`byte-edges` 在真实页面调用原有 fitImage 和 Canvas，另测 Q0 等值、Q0 多 1 字节和 Q42 等值。此项为浏览器集成测试，未点击下载。
- 不支持 WebP 编码时验证选项隐藏并报告跳过。若编码器不能以整数 KB 区分 Q0 和 Q1，则单独记录跳过。浏览器升级后优先核对报告的 native 字段和样本，保持严格小于的断言。
- 禁止服务工作线程和 WebSocket，静态资源只允许初始加载阶段的指定 GET，两个压缩脚本的版本参数必须与文件内容一致。后续允许同源 blob 读取，拒绝其他路由请求。检查 CSP 违规、页面异常、事件字段、URL、可见 cookie、localStorage 和 sessionStorage。请勿用私人照片替换样本。报告不写图片内容，失败诊断可能含本地路径。

## 固定样本

- `grace_hopper.jpg` 源自 Matplotlib 3.10.8 的 sample_data，512×600，61,306 字节。原文件未修改，原图出处见 [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Grace_Hopper.jpg)。授权说明随附在 LICENSE-matplotlib.txt。脚本锁定 SHA-256。
- `public/tools/assets/fish.webp` 使用仓库自带的 2003×785 示例，作为本地 WebP 输入。
- 640×360 RGB 噪声使用 xorshift32，初始值 0x12345678。192×96 PNG 包含全透明、半透明蓝、不透明红三个色块及顶部纹理。8×8 透明 PNG 检查 JPEG 编码开销超过原图的情况。这些素材均在运行时生成。

## 反向验证

在一次性测试副本中，保留已更新的 UI 和测试，单独将 `public/tools/assets/fit-size.js` 中的原图字节上限移除，执行 `npm run tools:build` 刷新资源版本后运行 `BROWSERS=chromium FAIL_FAST=1 npm run tools:photo`。宽松上限的 JPEG 应出现回归。测试脚本自身不会修改应用文件。WebKit 测试不能代替 iPhone Safari 真机检查。
