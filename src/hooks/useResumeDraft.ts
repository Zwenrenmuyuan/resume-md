import { useCallback, useEffect, useRef, useState, type SetStateAction } from 'react';
import type { Resume } from '../types/schema';

interface Draft<T> {
  value: T;
  raw: string | null;
  // 其他标签页改写或清空缓存后，本页仍需保留并能导出原始数据。
  invalid: boolean;
  issue: 'unavailable' | 'conflict' | 'failed' | null;
  dirty: boolean;
}

export function useResumeDraft<T extends Resume>(
  key: string,
  createDefault: () => T,
  parse: (raw: string) => T
) {
  function read(): Draft<T> {
    let raw: string | null = null;
    try {
      raw = localStorage.getItem(key);
      const value = raw === null ? createDefault() : parse(raw);
      return { value, raw, invalid: false, issue: null, dirty: false };
    } catch {
      const issue = raw === null ? 'unavailable' : null;
      return { value: createDefault(), raw, invalid: raw !== null, issue, dirty: false };
    }
  }

  const [draft, setDraft] = useState(read);
  // 异步上传、定时器和页面退出事件都需要看到最后一次编辑。
  const current = useRef(draft);
  const timer = useRef<number>();
  const publish = useCallback((next: Draft<T>) => {
    current.current = next;
    setDraft(next);
  }, []);

  const write = useCallback((value: T | null) => {
    const state = current.current;
    // storage 事件可能还没送达，写入前再核对一次。
    if (localStorage.getItem(key) !== state.raw) {
      publish({ ...state, issue: 'conflict' });
      return;
    }
    // 只有明确重置才删除原文。导入直接替换，写入失败时保留原文和恢复界面。
    const raw = value === null || typeof value === 'string' ? value : JSON.stringify(value);
    if (raw === null) localStorage.removeItem(key);
    else localStorage.setItem(key, raw);
    publish({ value: value ?? state.value, raw, invalid: false, dirty: false, issue: null });
  }, [key, publish]);

  const save = useCallback(() => {
    window.clearTimeout(timer.current);
    const state = current.current;
    if (!state.dirty || (state.issue && state.issue !== 'failed')) return;
    try {
      write(state.value);
    } catch {
      publish({ ...state, issue: 'failed' });
    }
  }, [write, publish]);

  const update = useCallback(
    (next: SetStateAction<T>) => {
      const state = current.current;
      if (state.invalid) return;
      const value = typeof next === 'function' ? next(state.value) : next;
      publish({ ...state, value, dirty: true });
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(save, 500);
    },
    [publish, save]
  );

  function restore(value: T | null) {
    const state = current.current;
    if (!state.invalid || state.issue || state.raw !== draft.raw) return;
    write(value);
  }

  function reload() {
    const next = read();
    if (next.issue === 'unavailable') throw new Error('无法读取本地存储');
    window.clearTimeout(timer.current);
    publish(next);
  }

  useEffect(() => {
    function onStorage(e: StorageEvent) {
      if (e.key !== key && e.key !== null) return;
      const state = current.current;
      if (e.storageArea === localStorage && e.newValue !== state.raw) {
        publish({ ...state, issue: 'conflict' });
      }
    }
    function onVisibilityChange() {
      if (document.visibilityState === 'hidden') save();
    }
    window.addEventListener('storage', onStorage);
    window.addEventListener('pagehide', save);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('pagehide', save);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      save();
    };
  }, [key, publish, save]);

  return { ...draft, update, restore, reload, retry: save };
}

export type ResumeDraft<T extends Resume> = ReturnType<typeof useResumeDraft<T>>;
