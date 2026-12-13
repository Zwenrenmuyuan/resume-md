import { useRef } from 'react';
import type { Resume } from '../types/schema';
import { parseResumeSchema } from '../utils/resume';
import { useDialog } from './Dialog';

interface ResumeImportProps {
  mode: 'markdown' | 'form' | 'recovery';
  onImport: (next: Resume) => void;
}

export function ResumeImport({ mode, onImport }: ResumeImportProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { confirm, alert } = useDialog();
  const isForm = mode !== 'markdown';
  const recovery = mode === 'recovery';

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    let next: Resume;
    try {
      const text = await file.text();
      if (!text.trim()) throw new Error('文件内容为空，请选择其他文件。');
      next = isForm ? parseResumeSchema(text) : text;
    } catch (error) {
      await alert({
        title: '导入失败',
        message: error instanceof SyntaxError
          ? '文件不是合法的 JSON。'
          : error instanceof Error ? error.message : '无法读取文件。',
      });
      return;
    }

    const ok = await confirm({
      title: '导入简历',
      message: recovery
        ? `导入「${file.name}」将替换无法读取的表单原文。请先下载需要保留的原始数据。`
        : `导入「${file.name}」将替换当前${isForm ? '表单' : ' Markdown '}内容。是否继续？`,
      confirmText: '导入',
      danger: true,
    });
    if (ok) onImport(next);
  }

  return (
    <>
      <button onClick={() => fileInputRef.current?.click()}>
        {recovery ? '导入简历' : isForm ? '导入 .json' : '导入 .md'}
      </button>
      <input
        ref={fileInputRef}
        type="file"
        accept={isForm ? '.json,application/json' : '.md,.markdown,text/markdown'}
        onChange={handleFileChange}
        hidden
      />
    </>
  );
}
