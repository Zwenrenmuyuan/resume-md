import type { HeaderItem, ResumeSchema } from '../types/schema';
import { MAX_HEADER_ROWS } from './headerLayout';

// 保留用户输入的原文，只有完整地址才能成为预览和 PDF 中的链接。
export function getHeaderLink(item: HeaderItem) {
  const href = item.href?.trim();
  if (item.kind !== 'link' || !href) return;
  if (/^(?:https?:\/\/|mailto:|tel:)\S+$/i.test(href) && URL.canParse(href)) return href;
}

export function parseResumeSchema(raw: string): ResumeSchema {
  const value: unknown = JSON.parse(raw);
  if (!hasResumeFields(value)) throw new Error('文件不符合当前的简历 JSON 格式。');

  const { profile, sections } = value;
  const unplaced = uniqueIds(profile.headerItems, '头部信息');
  if (profile.headerRows.length > MAX_HEADER_ROWS) {
    throw new Error(`头部信息最多可排 ${MAX_HEADER_ROWS} 行。`);
  }
  for (const row of profile.headerRows) {
    if (!row.length || !row.every((id) => unplaced.delete(id))) {
      throw new Error('头部布局有空行、重复项或不存在的信息项。');
    }
  }
  if (unplaced.size) throw new Error('部分头部信息没有分配到布局中。');

  uniqueIds(sections, '区块');
  for (const section of sections) {
    if (section.type === 'timeline') uniqueIds(section.items, '时间条目');
  }
  return value;
}

function uniqueIds(items: { id: string }[], label: string) {
  const ids = new Set<string>();
  for (const { id } of items) {
    if (!id.trim() || ids.has(id)) throw new Error(`${label}的 ID 不能为空或重复。`);
    ids.add(id);
  }
  return ids;
}

function hasResumeFields(value: unknown): value is ResumeSchema {
  if (!hasStrings(value, [])) return false;
  const { profile, sections } = value;

  return (
    hasStrings(profile, ['name', 'avatarSrc', 'summary']) &&
    Array.isArray(profile.headerItems) &&
    profile.headerItems.every(
      (item) =>
        hasStrings(item, ['id', 'label', 'value']) &&
        (item.kind === 'text' || item.kind === 'link') &&
        typeof item.showLabel === 'boolean' &&
        (item.href === undefined || typeof item.href === 'string')
    ) &&
    Array.isArray(profile.headerRows) &&
    profile.headerRows.every(
      (row) => Array.isArray(row) && row.every((id) => typeof id === 'string')
    ) &&
    Array.isArray(sections) &&
    sections.every(
      (section) =>
        hasStrings(section, ['id', 'title']) &&
        (section.type === 'freeform'
          ? typeof section.body === 'string'
          : section.type === 'timeline' &&
            Array.isArray(section.items) &&
            section.items.every((item) =>
              hasStrings(item, ['id', 'title', 'subtitle', 'start', 'end', 'description'])
            ))
    )
  );
}

function hasStrings(value: unknown, keys: string[]): value is Record<string, unknown> {
  return (
    typeof value === 'object' &&
    value !== null &&
    !Array.isArray(value) &&
    keys.every((key) => typeof (value as Record<string, unknown>)[key] === 'string')
  );
}
