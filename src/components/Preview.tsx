import React, { useLayoutEffect, useRef, useState } from 'react';
import ReactMarkdown, { defaultUrlTransform, type Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import type { Profile, Resume, ResumeSchema } from '../types/schema';
import { isEmbeddedImage, splitMarkdownAvatar } from '../utils/avatar';
import { getHeaderLink } from '../utils/resume';

interface MarkdownNode {
  type?: string;
  value?: unknown;
  children?: MarkdownNode[];
  data?: {
    hProperties?: Record<string, unknown>;
    [key: string]: unknown;
  };
}

const externalLinkComponent: Components['a'] = ({ href, title, children }) => (
  <a href={href} title={title} target="_blank" rel="noreferrer">
    {children}
  </a>
);

function ResumeImage({ src, alt, title, className }: React.ImgHTMLAttributes<HTMLImageElement>) {
  const [approved, setApproved] = useState('');
  if (!src) return alt || null;
  if (isEmbeddedImage(src) || src === approved) {
    return <img className={className} src={src} alt={alt} title={title} referrerPolicy="no-referrer" />;
  }

  let url: URL;
  try {
    url = new URL(src, document.baseURI);
  } catch {
    return alt || null;
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return alt || null;
  return (
    <button
      className={`external-image ${className ?? ''}`}
      title={url.href}
      onClick={(event) => {
        event.preventDefault();
        setApproved(src);
      }}
    >
      {className === 'resume-avatar' ? '加载外部头像' : '加载外部图片'}
      <small>{url.host}</small>
    </button>
  );
}

const markdownOptions = {
  remarkPlugins: [remarkGfm, remarkColumnLists],
  urlTransform: (url: string, key: string) =>
    key === 'src' && isEmbeddedImage(url) ? url : defaultUrlTransform(url),
};

const markdownComponents: Components = {
  a: externalLinkComponent,
  img: ResumeImage,
  p: ({ children }) => <p>{renderMarkdownSeparators(children)}</p>,
};

// 表单内的 Markdown 标题只加粗，保留简历自身的标题层级。
function InlineHeading({ children }: { children?: React.ReactNode }) {
  return <p><strong>{children}</strong></p>;
}

const inlineMdComponents: Components = {
  a: externalLinkComponent,
  img: ResumeImage,
  h1: InlineHeading,
  h2: InlineHeading,
  h3: InlineHeading,
  h4: InlineHeading,
};

export function Preview({ resume }: { resume: Resume }) {
  const paneRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const paperRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const pane = paneRef.current!;
    const frame = frameRef.current!;
    const paper = paperRef.current!;
    let availableWidth = 0;
    const observer = new ResizeObserver((entries) => {
      const paneEntry = entries.find((entry) => entry.target === pane);
      if (paneEntry) availableWidth = paneEntry.contentRect.width;
      if (!availableWidth || !paper.offsetWidth) return;
      const scale = Math.min(1, availableWidth / paper.offsetWidth);
      frame.style.width = `${paper.offsetWidth * scale}px`;
      frame.style.height = `${paper.offsetHeight * scale}px`;
      // transform 保留原始换行，缩放后的占位尺寸由 frame 承担。
      paper.style.transform = `scale(${scale})`;
    });
    observer.observe(pane);
    observer.observe(paper);
    return () => observer.disconnect();
  }, []);

  return (
    <div className="preview-pane" ref={paneRef}>
      <div className="preview-frame" ref={frameRef}>
        <div className="preview-paper" ref={paperRef}>
          {typeof resume === 'string' ? (
            <MarkdownPreview content={resume} />
          ) : (
            <SchemaPreview schema={resume} />
          )}
        </div>
      </div>
    </div>
  );
}

function MarkdownPreview({ content }: { content: string }) {
  const { avatarSrc, body } = splitMarkdownAvatar(content);
  return (
    <ResumeArticle avatarSrc={avatarSrc}>
      <ReactMarkdown {...markdownOptions} components={markdownComponents}>
        {body}
      </ReactMarkdown>
    </ResumeArticle>
  );
}

