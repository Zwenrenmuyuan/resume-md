import { useRef } from 'react';
import { useDialog } from '../components/Dialog';
import { processAvatarFile } from '../utils/avatar';

export function useAvatarUpload(onChange: (src: string) => void) {
  const request = useRef(0);
  const { alert } = useDialog();

  function cancel() {
    request.current += 1;
  }

  async function upload(file: File | null) {
    const id = ++request.current;
    try {
      const src = file ? await processAvatarFile(file) : '';
      if (id === request.current) onChange(src);
    } catch (error) {
      if (id !== request.current) return;
      await alert({
        title: '头像上传失败',
        message: error instanceof Error ? error.message : '无法处理这张图片。',
      });
    }
  }

  return { upload, cancel };
}
