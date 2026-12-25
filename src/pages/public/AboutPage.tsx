import React, { useMemo, useState } from 'react';
import {
  Building2,
  Calendar,
  Compass,
  HeartHandshake,
  Landmark,
  MapPin,
  Phone,
  ShieldCheck,
  User,
  UserCheck,
  Users,
} from 'lucide-react';
import type {
  BenefactorPartner,
  BenefactorType,
  CommitteeMember,
  SiteSettings,
} from '../../types.ts';
import { BENEFACTOR_TYPE_LABELS } from '../../types.ts';
import { AUTHENTIC_TEMPLE_IMAGES } from '../../lib/db.ts';
import { maskPersonalContact } from '../../lib/privacyMask.ts';
import { SectionHeader } from '../../components/HeritageMotifs.tsx';

function PortraitImage({
  src,
  alt,
  variant = 'person',
  className = 'w-24 h-28',
}: {
  src?: string;
  alt: string;
  variant?: 'person' | 'org';
  className?: string;
}) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    const Icon = variant === 'org' ? Building2 : User;
    return (
      <div
        className={`${className} rounded-md bg-[#F5EBD6] border border-[#D7B875]/70 flex items-center justify-center text-[#7D1F25]/70 shrink-0`}
        aria-label={alt}
      >
        <Icon className="w-8 h-8" />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`${className} rounded-md object-contain border border-[#D7B875]/70 bg-[#FBF8F0] shrink-0`}
    />
  );
}

