import React from 'react';
import { Award, Building2, Landmark, MapPin, Users } from 'lucide-react';
import type { BenefactorPartner, CommitteeMember, MediaItem, SiteSettings } from '../../types.ts';
import { BENEFACTOR_TYPE_LABELS } from '../../types.ts';
import { AUTHENTIC_TEMPLE_IMAGES } from '../../lib/db.ts';
import { PageBanner } from '../../components/PageBanner.tsx';
import { ResilientImage, SectionHeader } from '../../components/HeritageMotifs.tsx';

export function AboutPage({
  settings,
  committeeMembers,
  benefactors,
  mediaItems,
  loading,
  onSelectMedia,
  onNavigate,
}: {
  settings: SiteSettings;
  committeeMembers: CommitteeMember[];
  benefactors: BenefactorPartner[];
  mediaItems: MediaItem[];
  loading?: boolean;
  onSelectMedia: (item: MediaItem, list?: MediaItem[]) => void;
  onNavigate: (path: string) => void;
}) {
  const architecturePhotos = mediaItems
    .filter((m) => m.mediaKind === 'image' && (m.category === 'kien_truc_dinh' || m.category === 'trung_tu'))
    .slice(0, 6);

  const currentTermMembers = committeeMembers.filter((m) => m.isCurrentTerm);
  const pastTermMembers = committeeMembers.filter((m) => !m.isCurrentTerm);

  const pillars = [
    {
      icon: Landmark,
      title: 'Giá trị lịch sử',
      text: 'Ghi dấu quá trình khẩn hoang, lập ấp và sự phát triển bền bỉ của cộng đồng cư dân địa phương qua nhiều thế hệ.',
    },
    {
      icon: Building2,
      title: 'Giá trị kiến trúc',
      text: 'Không gian đình làng Nam Bộ trang nghiêm với nếp mái truyền thống, cổng đình, chánh điện và hệ thống bao lam, hoành phi, câu đối.',
    },
    {
      icon: Users,
      title: 'Giá trị văn hóa – cộng đồng',
      text: 'Điểm tựa tinh thần quy tụ bà con trong các kỳ lễ truyền thống, giữ gìn đạo lý uống nước nhớ nguồn và tình làng nghĩa xóm.',
    },
  ];

  return (
    <div className="bg-[#F8F3EA]">
      <PageBanner
        kicker="Giới thiệu di tích"
        title={`Tổng quan về ${settings.siteName}`}
        subtitle="Không gian kiến trúc, giá trị văn hóa – lịch sử và cơ cấu Ban Tế Tự gìn giữ di tích truyền thống Nam Bộ."
        breadcrumbs={[{ label: 'Giới thiệu' }]}
        onNavigate={onNavigate}
        backdropUrl={AUTHENTIC_TEMPLE_IMAGES.gate}
      />

      {/* Tổng quan di tích */}
      <section className="py-16 sm:py-20 bg-[#FFFFFF] border-b border-[#DFD3BF]">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
          <div className="lg:col-span-6 space-y-5">
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#B88A3B]">
              Về di tích
            </p>
            <h2 className="font-serif-heritage text-3xl sm:text-4xl font-semibold text-[#5E1B16] leading-[1.2]">
              {settings.siteName}
            </h2>
            <p className="text-[15px] sm:text-base text-[#2B1F19]/90 leading-[1.8]">
              {settings.seoDescription ||
                'Đình Thần Mỹ Thọ là thiết chế văn hóa – tín ngưỡng truyền thống của cộng đồng dân cư tại Đồng Tháp, nơi thờ Thành Hoàng Bổn Cảnh và lưu giữ các giá trị lịch sử, lễ hội cùng tư liệu Hán Nôm của địa phương.'}
            </p>
            <div className="flex items-start gap-2.5 text-sm text-[#624E42] border-l-2 border-[#B88A3B] pl-4 py-1">
              <MapPin className="w-4 h-4 text-[#B88A3B] shrink-0 mt-0.5" />
              <span>{settings.address}</span>
            </div>
          </div>

          <div className="lg:col-span-6">
            <figure className="bg-[#F8F3EA] border border-[#DFD3BF] p-3 sm:p-4 rounded-sm">
              <div className="bg-[#FFFFFF] border border-[#DFD3BF]/60 flex items-center justify-center">
                <ResilientImage
                  src={settings.heroImageUrl || AUTHENTIC_TEMPLE_IMAGES.mainHall}
                  alt={settings.siteName}
                  className="w-full max-h-[400px] object-contain"
                />
              </div>
              <figcaption className="mt-3 text-xs text-[#624E42] text-center italic">
                Hình ảnh thực tế {settings.siteName}
              </figcaption>
            </figure>
          </div>
        </div>
      </section>

      {/* 3 Trụ cột giá trị */}
      <section className="py-16 sm:py-20 bg-[#F8F3EA] border-b border-[#DFD3BF]">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-8">
          <SectionHeader
            kicker="Giá trị tiêu biểu"
            title="Di sản lịch sử, kiến trúc & văn hóa"
          />
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {pillars.map((p) => {
              const Icon = p.icon;
              return (
                <article
                  key={p.title}
                  className="bg-[#FFFFFF] border border-[#DFD3BF] border-t-2 border-t-[#B88A3B] rounded-sm p-7 space-y-4"
                >
                  <Icon className="w-7 h-7 text-[#5E1B16]" strokeWidth={1.6} />
                  <h3 className="font-serif-heritage text-xl font-semibold text-[#5E1B16]">
                    {p.title}
                  </h3>
                  <p className="text-sm text-[#624E42] leading-relaxed">{p.text}</p>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* Không gian kiến trúc (real media only) */}
      {architecturePhotos.length > 0 && (
        <section className="py-16 sm:py-20 bg-[#FFFFFF] border-b border-[#DFD3BF]">
          <div className="max-w-[1280px] mx-auto px-4 sm:px-8">
            <SectionHeader
              kicker="Không gian kiến trúc"
              title="Hình ảnh kiến trúc & tu bổ đình"
              subtitle="Tư liệu ảnh thực tế được Ban Quản lý lưu trữ và công bố công khai."
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {architecturePhotos.map((photo) => (
                <button
                  key={photo.id || photo.mediaCode}
                  type="button"
                  onClick={() => onSelectMedia(photo, architecturePhotos)}
                  className="text-left bg-[#F8F3EA] border border-[#DFD3BF] hover:border-[#B88A3B] rounded-sm overflow-hidden transition-colors"
                >
                  <div className="p-3 bg-[#FFFFFF] flex items-center justify-center h-56">
                    <ResilientImage
                      src={photo.thumbnailUrl || photo.fileUrl}
                      alt={photo.title}
                      className="max-h-full max-w-full object-contain"
                    />
                  </div>
                  <div className="p-4 border-t border-[#DFD3BF]">
                    <p className="text-sm font-medium text-[#5E1B16] line-clamp-2">{photo.title}</p>
                    {photo.capturedDate && (
                      <p className="text-xs text-[#624E42] mt-1">{photo.capturedDate}</p>
                    )}
                  </div>
                </button>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Ban Tế Tự (KHÔNG hiển thị dữ liệu liên hệ nội bộ/riêng tư) */}
      <section className="py-16 sm:py-20 bg-[#F8F3EA] border-b border-[#DFD3BF]">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-8">
          <SectionHeader
            kicker="Tổ chức quản lý di tích"
            title="Ban Tế Tự qua các thời kỳ"
            subtitle="Danh sách thành viên Ban Tế Tự được công bố chính thức; thông tin liên hệ nội bộ và riêng tư được bảo mật."
          />

          {loading ? (
            <p className="text-center text-sm text-[#624E42]">Đang tải danh sách Ban Tế Tự...</p>
          ) : committeeMembers.length === 0 ? (
            <div className="max-w-xl mx-auto bg-[#FFFFFF] border border-[#DFD3BF] p-8 text-center rounded-sm">
              <p className="text-sm text-[#624E42]">
                Danh sách thành viên Ban Tế Tự đang được cập nhật.
              </p>
            </div>
          ) : (
            <div className="space-y-12">
              {currentTermMembers.length > 0 && (
                <div>
                  <h3 className="font-serif-heritage text-xl font-semibold text-[#5E1B16] mb-5 border-b border-[#B88A3B]/60 pb-2">
                    Ban Tế Tự đương nhiệm
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                    {currentTermMembers.map((member) => (
                      <article
                        key={member.id || member.fullName}
                        className="bg-[#FFFFFF] border border-[#DFD3BF] rounded-sm p-5 flex items-start gap-4"
                      >
                        <div className="w-16 h-16 rounded-sm bg-[#F8F3EA] border border-[#DFD3BF] flex items-center justify-center overflow-hidden shrink-0">
                          {member.avatarUrl ? (
                            <ResilientImage
                              src={member.avatarUrl}
                              alt={member.fullName}
                              className="w-full h-full object-contain"
                            />
                          ) : (
                            <Users className="w-6 h-6 text-[#B88A3B]" strokeWidth={1.5} />
                          )}
                        </div>
                        <div className="min-w-0">
                          <h4 className="font-serif-heritage text-lg font-semibold text-[#5E1B16] leading-snug">
                            {member.fullName}
                          </h4>
                          <p className="text-xs font-semibold text-[#7A281E] mt-0.5">
                            {member.position}
                          </p>
                          <p className="text-xs text-[#624E42] mt-1">{member.termLabel}</p>
                          {member.bioNote && (
                            <p className="text-xs text-[#624E42] mt-2 leading-relaxed line-clamp-3">
                              {member.bioNote}
                            </p>
                          )}
                        </div>
                      </article>
                    ))}
                  </div>
                </div>
              )}

              {pastTermMembers.length > 0 && (
                <div>
                  <h3 className="font-serif-heritage text-xl font-semibold text-[#5E1B16] mb-5 border-b border-[#DFD3BF] pb-2">
                    Các nhiệm kỳ tiền nhiệm
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {pastTermMembers.map((member) => (
                      <article
                        key={member.id || member.fullName}
                        className="bg-[#FFFFFF] border border-[#DFD3BF] rounded-sm p-4"
                      >
                        <h4 className="font-serif-heritage text-base font-semibold text-[#5E1B16]">
                          {member.fullName}
                        </h4>
                        <p className="text-xs font-medium text-[#7A281E] mt-0.5">
                          {member.position}
                        </p>
                        <p className="text-xs text-[#624E42] mt-1">{member.termLabel}</p>
                      </article>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Mạnh thường quân & Đơn vị đồng hành */}
      {benefactors.length > 0 && (
        <section className="py-16 sm:py-20 bg-[#FFFFFF]">
          <div className="max-w-[1280px] mx-auto px-4 sm:px-8">
            <SectionHeader
              kicker="Ghi nhận đóng góp"
              title="Mạnh thường quân & Đơn vị đồng hành"
              subtitle="Trân trọng tri ân các cơ quan, đơn vị, cá nhân đã chung tay bảo tồn và tôn tạo Đình Thần Mỹ Thọ."
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {benefactors.map((b) => (
                <article
                  key={b.id || b.name}
                  className="bg-[#F8F3EA] border border-[#DFD3BF] rounded-sm p-5 space-y-2"
                >
                  <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#B88A3B]">
                    <Award className="w-3.5 h-3.5" />
                    <span>{BENEFACTOR_TYPE_LABELS[b.entityType]}</span>
                  </div>
                  <h3 className="font-serif-heritage text-lg font-semibold text-[#5E1B16]">
                    {b.name}
                  </h3>
                  <p className="text-sm text-[#624E42] leading-relaxed">{b.roleOrContribution}</p>
                  {b.periodOrYear && (
                    <p className="text-xs text-[#7A281E] font-medium">{b.periodOrYear}</p>
                  )}
                </article>
              ))}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
