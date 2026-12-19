# 舒读本机助手（可选）

需要 macOS 或 Linux、Node.js 22 及以上版本，以及支持 Chromium Native Messaging 的浏览器。助手不附带模型，不启动常驻服务。没有配置时请求会失败，不会转发给其他服务商。

## 安装

先加载公开版扩展，从扩展管理页复制它的 **32 位 ID**。在仓库根目录执行下面的命令，替换 ID 和目标目录。请使用当前登录用户执行，无需管理员权限。

```sh
ID='替换为扩展管理页显示的实际ID'
DIR="$HOME/Library/Application Support/Google/Chrome/NativeMessagingHosts"
node native/install.mjs install "$ID" "$DIR"
```

上例适用于 macOS 的 Google Chrome。其他浏览器请核对本机实际用户数据目录。常见的目录如下。

| 环境 | DIR |
| --- | --- |
| macOS Chromium | `$HOME/Library/Application Support/Chromium/NativeMessagingHosts` |
| Linux Google Chrome | `$HOME/.config/google-chrome/NativeMessagingHosts` |
| Linux Chromium | `$HOME/.config/chromium/NativeMessagingHosts` |

上级目录必须已存在，传入不含符号链接的绝对路径。上级目录和目标目录须归当前用户所有，且不可由其他用户写入。脚本只创建缺少的末级目录、专用的 `org.shudu.open.json` 清单和 `org.shudu.open.mjs` 可执行副本，发现同名文件会停止。清单只允许指定 ID。副本记录本机 Node.js 的绝对路径，该路径不能包含空白。

## 配置

创建仅自己可访问的本地目录和配置文件。以下命令只创建缺少的文件，不改写已有内容。

```sh
(
  umask 077
  mkdir -p "$HOME/.config/shudu-open"
  set -C
  : > "$HOME/.config/shudu-open/assistant.json"
)
```

用编辑器打开 `~/.config/shudu-open/assistant.json`，选择下面一种配置。配置目录必须归自己所有，路径不能有符号链接，也不能允许其他人写入。文件需归自己所有，权限设为 `600`，不能是符号链接。修改后下次请求即生效。请勿将配置或密钥提交到代码仓库。

### 方式一 · 兼容 Chat Completions 的服务

填写完整接口地址和服务提供的模型名。以下示例需要替换为实际监听端口和模型。

```json
{
  "kind": "api",
  "url": "http://127.0.0.1:8080/v1/chat/completions",
  "model": "替换为可用模型名"
}
```

若服务要求鉴权，添加字符串字段 `apiKey`，助手将其作为 Bearer 凭据发送。密钥以明文保存在本机配置文件中。仅 `127.0.0.1` 和 `[::1]` 可用 HTTP，其他地址须用 HTTPS。助手不跟随重定向。接口须支持非流式响应，`choices[0].message.content` 应为下文格式的 JSON 字符串。

### 方式二 · 受信任的命令行程序

```json
{
  "kind": "cli",
  "command": "/absolute/path/to/reader-adapter",
  "args": []
}
```

`command` 填可执行文件的绝对路径，`args` 可填写固定字符串参数。助手直接启动该程序，不经过 shell。阅读内容通过标准输入传入，不拼接到参数中。程序会继承助手的进程环境，并以当前用户的主目录作为工作目录。只使用可信的文本处理程序，禁用工具调用、自动执行、文件访问等与阅读无关的能力。程序是否联网、记录内容或收费取决于其自身配置。

程序应从标准输入读取一行 UTF-8 JSON，形如 `{"messages":[{"role":"system","content":"…"},{"role":"user","content":"…"}]}`。第一条包含任务要求，第二条的 `content` 是序列化后的阅读数据。程序须以退出码 0 结束，标准输出只写一个 JSON 对象，不能带日志、Markdown 围栏或响应外层。若现有 CLI 的格式不同，需自行编写适配程序。

| 任务 | 用户数据字段 | 标准输出示例 |
| --- | --- | --- |
| 翻译 | `text` | `{"translation":"水壶响了。"}` |
| 词卡 | `text`、`term` | `{"meaning":"水壶","usage":"名词","example":"Fill the kettle.","exampleZh":"给水壶加水。"}` |
| 追问 | `text`、`question`、`history` | `{"answer":"这里用声音表现水开了。"}` |

## 数据边界与排查

- 每次请求只发送任务说明和表中的用户数据。正文最多 12,000 个字符，词语最多 120 个字符，问题最多 500 个字符。追问携带最近三轮问答，每轮回答最多 6,000 个字符。正文中本来就有的链接和个人信息也会随正文发出。使用外部模型前请确认内容适合分享。
- 每次请求单独启动进程，助手不存储阅读内容或模型回复。请求上限 256 KiB，接收请求最多等待 10 秒，模型调用最多 45 秒，服务响应或 CLI 输出上限 96 KiB。助手不执行模型返回的内容。
- 阅读页等候助手最多 55 秒，超时不代表已发送的任务被撤回。浏览器找不到助手时，请核对浏览器目录、扩展 ID 和 Node.js 路径。配置错误时，核对 JSON 和文件权限。调用失败时，检查地址、模型名、鉴权和返回格式。助手不会把服务端的原始错误或 CLI 的诊断输出转发给扩展。
- 在仓库根目录运行 `node --test native/host.test.mjs` 可验证本机消息协议、安装和卸载。测试使用临时目录、模拟程序和临时回环端口，无需模型或浏览器。

## 卸载与升级

在同一终端、同一代码版本和同一 Node.js 路径下执行以下命令，或重新设置原有的 ID 与目录。

```sh
node native/install.mjs uninstall "$ID" "$DIR"
```

卸载只删除与当前版本、Node.js 路径和扩展 ID 完全一致的两个文件，保留配置。升级代码、更换 Node.js 路径或更改扩展 ID 前，请先用原版本卸载，再安装新版。若文件已经变化，脚本会保留现场，请核对清单及对应助手副本的归属后自行处理。
