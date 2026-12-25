import React, { useEffect, useRef, useState } from 'react';
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  Eraser,
  Highlighter,
  ImagePlus,
  IndentDecrease,
  IndentIncrease,
  Italic,
  Link as LinkIcon,
  List,
  ListOrdered,
  Minus,
  Paperclip,
  Quote,
  Redo2,
  Strikethrough,
  Subscript,
  Superscript,
  Underline,
  Undo2,
} from 'lucide-react';
import {
  buildEmbeddedFileHtml,
  buildEmbeddedImageHtml,
  plainTextToInitialHtml,
  sanitizeHref,
  sanitizeRichHtml,
} from '../lib/richText.ts';
import { toVietnameseError } from '../lib/errorMessages.ts';
import { uploadStaffFile } from '../lib/uploadClient.ts';

const FONT_OPTIONS = [
  { label: 'Be Vietnam Pro', value: "'Be Vietnam Pro', sans-serif" },
  { label: 'Playfair Display', value: "'Playfair Display', Georgia, serif" },
  { label: 'Times New Roman', value: "'Times New Roman', serif" },
  { label: 'Georgia', value: 'Georgia, serif' },
  { label: 'Arial', value: 'Arial, sans-serif' },
  { label: 'Tahoma', value: 'Tahoma, sans-serif' },
  { label: 'Roboto', value: 'Roboto, sans-serif' },
  { label: 'Courier New', value: "'Courier New', monospace" },
];

const SIZE_OPTIONS = ['12px', '13px', '14px', '15px', '16px', '18px', '20px', '22px', '24px', '28px', '32px'];

const TEXT_COLOR_SWATCHES = ['#332A23', '#7D1F25', '#A77B38', '#1A5D38', '#1D4ED8', '#000000'];
const HIGHLIGHT_SWATCHES = ['#FFF3B0', '#FDE2E4', '#E2ECE9', '#DBEAFE', '#F5EBD6', 'transparent'];

