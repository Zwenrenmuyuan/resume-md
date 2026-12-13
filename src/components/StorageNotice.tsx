import type { ReactNode } from 'react';
import type { ResumeDraft } from '../hooks/useResumeDraft';
import type { Resume } from '../types/schema';
import { downloadResume, downloadText } from '../utils/file';
import { useDialog } from './Dialog';

interface StorageNoticeProps<T extends Resume> {
  draft: ResumeDraft<T>;
  onRecover: () => void;
  children?: ReactNode;
}

export function StorageNotice<T extends Resume>({ draft, onRecover, children }: StorageNoticeProps<T>) {
  const { confirm, alert } = useDialog();
  const { invalid, issue, value, raw } = draft;
  const label = typeof value === 'string' ? 'Markdown' : '表单';
  const reset = invalid && !issue;
  const action = reset ? '重置' : '载入本地版本';

  async function recover() {
    const ok = await confirm({
      title: `${action}（${label}）`,
      message: reset
        ? '将永久删除无法读取的表单原文并恢复默认模板。请先下载需要保留的原始数据。'
        : '将用最新的本地数据替换本页内容。未保存的修改会丢失，请先下载备份。',
      confirmText: action,
      danger: true,
    });
    if (!ok) return;
    try {
      if (reset) draft.restore(null);
      else draft.reload();
      onRecover();
    } catch {
      await alert({ title: '操作失败', message: '无法访问本地存储，请检查浏览器设置。' });
    }
  }

  if (invalid && raw !== null) {
    return (
      <div className="recovery-panel">
        <section className="form-card" aria-labelledby="recovery-title">
          <h2 id="recovery-title">{reset ? '暂时无法读取简历' : '其他标签页已更改表单'}</h2>
          <p role="alert">
            {reset
              ? '表单格式可能已变更，或内容不完整。原始数据已保留，你可以下载后修复，也可以直接导入已有的 JSON 备份。'
              : '本页仍保留原始数据。请先下载需要保留的原文，再载入最新的本地版本。'}
          </p>
          <div className="recovery-actions">
            <button className="primary" onClick={() => downloadText(raw, 'original-resume.json')}>
              下载原始数据
            </button>
            {reset ? children : <button onClick={recover}>{action}</button>}
          </div>
          {reset && <button className="recovery-reset" onClick={recover}>放弃原始数据并重置</button>}
        </section>
      </div>
    );
  }

  if (!issue) return null;
  const messages = {
    unavailable: '无法读取本地存储，本页修改仅临时保留。',
    failed: '自动保存失败，请在离开前下载备份。',
    conflict: '其他标签页已更改本地数据，自动保存已暂停。',
  };

  return (
    <div className="save-error" role="alert">
      <span>{label} · {messages[issue]}</span>
      <button onClick={() => downloadResume(value)}>备份{label}</button>
      {issue === 'failed' ? (
        <button onClick={draft.retry}>重试保存</button>
      ) : (
        <button onClick={recover}>{action}</button>
      )}
    </div>
  );
}