export function AboutPage({
  settings,
  committeeMembers = [],
  benefactors = [],
  loading = false,
  onNavigate,
}: {
  settings: SiteSettings;
  committeeMembers?: CommitteeMember[];
  benefactors?: BenefactorPartner[];
  loading?: boolean;
  onNavigate: (path: string) => void;
}) {
  const [selectedTerm, setSelectedTerm] = useState<string>('all');
  const [selectedBenefactorType, setSelectedBenefactorType] = useState<'all' | BenefactorType>('all');

  const terms = useMemo(() => {
    const map = new Map<string, { termLabel: string; termStartYear: number; isCurrentTerm: boolean; count: number }>();
    for (const m of committeeMembers) {
      const existing = map.get(m.termLabel);
      if (existing) {
        existing.count += 1;
        existing.isCurrentTerm = existing.isCurrentTerm || m.isCurrentTerm;
        existing.termStartYear = Math.max(existing.termStartYear, m.termStartYear);
      } else {
        map.set(m.termLabel, {
          termLabel: m.termLabel,
          termStartYear: m.termStartYear,
          isCurrentTerm: m.isCurrentTerm,
          count: 1,
        });
      }
    }
    return Array.from(map.values()).sort(
      (a, b) => Number(b.isCurrentTerm) - Number(a.isCurrentTerm) || b.termStartYear - a.termStartYear,
    );
  }, [committeeMembers]);

  const groupedCommittee = useMemo(() => {
    const activeTerms =
      selectedTerm === 'all' ? terms : terms.filter((t) => t.termLabel === selectedTerm);
    return activeTerms.map((term) => ({
      ...term,
      members: committeeMembers
        .filter((m) => m.termLabel === term.termLabel)
        .sort((a, b) => a.sortOrder - b.sortOrder || a.fullName.localeCompare(b.fullName, 'vi')),
    }));
  }, [committeeMembers, terms, selectedTerm]);

  const filteredBenefactors = useMemo(() => {
    if (selectedBenefactorType === 'all') return benefactors;
    return benefactors.filter((b) => b.entityType === selectedBenefactorType);
  }, [benefactors, selectedBenefactorType]);

  const benefactorCounts = useMemo(() => {
    return {
      all: benefactors.length,
      manh_thuong_quan: benefactors.filter((b) => b.entityType === 'manh_thuong_quan').length,
      co_quan: benefactors.filter((b) => b.entityType === 'co_quan').length,
      ca_nhan_lien_quan: benefactors.filter((b) => b.entityType === 'ca_nhan_lien_quan').length,
    };
  }, [benefactors]);

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-12 sm:py-16 space-y-14">
      <SectionHeader
        kicker="Giới thiệu di sản"
        title={`Tổng quan về ${settings.siteName}`}
        subtitle={settings.slogan}
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 space-y-5 text-base text-[#332A23] leading-relaxed">
          <p className="first-letter:text-5xl first-letter:font-serif-heritage first-letter:font-bold first-letter:text-[#7D1F25] first-letter:float-left first-letter:mr-3 first-letter:mt-1">
            Đình Thần Mỹ Thọ tọa lạc tại {settings.address}, là thiết chế văn hóa tín ngưỡng truyền thống tiêu biểu của cộng đồng cư dân địa phương vùng đất Đồng Tháp. Trải qua nhiều giai đoạn gìn giữ và tôn tạo, ngôi đình vẫn bảo lưu nét kiến trúc đình làng Nam Bộ trang nghiêm với mái ngói cổ, lưỡng long chầu nhật, bình phong Long Mã và hệ thống hoành phi, câu đối Hán Nôm.
          </p>
          <p>
            Trong đời sống tinh thần của người dân xã Mỹ Thọ và vùng lân cận, đình làng không chỉ là nơi phụng thờ Thành Hoàng Bổn Cảnh cùng các bậc tiền hiền, hậu hiền có công khai khẩn và dựng làng, mà còn là trung tâm sinh hoạt văn hóa cộng đồng, nơi gắn kết tình làng nghĩa xóm qua các mùa lễ hội truyền thống.
          </p>
          <div className="bg-[#F5EBD6]/70 border border-[#D7B875]/60 rounded-lg p-5">
            <h3 className="font-serif-heritage text-lg font-semibold text-[#7D1F25] mb-2">
              Nguyên tắc minh bạch tư liệu lịch sử
            </h3>
            <p className="text-sm text-[#493326] leading-relaxed">
              Mọi thông tin về niên đại khởi dựng, nhân vật lịch sử, sắc phong và sự kiện tại website này đều được Ban Quản lý và Ban Tế tự đối chiếu với tài liệu gốc. Những nội dung còn đang nghiên cứu hoặc truyền khẩu dân gian được đánh dấu rõ trạng thái <em>“Đang bổ sung”</em> hoặc <em>“Cần xác minh thêm”</em> để bảo đảm tính chuẩn xác lịch sử cho các thế hệ sau.
            </p>
          </div>
        </div>

        <div className="lg:col-span-5 space-y-5">
          <figure className="bg-[#FFFFFF] border border-[#D7B875]/50 rounded-lg overflow-hidden">
            <div className="bg-[#F5EBD6]/50 p-2 flex items-center justify-center">
              <img
                src={AUTHENTIC_TEMPLE_IMAGES.mainHall}
                alt="Không gian Chánh điện Đình Thần Mỹ Thọ"
                className="w-full h-auto max-h-[380px] object-contain rounded"
              />
            </div>
            <figcaption className="p-3.5 text-xs text-[#493326] italic">
              Chánh điện Đình Thần Mỹ Thọ – Ảnh tư liệu gốc do Ban Quản lý cung cấp.
            </figcaption>
          </figure>
          <figure className="bg-[#FFFFFF] border border-[#D7B875]/50 rounded-lg overflow-hidden">
            <img
              src={AUTHENTIC_TEMPLE_IMAGES.emblem}
              alt="Biểu trưng Đình Thần Mỹ Thọ"
              className="w-full h-56 object-contain bg-[#FBF8F0] p-4"
            />
            <figcaption className="p-3.5 text-xs text-[#493326] italic border-t border-[#D7B875]/30">
              Biểu trưng nhận diện chính thức của Đình Thần Mỹ Thọ.
            </figcaption>
          </figure>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="bg-[#FFFFFF] border border-[#D7B875]/45 rounded-lg p-5 space-y-2.5">
          <Compass className="w-6 h-6 text-[#7D1F25]" />
          <h3 className="font-serif-heritage text-lg font-semibold text-[#332A23]">Vị trí địa lý</h3>
          <p className="text-sm text-[#493326]/90 leading-relaxed">
            Nằm ngay mặt tiền Quốc lộ 30, thuộc Ấp Mỹ Thuận, xã Mỹ Thọ, tỉnh Đồng Tháp, thuận tiện cho bà con và khách thập phương về chiêm bái.
          </p>
        </div>

        <div className="bg-[#FFFFFF] border border-[#D7B875]/45 rounded-lg p-5 space-y-2.5">
          <HeartHandshake className="w-6 h-6 text-[#7D1F25]" />
          <h3 className="font-serif-heritage text-lg font-semibold text-[#332A23]">Vai trò cộng đồng</h3>
          <p className="text-sm text-[#493326]/90 leading-relaxed">
            Là mái nhà chung trong sinh hoạt văn hóa, tương thân tương ái và giáo dục đạo lý “Uống nước nhớ nguồn” cho thế hệ trẻ.
          </p>
        </div>

        <div className="bg-[#FFFFFF] border border-[#D7B875]/45 rounded-lg p-5 space-y-2.5">
          <Landmark className="w-6 h-6 text-[#7D1F25]" />
          <h3 className="font-serif-heritage text-lg font-semibold text-[#332A23]">Giá trị văn hóa</h3>
          <p className="text-sm text-[#493326]/90 leading-relaxed">
            Lưu giữ kiến trúc đình làng Nam Bộ cùng các nghi thức tế lễ cổ truyền, hoành phi, câu đối và ký ức lịch sử địa phương.
          </p>
        </div>

        <div className="bg-[#FFFFFF] border border-[#D7B875]/45 rounded-lg p-5 space-y-2.5">
          <ShieldCheck className="w-6 h-6 text-[#7D1F25]" />
          <h3 className="font-serif-heritage text-lg font-semibold text-[#332A23]">Bảo tồn &amp; Số hóa</h3>
          <p className="text-sm text-[#493326]/90 leading-relaxed">
            Ban Quản lý đang triển khai công tác số hóa tư liệu cổ, ảnh kiến trúc và tiếp nhận đóng góp tư liệu từ người dân.
          </p>
        </div>
      </div>

      <div className="heritage-divider" />

      {/* Section 1: Ban Tế tự qua các nhiệm kỳ */}
      <section id="ban-te-tu" className="space-y-8">
        <SectionHeader
          kicker="Tổ chức & Nhân sự"
          title="Ban Tế tự Đình Thần Mỹ Thọ qua các nhiệm kỳ"
          subtitle="Tri ân và giới thiệu các vị trong Ban Tế tự đã và đang trực tiếp phụng sự hương khói, tế lễ và điều hành các hoạt động truyền thống của đình."
        />

        {terms.length > 0 && (
          <div className="flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => setSelectedTerm('all')}
              className={`px-4 py-2 rounded-md text-xs font-medium border transition-colors ${
                selectedTerm === 'all'
                  ? 'bg-[#7D1F25] text-[#FBF8F0] border-[#7D1F25]'
                  : 'bg-[#FFFFFF] text-[#493326] border-[#D7B875]/70 hover:border-[#7D1F25]'
              }`}
            >
              Tất cả nhiệm kỳ ({committeeMembers.length})
            </button>
            {terms.map((term) => (
              <button
                key={term.termLabel}
                type="button"
                onClick={() => setSelectedTerm(term.termLabel)}
                className={`px-4 py-2 rounded-md text-xs font-medium border transition-colors ${
                  selectedTerm === term.termLabel
                    ? 'bg-[#7D1F25] text-[#FBF8F0] border-[#7D1F25]'
                    : 'bg-[#FFFFFF] text-[#493326] border-[#D7B875]/70 hover:border-[#7D1F25]'
                }`}
              >
                {term.termLabel}
                {term.isCurrentTerm ? ' · Đương nhiệm' : ''} ({term.count})
              </button>
            ))}
          </div>
        )}

        {loading ? (
          <div className="py-8 text-center text-sm text-[#493326]">
            Đang tải danh sách Ban Tế tự qua các nhiệm kỳ...
          </div>
        ) : groupedCommittee.length === 0 ? (
          <div className="bg-[#F5EBD6]/55 border border-[#D7B875]/60 rounded-lg p-8 text-center max-w-2xl mx-auto space-y-2">
            <Users className="w-8 h-8 text-[#7D1F25]/70 mx-auto" />
            <p className="text-sm text-[#493326] leading-relaxed">
              Danh sách Ban Tế tự Đình Thần Mỹ Thọ qua các nhiệm kỳ đang được Ban Quản lý rà soát, đối chiếu hồ sơ và cập nhật chính thức tại mục này.
            </p>
          </div>
        ) : (
          <div className="space-y-8">
            {groupedCommittee.map((group) => (
              <div key={group.termLabel} className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#D7B875]/50">
                  <div className="flex items-center gap-2.5">
                    <Calendar className="w-4 h-4 text-[#7D1F25]" />
                    <h3 className="font-serif-heritage text-xl font-bold text-[#332A23]">
                      {group.termLabel}
                    </h3>
                    {group.isCurrentTerm && (
                      <span className="px-2.5 py-0.5 rounded bg-[#7D1F25] text-[#FBF8F0] text-[11px] font-semibold">
                        Đương nhiệm
                      </span>
                    )}
                  </div>
                  <span className="text-xs text-[#493326]/75">
                    {group.members.length} thành viên
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                  {group.members.map((member) => (
                    <article
                      key={member.id}
                      className="bg-[#FFFFFF] border border-[#D7B875]/55 rounded-lg p-4 flex items-start gap-4"
                    >
                      <PortraitImage
                        src={member.avatarUrl}
                        alt={`Ảnh đại diện ${member.fullName}`}
                        variant="person"
                        className="w-20 h-24"
                      />
                      <div className="min-w-0 flex-1 space-y-1.5">
                        <div>
                          <p className="text-xs font-semibold text-[#7D1F25]">{member.position}</p>
                          <h4 className="font-serif-heritage text-lg font-bold text-[#332A23] leading-snug">
                            {member.fullName}
                          </h4>
                        </div>

                        <div className="text-xs text-[#493326]/85 flex flex-wrap items-center gap-1.5">
                          <span className="px-2 py-0.5 rounded bg-[#F5EBD6] border border-[#D7B875]/50 text-[#493326]">
                            {member.termLabel}
                          </span>
                          {member.isCurrentTerm && (
                            <span className="px-2 py-0.5 rounded bg-[#7D1F25]/10 text-[#7D1F25] font-medium">
                              Đương nhiệm
                            </span>
                          )}
                        </div>

                        {member.contactInfo && (
                          <p className="text-xs text-[#332A23] flex items-center gap-1.5 pt-0.5 break-all">
                            <Phone className="w-3.5 h-3.5 text-[#A77B38] shrink-0" />
                            <span>{maskPersonalContact(member.contactInfo)}</span>
                          </p>
                        )}

                        {member.bioNote && (
                          <p className="text-xs text-[#493326]/85 leading-relaxed pt-0.5">
                            {member.bioNote}
                          </p>
                        )}
                      </div>
                    </article>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <div className="heritage-divider" />

      {/* Section 2: Mạnh thường quân, Cơ quan / Cá nhân có liên quan */}
      <section id="manh-thuong-quan" className="space-y-8">
        <SectionHeader
          kicker="Tri ân & Đồng hành"
          title="Mạnh thường quân, Cơ quan & Cá nhân có liên quan"
          subtitle="Ghi nhận trang trọng sự đóng góp công đức, hỗ trợ trùng tu và phối hợp tổ chức các hoạt động văn hóa, lễ hội tại Đình Thần Mỹ Thọ."
        />

        {benefactors.length > 0 && (
          <div className="flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => setSelectedBenefactorType('all')}
              className={`px-4 py-2 rounded-md text-xs font-medium border transition-colors ${
                selectedBenefactorType === 'all'
                  ? 'bg-[#7D1F25] text-[#FBF8F0] border-[#7D1F25]'
                  : 'bg-[#FFFFFF] text-[#493326] border-[#D7B875]/70 hover:border-[#7D1F25]'
              }`}
            >
              Tất cả ({benefactorCounts.all})
            </button>
            {(Object.keys(BENEFACTOR_TYPE_LABELS) as BenefactorType[]).map((typeKey) => (
              <button
                key={typeKey}
                type="button"
                onClick={() => setSelectedBenefactorType(typeKey)}
                className={`px-4 py-2 rounded-md text-xs font-medium border transition-colors ${
                  selectedBenefactorType === typeKey
                    ? 'bg-[#7D1F25] text-[#FBF8F0] border-[#7D1F25]'
                    : 'bg-[#FFFFFF] text-[#493326] border-[#D7B875]/70 hover:border-[#7D1F25]'
                }`}
              >
                {BENEFACTOR_TYPE_LABELS[typeKey]} ({benefactorCounts[typeKey]})
              </button>
            ))}
          </div>
        )}

        {loading ? (
          <div className="py-8 text-center text-sm text-[#493326]">
            Đang tải danh sách mạnh thường quân, cơ quan và cá nhân đồng hành...
          </div>
        ) : filteredBenefactors.length === 0 ? (
          <div className="bg-[#F5EBD6]/55 border border-[#D7B875]/60 rounded-lg p-8 text-center max-w-2xl mx-auto space-y-2">
            <HeartHandshake className="w-8 h-8 text-[#7D1F25]/70 mx-auto" />
            <p className="text-sm text-[#493326] leading-relaxed">
              Danh sách mạnh thường quân, cơ quan đơn vị và cá nhân có liên quan đang được Ban Tế tự tổng hợp và cập nhật công khai trên cổng thông tin.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredBenefactors.map((partner) => {
              const TypeIcon =
                partner.entityType === 'co_quan'
                  ? Building2
                  : partner.entityType === 'ca_nhan_lien_quan'
                    ? UserCheck
                    : HeartHandshake;
              return (
                <article
                  key={partner.id}
                  className="bg-[#FFFFFF] border border-[#D7B875]/55 rounded-lg p-5 flex flex-col gap-3"
                >
                  <div className="flex items-start gap-3.5">
                    <PortraitImage
                      src={partner.avatarOrLogoUrl}
                      alt={partner.name}
                      variant={partner.entityType === 'co_quan' ? 'org' : 'person'}
                      className="w-16 h-16"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold text-[#7D1F25]">
                        <TypeIcon className="w-3.5 h-3.5 shrink-0" />
                        <span>{BENEFACTOR_TYPE_LABELS[partner.entityType]}</span>
                        {partner.periodOrYear && (
                          <span className="text-[#493326]/70 font-normal">· {partner.periodOrYear}</span>
                        )}
                      </div>
                      <h3 className="font-serif-heritage text-lg font-bold text-[#332A23] mt-1 leading-snug">
                        {partner.name}
                      </h3>
                    </div>
                  </div>

                  <p className="text-sm text-[#332A23] leading-relaxed flex-1">
                    {partner.roleOrContribution}
                  </p>

                  {(partner.contactOrAddress || partner.notes) && (
                    <div className="pt-2.5 border-t border-[#D7B875]/35 space-y-1 text-xs text-[#493326]/85">
                      {partner.contactOrAddress && (
                        <p className="flex items-start gap-1.5">
                          <MapPin className="w-3.5 h-3.5 text-[#A77B38] shrink-0 mt-0.5" />
                          <span>
                            {maskPersonalContact(partner.contactOrAddress, {
                              isOrganization: partner.entityType === 'co_quan',
                            })}
                          </span>
                        </p>
                      )}
                      {partner.notes && <p className="italic text-[#493326]/80">{partner.notes}</p>}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>

      <div className="bg-[#493326] text-[#FBF8F0] rounded-lg p-6 sm:p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div>
          <h3 className="font-serif-heritage text-2xl font-semibold">
            Đóng góp tư liệu cho kho lưu trữ Đình Thần Mỹ Thọ
          </h3>
          <p className="text-sm text-[#F5EBD6]/85 mt-1.5 max-w-2xl">
            Nếu gia đình hoặc quý vị lưu giữ hình ảnh cũ, bài viết báo chí, sắc phong hay ghi chép liên quan đến ngôi đình, xin chia sẻ để Ban Quản lý thẩm định và bảo tồn.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('/lien-he')}
          className="px-5 py-3 rounded-md bg-[#7D1F25] hover:bg-[#632027] text-[#FBF8F0] text-sm font-medium shrink-0 border border-[#D7B875]/50"
        >
          Gửi tư liệu đóng góp
        </button>
      </div>
    </div>
  );
}
