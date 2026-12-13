import type { Section, TimelineItem } from '../../types/schema';
import { newId } from '../../utils/id';
import { useDialog } from '../Dialog';
import { MarkdownField } from './MarkdownField';
import { MoveButtons } from './MoveButtons';
import { TimelineItemCard } from './TimelineItemCard';
import { moveEntry } from './moveEntry';

interface SectionCardProps {
  section: Section;
  index: number;
  total: number;
  onChange: (next: Section) => void;
  onMove: (direction: -1 | 1) => void;
  onRemove: () => void;
}

export function SectionCard({
  section,
  index,
  total,
  onChange,
  onMove,
  onRemove,
}: SectionCardProps) {
  const { confirm } = useDialog();
  const timeline = section.type === 'timeline';

  async function handleRemove() {
    const ok = await confirm({
      title: '删除区块',
      message: `确定要删除「${section.title || '未命名区块'}」吗？` +
        (timeline ? '区块内的所有条目都会一并删除。' : ''),
      confirmText: '删除',
      danger: true,
    });
    if (ok) onRemove();
  }

  return (
    <section className="section-card">
      <header className="section-card-header">
        <input
          className="section-title-input"
          aria-label="区块标题"
          value={section.title}
          onChange={(e) => onChange({ ...section, title: e.target.value })}
          placeholder={timeline ? '区块标题(如:工作经历)' : '区块标题(如:技能清单)'}
        />
        <div className="section-card-actions">
          <span className={`section-type-tag ${section.type}`}>
            {timeline ? '时间条目' : '自由内容'}
          </span>
          <MoveButtons index={index} total={total} onMove={onMove} />
          <button
            className="btn-icon danger"
            onClick={handleRemove}
            title="删除区块"
            aria-label="删除区块"
          >
            ✕
          </button>
        </div>
      </header>
      <div className="section-card-body">
        {timeline ? (
          <TimelineItems
            items={section.items}
            onChange={(items) => onChange({ ...section, items })}
          />
        ) : (
          <MarkdownField
            value={section.body}
            onChange={(body) => onChange({ ...section, body })}
            placeholder="支持 Markdown 语法..."
            minHeight={120}
          />
        )}
      </div>
    </section>
  );
}

interface TimelineItemsProps {
  items: TimelineItem[];
  onChange: (next: TimelineItem[]) => void;
}

function TimelineItems({ items, onChange }: TimelineItemsProps) {
  function addItem() {
    const item: TimelineItem = {
      id: newId('i_'),
      title: '',
      subtitle: '',
      start: '',
      end: '',
      description: '',
    };
    onChange([...items, item]);
  }

  return (
    <>
      {items.map((item, i) => (
        <TimelineItemCard
          key={item.id}
          item={item}
          index={i}
          total={items.length}
          onChange={(next) => onChange(items.map((it) => it.id === item.id ? next : it))}
          onMove={(dir) => onChange(moveEntry(items, i, dir))}
          onRemove={() => onChange(items.filter((it) => it.id !== item.id))}
        />
      ))}
      <button className="btn-add" onClick={addItem}>
        + 添加条目
      </button>
    </>
  );
}
