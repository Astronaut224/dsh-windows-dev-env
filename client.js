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
        description: '查看 DSH 的本地 Windows 环境连接状态。此版本是设置与宿主通信的基线，环境策略尚未启用。',
        statusLabel: '宿主连接状态',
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
        capabilities: '已接入能力',
        settingsPage: '设置页面',
        hostStatus: '宿主状态通道',
        runtimePolicies: '运行时环境策略',
        notYet: '尚未启用',
        requestFailed: '无法连接 DSH 宿主',
      },
      en: {
        nav: 'Windows development environment',
        title: 'Windows development environment',
        description: 'Inspect the DSH host connection for this Windows environment. This version establishes settings and host communication; runtime policies are not enabled yet.',
        statusLabel: 'Host connection status',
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
        capabilities: 'Connected capabilities',
        settingsPage: 'Settings page',
        hostStatus: 'Host status channel',
        runtimePolicies: 'Runtime environment policies',
        notYet: 'Not enabled yet',
        requestFailed: 'Could not reach the DSH host',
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
      card: {
        display: 'grid',
        gap: '12px',
        padding: '14px 16px',
        border: '1px solid var(--dsw-alias-border-l1)',
        borderRadius: '10px',
        background: 'var(--dsw-alias-bg-layer-1)',
      },
      row: { display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' },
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
      error: { margin: 0, color: 'var(--dsw-alias-state-error-primary)', overflowWrap: 'anywhere' },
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

    function SettingsPage({ t }) {
      const [state, setState] = React.useState({ phase: 'loading', data: null, error: null });

      const load = React.useCallback(async (signal) => {
        setState((current) => ({ phase: 'loading', data: current.data, error: null }));
        try {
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
          if (!signal.aborted) setState({ phase: 'ready', data: payload, error: null });
        } catch (error) {
          if (signal.aborted) return;
          setState({ phase: 'error', data: null, error: error instanceof Error ? error.message : String(error) });
        }
      }, []);

      React.useEffect(() => {
        const controller = new AbortController();
        void load(controller.signal);
        return () => controller.abort();
      }, [load]);

      const onRefresh = () => {
        const controller = new AbortController();
        void load(controller.signal);
      };

      const isReady = state.phase === 'ready';
      const isError = state.phase === 'error';
      const statusText = state.phase === 'loading' ? t('loading') : isError ? t('error') : t('ready');
      const dotKind = state.phase === 'loading' ? 'loading' : isError ? 'error' : 'ready';

      return h('section', { style: styles.page, 'data-testid': 'dsh-wde-settings' },
        h('header', { style: styles.heading },
          h('h2', { style: styles.title }, t('title')),
          h('p', { style: styles.description }, t('description')),
        ),
        h('div', { style: styles.card },
          h('div', { style: styles.row, role: 'status', 'aria-live': 'polite', 'data-testid': 'dsh-wde-status', 'data-phase': state.phase },
            h(Dot, { kind: dotKind }),
            h('span', { style: { ...styles.statusText, ...(isError ? { color: 'var(--dsw-alias-state-error-primary)' } : null) } }, `${t('statusLabel')}: ${statusText}`),
          ),
          isError ? h('p', { style: styles.error, role: 'alert' }, `${t('requestFailed')}: ${state.error}`) : null,
          isReady ? h('dl', { style: styles.details },
            h(ValueRow, { label: t('pluginVersion') }, state.data.plugin.version),
            h(ValueRow, { label: t('supportedDsh') }, state.data.dsh.supported),
            h(ValueRow, { label: t('actualDsh') }, state.data.dsh.actual || t('unavailable')),
            h(ValueRow, { label: t('platform') }, state.data.platform),
            h(ValueRow, { label: t('observedAt') }, state.data.observedAt),
            h(ValueRow, { label: t('settingsPage') }, '✓'),
            h(ValueRow, { label: t('hostStatus') }, '✓'),
            h(ValueRow, { label: t('runtimePolicies') }, t('notYet')),
          ) : null,
          h('button', {
            type: 'button',
            style: { ...styles.button, opacity: state.phase === 'loading' ? 0.65 : 1 },
            disabled: state.phase === 'loading',
            onClick: onRefresh,
          }, state.phase === 'loading' ? t('refreshing') : t('refresh')),
        ),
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
