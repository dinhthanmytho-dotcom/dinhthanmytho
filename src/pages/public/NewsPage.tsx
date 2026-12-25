import React, { useMemo, useState } from 'react';
import { ArrowLeft, Download, FileText, Search } from 'lucide-react';
import type { Article, ArticleType } from '../../types.ts';
import { ARTICLE_TYPE_LABELS } from '../../types.ts';
import { formatDateOnlyVi } from '../../lib/errorMessages.ts';
import { downloadMediaFile } from '../../lib/uploadClient.ts';
import { richTextToPlainText } from '../../lib/richText.ts';
import { ResilientImage, SectionHeader } from '../../components/HeritageMotifs.tsx';
import { RichTextContent } from '../../components/RichTextContent.tsx';

export function NewsPage({
  articles,
  loading,
}: {
  articles: Article[];
  loading: boolean;
}) {
  const [search, setSearch] = useState('');
  const [selectedType, setSelectedType] = useState<'all' | ArticleType>('all');
  const [activeArticle, setActiveArticle] = useState<Article | null>(null);
  const [downloadingCover, setDownloadingCover] = useState(false);
  const [downloadError, setDownloadError] = useState('');

  const handleDownloadCover = async (art: Article) => {
    if (!art.coverImageUrl || downloadingCover) return;
    setDownloadingCover(true);
    setDownloadError('');
    try {
      await downloadMediaFile(art.coverImageUrl, art.title);
    } catch {
      setDownloadError('Chưa thể tải ảnh bìa bài viết này.');
    } finally {
      setDownloadingCover(false);
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return articles.filter((a) => {
      if (selectedType !== 'all' && a.articleType !== selectedType) return false;
      if (!q) return true;
      return (
        a.title.toLowerCase().includes(q) ||
        (a.summary || '').toLowerCase().includes(q) ||
        richTextToPlainText(a.content).toLowerCase().includes(q)
      );
    });
  }, [articles, search, selectedType]);

  if (activeArticle) {
    return (
      <div className="max-w-[900px] mx-auto px-4 sm:px-6 py-12 space-y-6">
        <button
          type="button"
          onClick={() => setActiveArticle(null)}
          className="inline-flex items-center gap-2 text-sm font-medium text-[#7D1F25] hover:underline"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Quay lại danh sách Tin tức – Hoạt động</span>
        </button>

        <article className="bg-[#FFFFFF] border border-[#D7B875]/55 rounded-lg p-6 sm:p-10 space-y-6">
          <header className="space-y-3 border-b border-[#D7B875]/40 pb-5">
            <div className="text-xs text-[#7D1F25] font-medium flex flex-wrap items-center gap-2">
              <span>{ARTICLE_TYPE_LABELS[activeArticle.articleType]}</span>
              {activeArticle.publishedDate && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>Ngày đăng: {formatDateOnlyVi(activeArticle.publishedDate)}</span>
                </>
              )}
              <span aria-hidden="true">·</span>
              <span>Người viết: {activeArticle.authorName}</span>
            </div>
            <h1 className="font-serif-heritage text-3xl sm:text-4xl font-bold text-[#332A23] leading-tight text-balance">
              {activeArticle.title}
            </h1>
            {activeArticle.summary && (
              <p className="text-base text-[#493326]/90 font-medium leading-relaxed">
                {activeArticle.summary}
              </p>
            )}
          </header>

          {activeArticle.coverImageUrl && (
            <div className="bg-[#F5EBD6]/50 rounded-md border border-[#D7B875]/40 p-2 sm:p-3 flex flex-col items-center justify-center gap-2.5">
              <ResilientImage
                src={activeArticle.coverImageUrl}
                alt={activeArticle.title}
                className="w-full h-auto max-h-[600px] object-contain rounded"
                fallbackTitle={activeArticle.title}
              />
              <button
                type="button"
                disabled={downloadingCover}
                onClick={() => handleDownloadCover(activeArticle)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-[#A77B38]/70 bg-[#FBF8F0] hover:bg-[#F5EBD6] text-xs font-medium text-[#493326] transition-colors disabled:opacity-60"
              >
                <Download className="w-3.5 h-3.5 text-[#7D1F25]" />
                <span>{downloadingCover ? 'Đang tải...' : 'Tải ảnh'}</span>
              </button>
              {downloadError && <p className="text-[11px] text-[#7D1F25]">{downloadError}</p>}
            </div>
          )}

          <RichTextContent
            content={activeArticle.content}
            className="text-base text-[#332A23] leading-[1.8]"
          />

          {activeArticle.source && (
            <footer className="pt-4 border-t border-[#D7B875]/35 text-xs text-[#493326]/80">
              Nguồn thông tin: {activeArticle.source}
            </footer>
          )}
        </article>
      </div>
    );
  }

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-12 sm:py-16 space-y-8">
      <SectionHeader
        kicker="Thông tin chính thức"
        title="Tin tức – Hoạt động Đình Thần Mỹ Thọ"
        subtitle="Tổng hợp tin tức của đình, hoạt động Ban Quản lý, cộng đồng, công tác tu bổ bảo tồn và thông báo mới."
      />

      <div className="bg-[#F5EBD6]/60 border border-[#D7B875]/55 rounded-lg p-4 space-y-4">
        <div className="relative max-w-md">
          <Search className="w-4 h-4 text-[#493326]/60 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm kiếm bài viết, thông báo..."
            className="w-full pl-10 pr-4 py-2.5 rounded-md bg-[#FBF8F0] border border-[#D7B875]/70 text-sm text-[#332A23] focus:outline-none focus:border-[#7D1F25]"
          />
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setSelectedType('all')}
            className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
              selectedType === 'all'
                ? 'bg-[#7D1F25] text-[#FBF8F0]'
                : 'bg-[#FBF8F0] text-[#493326] hover:bg-[#D7B875]/35'
            }`}
          >
            Tất cả ({articles.length})
          </button>
          {(Object.keys(ARTICLE_TYPE_LABELS) as ArticleType[]).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setSelectedType(t)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                selectedType === t
                  ? 'bg-[#7D1F25] text-[#FBF8F0]'
                  : 'bg-[#FBF8F0] text-[#493326] hover:bg-[#D7B875]/35'
              }`}
            >
              {ARTICLE_TYPE_LABELS[t]}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="py-12 text-center text-sm text-[#493326]">Đang tải tin tức và hoạt động...</div>
      ) : filtered.length === 0 ? (
        <div className="bg-[#F5EBD6]/50 border border-[#D7B875]/50 rounded-lg p-8 text-center max-w-2xl mx-auto space-y-2">
          <FileText className="w-8 h-8 text-[#7D1F25]/70 mx-auto" />
          <p className="text-sm text-[#493326]">
            {articles.length === 0
              ? 'Hiện chưa có bài viết hoặc thông báo nào được xuất bản.'
              : 'Không tìm thấy bài viết phù hợp với từ khóa tìm kiếm.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((art) => (
            <article
              key={art.id}
              onClick={() => setActiveArticle(art)}
              className="cursor-pointer bg-[#FFFFFF] border border-[#D7B875]/50 rounded-lg overflow-hidden hover:border-[#7D1F25] transition-colors flex flex-col"
            >
              {art.coverImageUrl && (
                <div className="aspect-[4/3] bg-[#F5EBD6]/55 p-1.5 flex items-center justify-center border-b border-[#D7B875]/30">
                  <ResilientImage
                    src={art.coverImageUrl}
                    alt={art.title}
                    className="w-full h-full object-contain"
                    fallbackTitle={art.title}
                  />
                </div>
              )}
              <div className="p-5 flex-1 flex flex-col">
                <div className="text-xs text-[#493326]/75 mb-1.5">
                  <span className="text-[#7D1F25] font-medium">{ARTICLE_TYPE_LABELS[art.articleType]}</span>
                  {art.publishedDate && (
                    <>
                      <span className="mx-1.5" aria-hidden="true">·</span>
                      <span>{formatDateOnlyVi(art.publishedDate)}</span>
                    </>
                  )}
                </div>
                <h3 className="font-serif-heritage text-xl font-semibold text-[#332A23] mb-2">
                  {art.title}
                </h3>
                <p className="text-sm text-[#493326]/85 line-clamp-3 leading-relaxed flex-1">
                  {art.summary || richTextToPlainText(art.content)}
                </p>
                <span className="mt-4 text-xs font-semibold text-[#7D1F25]">
                  Đọc chi tiết →
                </span>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
