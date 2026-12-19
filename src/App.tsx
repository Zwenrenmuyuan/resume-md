import { useCallback, useEffect, useState } from 'react';
import { Panel, PanelGroup, PanelResizeHandle } from 'react-resizable-panels';
import ReactMarkdown, { type Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { useDialog } from './components/Dialog';
import { Editor } from './components/Editor';
import { SettingsPanel } from './components/SettingsPanel';
import { Preview } from './components/Preview';
import { ResumeImport } from './components/ResumeImport';
import { StorageNotice } from './components/StorageNotice';
import { Toolbar } from './components/Toolbar';
import { FormEditor } from './components/form/FormEditor';
import { useAvatarUpload } from './hooks/useAvatarUpload';
import { useResumeDraft } from './hooks/useResumeDraft';
import { defaultTemplate } from './templates/default';
import { buildDefaultSchema } from './templates/defaultSchema';
import { removeMarkdownAvatar, setMarkdownAvatar } from './utils/avatar';
import { parseResumeSchema } from './utils/resume';
import type { Resume } from './types/schema';
import { applySettingsToCss, parseSettings } from './types/settings';

const ACCENT_KEY = 'resumemd:accent';
const MODE_KEY = 'resumemd:mode';
const ANNOUNCEMENT_KEY = 'resumemd:announcement:v1';
const SETTINGS_KEY = 'resumemd:settings';

type Mode = 'markdown' | 'form';

function readPreference(key: string) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function savePreference(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // 存储不可用时，偏好设置只在当前页面生效。
  }
}

const announcementMarkdown = `ResumeMD 是一个纯前端简历编辑工具。它无需登录，也不会将简历内容上传到服务器；编辑内容默认保存在当前浏览器中。

### 数据保存与备份

- 建议定期使用「下载 .md」或「下载 .json」导出备份。
- 更换设备、清理浏览器数据、使用隐私模式，或浏览器存储异常时，本地内容可能无法恢复。

### PDF 导出

- PDF 导出基于浏览器打印功能，不同浏览器、纸张边距、缩放比例可能带来细微排版差异。
- 导出前请检查预览效果。外部图片需要在预览中逐张点击加载，这会向对应网站发送请求。

### 公开页面

- GitHub Pages 页面和 GitHub 仓库只公开工具本身，不包含浏览器中填写的简历内容。
- 项目源码：[github.com/Zwenrenmuyuan/resume-md](https://github.com/Zwenrenmuyuan/resume-md)

可通过工具栏的「公告」重新查看本提示，小屏下请先打开「更多」。
`;

const announcementMarkdownComponents: Components = {
  a: ({ href, title, children }) => (
    <a href={href} title={title} target="_blank" rel="noreferrer">
      {children}
    </a>
  ),
};

const announcementMessage = (
  <div className="announcement-content">
    <ReactMarkdown remarkPlugins={[remarkGfm]} components={announcementMarkdownComponents}>
      {announcementMarkdown}
    </ReactMarkdown>
  </div>
);

