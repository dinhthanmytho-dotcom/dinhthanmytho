import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildEmbeddedFileHtml,
  buildEmbeddedImageHtml,
  isHtmlContent,
  plainTextToInitialHtml,
  sanitizeHref,
  sanitizeImageSrc,
  sanitizeInlineStyleObject,
} from './richText.ts';

test('sanitizeHref allows safe web/contact schemes and blocks javascript/data/protocol-relative URLs', () => {
  assert.equal(sanitizeHref('https://dinhthanmytho-dotcom.github.io/test.pdf'), 'https://dinhthanmytho-dotcom.github.io/test.pdf');
  assert.equal(sanitizeHref('http://example.com/a'), 'http://example.com/a');
  assert.equal(sanitizeHref('mailto:dinhthanmytho@gmail.com'), 'mailto:dinhthanmytho@gmail.com');
  assert.equal(sanitizeHref('tel:+84277123456'), 'tel:+84277123456');
  assert.equal(sanitizeHref('/thu-vien'), '/thu-vien');
  assert.equal(sanitizeHref('#section'), '#section');
  assert.equal(sanitizeHref('javascript:alert(1)'), null);
  assert.equal(sanitizeHref('data:text/html,<script>alert(1)</script>'), null);
  assert.equal(sanitizeHref('//evil.example/x'), null);
});

test('sanitizeImageSrc allows https/http/relative paths and blocks javascript/data URLs', () => {
  assert.equal(sanitizeImageSrc('https://dinhthanmytho-dotcom.github.io/a.png'), 'https://dinhthanmytho-dotcom.github.io/a.png');
  assert.equal(sanitizeImageSrc('/assets/aistudio/img.jpg'), '/assets/aistudio/img.jpg');
  assert.equal(sanitizeImageSrc('javascript:alert(1)'), null);
  assert.equal(sanitizeImageSrc('data:image/svg+xml,<svg onload=alert(1)>'), null);
  assert.equal(sanitizeImageSrc('//evil.example/a.jpg'), null);
});

test('sanitizeInlineStyleObject preserves safe Word-style formatting and strips unsafe CSS', () => {
  const safe = sanitizeInlineStyleObject(
    "color: #7D1F25; background-color: rgb(255, 243, 176); font-family: 'Times New Roman', serif; font-size: 18px; text-align: justify; position: fixed; background-image: url(javascript:alert(1)); font-size: 999px;",
  );
  assert.equal(safe.color, '#7d1f25');
  assert.equal(safe.backgroundColor, 'rgb(255, 243, 176)');
  assert.equal(safe.fontFamily, "'Times New Roman', serif");
  assert.equal(safe.textAlign, 'justify');
  assert.equal(safe.fontSize, '18px');
  assert.equal('position' in safe, false);
  assert.equal('backgroundImage' in safe, false);
});

test('isHtmlContent and plainTextToInitialHtml handle legacy plain text safely', () => {
  assert.equal(isHtmlContent('Lễ hội Kỳ yên\nNăm 2026'), false);
  assert.equal(isHtmlContent('<p><strong>Xin chào</strong></p>'), true);
  assert.equal(
    plainTextToInitialHtml('Dòng 1\nDòng 2\n\n<script>alert(1)</script>'),
    '<p>Dòng 1<br />Dòng 2</p><p>&lt;script&gt;alert(1)&lt;/script&gt;</p>',
  );
});

test('buildEmbeddedImageHtml and buildEmbeddedFileHtml escape captions and reject unsafe URLs', () => {
  const img = buildEmbeddedImageHtml('https://example.com/a.jpg', 'Ảnh "lễ" <2026>');
  assert.ok(img.includes('src="https://example.com/a.jpg"'));
  assert.ok(img.includes('&lt;2026&gt;'));
  assert.equal(buildEmbeddedImageHtml('javascript:alert(1)', 'x'), '');

  const file = buildEmbeddedFileHtml('https://example.com/doc.pdf', 'ho-so.pdf');
  assert.ok(file.includes('data-attachment="true"'));
  assert.ok(file.includes('ho-so.pdf'));
  assert.equal(buildEmbeddedFileHtml('data:text/html,hi', 'x.html'), '');
});
