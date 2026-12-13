import { useRef, type ReactNode } from 'react';
import { usePopover } from '../hooks/usePopover';
import { defaultTemplate } from '../templates/default';
import { buildDefaultSchema } from '../templates/defaultSchema';
import { getMarkdownAvatar } from '../utils/avatar';
import { downloadResume } from '../utils/file';
import { ResumeImport } from './ResumeImport';
import type { Resume } from '../types/schema';
import { useDialog } from './Dialog';

interface ToolbarProps {
  resume: Resume;
  blocked: boolean;
  onReplace: (next: Resume) => void;
  onMdAvatar: (file: File | null) => void;
  previewOnly: boolean;
  onTogglePreview: () => void;
  onModeChange: (mode: 'markdown' | 'form') => void;
  accent: string;
  onAccentChange: (color: string) => void;
  onAnnouncementOpen: () => void;
  children: ReactNode;
}

const PRESETS = [
  { name: '深蓝', value: '#2563eb' },
  { name: '青墨', value: '#0f766e' },
  { name: '橙金', value: '#d97706' },
  { name: '玄紫', value: '#6d28d9' },
  { name: '砖红', value: '#be123c' },
  { name: '炭灰', value: '#475569' },
];

export function Toolbar({
  resume,
  blocked,
  onReplace,
  onMdAvatar,
  previewOnly,
  onTogglePreview,
  onModeChange,
  accent,
  onAccentChange,
  onAnnouncementOpen,
  children,
}: ToolbarProps) {
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const settingsMenu = usePopover<HTMLDivElement>();
  const more = usePopover<HTMLDivElement>();
  const { confirm } = useDialog();
  const isForm = typeof resume !== 'string';
  const extension = isForm ? '.json' : '.md';
  const markdownAvatar = !isForm && getMarkdownAvatar(resume);

  async function handleReset() {
    const ok = await confirm({
      title: '重置为默认模板',
      message: '当前内容会被默认模板覆盖，此操作无法撤销。',
      confirmText: '重置',
      danger: true,
    });
    if (ok) onReplace(isForm ? buildDefaultSchema() : defaultTemplate);
  }

  return (
    <header className="toolbar">
      <div className="toolbar-left">
        <div className="toolbar-brand">ResumeMD</div>
        <div className="mode-tabs" role="tablist" aria-label="编辑模式">
          <button
            role="tab"
            aria-selected={!isForm}
            className={`mode-tab${!isForm ? ' active' : ''}`}
            onClick={() => onModeChange('markdown')}
          >
            Markdown
          </button>
          <button
            role="tab"
            aria-selected={isForm}
            className={`mode-tab${isForm ? ' active' : ''}`}
            onClick={() => onModeChange('form')}
          >
            表单
          </button>
        </div>
      </div>
      <div className="toolbar-actions">
        <button
          className="view-toggle"
          disabled={blocked}
          onClick={onTogglePreview}
        >
          {previewOnly ? '返回编辑' : '预览简历'}
        </button>
        <button disabled={blocked} onClick={() => downloadResume(resume)}>
          下载 {extension}
        </button>
        <button disabled={blocked} onClick={() => window.print()} className="primary">
          导出 PDF
        </button>
        <div ref={more.ref} className="more-wrapper">
          <button
            className="more-toggle"
            aria-expanded={more.open}
            aria-controls="toolbar-tools"
            onClick={() => more.setOpen((value) => !value)}
          >
            更多
          </button>
          <div
            id="toolbar-tools"
            className={`toolbar-tools${more.open ? ' open' : ''}`}
            onClick={(event) => {
              if ((event.target as Element).closest('button')) more.setOpen(false);
            }}
          >
            <div className="theme-picker" title="主题色">
              {PRESETS.map((p) => (
                <button
                  key={p.value}
                  type="button"
                  className={`swatch${accent.toLowerCase() === p.value.toLowerCase() ? ' active' : ''}`}
                  style={{ background: p.value }}
                  onClick={() => onAccentChange(p.value)}
                  title={p.name}
                  aria-label={`主题色 ${p.name}`}
                />
              ))}
              <label className="swatch-custom" title="自定义颜色">
                <input
                  type="color"
                  aria-label="自定义主题色"
                  value={accent}
                  onChange={(e) => onAccentChange(e.target.value)}
                />
              </label>
            </div>
            {!isForm && (
              <>
                <button onClick={() => avatarInputRef.current?.click()}>
                  {markdownAvatar ? '替换头像' : '上传头像'}
                </button>
                {markdownAvatar && (
                  <button onClick={() => onMdAvatar(null)}>
                    移除头像
                  </button>
                )}
              </>
            )}
            {!blocked && <ResumeImport mode={isForm ? 'form' : 'markdown'} onImport={onReplace} />}
            <button type="button" onClick={onAnnouncementOpen} className="notice-button">
              公告
            </button>
            {!blocked && <button onClick={handleReset} className="ghost">重置</button>}
          </div>
        </div>
        <div ref={settingsMenu.ref} className="settings-wrapper">
          <button
            onClick={() => settingsMenu.setOpen((v) => !v)}
            className={`icon-btn${settingsMenu.open ? ' active' : ''}`}
            title="设置"
            aria-label="设置"
            aria-expanded={settingsMenu.open}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="3" />
              <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z" />
            </svg>
          </button>
          {settingsMenu.open && children}
        </div>
        {!isForm && (
          <input
            ref={avatarInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (file) onMdAvatar(file);
            }}
            hidden
          />
        )}
      </div>
    </header>
  );
}