export default function App() {
  const { alert } = useDialog();
  const markdown = useResumeDraft('resumemd:content', () => defaultTemplate, String);
  const form = useResumeDraft('resumemd:schema', buildDefaultSchema, parseResumeSchema);
  const [settings, setSettings] = useState(() => parseSettings(readPreference(SETTINGS_KEY)));
  const mdAvatar = useAvatarUpload((src) => {
    markdown.update((text) =>
      src ? setMarkdownAvatar(text, src) : removeMarkdownAvatar(text)
    );
  });
  const formAvatar = useAvatarUpload((src) => {
    form.update((schema) => ({
      ...schema,
      profile: { ...schema.profile, avatarSrc: src },
    }));
  });

  const [mode, setMode] = useState<Mode>(() =>
    readPreference(MODE_KEY) === 'form' ? 'form' : 'markdown'
  );
  const [editorKeys, setEditorKeys] = useState({ markdown: 0, form: 0 });
  const [previewOnly, setPreviewOnly] = useState(false);
  const [accent, setAccent] = useState(() => readPreference(ACCENT_KEY) || '#2563eb');
  const formBlocked = mode === 'form' && form.invalid;
  const resume = mode === 'form' ? form.value : markdown.value;

  // 整份替换时取消旧头像上传，重建对应的编辑器以清空撤销历史。
  function resetEditor(target: Mode) {
    const avatar = target === 'markdown' ? mdAvatar : formAvatar;
    avatar.cancel();
    setEditorKeys((keys) => ({ ...keys, [target]: keys[target] + 1 }));
  }

  function replaceResume(next: Resume) {
    if (typeof next === 'string') {
      resetEditor('markdown');
      markdown.update(next);
    } else {
      resetEditor('form');
      if (!form.invalid) {
        form.update(next);
        return;
      }
      try {
        form.restore(next);
      } catch {
        void alert({
          title: '导入失败',
          message: '无法保存导入的简历，原始数据已保留。请检查浏览器存储空间和权限后重试。',
        });
      }
    }
  }

  const showAnnouncement = useCallback(() => {
    void alert({
      title: '使用公告',
      message: announcementMessage,
      confirmText: '我知道了',
      variant: 'announcement',
    });
  }, [alert]);

  useEffect(() => {
    if (readPreference(ANNOUNCEMENT_KEY) === '1') return;
    savePreference(ANNOUNCEMENT_KEY, '1');
    showAnnouncement();
  }, [showAnnouncement]);

  useEffect(() => {
    document.documentElement.style.setProperty('--accent', accent);
  }, [accent]);

  useEffect(() => applySettingsToCss(settings), [settings]);

  const formNotice = (
    <StorageNotice draft={form} onRecover={() => resetEditor('form')}>
      <ResumeImport mode="recovery" onImport={replaceResume} />
    </StorageNotice>
  );

  return (
    <div className="app">
      <Toolbar
        resume={resume}
        blocked={formBlocked}
        onReplace={replaceResume}
        onMdAvatar={mdAvatar.upload}
        previewOnly={previewOnly}
        onTogglePreview={() => setPreviewOnly((value) => !value)}
        onModeChange={(next) => {
          setMode(next);
          savePreference(MODE_KEY, next);
        }}
        accent={accent}
        onAccentChange={(color) => {
          setAccent(color);
          savePreference(ACCENT_KEY, color);
        }}
        onAnnouncementOpen={showAnnouncement}
      >
        <SettingsPanel
          settings={settings}
          onChange={(next) => {
            setSettings(next);
            savePreference(SETTINGS_KEY, JSON.stringify(next));
          }}
          profile={mode === 'form' && !formBlocked ? form.value.profile : null}
          onProfileChange={(profile) => form.update((current) => ({ ...current, profile }))}
        />
      </Toolbar>
      <div className="workspace-notice">
        <span>Markdown 与表单分别保存，内容不会互相同步。</span>
        <StorageNotice draft={markdown} onRecover={() => resetEditor('markdown')} />
        {!form.invalid && formNotice}
      </div>
      <main className={`workspace${previewOnly ? ' show-preview' : ''}`}>
        {formBlocked ? formNotice : (
          <PanelGroup direction="horizontal">
            <Panel defaultSize={50} minSize={20} className="panel-editor">
              {mode === 'markdown' ? (
                <Editor key={editorKeys.markdown} value={markdown.value} onChange={markdown.update} />
              ) : (
                <FormEditor
                  key={editorKeys.form}
                  schema={form.value}
                  onChange={form.update}
                  onAvatar={formAvatar.upload}
                />
              )}
            </Panel>
            <PanelResizeHandle className="resize-handle" />
            <Panel defaultSize={50} minSize={20} className="panel-preview">
              <Preview resume={resume} />
            </Panel>
          </PanelGroup>
        )}
      </main>
    </div>
  );
}
