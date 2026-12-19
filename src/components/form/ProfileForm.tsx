import { useRef } from 'react';
import type { HeaderItem, HeaderItemKind, Profile } from '../../types/schema';
import { isEmbeddedImage } from '../../utils/avatar';
import { appendHeaderItem, removeHeaderItem } from '../../utils/headerLayout';
import { newId } from '../../utils/id';
import { getHeaderLink } from '../../utils/resume';
import { MarkdownField } from './MarkdownField';

interface ProfileFormProps {
  profile: Profile;
  onAvatar: (file: File | null) => void;
  onChange: (next: Profile) => void;
}

export function ProfileForm({ profile, onChange, onAvatar }: ProfileFormProps) {
  const avatarInput = useRef<HTMLInputElement>(null);
  const { avatarSrc, headerItems, headerRows } = profile;

  function updateHeaderItem(id: string, patch: Partial<HeaderItem>) {
    onChange({
      ...profile,
      headerItems: headerItems.map((item) => item.id === id ? { ...item, ...patch } : item),
    });
  }

  function renderLinkField(item: HeaderItem, index: number) {
    const invalid = !!item.href && !getHeaderLink(item);
    const hintId = `link-hint-${index}`;
    return (
      <>
        <input
          className="form-control"
          type="url"
          aria-label="链接地址"
          aria-invalid={invalid}
          aria-describedby={invalid ? hintId : undefined}
          value={item.href ?? ''}
          onChange={(e) => updateHeaderItem(item.id, { href: e.target.value })}
          placeholder="https://example.com"
        />
        {invalid && (
          <small id={hintId} className="link-error">
            请填写完整地址，如 https://example.com
          </small>
        )}
      </>
    );
  }

  function addHeaderItem() {
    const id = newId('h_');
    onChange({
      ...profile,
      headerItems: [...headerItems, { id, label: '', kind: 'text', value: '', showLabel: false }],
      headerRows: appendHeaderItem(headerRows, id),
    });
  }

  function deleteHeaderItem(id: string) {
    onChange({
      ...profile,
      headerItems: headerItems.filter((item) => item.id !== id),
      headerRows: removeHeaderItem(headerRows, id),
    });
  }

  return (
    <section className="form-card">
      <header className="form-card-header">
        <h2>个人信息</h2>
      </header>
      <div className="form-card-body">
        <div className="avatar-editor">
          <span className="form-field-label">头像</span>
          <div className="avatar-editor-body">
            {isEmbeddedImage(avatarSrc) ? (
              <img className="avatar-thumb" src={avatarSrc} alt="当前头像" />
            ) : (
              <div className="avatar-empty">{avatarSrc ? '外部头像' : '未上传头像'}</div>
            )}
            <div className="avatar-actions">
              <button className="btn-mini" onClick={() => avatarInput.current?.click()}>
                {avatarSrc ? '替换头像' : '上传头像'}
              </button>
              {avatarSrc && (
                <button className="btn-mini danger" onClick={() => onAvatar(null)}>移除</button>
              )}
            </div>
          </div>
          <input
            ref={avatarInput}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (file) onAvatar(file);
            }}
            hidden
          />
        </div>

        <label className="form-field">
          <span className="form-field-label">姓名</span>
          <input
            className="form-control"
            value={profile.name}
            onChange={(e) => onChange({ ...profile, name: e.target.value })}
            placeholder="XXX"
          />
        </label>

        <div className="form-subsection">
          <div className="form-subsection-header">
            <span className="form-subsection-title">头部信息</span>
            <button className="btn-mini" onClick={addHeaderItem}>+ 添加</button>
          </div>
          <div className="header-item-list">
            {headerItems.length === 0 && <p className="form-empty">暂无头部信息</p>}
            {headerItems.map((item, index) => (
              <div key={item.id} className="header-item-card">
                <div className="header-item-main">
                  <input
                    className="form-control"
                    aria-label="头部信息标签"
                    value={item.label}
                    onChange={(e) => updateHeaderItem(item.id, { label: e.target.value })}
                    placeholder="标签，如 求职意向"
                  />
                  <select
                    className="form-control"
                    aria-label="头部信息类型"
                    value={item.kind}
                    onChange={(e) => updateHeaderItem(item.id, {
                      kind: e.target.value as HeaderItemKind,
                      href: undefined,
                    })}
                  >
                    <option value="text">文本</option>
                    <option value="link">链接</option>
                  </select>
                  <input
                    className="form-control"
                    aria-label="头部信息内容"
                    value={item.value}
                    onChange={(e) => updateHeaderItem(item.id, { value: e.target.value })}
                    placeholder={item.kind === 'link' ? 'github.com/you' : '例如 上海 / 前端工程师 / 25 岁'}
                  />
                  <button
                    className="btn-icon danger"
                    onClick={() => deleteHeaderItem(item.id)}
                    title="删除"
                    aria-label="删除头部信息"
                  >
                    ✕
                  </button>
                </div>
                {item.kind === 'link' && renderLinkField(item, index)}
                <label className="header-item-option">
                  <input
                    type="checkbox"
                    checked={item.showLabel}
                    onChange={(e) => updateHeaderItem(item.id, { showLabel: e.target.checked })}
                  />
                  预览中显示标签
                </label>
              </div>
            ))}
          </div>
        </div>

        <div className="form-field">
          <span className="form-field-label">一句话简介（支持 Markdown）</span>
          <MarkdownField
            value={profile.summary}
            onChange={(summary) => onChange({ ...profile, summary })}
            placeholder="一句话总结你自己..."
          />
        </div>
      </div>
    </section>
  );
}
