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
        supportedDsh: '已验证的 DSH',
        actualDsh: '当前 DSH',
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
        supportedDsh: 'Verified DSH',
        actualDsh: 'Running DSH',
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

    async function fetchStatus(signal) {
      const response = await fetch('/dsh-windows-dev-env/status', {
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

    function SettingsPage({ t }) {
      const [state, setState] = React.useState({ phase: 'loading', data: null, error: null });
      const [saving, setSaving] = React.useState(false);
      const [notice, setNotice] = React.useState(null);

      const load = React.useCallback(async (signal) => {
        setState((current) => ({ phase: 'loading', data: current.data, error: null }));
        try {
          const payload = await fetchStatus(signal);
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

      const onRefresh = () => {
        setNotice(null);
        const controller = new AbortController();
        void load(controller.signal);
      };

      const waitForDesired = async (desired) => {
        for (let attempt = 0; attempt < 20; attempt += 1) {
          await wait(100);
          try {
            const candidate = await fetchStatus();
            if (candidate.config?.features?.pythonUtf8 === desired) return candidate;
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
            const recovered = await waitForDesired(desired);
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
          const latest = (await waitForDesired(desired)) ?? await fetchStatus();
          setState({ phase: 'ready', data: latest, error: null });
          setNotice({ kind: 'saved' });
        } catch (error) {
          setNotice({ kind: 'error', message: errorMessage(error) });
        } finally {
          setSaving(false);
        }
      };

      const isReady = state.phase === 'ready';
      const isError = state.phase === 'error';
      const statusText = state.phase === 'loading' ? t('loading') : isError ? t('error') : t('ready');
      const dotKind = state.phase === 'loading' ? 'loading' : isError ? 'error' : 'ready';
      const data = state.data;
      const feature = isReady ? data.effective?.pythonUtf8 : null;
      const requested = isReady ? data.config?.features?.pythonUtf8 === true : false;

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
            h(ValueRow, { label: t('actualDsh') }, data.dsh.actual || t('unavailable')),
            h(ValueRow, { label: t('platform') }, data.platform),
            h(ValueRow, { label: t('observedAt') }, data.observedAt),
          ) : null,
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
