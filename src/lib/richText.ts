const ALLOWED_TAGS = new Set([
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

const VOID_TAGS = new Set(['br', 'hr', 'img']);
const DROP_WITH_CONTENT_TAGS = new Set([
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

const SAFE_FONT_FAMILIES = new Set([
  'be vietnam pro',
  'playfair display',
  'times new roman',
  'georgia',
  'arial',
  'tahoma',
  'verdana',
  'roboto',
  'courier new',
  'serif',
  'sans-serif',
  'monospace',
]);

const NAMED_COLORS = new Set([
  'black',
  'white',
  'red',
  'blue',
  'green',
  'yellow',
  'orange',
  'purple',
  'brown',
  'gray',
  'grey',
  'maroon',
  'navy',
  'teal',
  'olive',
  'transparent',
  'inherit',
]);

export function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function isHtmlContent(raw: string): boolean {
  if (!raw) return false;
  return /<\s*(p|br|div|span|strong|b|em|i|u|s|strike|del|sub|sup|h[1-4]|blockquote|ul|ol|li|a|img|figure|figcaption|hr|table)\b[^>]*>/i.test(
    raw,
  );
}

export function sanitizeHref(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return trimmed;
  }
  if (trimmed.startsWith('#')) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    const protocol = parsed.protocol.toLowerCase();
    if (protocol === 'https:' || protocol === 'http:' || protocol === 'mailto:' || protocol === 'tel:') {
      return parsed.href;
    }
    return null;
  } catch {
    return null;
  }
}

export function sanitizeImageSrc(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    const protocol = parsed.protocol.toLowerCase();
    if (protocol === 'https:' || protocol === 'http:') {
      return parsed.href;
    }
    return null;
  } catch {
    return null;
  }
}

function sanitizeColor(value: string): string | null {
  const v = value.trim().toLowerCase();
  if (!v) return null;
  if (NAMED_COLORS.has(v)) return v;
  if (/^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/.test(v)) return v;
  if (/^rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}(?:\s*,\s*(?:0|1|0?\.\d+))?\s*\)$/.test(v)) {
    return v;
  }
  return null;
}

