# Z-Mixer 音效库

静态网站部署目录为 `public/`。桌面端只需请求一次 [catalog.json](https://z-mixer.zhangruiyang.top/catalog.json)，无需解析网页或逐个请求音频头。清单中的 `duration` 以秒为单位，`size` 以字节为单位。将 `file` 按 UTF-8 进行 URL 编码并拼到 `/audio/` 后即可获取文件，下载后用 `sha256` 核对内容。

## 更新音效

1. 将音频放进 `public/audio/`，在 `sounds.json` 填写文件名、显示名和分类。排列顺序决定网页和桌面端的显示顺序。分类可选 `system`、`chiikawa`、`voice`。
2. 使用已安装 NumPy 和 SoundFile 的 Python 运行 `python build_catalog.py`。可以直接使用 Z-Mixer 的虚拟环境，或先运行 `python -m pip install numpy soundfile`。
3. 将音频、`sounds.json`、生成的 `public/catalog.json` 和 `public/index.html` 一起提交。网页音效列表由脚本生成，其他区块可以直接编辑。
