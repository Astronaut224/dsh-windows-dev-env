# dsh-windows-dev-env

DeepSeek Harness（DSH）的 Windows 开发环境插件。

**当前状态：开发进行中。** 已完成可安装的 Host/Client bundle、独立设置入口、真实宿主状态和契约测试，以及默认开启的 Python UTF-8 策略与管理闭环：开关经 DSH 配置服务保存，页面能区分请求值、外部覆盖和实际生效状态。实测确认在当前 DSH 中，官方 PowerShell 执行器的 `pwshPath` 可以通过 DSH 配置服务修改，下一次执行会实际使用新的 PowerShell；证据与限制见 [接管可行性验证](docs/spikes/pwsh-takeover-evidence.md)。已完成 Node/nvm 只读探测与备用 `node.exe` 路径验证：页面展示实际 PATH 优先级、nvm 软链状态、真实可执行文件、版本和可用版本目录；保存备用路径不会改变 PATH 或 nvm。编码保护已接入真实 `read`/`pwsh` 工具管线：对所选读取范围做严格 UTF-8 检查，对可疑乱码追加提示而不改写原结果，并可通过设置页独立开关。开发指引已接入 DSH 系统提示组装：按判断规则与动态 Node 摘要分段注入，事实未变时摘要文本和时间保持稳定，事实变化后更新；关闭开关后不再注入。PowerShell 页面展示官方执行器实际路径、版本、来源与候选，并对候选进行固定参数、超时和输出上限的真实启动校验；验证通过的路径可通过 DSH 配置服务写入官方 `pwshPath`，页面区分生效、失效和外部修改，显式切回跟随会恢复接管前官方值或自动解析。升级兼容基线与发布说明仍待完善。

## 目的

把 Windows 开发中能够确定处理的环境问题交给插件，把仍有判断空间的要求保留为简短指引，并如实展示哪些设置真正生效：

- 为未显式配置的 Python 子进程启用 UTF-8；
- 拦截确定的非 UTF-8 读取，对可疑乱码附加警告；
- 给 agent 一份简短的 Windows 开发指引和 Node/nvm 实际解析摘要；
- 在设置页检测并校验 PowerShell、Node/nvm 及备用路径，按经 DSH 验证的能力接管官方 PowerShell 路径；
- 区分“用户请求的配置”“探测到的事实”和“实际生效结果”。

插件只处理本机当前 DSH profile 的本地工具调用，不修改 nvm 或 PATH，不重复实现删除、覆盖操作的权限审批。DSH 升级兼容以实际验证过的版本和公开扩展点为依据。

## 规格

- [功能规格](docs/SPEC.md) — `ready-for-agent`，包含 65 条用户故事、实现决定、测试策略、范围排除项和实现前需要验证的 DSH 接口假设。

## 开发与验证

要求 Windows 和 DSH `0.3.0-rc.4`。在 DSH 会话中运行：

```powershell
node --test tests/unit/*.test.js
node --test tests/integration/*.test.js
```

单元测试覆盖平台、版本和状态契约。集成测试会通过当前 DSH 的 CLI 创建一次性 profile、用 DSH 自己的插件命令安装当前工作树、启动真实 Web 宿主并验证认证、状态路由和客户端 bundle。它不会修改桌面 profile、系统 PATH 或 nvm。

## 项目结构

```text
src/config.js              配置默认值、校验与设置合并
src/policy.js              Python 环境策略与外部值保护
src/node-probe.js          PATH 解析、nvm-windows 软链与备用路径快照
src/executable.js          受限版本探测（Node 当前使用，PowerShell 将复用）
src/encoding.js            严格 UTF-8 范围检查、乱码信号与警告文本
src/guidance.js            开发规则、Node 紧凑摘要与稳定投影
src/powershell-probe.js    PowerShell 实际执行器读取、候选发现与真实启动校验
index.js                   Host 入口、状态与设置路由
client.js                  设置页 Client bundle
src/                       平台门、状态、HTTP 与常量
tests/unit/                配置、策略与 Python 子进程等行为测试
tests/integration/         真实 DSH 契约测试与 PowerShell 接管验证
tests/fixtures/            仅测试用 DSH 探针，不进入发布包
tests/helpers/             一次性 DSH profile 与进程辅助
docs/SPEC.md               已确认的功能规格
docs/spikes/               风险验证的证据与结论
```

任务计划见 [GitHub Issues](https://github.com/Astronaut224/dsh-windows-dev-env/issues)。
