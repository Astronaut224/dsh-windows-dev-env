# dsh-windows-dev-env

DeepSeek Harness（DSH）的 Windows 开发环境插件。

**当前版本：`1.0.5`。** 兼容范围为 DSH `^0.4.0-rc.1`（0.4.x），最近完成完整回归验证的环境为 Windows 11 x64 + DSH `0.4.0-rc.2`；完整兼容范围、实测条件和限制见 [兼容性基线](docs/COMPATIBILITY.md)，版本变更见 [CHANGELOG](CHANGELOG.md)。

## 功能

- **Python UTF-8 策略**：为插件启用后新启动、未显式覆盖编码的 DSH 子进程设置 `PYTHONUTF8=1`；保留外部显式值，只撤销插件自己仍拥有的值。
- **编码保护与乱码警告**：`read` 在解码前拒绝已确认不是有效 UTF-8 的本地读取范围；对本地工具结果中的替换字符或高置信度乱码追加一次警告，不改写原结果、退出状态或成功/失败判定。
- **简短开发指引**：在下一步系统提示中注入四条仅需模型判断的规则和动态 Node 摘要；事实未变时摘要文本与观测时间保持稳定，事实变化后更新。不提供任意提示词编辑。
- **Node/nvm 探测**：展示 PATH 实际优先级、nvm-windows 软链状态与目标、真实可执行文件、版本和可用版本目录；可验证并保存一个仅作提示的备用 `node.exe`，不修改 PATH 或 nvm。
- **PowerShell 路径**：展示官方执行器实际使用的路径、版本和来源；固定参数、超时和输出上限地真实启动验证候选；只有验证通过的 PowerShell 7.x Core 才可经 DSH 配置服务保存到官方 `pwshPath`。页面区分生效、等待、失效和外部修改，显式切回跟随会恢复接管前官方值或自动解析。
- **独立设置入口**：DSH 设置中的「Windows 开发环境」页面，三个功能开关默认开启。观察事实带时间，配置意图与运行时生效结果分开显示。

插件只处理本机当前 DSH profile 的本地工具调用。停用或卸载会撤销自动环境变量、工具钩子、提示和观测；明确保存到官方配置的 PowerShell 路径属于用户设置，不会被插件卸载撤销。

## 安装与生命周期

要求 Windows x64 和 DSH `^0.4.0-rc.1`（0.4.x）。正式版本发布为 GitHub Release asset，可在 DSH 的插件管理入口中通过 tarball 地址安装，或下载后用本地插件管理入口安装。`v1.0.5` 的地址为：

```text
https://github.com/Astronaut224/dsh-windows-dev-env/releases/download/v1.0.5/dsh-windows-dev-env-1.0.5.tgz
```

也可以使用 DSH 自带的插件命令（桌面 profile 由运行中的桌面应用管理时应使用应用内插件管理入口）：

```powershell
dsh plugin --profile <profile> add https://github.com/Astronaut224/dsh-windows-dev-env/releases/download/v1.0.5/dsh-windows-dev-env-1.0.5.tgz
```

开发时也可以安装本仓库的本地路径。本仓库的集成测试使用 DSH 自己的插件命令把工作树或打包 tarball 装入一次性 profile，再启动真实 Web 宿主验证。停用/卸载后自动运行时效果会撤销；要撤销已保存的 PowerShell 接管，先在设置页显式选择「切回跟随 DSH」。完整升级与发布检查见 [升级验证流程](docs/UPGRADING.md)。

DSH 在同一 `0.4.x` 兼容范围内升级时会继续加载本插件，不需要等待插件重新发布；设置页会显示支持的版本范围、最近完整验证的版本和当前运行版本，并在当前版本尚未完成完整回归验证时给出提示。`0.5.0` 等范围外的破坏性版本仍会被 DSH 拒绝，直到插件验证后扩大声明范围。

## 开发与验证

在 DSH 会话中、仓库根目录运行：

```powershell
npm run check
npm test
npm run test:integration
npm run test:compat
npm run test:all
npm run pack:check
```

- `npm test`：配置迁移、平台/版本门、Python 策略、编码规则、Node/nvm 与 PowerShell 探针等单元测试。
- `npm run test:integration`：用一次性 `DSH_HOME`、DSH 自带插件命令和真实 Web 宿主验证安装、认证路由、工具调用、提示组装、PowerShell 接管与卸载行为。
- `npm run test:compat`：发布元数据与打包版本的完整生命周期回归（安装、全部功能同时开启、卸载运行时清理、重新安装）。
- 测试不修改桌面 profile、真实 nvm、PATH 或 DSH 安装文件；PowerShell 接管的非 7 路径、外部修改、失效路径等场景由 `tests/fixtures` 中仅测试使用的探针注入。

## 配置与迁移

插件自有配置当前为 schema `1`，只保存三个开关、Node 备用路径、PowerShell 模式及接管归属/原值记录，不保存探测到的路径、版本、软链或错误。缺失字段使用明确默认值；无版本或 `schemaVersion: 0` 的配置迁移到 `1` 并保留显式用户值；未知版本和无法解析的值显示配置错误，不静默改写成其他选择。详见 [升级验证流程](docs/UPGRADING.md)。

## 项目结构

```text
index.js                   Host 入口、状态/设置/PowerShell 路由与工具钩子
client.js                  设置页 Client bundle
src/config.js              默认值、迁移、校验与意图更新
src/policy.js              Python 环境策略与所有权租约
src/node-probe.js          PATH 解析、nvm-windows 软链与备用路径快照
src/executable.js          受限固定参数启动探测
src/encoding.js            严格 UTF-8 范围检查与乱码信号
src/guidance.js            开发规则、Node 紧凑摘要与稳定投影
src/powershell-probe.js    官方执行器读取、候选发现、校验与控制状态
src/                       平台门、状态、HTTP 与常量
tests/unit/                纯规则与配置测试
tests/integration/         真实 DSH 契约、接管和发布生命周期测试
tests/fixtures/            仅测试用 DSH 探针，不进入发布包
tests/helpers/             一次性 DSH profile 与进程辅助
docs/SPEC.md               已确认的功能规格
docs/COMPATIBILITY.md      已验证环境、测试矩阵与已知限制
docs/UPGRADING.md          配置迁移与 DSH 升级/发布流程
docs/spikes/               风险验证的证据与结论
CHANGELOG.md               版本说明
```

任务与后续工作见 [GitHub Issues](https://github.com/Astronaut224/dsh-windows-dev-env/issues)。
