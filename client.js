window.__ModuleLoader__.load({
  id: 'dsh-windows-dev-env',
  factory(require) {
    const React = require('react');
    const h = React.createElement;
    const NS = 'dsh-windows-dev-env';

    const dictionaries = {
      zh: {
        nav: 'Windows 开发环境',
        title: 'Windows 开发环境',
        description: '查看 DSH 的本地 Windows 环境连接状态，并管理已经启用的开发策略。',
        hostLabel: '宿主连接状态',
        loading: '正在读取宿主状态…',
        ready: '已连接',
        error: '读取失败',
        refresh: '重新检查',
        refreshing: '检查中…',
        unavailable: '未获取到',
        pluginVersion: '插件版本',
        supportedDsh: '支持的 DSH 范围',
        verifiedDsh: '最近验证的 DSH',
        actualDsh: '当前 DSH',
        dshUnverified: '当前 DSH {actual} 在声明范围内，但尚未完成完整回归验证（最近验证版本：{verified}）。功能可能可用，请查看插件更新说明。',
        platform: '当前平台',
        observedAt: '状态生成时间',
        requestFailed: '无法连接 DSH 宿主',
        pythonTitle: '自动设置 Python UTF-8',
        pythonDesc: '为启用后新启动的 Python 子进程设置 UTF-8。已有显式配置不会被覆盖。',
        pythonSwitchLabel: '自动设置 Python UTF-8',
        pythonScope: '只影响插件启用后新启动、且没有主动覆盖编码的 DSH 子进程。',
        requested: '请求的配置',
        actualState: '实际状态',
        environmentValue: '当前 PYTHONUTF8',
        environmentSource: '值的来源',
        requestedOn: '开启',
        requestedOff: '关闭',
        stateEffective: '已生效',
        stateEffectiveExternal: '已生效（外部环境已有 UTF-8）',
        stateOff: '已关闭',
        stateOverridden: '被外部环境覆盖',
        stateNotApplied: '尚未生效',
        sourcePlugin: '由插件设置',
        sourceExternal: '来自外部环境',
        sourceUnset: '未设置',
        saving: '正在保存…',
        saved: '已保存，实际状态已重新检查。',
        saveFailed: '保存失败',
        toggleLabel: '切换自动设置 Python UTF-8',
        pythonIoWarning: '环境变量 PYTHONIOENCODING={value} 可能覆盖 Python 的默认输出编码；插件不会修改它。',
        configWarnings: '配置存在问题，未被修改的值不会生效：',
        encodingTitle: '编码保护与乱码警告',
        encodingDesc: '在 read 解码前拒绝已确认不是有效 UTF-8 的本地文件；对本地工具结果中的替换字符或高置信度乱码附加警告，不改写原结果、退出状态或成功失败判定。',
        encodingNote: '保护不是完整检测：已经被错误解码但仍构成合法字符的文本可能无法仅凭字节识别；无法确认的文件不会被强拦。插件不会猜测编码、自动转码或改写原文件。',
        encodingToggleLabel: '编码保护与乱码警告',
        guidanceTitle: '简短开发指引',
        guidanceDesc: '在下一步系统提示中注入简短的判断规则与动态 Node 摘要：优先文件工具、乱码先确认编码、失败先查因、未经确认不扩大范围、以实际环境为准。',
        guidanceNote: '不提供任意提示词编辑。关闭后不再注入规则和 Node 摘要，也不会通过追加会话消息来更新；已保存的会话历史保持不变。',
        guidanceToggleLabel: '简短开发指引',
        powershellTitle: 'PowerShell 路径',
        powershellDesc: '显示 DSH 官方 PowerShell 执行器当前实际使用的程序、版本和来源。自动探测只用于展示与预填；只有显式验证并保存后，才通过 DSH 配置服务写入官方 pwshPath。',
        powershellUnavailable: '当前 DSH 无法确认官方 PowerShell 执行器；仍可手动验证候选，但不会显示为已接管。',
        psActualPath: '实际可执行文件',
        psActualVersion: '实际版本',
        psSource: '路径来源',
        psSourceAuto: 'DSH 自动解析',
        psSourceConfigured: '官方配置指定',
        psSourceUnknown: '无法确定',
        psDeclaredPath: '官方声明值',
        psObservedAt: 'PowerShell 状态观测时间',
        psRecommendedNote: '当前实际路径不满足插件推荐接管条件（需要 PowerShell 7.x Core）。插件会如实显示，不会自动替换。',
        psUnavailableVersion: '无法读取',
        psCandidates: '探测到的候选路径',
        psNoCandidates: '没有自动发现候选；仍可在下方手动输入。',
        psUseCandidate: '填入',
        psManualTitle: '验证候选或手动路径',
        psManualDesc: '手动验证会以当前用户权限启动所选程序，使用固定参数、超时和输出上限。此处只验证和报告，不保存，也不修改官方配置。',
        psManualLabel: 'PowerShell 可执行文件路径',
        psManualPlaceholder: '输入 pwsh.exe 的完整路径',
        psValidate: '验证路径',
        psValidating: '正在验证…',
        psValidCore7: '通过：PowerShell {version}（Core）',
        psIncompatible: '版本不符：需要 PowerShell 7.x Core，实际为 {edition} {version}',
        psNotPowerShell: '不是 PowerShell：程序未返回探测标识',
        psNotFound: '路径不存在',
        psNotAFile: '路径不是普通文件',
        psNotExecutable: '无法执行：权限或文件格式不允许',
        psNotAccessible: '无法访问该路径',
        psTimeout: '验证超时',
        psOutputInvalid: '探测输出异常',
        psExecutionFailed: '启动或执行失败',
        psValidationFailed: '验证请求失败',
        psNoSaveNote: '验证结果不会写入插件配置或官方执行器配置。',
        psAutoHint: '已预填探测到的候选；仍需实际验证。',
        psControlLabel: 'PowerShell 路径控制',
        psControlFollowing: '跟随 DSH：插件不写入官方配置，只显示实际值。',
        psControlEffective: '指定路径已生效：官方执行器当前使用你保存并验证的 PowerShell。',
        psControlPending: '已写入官方配置，但官方执行器尚未实际使用该路径；正在等待生效。',
        psControlInvalid: '已保存的指定路径当前失效或不再满足条件。插件不会自动切回跟随；请修复后重新验证，或明确切回跟随。',
        psControlExternal: '官方配置已被外部修改，与插件上次写入的路径不同。插件已停止覆盖；如需继续，请明确重新应用一个已验证路径。',
        psControlUnavailable: '当前 DSH 无法确认可写入的官方 PowerShell 配置，接管不可用；仍保留检测与校验。',
        psOwnedPath: '插件上次写入',
        psOriginal: '接管前官方值',
        psOriginalUnset: '未设置（自动解析）',
        psApply: '保存并接管',
        psApplying: '正在应用…',
        psFollow: '切回跟随 DSH',
        psRestoring: '正在恢复…',
        psApplyNote: '只有上方验证通过后才可应用。应用前会再次验证，并通过 DSH 配置服务写入官方 pwshPath。',
        psApplySaved: '路径已写入官方配置；实际状态已重新检查。',
        psFollowSaved: '已切回跟随 DSH，并恢复接管前的官方值或自动解析。',
        psActionFailed: '操作失败',
        nodeTitle: 'Node 与 nvm',
        nodeDesc: '展示实际 PATH 解析、nvm 软链与真实可用的版本目录。插件不会修改 nvm 或 PATH。',
        nodeObservedAt: 'Node 状态观测时间',
        nodeManager: '管理方式',
        nodeManagerNvm: '由 nvm-windows 管理',
        nodeManagerUnknown: '未识别为 nvm-windows',
        nodeRoot: 'nvm 根目录',
        nodeRootMissing: '目录不存在',
        nodeLink: 'nodejs 软链',
        nodeLinkState: '软链状态',
        linkValid: '有效',
        linkDangling: '悬空，目标不存在',
        linkMissing: '缺失',
        linkNotALink: '不是软链',
        linkNotDirectory: '目标不是目录',
        linkUnknown: '无法判断',
        nodeTarget: '软链目标',
        nodeCurrent: '当前 node',
        nodeCurrentMissing: 'PATH 中未解析到 node',
        nodeRealPath: '实际可执行文件',
        nodeVersion: '实际版本',
        nodeViaLink: '经过 nvm 软链',
        yes: '是',
        no: '否',
        nodeInstalled: '已安装版本（包含 node.exe）',
        nodeInstalledEmpty: '没有找到可用版本目录',
        nodeCommands: '命令解析优先级',
        nodeCurrentTag: '当前',
        nodeNoCandidates: 'PATH 中没有找到',
        nodeBackup: '备用 Node 可执行文件（仅提示）',
        nodeBackupDesc: '作为用户指定的备用路径告知 agent，不修改 PATH 或 nvm。当前实际解析始终优先展示。',
        nodeBackupAutoHint: '已自动填入当前 node 路径，尚未保存。',
        nodeBackupPlaceholder: '输入 node.exe 的完整路径',
        nodeBackupValidate: '验证并保存',
        nodeBackupClear: '清除备用路径',
        nodeBackupNotConfigured: '未配置',
        nodeBackupValid: '已验证：{version}',
        nodeBackupInvalid: '备用路径无效：{reason}',
        nodeBackupSaved: '备用路径已保存。',
        nodeBackupCleared: '备用路径已清除。',
        nodeBackupClearing: '正在清除…',
        nodeBackupValidating: '正在验证…',
      },
      en: {
        nav: 'Windows development environment',
        title: 'Windows development environment',
        description: 'Inspect the DSH host connection for this Windows environment and manage enabled development policies.',
        hostLabel: 'Host connection status',
        loading: 'Reading host status…',
        ready: 'Connected',
        error: 'Read failed',
        refresh: 'Check again',
        refreshing: 'Checking…',
        unavailable: 'Unavailable',
        pluginVersion: 'Plugin version',
        supportedDsh: 'Supported DSH range',
        verifiedDsh: 'Last verified DSH',
        actualDsh: 'Running DSH',
        dshUnverified: 'Running DSH {actual} is inside the declared range but has not completed full regression verification (last verified: {verified}). Features may work; check the plugin release notes.',
        platform: 'Platform',
        observedAt: 'Status generated',
        requestFailed: 'Could not reach the DSH host',
        pythonTitle: 'Set Python UTF-8 automatically',
        pythonDesc: 'Provide UTF-8 to Python child processes started after enabling. Existing explicit settings are not overridden.',
        pythonSwitchLabel: 'Set Python UTF-8 automatically',
        pythonScope: 'Affects only DSH child processes started after enabling that do not actively override their encoding.',
        requested: 'Requested setting',
        actualState: 'Effective state',
        environmentValue: 'Current PYTHONUTF8',
        environmentSource: 'Value source',
        requestedOn: 'On',
        requestedOff: 'Off',
        stateEffective: 'Effective',
        stateEffectiveExternal: 'Effective (external environment already uses UTF-8)',
        stateOff: 'Off',
        stateOverridden: 'Overridden by the external environment',
        stateNotApplied: 'Not applied yet',
        sourcePlugin: 'Set by plugin',
        sourceExternal: 'From external environment',
        sourceUnset: 'Not set',
        saving: 'Saving…',
        saved: 'Saved. Effective state has been checked again.',
        saveFailed: 'Save failed',
        toggleLabel: 'Toggle automatic Python UTF-8',
        pythonIoWarning: 'PYTHONIOENCODING={value} may override Python’s default output encoding; the plugin will not change it.',
        configWarnings: 'Configuration problems were found; unreadable values are not applied:',
        encodingTitle: 'Encoding guard and garbled-text warnings',
        encodingDesc: 'Reject a local read before decoding when it is confirmed not to be valid UTF-8. Warn about replacement characters or high-confidence mojibake in local tool results without rewriting the original result, exit status, or success/failure outcome.',
        encodingNote: 'This is not complete detection: text already misdecoded into valid characters may be unrecognizable from bytes alone, and uncertain files are not blocked. The plugin never guesses an encoding, transcodes automatically, or modifies the original file.',
        encodingToggleLabel: 'Encoding guard and garbled-text warnings',
        guidanceTitle: 'Short development guidance',
        guidanceDesc: 'Adds concise judgment rules and a dynamic Node summary to the next system prompt: prefer file tools, confirm encoding on garbled text, investigate failures first, avoid expanding scope without confirmation, and rely on the actual environment.',
        guidanceNote: 'Arbitrary prompt editing is not offered. When off, neither rules nor the Node summary are injected, and nothing is updated by appending session messages; saved session history is unchanged.',
        guidanceToggleLabel: 'Short development guidance',
        powershellTitle: 'PowerShell path',
        powershellDesc: 'Shows the program, version and source the official DSH PowerShell executor is actually using. Automatic discovery is only for display and prefill; the official pwshPath is written through the DSH configuration service only after explicit validation and save.',
        powershellUnavailable: 'DSH could not identify its official PowerShell executor; manual candidates can still be validated, but nothing is reported as taken over.',
        psActualPath: 'Actual executable',
        psActualVersion: 'Actual version',
        psSource: 'Path source',
        psSourceAuto: 'DSH automatic resolution',
        psSourceConfigured: 'Specified in official config',
        psSourceUnknown: 'Unknown',
        psDeclaredPath: 'Declared official value',
        psObservedAt: 'PowerShell observation time',
        psRecommendedNote: 'The actual path does not meet the plugin’s recommended takeover criteria (PowerShell 7.x Core). It is shown truthfully and never replaced automatically.',
        psUnavailableVersion: 'Unavailable',
        psCandidates: 'Discovered candidate paths',
        psNoCandidates: 'No candidates were discovered; you can still enter a path below.',
        psUseCandidate: 'Use this',
        psManualTitle: 'Validate a candidate or manual path',
        psManualDesc: 'Manual validation starts the selected program with your current user permissions, fixed arguments, a timeout and an output limit. This only validates and reports; it saves nothing and changes no official config.',
        psManualLabel: 'PowerShell executable path',
        psManualPlaceholder: 'Full path to pwsh.exe',
        psValidate: 'Validate path',
        psValidating: 'Validating…',
        psValidCore7: 'Passed: PowerShell {version} (Core)',
        psIncompatible: 'Version mismatch: PowerShell 7.x Core is required; found {edition} {version}',
        psNotPowerShell: 'Not PowerShell: the program did not return the probe marker',
        psNotFound: 'Path does not exist',
        psNotAFile: 'Path is not a regular file',
        psNotExecutable: 'Cannot execute: permission or file format denied',
        psNotAccessible: 'Cannot access this path',
        psTimeout: 'Validation timed out',
        psOutputInvalid: 'Probe output was invalid',
        psExecutionFailed: 'Failed to start or execute',
        psValidationFailed: 'Validation request failed',
        psNoSaveNote: 'Validation results are not written to plugin config or official executor config.',
        psAutoHint: 'A discovered candidate is prefilled; it still requires real validation.',
        psControlLabel: 'PowerShell path control',
        psControlFollowing: 'Following DSH: the plugin does not write official config and only reports actual facts.',
        psControlEffective: 'Specified path is effective: the official executor is using the PowerShell you saved and validated.',
        psControlPending: 'The official config has been written, but the official executor is not yet using that path; waiting for it to take effect.',
        psControlInvalid: 'The saved specified path is currently invalid or no longer qualifies. The plugin will not silently return to following; repair and validate it again, or explicitly switch back to following.',
        psControlExternal: 'Official config was changed externally and differs from the path last written by the plugin. The plugin has stopped overwriting it; explicitly reapply a validated path to continue.',
        psControlUnavailable: 'DSH cannot confirm writable official PowerShell configuration, so takeover is unavailable; detection and validation remain available.',
        psOwnedPath: 'Last written by plugin',
        psOriginal: 'Original official value before takeover',
        psOriginalUnset: 'Not set (automatic resolution)',
        psApply: 'Save and take over',
        psApplying: 'Applying…',
        psFollow: 'Switch back to following DSH',
        psRestoring: 'Restoring…',
        psApplyNote: 'Apply is available only after validation succeeds above. It validates again before writing the official pwshPath through the DSH configuration service.',
        psApplySaved: 'Path written to official config; effective state was checked again.',
        psFollowSaved: 'Switched back to following DSH and restored the pre-takeover official value or automatic resolution.',
        psActionFailed: 'Action failed',
        nodeTitle: 'Node and nvm',
        nodeDesc: 'Shows actual PATH resolution, the nvm link and real usable version directories. The plugin never changes nvm or PATH.',
        nodeObservedAt: 'Node observation time',
        nodeManager: 'Management',
        nodeManagerNvm: 'Managed by nvm-windows',
        nodeManagerUnknown: 'Not recognized as nvm-windows',
        nodeRoot: 'nvm root',
        nodeRootMissing: 'directory does not exist',
        nodeLink: 'nodejs link',
        nodeLinkState: 'Link state',
        linkValid: 'Valid',
        linkDangling: 'Dangling; target does not exist',
        linkMissing: 'Missing',
        linkNotALink: 'Not a symbolic link',
        linkNotDirectory: 'Target is not a directory',
        linkUnknown: 'Unknown',
        nodeTarget: 'Link target',
        nodeCurrent: 'Current node',
        nodeCurrentMissing: 'node is not resolved from PATH',
        nodeRealPath: 'Resolved executable',
        nodeVersion: 'Actual version',
        nodeViaLink: 'Uses the nvm link',
        yes: 'Yes',
        no: 'No',
        nodeInstalled: 'Installed versions (with node.exe)',
        nodeInstalledEmpty: 'No usable version directory found',
        nodeCommands: 'Command resolution order',
        nodeCurrentTag: 'current',
        nodeNoCandidates: 'No candidate found on PATH',
        nodeBackup: 'Backup Node executable (hint only)',
        nodeBackupDesc: 'A user-specified fallback path reported to the agent; it never changes PATH or nvm. The actual current resolution is always shown as the fact.',
        nodeBackupAutoHint: 'The current node path is filled in automatically but not saved yet.',
        nodeBackupPlaceholder: 'Full path to node.exe',
        nodeBackupValidate: 'Validate and save',
        nodeBackupClear: 'Clear backup path',
        nodeBackupNotConfigured: 'Not configured',
        nodeBackupValid: 'Verified: {version}',
        nodeBackupInvalid: 'Invalid backup path: {reason}',
        nodeBackupSaved: 'Backup path saved.',
        nodeBackupCleared: 'Backup path cleared.',
        nodeBackupClearing: 'Clearing…',
        nodeBackupValidating: 'Validating…',
      },
    };

    const styles = {
      page: {
        display: 'grid',
        gap: '16px',
        maxWidth: '760px',
        padding: '8px 0 24px',
        color: 'var(--dsw-alias-label-primary)',
        fontSize: '14px',
        lineHeight: '1.5',
      },
      heading: { display: 'grid', gap: '6px' },
      title: { margin: 0, fontSize: '18px', fontWeight: 600 },
      description: { margin: 0, color: 'var(--dsw-alias-label-secondary)' },
      sectionTitle: { margin: 0, fontSize: '15px', fontWeight: 600 },
      card: {
        display: 'grid',
        gap: '12px',
        padding: '14px 16px',
        border: '1px solid var(--dsw-alias-border-l1)',
        borderRadius: '10px',
        background: 'var(--dsw-alias-bg-layer-1)',
      },
      row: { display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' },
      spread: { display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '16px', flexWrap: 'wrap' },
      statusDot: { width: '8px', height: '8px', borderRadius: '999px', display: 'inline-block' },
      statusText: { fontWeight: 600 },
      details: { display: 'grid', gridTemplateColumns: 'minmax(120px, 0.9fr) minmax(0, 1.6fr)', gap: '8px 16px', margin: 0 },
      term: { color: 'var(--dsw-alias-label-secondary)', margin: 0 },
      value: { margin: 0, overflowWrap: 'anywhere' },
      button: {
        justifySelf: 'start',
        padding: '6px 12px',
        border: '1px solid var(--dsw-alias-border-l2)',
        borderRadius: '7px',
        background: 'var(--dsw-alias-bg-base)',
        color: 'var(--dsw-alias-label-primary)',
        font: 'inherit',
        cursor: 'pointer',
      },
      switchButton: {
        flex: '0 0 auto',
        display: 'inline-flex',
        alignItems: 'center',
        width: '38px',
        height: '22px',
        padding: '2px',
        border: '1px solid var(--dsw-alias-border-l2)',
        borderRadius: '999px',
        background: 'var(--dsw-alias-bg-base)',
        cursor: 'pointer',
        justifyContent: 'flex-start',
      },
      switchButtonOn: {
        background: 'var(--dsw-alias-brand-primary)',
        borderColor: 'var(--dsw-alias-brand-primary)',
        justifyContent: 'flex-end',
      },
      switchKnob: {
        display: 'block',
        width: '16px',
        height: '16px',
        borderRadius: '999px',
        background: 'var(--dsw-alias-bg-layer-1)',
      },
      error: { margin: 0, color: 'var(--dsw-alias-state-error-primary)', overflowWrap: 'anywhere' },
      warning: { margin: 0, color: 'var(--dsw-alias-state-warn-primary)', overflowWrap: 'anywhere' },
      hint: { margin: 0, color: 'var(--dsw-alias-label-secondary)', fontSize: '13px' },
      success: { margin: 0, color: 'var(--dsw-alias-state-success-primary)' },
      code: { fontFamily: 'ui-monospace, SFMono-Regular, Consolas, monospace' },
      inlineButtons: { display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' },
      list: { margin: '4px 0 0', paddingLeft: '22px', display: 'grid', gap: '3px' },
      input: {
        width: '100%',
        boxSizing: 'border-box',
        padding: '7px 10px',
        border: '1px solid var(--dsw-alias-border-l2)',
        borderRadius: '7px',
        background: 'var(--dsw-alias-bg-base)',
        color: 'var(--dsw-alias-label-primary)',
        font: 'inherit',
      },
    };

    function Dot({ kind }) {
      const color = kind === 'ready'
        ? 'var(--dsw-alias-state-success-primary)'
        : kind === 'error'
          ? 'var(--dsw-alias-state-error-primary)'
          : 'var(--dsw-alias-state-idle-primary)';
      return h('span', { style: { ...styles.statusDot, background: color }, 'aria-hidden': true });
    }

    function ValueRow({ label, children }) {
      return h(React.Fragment, null,
        h('dt', { style: styles.term }, label),
        h('dd', { style: styles.value }, children),
      );
    }

    function errorMessage(error) {
      return error instanceof Error ? error.message : String(error);
    }

    async function fetchStatus(signal, { refresh = false } = {}) {
      const response = await fetch(`/dsh-windows-dev-env/status${refresh ? '?refresh=1' : ''}`, {
        method: 'GET',
        headers: { accept: 'application/json' },
        cache: 'no-store',
        signal,
      });
      let payload = null;
      try {
        payload = await response.json();
      } catch {
        payload = null;
      }
      if (!response.ok || payload?.ok !== true) {
        throw new Error(payload?.error?.message || `HTTP ${response.status}`);
      }
      return payload;
    }

    function wait(ms) {
      return new Promise((resolve) => setTimeout(resolve, ms));
    }

    function describeEffective(t, feature) {
      const state = feature?.effective?.state;
      if (state === 'effective') return feature.effective.source === 'external' ? t('stateEffectiveExternal') : t('stateEffective');
      if (state === 'overridden') return t('stateOverridden');
      if (state === 'not-applied') return t('stateNotApplied');
      return t('stateOff');
    }

    function describeSource(t, source) {
      if (source === 'plugin') return t('sourcePlugin');
      if (source === 'external') return t('sourceExternal');
      return t('sourceUnset');
    }

    function describePowerShellValidation(t, validation) {
      if (!validation) return '';
      const key = {
        'valid-core7': 'psValidCore7',
        'incompatible-version': 'psIncompatible',
        'not-powershell': 'psNotPowerShell',
        'not-found': 'psNotFound',
        'not-a-file': 'psNotAFile',
        'not-executable': 'psNotExecutable',
        'not-accessible': 'psNotAccessible',
        timeout: 'psTimeout',
        'output-invalid': 'psOutputInvalid',
        'execution-failed': 'psExecutionFailed',
      }[validation.status];
      let text = key
        ? t(key)
          .replace('{version}', validation.version ?? '?')
          .replace('{edition}', validation.edition ?? '?')
        : (validation.message || validation.status || t('psValidationFailed'));
      if (validation.message && ['execution-failed', 'output-invalid', 'not-accessible'].includes(validation.status)) {
        text += `: ${validation.message}`;
      }
      return text;
    }

    function PowerShellCard({ t, powershell, input, busy, result, control, actionBusy, actionNotice, onInput, onUseCandidate, onValidate, onApply, onFollow }) {
      const ps = powershell ?? { available: false, reason: 'executor-unavailable', candidates: [] };
      const actual = ps.actual;
      const validation = actual?.validation;
      const candidates = ps.candidates ?? [];
      const source = actual?.source === 'configured'
        ? t('psSourceConfigured')
        : actual?.source === 'auto' ? t('psSourceAuto') : t('psSourceUnknown');
      const autoHint = input !== '' && !result && candidates[0] && input.toLowerCase() === candidates[0].toLowerCase();
      const ctrl = control ?? { supported: false, mode: 'follow', state: 'unavailable', reason: 'unknown' };
      const controlKey = {
        following: 'psControlFollowing',
        effective: 'psControlEffective',
        pending: 'psControlPending',
        invalid: 'psControlInvalid',
        'external-modified': 'psControlExternal',
        unavailable: 'psControlUnavailable',
      }[ctrl.state] ?? 'psControlUnavailable';
      const controlStyle = ['following', 'effective'].includes(ctrl.state)
        ? styles.success
        : ['pending', 'external-modified', 'unavailable'].includes(ctrl.state) ? styles.warning : styles.error;
      const canApply = Boolean(ctrl.supported && result?.validation?.valid === true);
      const canFollow = Boolean(ctrl.supported && ctrl.mode === 'specified');
      return h('div', { style: styles.card, 'data-testid': 'dsh-wde-powershell-card' },
        h('div', { style: { display: 'grid', gap: '4px' } },
          h('h3', { style: styles.sectionTitle }, t('powershellTitle')),
          h('p', { style: styles.hint }, t('powershellDesc')),
        ),
        !ps.available ? h('p', {
          style: styles.warning, role: 'status', 'data-testid': 'dsh-wde-powershell-unavailable',
        }, t('powershellUnavailable')) : h(React.Fragment, null,
          h('dl', { style: styles.details, 'data-testid': 'dsh-wde-powershell-actual' },
            h(ValueRow, { label: t('psObservedAt') }, ps.observedAt),
            h(ValueRow, { label: t('psActualPath') }, h('span', { style: styles.code }, actual.path)),
            actual.declaredPath ? h(ValueRow, { label: t('psDeclaredPath') }, h('span', { style: styles.code }, actual.declaredPath)) : null,
            h(ValueRow, { label: t('psSource') }, source),
            h(ValueRow, { label: t('psActualVersion') }, validation?.version
              ? `${validation.edition ?? ''} ${validation.version}`.trim()
              : t('psUnavailableVersion')),
          ),
          validation ? h('p', {
            style: validation.valid ? styles.success : styles.warning,
            role: 'status',
            'data-testid': 'dsh-wde-powershell-actual-status',
            'data-status': validation.status,
          }, describePowerShellValidation(t, validation)) : null,
          validation && !validation.valid ? h('p', { style: styles.hint }, t('psRecommendedNote')) : null,
        ),
        ps.available ? h('div', { style: { display: 'grid', gap: '4px' } },
          h('span', { style: styles.term }, t('psCandidates')),
          candidates.length > 0
            ? h('ul', { style: styles.list }, candidates.map((candidate, index) => h('li', {
              key: candidate, style: { marginBottom: '4px' },
            },
              h('span', { style: { ...styles.code, overflowWrap: 'anywhere' } }, candidate),
              ' ',
              h('button', {
                type: 'button',
                style: { ...styles.button, padding: '2px 8px', fontSize: '12px' },
                onClick: () => onUseCandidate(candidate),
                'data-testid': `dsh-wde-powershell-candidate-${index}`,
              }, t('psUseCandidate')),
            )))
            : h('p', { style: styles.hint }, t('psNoCandidates')),
        ) : null,
        h('div', { style: { display: 'grid', gap: '8px', borderTop: '1px solid var(--dsw-alias-border-l1)', paddingTop: '12px' } },
          h('h4', { style: styles.sectionTitle }, t('psControlLabel')),
          h('p', {
            style: controlStyle,
            role: 'status',
            'data-testid': 'dsh-wde-powershell-control',
            'data-state': ctrl.state,
            'data-mode': ctrl.mode,
          }, `${t(controlKey)}${!ctrl.supported && ctrl.reason ? ` (${ctrl.reason})` : ''}`),
          ctrl.ownedPath ? h('p', { style: styles.hint }, `${t('psOwnedPath')}: ${ctrl.ownedPath}`) : null,
          ctrl.mode === 'specified' ? h('p', { style: styles.hint }, `${t('psOriginal')}: ${ctrl.originalWasSet ? ctrl.originalPath : t('psOriginalUnset')}`) : null,
          actionNotice?.kind === 'error' ? h('p', { style: styles.error, role: 'alert', 'data-testid': 'dsh-wde-powershell-action' }, `${t('psActionFailed')}: ${actionNotice.message}`) : null,
          actionNotice?.kind === 'applied' ? h('p', { style: styles.success, role: 'status', 'data-testid': 'dsh-wde-powershell-action' }, t('psApplySaved')) : null,
          actionNotice?.kind === 'followed' ? h('p', { style: styles.success, role: 'status', 'data-testid': 'dsh-wde-powershell-action' }, t('psFollowSaved')) : null,
          canFollow ? h('div', { style: styles.inlineButtons },
            h('button', {
              type: 'button',
              style: { ...styles.button, opacity: actionBusy !== null || busy ? 0.6 : 1 },
              disabled: actionBusy !== null || busy,
              onClick: onFollow,
              'data-testid': 'dsh-wde-powershell-follow',
            }, actionBusy === 'follow' ? t('psRestoring') : t('psFollow')),
          ) : null,
        ),
        h('div', { style: { display: 'grid', gap: '8px', borderTop: '1px solid var(--dsw-alias-border-l1)', paddingTop: '12px' } },
          h('h4', { style: styles.sectionTitle }, t('psManualTitle')),
          h('p', { style: styles.hint }, t('psManualDesc')),
          h('input', {
            type: 'text',
            style: styles.input,
            value: input,
            placeholder: t('psManualPlaceholder'),
            'aria-label': t('psManualLabel'),
            disabled: busy,
            onChange: (event) => onInput(event.target.value),
            'data-testid': 'dsh-wde-powershell-input',
          }),
          autoHint ? h('p', { style: styles.hint }, t('psAutoHint')) : null,
          h('div', { style: styles.inlineButtons },
            h('button', {
              type: 'button',
              style: { ...styles.button, opacity: busy || actionBusy !== null ? 0.6 : 1 },
              disabled: busy || actionBusy !== null,
              onClick: onValidate,
              'data-testid': 'dsh-wde-powershell-validate',
            }, busy ? t('psValidating') : t('psValidate')),
            canApply ? h('button', {
              type: 'button',
              style: { ...styles.button, opacity: actionBusy !== null || busy ? 0.6 : 1 },
              disabled: actionBusy !== null || busy,
              onClick: onApply,
              'data-testid': 'dsh-wde-powershell-apply',
            }, actionBusy === 'apply' ? t('psApplying') : t('psApply')) : null,
          ),
          result?.error ? h('p', { style: styles.error, role: 'alert', 'data-testid': 'dsh-wde-powershell-result', 'data-status': 'request-failed' }, `${t('psValidationFailed')}: ${result.error}`) : null,
          result?.validation ? h('p', {
            style: result.validation.valid ? styles.success : styles.error,
            role: 'status',
            'data-testid': 'dsh-wde-powershell-result',
            'data-status': result.validation.status,
          }, describePowerShellValidation(t, result.validation)) : null,
          canApply ? h('p', { style: styles.hint }, t('psApplyNote')) : null,
          h('p', { style: styles.hint }, t('psNoSaveNote')),
        ),
      );
    }

    function NodeCard({ t, node, backupInput, backupBusy, backupNotice, onBackupInput, onSaveBackup, onClearBackup }) {
      const linkState = {
        valid: 'linkValid', dangling: 'linkDangling', missing: 'linkMissing', 'not-a-link': 'linkNotALink',
        'not-a-directory': 'linkNotDirectory', unknown: 'linkUnknown',
      };
      const current = node.current;
      const installed = node.installedVersions ?? [];
      const backup = node.backup ?? { status: 'not-configured', configuredPath: null };
      const autoHint = backup.status === 'not-configured' && current?.path && backupInput === current.path;
      return h('div', { style: styles.card, 'data-testid': 'dsh-wde-node-card' },
        h('div', { style: { display: 'grid', gap: '4px' } },
          h('h3', { style: styles.sectionTitle }, t('nodeTitle')),
          h('p', { style: styles.hint }, t('nodeDesc')),
        ),
        h('dl', { style: styles.details, 'data-testid': 'dsh-wde-node-facts' },
          h(ValueRow, { label: t('nodeObservedAt') }, node.observedAt),
          h(ValueRow, { label: t('nodeManager') }, node.manager?.kind === 'nvm-windows' ? t('nodeManagerNvm') : t('nodeManagerUnknown')),
          node.manager?.kind === 'nvm-windows' ? h(ValueRow, { label: t('nodeRoot') }, `${node.manager.root}${node.manager.rootExists ? '' : ` (${t('nodeRootMissing')})`}`) : null,
          node.link ? h(React.Fragment, null,
            h(ValueRow, { label: t('nodeLinkState') }, t(linkState[node.link.state] ?? 'linkUnknown')),
            node.link.target ? h(ValueRow, { label: t('nodeTarget') }, h('span', { style: styles.code }, node.link.target)) : null,
          ) : null,
          h(ValueRow, { label: t('nodeCurrent') }, current ? h('span', { style: styles.code }, current.path) : t('nodeCurrentMissing')),
          current ? h(ValueRow, { label: t('nodeRealPath') }, current.realPath ? h('span', { style: styles.code }, current.realPath) : t('unavailable')) : null,
          current ? h(ValueRow, { label: t('nodeVersion') }, current.version ?? `${t('unavailable')} (${current.error?.message ?? 'unknown'})`) : null,
          current ? h(ValueRow, { label: t('nodeViaLink') }, current.viaNvmLink ? t('yes') : t('no')) : null,
          h(ValueRow, { label: t('nodeInstalled') }, installed.length > 0 ? installed.map((version) => version.name).join(', ') : t('nodeInstalledEmpty')),
        ),
        h('div', { style: { display: 'grid', gap: '6px' } },
          h('span', { style: styles.term }, t('nodeCommands')),
          ...Object.entries(node.commands ?? {}).map(([name, info]) => h('div', { key: name, 'data-testid': `dsh-wde-node-command-${name}` },
            h('span', { style: styles.code }, name),
            (info.candidates ?? []).length === 0
              ? h('p', { style: styles.hint }, t('nodeNoCandidates'))
              : h('ol', { style: styles.list }, info.candidates.map((candidate, index) => h('li', { key: candidate },
                h('span', { style: styles.code }, candidate),
                index === 0 ? ` (${t('nodeCurrentTag')})` : '',
              ))),
          )),
        ),
        h('div', { style: { display: 'grid', gap: '8px', borderTop: '1px solid var(--dsw-alias-border-l1)', paddingTop: '12px' } },
          h('h4', { style: styles.sectionTitle }, t('nodeBackup')),
          h('p', { style: styles.hint }, t('nodeBackupDesc')),
          h('input', {
            type: 'text',
            style: styles.input,
            value: backupInput,
            placeholder: t('nodeBackupPlaceholder'),
            'aria-label': t('nodeBackup'),
            disabled: backupBusy !== null,
            onChange: (event) => onBackupInput(event.target.value),
            'data-testid': 'dsh-wde-node-backup-input',
          }),
          autoHint ? h('p', { style: styles.hint }, t('nodeBackupAutoHint')) : null,
          h('p', {
            style: backup.status === 'invalid' ? styles.error : backup.status === 'valid' ? styles.success : styles.hint,
            role: backup.status === 'invalid' ? 'alert' : undefined,
            'data-testid': 'dsh-wde-node-backup-status',
            'data-status': backup.status,
          },
            backup.status === 'valid'
              ? t('nodeBackupValid').replace('{version}', backup.version ?? '?')
              : backup.status === 'invalid'
                ? t('nodeBackupInvalid').replace('{reason}', backup.error?.message ?? 'unknown')
                : t('nodeBackupNotConfigured'),
          ),
          h('div', { style: styles.inlineButtons },
            h('button', {
              type: 'button', style: { ...styles.button, opacity: backupBusy !== null ? 0.6 : 1 },
              disabled: backupBusy !== null, onClick: onSaveBackup, 'data-testid': 'dsh-wde-node-backup-save',
            }, backupBusy === 'save' ? t('nodeBackupValidating') : t('nodeBackupValidate')),
            backup.configuredPath !== null ? h('button', {
              type: 'button', style: { ...styles.button, opacity: backupBusy !== null ? 0.6 : 1 },
              disabled: backupBusy !== null, onClick: onClearBackup, 'data-testid': 'dsh-wde-node-backup-clear',
            }, backupBusy === 'clear' ? t('nodeBackupClearing') : t('nodeBackupClear')) : null,
          ),
          backupNotice?.kind === 'saved' ? h('p', { style: styles.success, role: 'status' }, t('nodeBackupSaved')) : null,
          backupNotice?.kind === 'cleared' ? h('p', { style: styles.success, role: 'status' }, t('nodeBackupCleared')) : null,
          backupNotice?.kind === 'error' ? h('p', { style: styles.error, role: 'alert' }, `${t('saveFailed')}: ${backupNotice.message}`) : null,
        ),
      );
    }

    function SettingsPage({ t }) {
      const [state, setState] = React.useState({ phase: 'loading', data: null, error: null });
      const [saving, setSaving] = React.useState(false);
      const [notice, setNotice] = React.useState(null);
      const [guardSaving, setGuardSaving] = React.useState(false);
      const [guardNotice, setGuardNotice] = React.useState(null);
      const [guidanceSaving, setGuidanceSaving] = React.useState(false);
      const [guidanceNotice, setGuidanceNotice] = React.useState(null);
      const [backupInput, setBackupInput] = React.useState('');
      const [backupDirty, setBackupDirty] = React.useState(false);
      const [backupBusy, setBackupBusy] = React.useState(null);
      const [backupNotice, setBackupNotice] = React.useState(null);
      const [psInput, setPsInput] = React.useState('');
      const [psDirty, setPsDirty] = React.useState(false);
      const [psBusy, setPsBusy] = React.useState(false);
      const [psResult, setPsResult] = React.useState(null);
      const [psActionBusy, setPsActionBusy] = React.useState(null);
      const [psActionNotice, setPsActionNotice] = React.useState(null);

      const load = React.useCallback(async (signal, { refresh = false } = {}) => {
        setState((current) => ({ phase: 'loading', data: current.data, error: null }));
        try {
          const payload = await fetchStatus(signal, { refresh });
          if (!signal?.aborted) setState({ phase: 'ready', data: payload, error: null });
        } catch (error) {
          if (signal?.aborted) return;
          setState({ phase: 'error', data: null, error: errorMessage(error) });
        }
      }, []);

      React.useEffect(() => {
        const controller = new AbortController();
        void load(controller.signal);
        return () => controller.abort();
      }, [load]);

      const data = state.data;
      React.useEffect(() => {
        if (state.phase !== 'ready' || backupDirty) return;
        const node = data?.node;
        setBackupInput(node?.backup?.configuredPath ?? node?.current?.path ?? '');
      }, [state.phase, data, backupDirty]);
      React.useEffect(() => {
        if (state.phase !== 'ready' || psDirty) return;
        const ps = data?.powershell;
        setPsInput(ps?.candidates?.[0] ?? ps?.actual?.path ?? '');
      }, [state.phase, data, psDirty]);

      const onRefresh = () => {
        setNotice(null);
        setGuardNotice(null);
        setGuidanceNotice(null);
        setBackupNotice(null);
        setPsResult(null);
        setPsActionNotice(null);
        const controller = new AbortController();
        void load(controller.signal, { refresh: true });
      };

      const waitForDesired = async (key, desired) => {
        for (let attempt = 0; attempt < 20; attempt += 1) {
          await wait(100);
          try {
            const candidate = await fetchStatus();
            if (candidate.config?.features?.[key] === desired) return candidate;
          } catch {
            // The plugin is being reloaded by the configuration change.
          }
        }
        return null;
      };

      const onToggle = async () => {
        if (saving || state.phase !== 'ready') return;
        const current = state.data.config.features.pythonUtf8;
        const desired = !current;
        setSaving(true);
        setNotice(null);
        try {
          let response;
          try {
            response = await fetch('/dsh-windows-dev-env/settings', {
              method: 'POST',
              headers: { 'content-type': 'application/json', accept: 'application/json' },
              body: JSON.stringify({ pythonUtf8: desired }),
            });
          } catch (error) {
            const recovered = await waitForDesired('pythonUtf8', desired);
            if (recovered) {
              setState({ phase: 'ready', data: recovered, error: null });
              setNotice({ kind: 'saved' });
              return;
            }
            throw error;
          }
          let payload = null;
          try {
            payload = await response.json();
          } catch {
            payload = null;
          }
          if (!response.ok || payload?.ok !== true) {
            throw new Error(payload?.error?.message || `HTTP ${response.status}`);
          }
          const latest = (await waitForDesired('pythonUtf8', desired)) ?? await fetchStatus();
          setState({ phase: 'ready', data: latest, error: null });
          setNotice({ kind: 'saved' });
        } catch (error) {
          setNotice({ kind: 'error', message: errorMessage(error) });
        } finally {
          setSaving(false);
        }
      };

      const onToggleGuard = async () => {
        if (guardSaving || state.phase !== 'ready') return;
        const desired = !state.data.config.features.encodingGuard;
        setGuardSaving(true);
        setGuardNotice(null);
        try {
          let response;
          try {
            response = await fetch('/dsh-windows-dev-env/settings', {
              method: 'POST',
              headers: { 'content-type': 'application/json', accept: 'application/json' },
              body: JSON.stringify({ encodingGuard: desired }),
            });
          } catch (error) {
            const recovered = await waitForDesired('encodingGuard', desired);
            if (recovered) {
              setState({ phase: 'ready', data: recovered, error: null });
              setGuardNotice({ kind: 'saved' });
              return;
            }
            throw error;
          }
          let payload = null;
          try {
            payload = await response.json();
          } catch {
            payload = null;
          }
          if (!response.ok || payload?.ok !== true) {
            throw new Error(payload?.error?.message || `HTTP ${response.status}`);
          }
          const latest = (await waitForDesired('encodingGuard', desired)) ?? await fetchStatus();
          setState({ phase: 'ready', data: latest, error: null });
          setGuardNotice({ kind: 'saved' });
        } catch (error) {
          setGuardNotice({ kind: 'error', message: errorMessage(error) });
        } finally {
          setGuardSaving(false);
        }
      };

      const onToggleGuidance = async () => {
        if (guidanceSaving || state.phase !== 'ready') return;
        const desired = !state.data.config.features.guidance;
        setGuidanceSaving(true);
        setGuidanceNotice(null);
        try {
          let response;
          try {
            response = await fetch('/dsh-windows-dev-env/settings', {
              method: 'POST',
              headers: { 'content-type': 'application/json', accept: 'application/json' },
              body: JSON.stringify({ guidance: desired }),
            });
          } catch (error) {
            const recovered = await waitForDesired('guidance', desired);
            if (recovered) {
              setState({ phase: 'ready', data: recovered, error: null });
              setGuidanceNotice({ kind: 'saved' });
              return;
            }
            throw error;
          }
          let payload = null;
          try {
            payload = await response.json();
          } catch {
            payload = null;
          }
          if (!response.ok || payload?.ok !== true) {
            throw new Error(payload?.error?.message || `HTTP ${response.status}`);
          }
          const latest = (await waitForDesired('guidance', desired)) ?? await fetchStatus();
          setState({ phase: 'ready', data: latest, error: null });
          setGuidanceNotice({ kind: 'saved' });
        } catch (error) {
          setGuidanceNotice({ kind: 'error', message: errorMessage(error) });
        } finally {
          setGuidanceSaving(false);
        }
      };

      const validatePowerShell = async () => {
        if (psBusy || state.phase !== 'ready') return;
        const path = psInput.trim();
        if (path === '') {
          setPsResult({ error: t('psManualPlaceholder') });
          return;
        }
        setPsBusy(true);
        setPsResult(null);
        try {
          const response = await fetch('/dsh-windows-dev-env/powershell/validate', {
            method: 'POST',
            headers: { 'content-type': 'application/json', accept: 'application/json' },
            body: JSON.stringify({ path }),
          });
          let payload = null;
          try {
            payload = await response.json();
          } catch {
            payload = null;
          }
          if (!response.ok || payload?.ok !== true || !payload?.validation) {
            throw new Error(payload?.error?.message || `HTTP ${response.status}`);
          }
          setPsResult({ validation: payload.validation });
        } catch (error) {
          setPsResult({ error: errorMessage(error) });
        } finally {
          setPsBusy(false);
        }
      };

      const waitForPowerShell = async (predicate) => {
        for (let attempt = 0; attempt < 30; attempt += 1) {
          await wait(100);
          try {
            const candidate = await fetchStatus();
            if (predicate(candidate.powershell?.control ?? {})) return candidate;
          } catch {
            // The plugin is being reloaded by the configuration change.
          }
        }
        return null;
      };

      const applyPowerShell = async () => {
        const validation = psResult?.validation;
        if (!validation?.valid || psActionBusy || state.phase !== 'ready') return;
        setPsActionBusy('apply');
        setPsActionNotice(null);
        try {
          let response;
          try {
            response = await fetch('/dsh-windows-dev-env/powershell/apply', {
              method: 'POST',
              headers: { 'content-type': 'application/json', accept: 'application/json' },
              body: JSON.stringify({ path: validation.path }),
            });
          } catch (error) {
            const recovered = await waitForPowerShell((control) => control.mode === 'specified' && control.ownedPath === validation.path);
            if (recovered) {
              setState({ phase: 'ready', data: recovered, error: null });
              setPsActionNotice({ kind: 'applied' });
              return;
            }
            throw error;
          }
          let payload = null;
          try {
            payload = await response.json();
          } catch {
            payload = null;
          }
          if (!response.ok || payload?.ok !== true) {
            throw new Error(payload?.error?.message || `HTTP ${response.status}`);
          }
          const desired = payload.saved?.path ?? validation.path;
          const latest = (await waitForPowerShell((control) => control.mode === 'specified' && control.ownedPath === desired))
            ?? await fetchStatus(undefined, { refresh: true });
          setState({ phase: 'ready', data: latest, error: null });
          setPsActionNotice({ kind: 'applied' });
        } catch (error) {
          setPsActionNotice({ kind: 'error', message: errorMessage(error) });
        } finally {
          setPsActionBusy(null);
        }
      };

      const followPowerShell = async () => {
        if (psActionBusy || state.phase !== 'ready') return;
        setPsActionBusy('follow');
        setPsActionNotice(null);
        try {
          let response;
          try {
            response = await fetch('/dsh-windows-dev-env/powershell/follow', {
              method: 'POST',
              headers: { 'content-type': 'application/json', accept: 'application/json' },
              body: '{}',
            });
          } catch (error) {
            const recovered = await waitForPowerShell((control) => control.mode === 'follow');
            if (recovered) {
              setState({ phase: 'ready', data: recovered, error: null });
              setPsActionNotice({ kind: 'followed' });
              setPsResult(null);
              setPsDirty(false);
              return;
            }
            throw error;
          }
          let payload = null;
          try {
            payload = await response.json();
          } catch {
            payload = null;
          }
          if (!response.ok || payload?.ok !== true) {
            throw new Error(payload?.error?.message || `HTTP ${response.status}`);
          }
          const latest = (await waitForPowerShell((control) => control.mode === 'follow'))
            ?? await fetchStatus(undefined, { refresh: true });
          setState({ phase: 'ready', data: latest, error: null });
          setPsActionNotice({ kind: 'followed' });
          setPsResult(null);
          setPsDirty(false);
        } catch (error) {
          setPsActionNotice({ kind: 'error', message: errorMessage(error) });
        } finally {
          setPsActionBusy(null);
        }
      };

      const waitForConfig = async (predicate) => {
        for (let attempt = 0; attempt < 20; attempt += 1) {
          await wait(100);
          try {
            const candidate = await fetchStatus();
            if (predicate(candidate)) return candidate;
          } catch {
            // The plugin is being reloaded after the persisted change.
          }
        }
        return null;
      };

      const saveNodeBackup = async (path) => {
        setBackupBusy(path === null ? 'clear' : 'save');
        setBackupNotice(null);
        try {
          const response = await fetch('/dsh-windows-dev-env/node/backup', {
            method: 'POST',
            headers: { 'content-type': 'application/json', accept: 'application/json' },
            body: JSON.stringify({ path }),
          });
          let payload = null;
          try {
            payload = await response.json();
          } catch {
            payload = null;
          }
          if (!response.ok || payload?.ok !== true) {
            throw new Error(payload?.error?.message || `HTTP ${response.status}`);
          }
          const desired = payload.saved?.nodeBackupPath ?? null;
          const latest = (await waitForConfig((candidate) => (candidate.config?.node?.backupPath ?? null) === desired))
            ?? await fetchStatus(undefined, { refresh: true });
          setState({ phase: 'ready', data: latest, error: null });
          setBackupDirty(false);
          setBackupInput(desired ?? latest.node?.current?.path ?? '');
          setBackupNotice({ kind: path === null ? 'cleared' : 'saved' });
        } catch (error) {
          setBackupNotice({ kind: 'error', message: errorMessage(error) });
        } finally {
          setBackupBusy(null);
        }
      };

      const onSaveBackup = () => {
        const path = backupInput.trim();
        if (path === '') {
          setBackupNotice({ kind: 'error', message: t('nodeBackupPlaceholder') });
          return;
        }
        void saveNodeBackup(path);
      };

      const isReady = state.phase === 'ready';
      const isError = state.phase === 'error';
      const statusText = state.phase === 'loading' ? t('loading') : isError ? t('error') : t('ready');
      const dotKind = state.phase === 'loading' ? 'loading' : isError ? 'error' : 'ready';
      const feature = isReady ? data.effective?.pythonUtf8 : null;
      const requested = isReady ? data.config?.features?.pythonUtf8 === true : false;
      const guardEnabled = isReady ? data.config?.features?.encodingGuard === true : false;
      const guidanceEnabled = isReady ? data.config?.features?.guidance === true : false;
      const node = isReady ? data.node : null;

      return h('section', { style: styles.page, 'data-testid': 'dsh-wde-settings' },
        h('header', { style: styles.heading },
          h('h2', { style: styles.title }, t('title')),
          h('p', { style: styles.description }, t('description')),
        ),
        h('div', { style: styles.card },
          h('div', { style: styles.row, role: 'status', 'aria-live': 'polite', 'data-testid': 'dsh-wde-status', 'data-phase': state.phase },
            h(Dot, { kind: dotKind }),
            h('span', { style: { ...styles.statusText, ...(isError ? { color: 'var(--dsw-alias-state-error-primary)' } : null) } }, `${t('hostLabel')}: ${statusText}`),
          ),
          isError ? h('p', { style: styles.error, role: 'alert' }, `${t('requestFailed')}: ${state.error}`) : null,
          isReady ? h('dl', { style: styles.details },
            h(ValueRow, { label: t('pluginVersion') }, data.plugin.version),
            h(ValueRow, { label: t('supportedDsh') }, data.dsh.supported),
            h(ValueRow, { label: t('verifiedDsh') }, data.dsh.verified || t('unavailable')),
            h(ValueRow, { label: t('actualDsh') }, data.dsh.actual || t('unavailable')),
            h(ValueRow, { label: t('platform') }, data.platform),
            h(ValueRow, { label: t('observedAt') }, data.observedAt),
          ) : null,
          isReady && data.dsh.actual && data.dsh.actualIsVerified === false
            ? h('p', { style: styles.warning, role: 'note', 'data-testid': 'dsh-wde-dsh-note' },
              t('dshUnverified').replace('{actual}', data.dsh.actual).replace('{verified}', data.dsh.verified || '?'))
            : null,
          h('button', {
            type: 'button',
            style: { ...styles.button, opacity: state.phase === 'loading' ? 0.65 : 1 },
            disabled: state.phase === 'loading',
            onClick: onRefresh,
          }, state.phase === 'loading' ? t('refreshing') : t('refresh')),
        ),
        isReady ? h('div', { style: styles.card, 'data-testid': 'dsh-wde-python-card' },
          h('div', { style: styles.spread },
            h('div', { style: { display: 'grid', gap: '4px' } },
              h('h3', { style: styles.sectionTitle }, t('pythonTitle')),
              h('p', { style: styles.hint }, t('pythonDesc')),
            ),
            h('button', {
              type: 'button',
              role: 'switch',
              'aria-checked': requested,
              'aria-label': t('toggleLabel'),
              disabled: saving,
              onClick: onToggle,
              style: { ...styles.switchButton, ...(requested ? styles.switchButtonOn : null), opacity: saving ? 0.6 : 1 },
              'data-testid': 'dsh-wde-python-toggle',
            }, h('span', { style: styles.switchKnob })),
          ),
          h('p', { style: styles.hint }, t('pythonScope')),
          feature ? h('dl', { style: styles.details, 'data-testid': 'dsh-wde-python-state', 'data-state': feature.effective?.state ?? 'unknown' },
            h(ValueRow, { label: t('requested') }, feature.requested ? t('requestedOn') : t('requestedOff')),
            h(ValueRow, { label: t('actualState') }, describeEffective(t, feature)),
            h(ValueRow, { label: t('environmentValue') }, feature.environment?.value === null ? t('sourceUnset') : h('span', { style: styles.code }, feature.environment.value)),
            h(ValueRow, { label: t('environmentSource') }, describeSource(t, feature.environment?.source)),
          ) : null,
          saving ? h('p', { style: styles.hint, role: 'status' }, t('saving')) : null,
          notice?.kind === 'saved' ? h('p', { style: styles.success, role: 'status' }, t('saved')) : null,
          notice?.kind === 'error' ? h('p', { style: styles.error, role: 'alert' }, `${t('saveFailed')}: ${notice.message}`) : null,
          ...(feature?.warnings ?? []).map((warning) => h('p', {
            key: warning.code,
            style: styles.warning,
            role: 'note',
          }, warning.code === 'PYTHONIOENCODING_SET' ? t('pythonIoWarning').replace('{value}', warning.value) : `${warning.code}: ${warning.value}`)),
          ...(data.config?.errors ?? []).map((problem) => h('p', {
            key: `${problem.code}:${problem.path}`,
            style: styles.warning,
            role: 'alert',
          }, `${t('configWarnings')} ${problem.message}`)),
        ) : null,
        isReady ? h('div', { style: styles.card, 'data-testid': 'dsh-wde-encoding-card' },
          h('div', { style: styles.spread },
            h('div', { style: { display: 'grid', gap: '4px' } },
              h('h3', { style: styles.sectionTitle }, t('encodingTitle')),
              h('p', { style: styles.hint }, t('encodingDesc')),
            ),
            h('button', {
              type: 'button',
              role: 'switch',
              'aria-checked': guardEnabled,
              'aria-label': t('encodingToggleLabel'),
              disabled: guardSaving,
              onClick: onToggleGuard,
              style: { ...styles.switchButton, ...(guardEnabled ? styles.switchButtonOn : null), opacity: guardSaving ? 0.6 : 1 },
              'data-testid': 'dsh-wde-encoding-toggle',
            }, h('span', { style: styles.switchKnob })),
          ),
          h('p', { style: styles.hint }, t('encodingNote')),
          guardSaving ? h('p', { style: styles.hint, role: 'status' }, t('saving')) : null,
          guardNotice?.kind === 'saved' ? h('p', { style: styles.success, role: 'status' }, t('saved')) : null,
          guardNotice?.kind === 'error' ? h('p', { style: styles.error, role: 'alert' }, `${t('saveFailed')}: ${guardNotice.message}`) : null,
        ) : null,
        isReady ? h('div', { style: styles.card, 'data-testid': 'dsh-wde-guidance-card' },
          h('div', { style: styles.spread },
            h('div', { style: { display: 'grid', gap: '4px' } },
              h('h3', { style: styles.sectionTitle }, t('guidanceTitle')),
              h('p', { style: styles.hint }, t('guidanceDesc')),
            ),
            h('button', {
              type: 'button',
              role: 'switch',
              'aria-checked': guidanceEnabled,
              'aria-label': t('guidanceToggleLabel'),
              disabled: guidanceSaving,
              onClick: onToggleGuidance,
              style: { ...styles.switchButton, ...(guidanceEnabled ? styles.switchButtonOn : null), opacity: guidanceSaving ? 0.6 : 1 },
              'data-testid': 'dsh-wde-guidance-toggle',
            }, h('span', { style: styles.switchKnob })),
          ),
          h('p', { style: styles.hint }, t('guidanceNote')),
          guidanceSaving ? h('p', { style: styles.hint, role: 'status' }, t('saving')) : null,
          guidanceNotice?.kind === 'saved' ? h('p', { style: styles.success, role: 'status' }, t('saved')) : null,
          guidanceNotice?.kind === 'error' ? h('p', { style: styles.error, role: 'alert' }, `${t('saveFailed')}: ${guidanceNotice.message}`) : null,
        ) : null,
        isReady ? h(PowerShellCard, {
          t,
          powershell: data.powershell,
          input: psInput,
          busy: psBusy,
          result: psResult,
          control: data.powershell?.control,
          actionBusy: psActionBusy,
          actionNotice: psActionNotice,
          onInput: (value) => { setPsDirty(true); setPsInput(value); setPsResult(null); },
          onUseCandidate: (value) => { setPsDirty(true); setPsInput(value); setPsResult(null); },
          onValidate: () => { void validatePowerShell(); },
          onApply: () => { void applyPowerShell(); },
          onFollow: () => { void followPowerShell(); },
        }) : null,
        isReady && node ? h(NodeCard, {
          t,
          node,
          backupInput,
          backupBusy,
          backupNotice,
          onBackupInput: (value) => {
            setBackupDirty(true);
            setBackupInput(value);
            setBackupNotice(null);
          },
          onSaveBackup,
          onClearBackup: () => { void saveNodeBackup(null); },
        }) : null,
      );
    }

    return {
      name: 'dsh-windows-dev-env',
      inject: ['slots', 'locale'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, dictionaries), 'dsh-windows-dev-env: dictionaries');
        const t = ctx.locale.bind(NS);
        ctx.slots.inject('settings.section', () => ctx.slots.register({
          name: 'settings.section',
          id: 'dsh-windows-dev-env',
          order: 55,
          label: () => t('nav'),
          locale: NS,
          inject: () => ({ t }),
        }, SettingsPage));
      },
    };
  },
});
