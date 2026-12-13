import type { TimelineItem } from '../../types/schema';
import { useDialog } from '../Dialog';
import { MarkdownField } from './MarkdownField';
import { MoveButtons } from './MoveButtons';

interface TimelineItemCardProps {
  item: TimelineItem;
  index: number;
  total: number;
  onChange: (next: TimelineItem) => void;
  onMove: (direction: -1 | 1) => void;
  onRemove: () => void;
}

export function TimelineItemCard({
  item,
  index,
  total,
  onChange,
  onMove,
  onRemove,
}: TimelineItemCardProps) {
  const { confirm } = useDialog();

  function field(key: 'title' | 'subtitle' | 'start' | 'end', label: string, placeholder: string) {
    return (
      <label className="form-field">
        <span className="form-field-label">{label}</span>
        <input
          className="form-control"
          value={item[key]}
          onChange={(e) => onChange({ ...item, [key]: e.target.value })}
          placeholder={placeholder}
        />
      </label>
    );
  }

  async function handleRemove() {
    const ok = await confirm({
      title: '删除条目',
      message: `确定要删除「${item.title || '未命名条目'}」吗？`,
      confirmText: '删除',
      danger: true,
    });
    if (ok) onRemove();
  }

  return (
    <div className="item-card">
      <header className="item-card-header">
        <span className="item-card-handle">条目 {index + 1}</span>
        <div className="item-card-actions">
          <MoveButtons index={index} total={total} onMove={onMove} />
          <button
            className="btn-icon danger"
            onClick={handleRemove}
            title="删除"
            aria-label="删除条目"
          >
            ✕
          </button>
        </div>
      </header>
      <div className="item-card-body">
        <div className="form-row">
          {field('title', '标题（公司/学校/项目名）', 'XX 科技')}
          {field('subtitle', '副标题（职位/专业/标签）', '高级前端工程师')}
        </div>
        <div className="form-row">
          {field('start', '开始时间', '2023-06')}
          {field('end', '结束时间', '至今')}
        </div>
        <div className="form-field">
          <span className="form-field-label">描述（支持 Markdown）</span>
          <MarkdownField
            value={item.description}
            onChange={(description) => onChange({ ...item, description })}
            placeholder="- 主导了 ...&#10;- 落地了 ..."
            minHeight={90}
          />
        </div>
      </div>
    </div>
  );
}
