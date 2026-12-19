import { useCallback, useLayoutEffect, useRef } from 'react';
import CodeMirror from '@uiw/react-codemirror';
import { markdown } from '@codemirror/lang-markdown';
import { EditorView } from '@codemirror/view';

interface MarkdownFieldProps {
  value: string;
  onChange: (next: string) => void;
  placeholder?: string;
  minHeight?: number;
}

const fieldTheme = EditorView.theme({
  '&': { fontSize: '13px' },
  '.cm-content': { padding: '8px 4px', fontFamily: 'inherit' },
  '.cm-line': { padding: '0 4px' },
});

const extensions = [markdown(), EditorView.lineWrapping, fieldTheme];
const basicSetup = {
  lineNumbers: false,
  highlightActiveLine: false,
  foldGutter: false,
  autocompletion: false,
  highlightActiveLineGutter: false,
};

export function MarkdownField({ value, onChange, placeholder, minHeight = 70 }: MarkdownFieldProps) {
  // CodeMirror 会在回调变化时重新配置编辑器。保持引用稳定，编辑时仍使用最新表单。
  const latestChange = useRef(onChange);
  useLayoutEffect(() => {
    latestChange.current = onChange;
  }, [onChange]);
  const handleChange = useCallback((text: string) => latestChange.current(text), []);

  return (
    <div className="md-field">
      <CodeMirror
        value={value}
        onChange={handleChange}
        placeholder={placeholder}
        extensions={extensions}
        basicSetup={basicSetup}
        minHeight={`${minHeight}px`}
        maxHeight="240px"
      />
    </div>
  );
}
