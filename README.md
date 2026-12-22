# dsh-windows-dev-env

DeepSeek Harness（DSH）的 Windows 开发环境插件。

**当前状态：规格已确认，尚未开始实现。** 本仓库目前包含项目说明和已确认的功能规格，后续实现与验证以规格为准。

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

## 项目结构

```text
docs/SPEC.md   已确认的功能规格
README.md      项目说明
```

第一版计划以 `dsh-windows-dev-env` 为包名，作为同时提供 Host 行为与设置页的 DSH 插件；具体实现尚未开始。