function SchemaPreview({ schema }: { schema: ResumeSchema }) {
  const { profile, sections } = schema;
  const headerRows = profile.headerRows
    .map((row) => row.map((id) => renderHeaderItem(profile, id)).filter(Boolean))
    .filter((row) => row.length > 0);

  return (
    <ResumeArticle avatarSrc={profile.avatarSrc} avatarAlt={profile.name}>
      {profile.name && <h1>{profile.name}</h1>}
      {headerRows.length > 0 && (
        <p>
          {headerRows.map((row, rowIndex) => (
            <React.Fragment key={`row-${rowIndex}`}>
              {rowIndex > 0 && <br />}
              {renderHeaderLine(row, `row-${rowIndex}`)}
            </React.Fragment>
          ))}
        </p>
      )}
      {profile.summary.trim() && (
        <blockquote>
          <ReactMarkdown {...markdownOptions} components={inlineMdComponents}>
            {profile.summary}
          </ReactMarkdown>
        </blockquote>
      )}

      {sections.map((section) => {
        if (section.type === 'timeline') {
          return (
            <React.Fragment key={section.id}>
              {section.title && <h2>{section.title}</h2>}
              {section.items.map((item) => (
                <React.Fragment key={item.id}>
                  <h3>
                    {item.title}
                    {item.subtitle && <> — {item.subtitle}</>}
                    {(item.start || item.end) && (
                      <em>{[item.start, item.end].filter(Boolean).join(' - ')}</em>
                    )}
                  </h3>
                  {item.description && (
                    <ReactMarkdown {...markdownOptions} components={inlineMdComponents}>
                      {item.description}
                    </ReactMarkdown>
                  )}
                </React.Fragment>
              ))}
            </React.Fragment>
          );
        }
        return (
          <React.Fragment key={section.id}>
            {section.title && <h2>{section.title}</h2>}
            {section.body && (
              <ReactMarkdown {...markdownOptions} components={inlineMdComponents}>
                {section.body}
              </ReactMarkdown>
            )}
          </React.Fragment>
        );
      })}
    </ResumeArticle>
  );
}

function ResumeArticle({
  avatarSrc,
  avatarAlt,
  children,
}: {
  avatarSrc: string;
  avatarAlt?: string;
  children: React.ReactNode;
}) {
  return (
    <article className={`resume${avatarSrc ? ' has-avatar' : ''}`}>
      {avatarSrc && (
        <ResumeImage
          className="resume-avatar"
          src={avatarSrc}
          alt={avatarAlt ? `${avatarAlt}头像` : '头像'}
        />
      )}
      {children}
    </article>
  );
}

function renderHeaderItem(profile: Profile, id: string): React.ReactNode | null {
  const item = profile.headerItems.find((entry) => entry.id === id);
  const content = item?.value.trim();
  if (!item || !content) return null;

  const label = item.showLabel ? item.label.trim() : '';
  const prefix = label ? `${label}：` : '';

  const href = getHeaderLink(item);
  if (href) {
    return (
      <>
        {prefix}
        <a href={href} target="_blank" rel="noreferrer">
          {content}
        </a>
      </>
    );
  }

  return prefix + content;
}

function renderHeaderLine(parts: React.ReactNode[], keyPrefix: string) {
  return parts.map((part, i) => (
    <React.Fragment key={`${keyPrefix}-${i}`}>
      {i > 0 && <span className="resume-header-separator">·</span>}
      {part}
    </React.Fragment>
  ));
}

function renderMarkdownSeparators(children: React.ReactNode) {
  return React.Children.map(children, (child, childIndex) => {
    if (typeof child !== 'string') return child;

    return child.split(' · ').map((part, partIndex) => (
      <React.Fragment key={`${childIndex}-${partIndex}`}>
        {partIndex > 0 && <span className="resume-header-separator">·</span>}
        {part}
      </React.Fragment>
    ));
  });
}

function remarkColumnLists() {
  return (tree: MarkdownNode) => {
    markColumnLists(tree);
  };
}

function markColumnLists(parent: MarkdownNode) {
  const children = parent.children;
  if (!children) return;

  for (let index = 0; index < children.length; index += 1) {
    const child = children[index];

    if (child.type === 'html' && isColumnListMarker(child.value)) {
      const next = children[index + 1];
      if (next?.type === 'list') {
        addClassName(next, 'resume-list-columns');
      }
      children.splice(index, 1);
      index -= 1;
      continue;
    }

    markColumnLists(child);
  }
}

function isColumnListMarker(value: unknown) {
  return typeof value === 'string' && /^\s*<!--\s*resume:columns\s*-->\s*$/.test(value);
}

function addClassName(node: MarkdownNode, className: string) {
  const data = node.data ?? (node.data = {});
  const hProperties = data.hProperties ?? (data.hProperties = {});
  const existingClassName = hProperties.className;
  const classNames = Array.isArray(existingClassName)
    ? existingClassName.filter((name): name is string => typeof name === 'string')
    : typeof existingClassName === 'string'
      ? existingClassName.split(/\s+/).filter(Boolean)
      : [];

  if (!classNames.includes(className)) {
    classNames.push(className);
  }

  hProperties.className = classNames.join(' ');
}
