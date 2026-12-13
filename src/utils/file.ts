import type { Resume } from '../types/schema';

export function downloadResume(value: Resume) {
  if (typeof value === 'string') downloadText(value, 'resume.md', 'text/markdown');
  else downloadText(JSON.stringify(value, null, 2), 'resume.json', 'application/json');
}

export function downloadText(text: string, filename: string, type = 'text/plain') {
  const blob = new Blob([text], { type: `${type};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