function sanitizeFontFamily(value: string): string | null {
  const parts = value
    .split(',')
    .map((p) => p.trim().replace(/^['"]|['"]$/g, ''))
    .filter(Boolean);
  const safe: string[] = [];
  for (const part of parts) {
    if (SAFE_FONT_FAMILIES.has(part.toLowerCase())) {
      safe.push(/\s/.test(part) ? `'${part}'` : part);
    }
  }
  return safe.length > 0 ? safe.join(', ') : null;
}

function sanitizeFontSize(value: string): string | null {
  const v = value.trim().toLowerCase();
  if (/^(small|medium|large|x-large|xx-large|smaller|larger)$/.test(v)) return v;
  const pxMatch = v.match(/^(\d+(?:\.\d+)?)px$/);
  if (pxMatch) {
    const n = Number(pxMatch[1]);
    if (n >= 10 && n <= 48) return `${n}px`;
  }
  const remMatch = v.match(/^(\d+(?:\.\d+)?)(rem|em)$/);
  if (remMatch) {
    const n = Number(remMatch[1]);
    if (n >= 0.7 && n <= 3) return `${n}${remMatch[2]}`;
  }
  return null;
}

function sanitizeLength(value: string, maxPx = 240): string | null {
  const v = value.trim().toLowerCase();
  const pxMatch = v.match(/^(\d+(?:\.\d+)?)px$/);
  if (pxMatch) {
    const n = Number(pxMatch[1]);
    if (n >= 0 && n <= maxPx) return `${n}px`;
  }
  const emMatch = v.match(/^(\d+(?:\.\d+)?)(rem|em)$/);
  if (emMatch) {
    const n = Number(emMatch[1]);
    if (n >= 0 && n <= 12) return `${n}${emMatch[2]}`;
  }
  return null;
}

export function sanitizeInlineStyleObject(styleAttr: string | null | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!styleAttr) return out;
  const declarations = styleAttr.split(';');
  for (const decl of declarations) {
    const idx = decl.indexOf(':');
    if (idx <= 0) continue;
    const prop = decl.slice(0, idx).trim().toLowerCase();
    const rawVal = decl.slice(idx + 1).trim();
    if (!rawVal || /url\s*\(|expression\s*\(|javascript:/i.test(rawVal)) continue;

    if (prop === 'color') {
      const c = sanitizeColor(rawVal);
      if (c) out.color = c;
    } else if (prop === 'background-color') {
      const c = sanitizeColor(rawVal);
      if (c) out.backgroundColor = c;
    } else if (prop === 'font-family') {
      const f = sanitizeFontFamily(rawVal);
      if (f) out.fontFamily = f;
    } else if (prop === 'font-size') {
      const s = sanitizeFontSize(rawVal);
      if (s) out.fontSize = s;
    } else if (prop === 'font-weight') {
      const w = rawVal.toLowerCase();
      if (/^(normal|bold|400|500|600|700|800)$/.test(w)) out.fontWeight = w;
    } else if (prop === 'font-style') {
      const s = rawVal.toLowerCase();
      if (s === 'normal' || s === 'italic') out.fontStyle = s;
    } else if (prop === 'text-align') {
      const a = rawVal.toLowerCase();
      if (a === 'left' || a === 'center' || a === 'right' || a === 'justify') out.textAlign = a;
    } else if (prop === 'text-decoration' || prop === 'text-decoration-line') {
      const d = rawVal.toLowerCase().replace(/\s+/g, ' ');
      if (/^(none|underline|line-through|underline line-through|line-through underline)$/.test(d)) {
        out.textDecoration = d;
      }
    } else if (prop === 'line-height') {
      const num = Number(rawVal);
      if (!Number.isNaN(num) && num >= 1 && num <= 3) out.lineHeight = String(num);
    } else if (prop === 'margin-left') {
      const len = sanitizeLength(rawVal);
      if (len) out.marginLeft = len;
    } else if (prop === 'padding-left') {
      const len = sanitizeLength(rawVal);
      if (len) out.paddingLeft = len;
    }
  }
  return out;
}

function styleObjectToCss(styleObj: Record<string, string>): string {
  const mapKey = (k: string) => k.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`);
  return Object.entries(styleObj)
    .map(([k, v]) => `${mapKey(k)}: ${v}`)
    .join('; ');
}

function serializeSanitizedNode(node: Node): string {
  if (node.nodeType === Node.TEXT_NODE) {
    return escapeHtml(node.textContent || '');
  }
  if (node.nodeType !== Node.ELEMENT_NODE) {
    return '';
  }

  const el = node as Element;
  const tag = el.tagName.toLowerCase();
  if (DROP_WITH_CONTENT_TAGS.has(tag)) {
    return '';
  }

  const childrenHtml = Array.from(el.childNodes).map(serializeSanitizedNode).join('');

  if (!ALLOWED_TAGS.has(tag)) {
    return childrenHtml;
  }

  const attrs: string[] = [];
  const styleObj = sanitizeInlineStyleObject(el.getAttribute('style'));
  const cssText = styleObjectToCss(styleObj);
  if (cssText) attrs.push(`style="${escapeHtml(cssText)}"`);

  if (tag === 'a') {
    const href = sanitizeHref(el.getAttribute('href'));
    if (!href) return childrenHtml;
    attrs.push(`href="${escapeHtml(href)}"`);
    if (href.startsWith('http://') || href.startsWith('https://')) {
      attrs.push('target="_blank"');
      attrs.push('rel="noopener noreferrer"');
    }
    if (el.getAttribute('data-attachment') === 'true') {
      attrs.push('data-attachment="true"');
    }
  } else if (tag === 'img') {
    const src = sanitizeImageSrc(el.getAttribute('src'));
    if (!src) return '';
    attrs.push(`src="${escapeHtml(src)}"`);
    const alt = el.getAttribute('alt') || '';
    attrs.push(`alt="${escapeHtml(alt)}"`);
    attrs.push('referrerpolicy="no-referrer"');
    attrs.push('loading="lazy"');
  } else if (tag === 'td' || tag === 'th') {
    const colspan = el.getAttribute('colspan');
    if (colspan && /^\d+$/.test(colspan) && Number(colspan) >= 1 && Number(colspan) <= 20) {
      attrs.push(`colspan="${colspan}"`);
    }
    const rowspan = el.getAttribute('rowspan');
    if (rowspan && /^\d+$/.test(rowspan) && Number(rowspan) >= 1 && Number(rowspan) <= 20) {
      attrs.push(`rowspan="${rowspan}"`);
    }
  }

  const attrStr = attrs.length > 0 ? ` ${attrs.join(' ')}` : '';
  if (VOID_TAGS.has(tag)) {
    return `<${tag}${attrStr} />`;
  }
  return `<${tag}${attrStr}>${childrenHtml}</${tag}>`;
}

export function sanitizeRichHtml(raw: string): string {
  if (!raw || !raw.trim()) return '';
  if (typeof DOMParser === 'undefined') {
    return escapeHtml(raw);
  }
  const parser = new DOMParser();
  const doc = parser.parseFromString(raw, 'text/html');
  return Array.from(doc.body.childNodes).map(serializeSanitizedNode).join('').trim();
}

export function richTextToPlainText(raw: string | undefined | null): string {
  if (!raw) return '';
  if (!isHtmlContent(raw)) return raw.replace(/\s+/g, ' ').trim();
  if (typeof DOMParser !== 'undefined') {
    const parser = new DOMParser();
    const doc = parser.parseFromString(raw, 'text/html');
    for (const bad of Array.from(doc.querySelectorAll('script, style'))) {
      bad.remove();
    }
    return (doc.body.textContent || '').replace(/\s+/g, ' ').trim();
  }
  return raw.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
}

export function plainTextToInitialHtml(raw: string): string {
  if (!raw) return '';
  if (isHtmlContent(raw)) return sanitizeRichHtml(raw);
  return raw
    .split(/\n{2,}/)
    .map((block) => `<p>${escapeHtml(block).replace(/\n/g, '<br />')}</p>`)
    .join('');
}

export function buildEmbeddedImageHtml(url: string, caption: string): string {
  const safeUrl = sanitizeImageSrc(url);
  if (!safeUrl) return '';
  const safeCaption = escapeHtml(caption.trim());
  return `<figure><img src="${escapeHtml(safeUrl)}" alt="${safeCaption || 'Hình ảnh tư liệu'}" referrerpolicy="no-referrer" />${
    safeCaption ? `<figcaption>${safeCaption}</figcaption>` : ''
  }</figure><p><br /></p>`;
}

export function buildEmbeddedFileHtml(url: string, fileName: string): string {
  const safeUrl = sanitizeHref(url);
  if (!safeUrl) return '';
  const safeName = escapeHtml(fileName.trim() || 'Tệp đính kèm');
  return `<p><a href="${escapeHtml(safeUrl)}" target="_blank" rel="noopener noreferrer" data-attachment="true">Tải tệp đính kèm: ${safeName}</a></p>`;
}
