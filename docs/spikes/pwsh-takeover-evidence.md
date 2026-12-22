# PowerShell 路径接管可行性验证

- 任务：GitHub Issue #3
- 验证日期：2026-12-22
- 运行环境：Windows、DSH `0.3.0-rc.4`、Packaged Electron runtime
- 结论：**可行**。当前 DSH 中，通过公开的 `configEditor.edit()` 操作官方 `@deepseek-ai/dsh-pwsh-sandbox` 行能够改变实际运行的 PowerShell，并观察结果。

## 验证方法

测试用一个隔离子进程 profile，经 DSH 自带插件命令安装工作树和一个只存在于测试夹具中的探针。探针：

1. 找到当前活动的官方行 `@deepseek-ai/dsh-pwsh-sandbox`（当前 DSH 的加载器行 id 为 `include:pwsh-sandbox`）。
2. 调用 `configEditor.edit(entry, current => ({ ...current, pwshPath }))`。
3. 观察 `ctx.get('shell')` 上实际生效的 PowerShell 路径，并调用当前官方执行器 `ctx.shell.execute(ctx.shell.resolve(...))` 执行一条版本探测命令。
4. 整个过程只修改一次性 profile，不触碰桌面 profile 或系统环境。

可复现命令：

```powershell
node --test tests/integration/pwsh-takeover.test.js
```

## 实测结果

| 阶段 | 官方配置 / 实际执行路径 | 执行器实际输出 |
| --- | --- | --- |
| 初始 | 自动解析到已安装的 PowerShell 7 | `Core 7.7.1` |
| 写入 Windows PowerShell 5.1 路径 | 官方配置写入该路径；活动执行器返回新路径 | `Desktop 5.1.26100.10248` |
| 写回基线 Core 路径 | 官方配置与活动执行器路径恢复 | `Core 7.7.1` |

编辑成功后 `configEditor.edit()` 在 Loader reconciliation 完成后才返回。当前 PowerShell 执行器的 `pwshPath` 是随配置响应式读取的，因此下一次命令直接使用新路径，无需重启 DSH。管理页仍应把“保存请求被接受”和“已验证后续调用可用”分开处理；如果未来版本需要重载，沿用等待生效状态。

## 对实现的约束

- 探针为了证明路径真的改变，允许写入故意不同的 Windows PowerShell 5.1 路径；这不是产品行为。正式插件必须只接受实际启动并报告为 PowerShell 7.x Core 的候选。
- 只把官方执行器的 `pwshPath` 作为运行时路径来源。插件自有配置仅保存控制模式、接管前的值和最近一次成功写入的归属记录。
- 当前 DSH 的 `configEditor.edit()`、`SandboxPwshExecutor` 和配置响应式行为已验证；未来 DSH 版本必须重新运行该测试，未通过前不扩大兼容声明。
- 该探针只存在于 `tests/fixtures`，不在发布包中。
