import { useEffect, useRef, useState } from 'react';
import { api } from './api';

export default function useAccountPreference(userId, preference, { enabled = true, migrate } = {}) {
  const endpoint = `/api/notion/preferences/${preference}`;
  const [state, setState] = useState(null);
  const session = useRef(null);
  useEffect(() => {
    if (!userId) {
      setState(null);
      return;
    }
    if (!enabled) return;
    const active = { userId, revision: 0, saving: false, value: null };
    session.current = active;
    const isCurrent = revision => session.current === active && active.revision === revision;

    async function refresh() {
      if (active.saving) return;
      const revision = ++active.revision;
      try {
        let { value } = await api(endpoint);
        if (!isCurrent(revision)) return;
        if (value === null && migrate) {
          const previous = migrate(userId);
          if (previous !== null) {
            ({ value } = await api(endpoint, { method: 'PUT', body: JSON.stringify({ value: previous, initialize: true }) }));
            if (!isCurrent(revision)) return;
          }
        }
        active.value = value ?? [];
        setState({ userId, value: active.value });
      } catch {
        if (isCurrent(revision)) {
          setState({ userId, value: active.value, error: 'Não foi possível carregar a preferência. Atualize para tentar novamente.' });
        }
      }
    }

    refresh();
    const onVisible = () => { if (!document.hidden) refresh(); };
    window.addEventListener('focus', onVisible);
    window.addEventListener('pageshow', onVisible);
    window.addEventListener('lifeos-refresh', onVisible);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      session.current = null;
      window.removeEventListener('focus', onVisible);
      window.removeEventListener('pageshow', onVisible);
      window.removeEventListener('lifeos-refresh', onVisible);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [userId, endpoint, enabled, migrate]);

  async function save(value) {
    const active = session.current;
    if (!active || active.userId !== userId || !active.value || active.saving) return;
    active.saving = true;
    active.revision++;
    setState({ userId, value, saving: true });
    try {
      const saved = await api(endpoint, { method: 'PUT', body: JSON.stringify({ value }) });
      if (session.current !== active) return;
      active.value = saved.value;
      setState({ userId, value: active.value });
    } catch {
      if (session.current !== active) return;
      setState({ userId, value: active.value, error: 'Não foi possível confirmar a alteração. Atualize para conferir a preferência salva.' });
    } finally {
      active.saving = false;
    }
  }

  const current = state?.userId === userId ? state : null;
  return { value: current?.value, ready: !!current, saving: !!current?.saving, error: current?.error, save };
}
