import React from 'react';
import {
  isHtmlContent,
  sanitizeHref,
  sanitizeImageSrc,
  sanitizeInlineStyleObject,
} from '../lib/richText.ts';

const ALLOWED_ELEMENTS = new Set([
  'p',
  'br',
  'div',
  'span',
  'strong',
  'b',
  'em',
  'i',
  'u',
  's',
  'strike',
  'del',
  'sub',
  'sup',
  'h1',
  'h2',
  'h3',
  'h4',
  'blockquote',
  'ul',
  'ol',
  'li',
  'a',
  'img',
  'figure',
  'figcaption',
  'hr',
  'table',
  'thead',
  'tbody',
  'tr',
  'th',
  'td',
]);

const DROP_ELEMENTS = new Set([
  'script',
  'style',
  'iframe',
  'object',
  'embed',
  'svg',
  'math',
  'noscript',
  'template',
  'form',
  'input',
  'button',
  'select',
  'textarea',
]);

function renderNode(node: Node, key: string): React.ReactNode {
  if (node.nodeType === Node.TEXT_NODE) {
    return node.textContent;
  }
  if (node.nodeType !== Node.ELEMENT_NODE) {
    return null;
  }

  const el = node as Element;
  const tag = el.tagName.toLowerCase();
  if (DROP_ELEMENTS.has(tag)) {
    return null;
  }

  const children = Array.from(el.childNodes).map((child, idx) => renderNode(child, `${key}_${idx}`));

  if (!ALLOWED_ELEMENTS.has(tag)) {
    return React.createElement(React.Fragment, { key }, ...children);
  }

  const styleObj = sanitizeInlineStyleObject(el.getAttribute('style')) as React.CSSProperties;
  const props: Record<string, unknown> = { key };
  if (Object.keys(styleObj).length > 0) {
    props.style = styleObj;
  }

  if (tag === 'br' || tag === 'hr') {
    return React.createElement(tag, props);
  }

  if (tag === 'img') {
    const src = sanitizeImageSrc(el.getAttribute('src'));
    if (!src) return null;
    props.src = src;
    props.alt = el.getAttribute('alt') || 'Hình ảnh tư liệu';
    props.referrerPolicy = 'no-referrer';
    props.loading = 'lazy';
    return React.createElement('img', props);
  }

  if (tag === 'a') {
    const href = sanitizeHref(el.getAttribute('href'));
    if (!href) {
      return React.createElement(React.Fragment, { key }, ...children);
    }
    props.href = href;
    if (href.startsWith('http://') || href.startsWith('https://')) {
      props.target = '_blank';
      props.rel = 'noopener noreferrer';
    }
    if (el.getAttribute('data-attachment') === 'true') {
      props.className = 'rich-text-attachment';
    }
    return React.createElement('a', props, ...children);
  }

  if (tag === 'td' || tag === 'th') {
    const colspan = el.getAttribute('colspan');
    if (colspan && /^\d+$/.test(colspan) && Number(colspan) >= 1 && Number(colspan) <= 20) {
      props.colSpan = Number(colspan);
    }
    const rowspan = el.getAttribute('rowspan');
    if (rowspan && /^\d+$/.test(rowspan) && Number(rowspan) >= 1 && Number(rowspan) <= 20) {
      props.rowSpan = Number(rowspan);
    }
  }

  return React.createElement(tag, props, ...children);
}

export function RichTextContent({
  content,
  className = '',
}: {
  content: string | undefined | null;
  className?: string;
}) {
  if (!content || !content.trim()) return null;

  if (!isHtmlContent(content)) {
    return (
      <div className={`rich-text-content whitespace-pre-line ${className}`}>
        {content}
      </div>
    );
  }

  if (typeof DOMParser === 'undefined') {
    return (
      <div className={`rich-text-content whitespace-pre-line ${className}`}>
        {content.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()}
      </div>
    );
  }

  const parser = new DOMParser();
  const doc = parser.parseFromString(content, 'text/html');
  const rendered = Array.from(doc.body.childNodes).map((node, idx) => renderNode(node, `rt_${idx}`));

  return <div className={`rich-text-content ${className}`}>{rendered}</div>;
}
