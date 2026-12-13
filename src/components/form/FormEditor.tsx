import type { ResumeSchema, Section } from '../../types/schema';
import { newId } from '../../utils/id';
import { ProfileForm } from './ProfileForm';
import { SectionCard } from './SectionCard';
import { moveEntry } from './moveEntry';

interface FormEditorProps {
  schema: ResumeSchema;
  onAvatar: (file: File | null) => void;
  onChange: (update: (current: ResumeSchema) => ResumeSchema) => void;
}

export function FormEditor({ schema, onChange, onAvatar }: FormEditorProps) {
  // 确认删除期间头像可能已更新，只变更最新草稿中的区块。
  function updateSections(update: (sections: Section[]) => Section[]) {
    onChange((current) => ({ ...current, sections: update(current.sections) }));
  }

  function addSection(type: Section['type']) {
    const id = newId('s_');
    const section: Section = type === 'timeline'
      ? { id, type, title: '', items: [] }
      : { id, type, title: '', body: '' };
    updateSections((sections) => [...sections, section]);
  }

  return (
    <div className="form-editor">
      <ProfileForm
        profile={schema.profile}
        onChange={(profile) => onChange((current) => ({ ...current, profile }))}
        onAvatar={onAvatar}
      />
      {schema.sections.map((section, i) => (
        <SectionCard
          key={section.id}
          section={section}
          index={i}
          total={schema.sections.length}
          onChange={(next) =>
            updateSections((sections) => sections.map((s) => s.id === section.id ? next : s))
          }
          onMove={(dir) => updateSections((sections) => moveEntry(sections, i, dir))}
          onRemove={() => updateSections((sections) => sections.filter((s) => s.id !== section.id))}
        />
      ))}
      <div className="section-adder">
        <span className="section-adder-label">+ 新增区块</span>
        <div className="section-adder-buttons">
          <button className="btn-add-section" onClick={() => addSection('timeline')}>
            时间条目
            <small>(教育/工作/项目)</small>
          </button>
          <button className="btn-add-section" onClick={() => addSection('freeform')}>
            自由内容
            <small>(技能/评价等)</small>
          </button>
        </div>
      </div>
    </div>
  );
}