export function RichTextEditor({
  value,
  onChange,
  placeholder = 'Nhập nội dung tại đây...',
  minHeightClass = 'min-h-[260px]',
  canPublish = false,
  enableUploads = true,
  onUploadedFirstImage,
}: {
  value: string;
  onChange: (nextHtml: string) => void;
  placeholder?: string;
  minHeightClass?: string;
  canPublish?: boolean;
  enableUploads?: boolean;
  onUploadedFirstImage?: (url: string) => void;
}) {
  const editorRef = useRef<HTMLDivElement | null>(null);
  const lastEmittedRef = useRef<string>('');
  const savedRangeRef = useRef<Range | null>(null);

  const [blockTag, setBlockTag] = useState('p');
  const [fontFamily, setFontFamily] = useState(FONT_OPTIONS[0].value);
  const [fontSize, setFontSize] = useState('16px');
  const [textColor, setTextColor] = useState('#332A23');
  const [bgColor, setBgColor] = useState('#FFF3B0');

  const [showLinkBox, setShowLinkBox] = useState(false);
  const [linkUrl, setLinkUrl] = useState('https://');
  const [linkLabel, setLinkLabel] = useState('');

  const [uploadingStatus, setUploadingStatus] = useState('');
  const [uploadError, setUploadError] = useState('');

  // Sync external value into contentEditable only when changed from outside
  useEffect(() => {
    const el = editorRef.current;
    if (!el) return;
    if (value === lastEmittedRef.current) return;
    const html = plainTextToInitialHtml(value || '');
    if (el.innerHTML !== html) {
      el.innerHTML = html;
    }
    lastEmittedRef.current = value || '';
  }, [value]);

  const emitChange = () => {
    const el = editorRef.current;
    if (!el) return;
    const raw = el.innerHTML;
    const cleaned = sanitizeRichHtml(raw);
    lastEmittedRef.current = cleaned;
    onChange(cleaned);
  };

  const saveSelection = () => {
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0) return;
    const range = sel.getRangeAt(0);
    if (editorRef.current && editorRef.current.contains(range.commonAncestorContainer)) {
      savedRangeRef.current = range.cloneRange();
    }
  };

  const restoreSelection = () => {
    const el = editorRef.current;
    if (!el) return;
    el.focus();
    const sel = window.getSelection();
    if (!sel || !savedRangeRef.current) return;
    try {
      sel.removeAllRanges();
      sel.addRange(savedRangeRef.current);
    } catch {
      // Ignore stale selection range
    }
  };

  const exec = (command: string, arg?: string) => {
    editorRef.current?.focus();
    try {
      document.execCommand('styleWithCSS', false, 'true');
      document.execCommand(command, false, arg);
    } catch {
      document.execCommand(command, false, arg);
    }
    emitChange();
    saveSelection();
  };

  const applyFontSizePx = (px: string) => {
    setFontSize(px);
    restoreSelection();
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0) return;
    const range = sel.getRangeAt(0);
    if (range.collapsed) {
      // Insert zero-width styled span so newly typed text gets the size
      const span = document.createElement('span');
      span.style.fontSize = px;
      span.textContent = '\u200B';
      range.insertNode(span);
      const nextRange = document.createRange();
      nextRange.setStart(span.firstChild!, 1);
      nextRange.collapse(true);
      sel.removeAllRanges();
      sel.addRange(nextRange);
    } else {
      // Apply size cleanly via execCommand placeholder font, then upgrade to inline CSS fontSize
      document.execCommand('styleWithCSS', false, 'false');
      document.execCommand('fontSize', false, '7');
      const el = editorRef.current;
      if (el) {
        const fonts = el.querySelectorAll('font[size="7"]');
        fonts.forEach((fontNode) => {
          const span = document.createElement('span');
          span.style.fontSize = px;
          while (fontNode.firstChild) {
            span.appendChild(fontNode.firstChild);
          }
          fontNode.parentNode?.replaceChild(span, fontNode);
        });
      }
      document.execCommand('styleWithCSS', false, 'true');
    }
    emitChange();
    saveSelection();
  };

  const applyFontFamily = (family: string) => {
    setFontFamily(family);
    restoreSelection();
    exec('fontName', family);
  };

  const applyBlockTag = (tag: string) => {
    setBlockTag(tag);
    restoreSelection();
    exec('formatBlock', tag === 'p' ? 'P' : tag.toUpperCase());
  };

  const applyTextColor = (color: string) => {
    setTextColor(color);
    restoreSelection();
    exec('foreColor', color);
  };

  const applyHighlightColor = (color: string) => {
    setBgColor(color);
    restoreSelection();
    exec('hiliteColor', color);
  };

  const insertHtmlAtCursor = (html: string) => {
    if (!html) return;
    restoreSelection();
    const el = editorRef.current;
    if (!el) return;
    const ok = document.execCommand('insertHTML', false, html);
    if (!ok) {
      el.innerHTML += html;
    }
    emitChange();
    saveSelection();
  };

  const handleInsertLink = () => {
    const safe = sanitizeHref(linkUrl);
    if (!safe) {
      setUploadError('Đường dẫn liên kết không hợp lệ (chỉ chấp nhận http://, https://, mailto:, tel:).');
      return;
    }
    setUploadError('');
    const label = linkLabel.trim() || safe;
    const safeAnchor = `<a href="${safe.replace(/"/g, '&quot;')}" target="_blank" rel="noopener noreferrer">${label
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')}</a>`;
    insertHtmlAtCursor(safeAnchor);
    setShowLinkBox(false);
    setLinkUrl('https://');
    setLinkLabel('');
  };

  const handleMultiUpload = async (fileList: FileList | null, kind: 'image' | 'file') => {
    if (!fileList || fileList.length === 0) return;
    const files = Array.from(fileList);
    setUploadError('');
    const targetZone = canPublish ? 'public' : 'internal';
    const htmlChunks: string[] = [];
    let firstImageUrl = '';

    try {
      for (let i = 0; i < files.length; i += 1) {
        const f = files[i];
        setUploadingStatus(`Đang tải ${i + 1}/${files.length}: ${f.name}...`);
        const uploaded = await uploadStaffFile(f, targetZone);
        if (kind === 'image' || uploaded.mediaKind === 'image') {
          if (!firstImageUrl) firstImageUrl = uploaded.fileUrl;
          const cleanCaption = f.name.replace(/\.[^.]+$/, '');
          htmlChunks.push(buildEmbeddedImageHtml(uploaded.fileUrl, cleanCaption));
        } else {
          htmlChunks.push(buildEmbeddedFileHtml(uploaded.fileUrl, f.name));
        }
      }
      if (htmlChunks.length > 0) {
        insertHtmlAtCursor(htmlChunks.join(''));
      }
      if (firstImageUrl && onUploadedFirstImage) {
        onUploadedFirstImage(firstImageUrl);
      }
      setUploadingStatus(
        canPublish
          ? `Đã tải & chèn ${files.length} tệp vào nội dung (ảnh trên GitHub Pages có thể mất 30–60 giây để hiển thị công khai).`
          : `Đã tải & chèn ${files.length} tệp vào nội dung (vùng chờ duyệt nội bộ).`,
      );
    } catch (err) {
      if (htmlChunks.length > 0) {
        insertHtmlAtCursor(htmlChunks.join(''));
      }
      setUploadError(toVietnameseError(err, 'Chưa thể tải xong tất cả các tệp.'));
      setUploadingStatus('');
    }
  };

  const tbBtn =
    'p-1.5 rounded bg-[#FBF8F0] border border-[#D7B875]/75 text-[#332A23] hover:bg-[#D7B875]/35 hover:border-[#A77B38] transition-colors';

  return (
    <div className="rounded-md border border-[#D7B875] bg-[#FFFFFF] overflow-hidden focus-within:border-[#7D1F25]">
      {/* Word-style Toolbar */}
      <div className="bg-[#F5EBD6]/85 border-b border-[#D7B875]/70 p-2 space-y-2">
        {/* Row 1: History, Block Style, Font, Size */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            title="Hoàn tác"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => exec('undo')}
            className={tbBtn}
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            title="Làm lại"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => exec('redo')}
            className={tbBtn}
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>

          <span className="h-5 w-px bg-[#D7B875]/70 mx-0.5" aria-hidden="true" />

          <select
            aria-label="Kiểu đoạn văn"
            value={blockTag}
            onMouseDown={saveSelection}
            onChange={(e) => applyBlockTag(e.target.value)}
            className="px-2 py-1 rounded bg-[#FBF8F0] border border-[#D7B875]/80 text-xs text-[#332A23] focus:outline-none"
          >
            <option value="p">Văn bản thường</option>
            <option value="h2">Tiêu đề lớn (H2)</option>
            <option value="h3">Tiêu đề mục (H3)</option>
            <option value="h4">Tiêu đề nhỏ (H4)</option>
            <option value="blockquote">Trích dẫn</option>
          </select>

          <select
            aria-label="Phông chữ"
            value={fontFamily}
            onMouseDown={saveSelection}
            onChange={(e) => applyFontFamily(e.target.value)}
            className="px-2 py-1 rounded bg-[#FBF8F0] border border-[#D7B875]/80 text-xs text-[#332A23] max-w-[140px] focus:outline-none"
          >
            {FONT_OPTIONS.map((f) => (
              <option key={f.label} value={f.value}>
                {f.label}
              </option>
            ))}
          </select>

          <select
            aria-label="Cỡ chữ"
            value={fontSize}
            onMouseDown={saveSelection}
            onChange={(e) => applyFontSizePx(e.target.value)}
            className="px-2 py-1 rounded bg-[#FBF8F0] border border-[#D7B875]/80 text-xs text-[#332A23] w-[70px] focus:outline-none"
          >
            {SIZE_OPTIONS.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        {/* Row 2: Emphasis, Color, Highlight, Alignment, Lists, Clear */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            title="In đậm (Ctrl+B)"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => exec('bold')}
            className={tbBtn}
          >
            <Bold className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            title="In nghiêng (Ctrl+I)"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => exec('italic')}
            className={tbBtn}
          >
            <Italic className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            title="Gạch chân (Ctrl+U)"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => exec('underline')}
            className={tbBtn}
          >
            <Underline className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            title="Gạch ngang"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => exec('strikeThrough')}
            className={tbBtn}
          >
            <Strikethrough className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            title="Chỉ số dưới"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => exec('subscript')}
            className={tbBtn}
          >
            <Subscript className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            title="Chỉ số trên"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => exec('superscript')}
            className={tbBtn}
          >
            <Superscript className="w-3.5 h-3.5" />
          </button>

          <span className="h-5 w-px bg-[#D7B875]/70 mx-0.5" aria-hidden="true" />

          {/* Text Color */}
          <label
            title="Màu chữ"
            onMouseDown={saveSelection}
            className="inline-flex items-center gap-1 px-1.5 py-1 rounded bg-[#FBF8F0] border border-[#D7B875]/75 text-xs cursor-pointer"
          >
            <span className="font-bold leading-none" style={{ color: textColor }}>
              A
            </span>
            <input
              type="color"
              value={textColor}
              onChange={(e) => applyTextColor(e.target.value)}
              className="w-4 h-4 p-0 border-0 bg-transparent cursor-pointer"
              aria-label="Chọn màu chữ"
            />
          </label>
          <div className="hidden sm:inline-flex items-center gap-0.5">
            {TEXT_COLOR_SWATCHES.map((hex) => (
              <button
                key={hex}
                type="button"
                title={`Màu chữ ${hex}`}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => applyTextColor(hex)}
                className="w-4 h-4 rounded-sm border border-[#332A23]/25"
                style={{ backgroundColor: hex }}
              />
            ))}
          </div>

          {/* Highlight Color */}
          <label
            title="Màu nền / Tô sáng"
            onMouseDown={saveSelection}
            className="inline-flex items-center gap-1 px-1.5 py-1 rounded bg-[#FBF8F0] border border-[#D7B875]/75 text-xs cursor-pointer"
          >
            <Highlighter className="w-3.5 h-3.5 text-[#7D1F25]" />
            <input
              type="color"
              value={bgColor === 'transparent' ? '#FFFFFF' : bgColor}
              onChange={(e) => applyHighlightColor(e.target.value)}
              className="w-4 h-4 p-0 border-0 bg-transparent cursor-pointer"
              aria-label="Chọn màu nền chữ"
            />
          </label>
          <div className="hidden md:inline-flex items-center gap-0.5">
            {HIGHLIGHT_SWATCHES.map((hex) => (
              <button
                key={hex}
                type="button"
                title={hex === 'transparent' ? 'Bỏ màu nền' : `Tô nền ${hex}`}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => applyHighlightColor(hex)}
                className="w-4 h-4 rounded-sm border border-[#332A23]/25 text-[9px] leading-none flex items-center justify-center"
                style={{ backgroundColor: hex === 'transparent' ? '#FFFFFF' : hex }}
              >
                {hex === 'transparent' ? '×' : ''}
              </button>
            ))}
          </div>

          <span className="h-5 w-px bg-[#D7B875]/70 mx-0.5" aria-hidden="true" />

          <button
            type="button"
            title="Căn trái"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => exec('justifyLeft')}
            className={tbBtn}
          >
            <AlignLeft className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            title="Căn giữa"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => exec('justifyCenter')}
            className={tbBtn}
          >
            <AlignCenter className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            title="Căn phải"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => exec('justifyRight')}
            className={tbBtn}
          >
            <AlignRight className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            title="Căn đều hai bên"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => exec('justifyFull')}
            className={tbBtn}
          >
            <AlignJustify className="w-3.5 h-3.5" />
          </button>

          <span className="h-5 w-px bg-[#D7B875]/70 mx-0.5" aria-hidden="true" />

          <button
            type="button"
            title="Danh sách dấu chấm"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => exec('insertUnorderedList')}
            className={tbBtn}
          >
            <List className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            title="Danh sách đánh số"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => exec('insertOrderedList')}
            className={tbBtn}
          >
            <ListOrdered className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            title="Giảm thụt lề"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => exec('outdent')}
            className={tbBtn}
          >
            <IndentDecrease className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            title="Tăng thụt lề"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => exec('indent')}
            className={tbBtn}
          >
            <IndentIncrease className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            title="Trích dẫn"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => exec('formatBlock', 'BLOCKQUOTE')}
            className={tbBtn}
          >
            <Quote className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            title="Đường kẻ ngang"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => exec('insertHorizontalRule')}
            className={tbBtn}
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            title="Xóa định dạng"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => exec('removeFormat')}
            className={tbBtn}
          >
            <Eraser className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Row 3: Insert Link + Multi Image & Multi File Upload */}
        <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-[#D7B875]/40">
          <button
            type="button"
            onMouseDown={(e) => {
              e.preventDefault();
              saveSelection();
            }}
            onClick={() => setShowLinkBox((s) => !s)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#FBF8F0] border border-[#D7B875] text-xs font-medium text-[#332A23] hover:bg-[#D7B875]/35"
          >
            <LinkIcon className="w-3.5 h-3.5 text-[#7D1F25]" />
            <span>Chèn liên kết</span>
          </button>

          {enableUploads && (
            <>
              <label
                onMouseDown={saveSelection}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#FBF8F0] border border-[#A77B38] text-xs font-medium text-[#332A23] hover:bg-[#D7B875]/35 ${
                  uploadingStatus.startsWith('Đang tải') ? 'opacity-60 pointer-events-none' : 'cursor-pointer'
                }`}
              >
                <ImagePlus className="w-3.5 h-3.5 text-[#7D1F25]" />
                <span>Tải &amp; chèn nhiều ảnh</span>
                <input
                  type="file"
                  multiple
                  accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    const files = e.target.files;
                    handleMultiUpload(files, 'image');
                    e.target.value = '';
                  }}
                />
              </label>

              <label
                onMouseDown={saveSelection}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#FBF8F0] border border-[#A77B38] text-xs font-medium text-[#332A23] hover:bg-[#D7B875]/35 ${
                  uploadingStatus.startsWith('Đang tải') ? 'opacity-60 pointer-events-none' : 'cursor-pointer'
                }`}
              >
                <Paperclip className="w-3.5 h-3.5 text-[#7D1F25]" />
                <span>Đính kèm nhiều tệp (PDF/Word)</span>
                <input
                  type="file"
                  multiple
                  accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                  className="hidden"
                  onChange={(e) => {
                    const files = e.target.files;
                    handleMultiUpload(files, 'file');
                    e.target.value = '';
                  }}
                />
              </label>
            </>
          )}
        </div>

        {/* Inline link insertion bar (no window.prompt) */}
        {showLinkBox && (
          <div className="flex flex-col sm:flex-row gap-2 p-2.5 rounded bg-[#FBF8F0] border border-[#D7B875]">
            <input
              type="text"
              value={linkLabel}
              onChange={(e) => setLinkLabel(e.target.value)}
              placeholder="Tên hiển thị liên kết"
              className="flex-1 px-2.5 py-1.5 rounded border border-[#D7B875] bg-white text-xs"
            />
            <input
              type="text"
              value={linkUrl}
              onChange={(e) => setLinkUrl(e.target.value)}
              placeholder="https://..."
              className="flex-1 px-2.5 py-1.5 rounded border border-[#D7B875] bg-white text-xs"
            />
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={handleInsertLink}
                className="px-3 py-1.5 rounded bg-[#7D1F25] text-[#FBF8F0] text-xs font-medium"
              >
                Chèn
              </button>
              <button
                type="button"
                onClick={() => setShowLinkBox(false)}
                className="px-2.5 py-1.5 rounded border border-[#D7B875] text-xs"
              >
                Đóng
              </button>
            </div>
          </div>
        )}

        {uploadingStatus && <p className="text-[11px] text-[#1A5D38]">{uploadingStatus}</p>}
        {uploadError && <p className="text-[11px] text-[#7D1F25]">{uploadError}</p>}
      </div>

      {/* Editable Surface */}
      <div
        ref={editorRef}
        contentEditable
        suppressContentEditableWarning
        data-placeholder={placeholder}
        onInput={emitChange}
        onBlur={() => {
          saveSelection();
          emitChange();
        }}
        onKeyUp={saveSelection}
        onMouseUp={saveSelection}
        className={`rich-text-content rich-text-editor-surface w-full px-4 py-3 bg-[#FBF8F0] text-[#332A23] text-base leading-[1.75] focus:outline-none overflow-y-auto ${minHeightClass}`}
      />
    </div>
  );
}
