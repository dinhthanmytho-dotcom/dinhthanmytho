import React, { useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  Mail,
  MapPin,
  Phone,
  Send,
  Upload,
  User,
  Users,
} from 'lucide-react';
import type { CommitteeMember, SiteSettings } from '../../types.ts';
import { AUTHENTIC_TEMPLE_IMAGES, submitCommunityContribution } from '../../lib/db.ts';
import { toVietnameseError } from '../../lib/errorMessages.ts';
import { uploadCommunityFile } from '../../lib/uploadClient.ts';
import { auth } from '../../lib/firebase.ts';
import { PageBanner } from '../../components/PageBanner.tsx';

export function ContactPage({
  settings,
  committeeMembers = [],
  onNavigate,
}: {
  settings: SiteSettings;
  committeeMembers?: CommitteeMember[];
  onNavigate: (path: string) => void;
}) {
  const currentCommittee = committeeMembers
    .filter((m) => m.isCurrentTerm && m.isPublished)
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .slice(0, 4);

  const [submitterName, setSubmitterName] = useState('');
  const [submitterContact, setSubmitterContact] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [origin, setOrigin] = useState('');
  const [periodInfo, setPeriodInfo] = useState('');
  const [notes, setNotes] = useState('');
  const [honeypot, setHoneypot] = useState('');

  const [mediaFile, setMediaFile] = useState<File | null>(null);
  const [docFile, setDocFile] = useState<File | null>(null);
  const [uploadProgress, setUploadProgress] = useState<number>(0);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successId, setSuccessId] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessId('');

    if (honeypot.trim() !== '') {
      setErrorMsg('Yêu cầu không hợp lệ.');
      return;
    }

    if (
      submitterName.trim().length < 2 ||
      submitterContact.trim().length < 3 ||
      title.trim().length < 2 ||
      description.trim().length < 5
    ) {
      setErrorMsg('Vui lòng điền đầy đủ họ tên, thông tin liên hệ, tên tư liệu và nội dung giới thiệu.');
      return;
    }

    setSubmitting(true);
    setUploadProgress(0);
    try {
      let mediaUrl = '';
      let mediaName = '';
      let mediaMime = '';
      let docUrl = '';
      let docName = '';

      if (mediaFile) {
        const uploadedMedia = await uploadCommunityFile(mediaFile, (pct) => setUploadProgress(pct));
        mediaUrl = uploadedMedia.fileUrl;
        mediaName = uploadedMedia.originalName;
        mediaMime = uploadedMedia.mimeType;
      }

      if (docFile) {
        const uploadedDoc = await uploadCommunityFile(docFile, (pct) => setUploadProgress(pct));
        docUrl = uploadedDoc.fileUrl;
        docName = uploadedDoc.originalName;
      }

      const submissionId = await submitCommunityContribution({
        submitterName: submitterName.trim(),
        submitterContact: submitterContact.trim(),
        submitterUid: auth.currentUser?.emailVerified ? auth.currentUser.uid : undefined,
        title: title.trim(),
        description: description.trim(),
        origin: origin.trim() || undefined,
        periodInfo: periodInfo.trim() || undefined,
        mediaFileUrl: mediaUrl || undefined,
        mediaFileName: mediaName || undefined,
        mediaMimeType: mediaMime || undefined,
        docFileUrl: docUrl || undefined,
        docFileName: docName || undefined,
        notes: notes.trim() || undefined,
      });

      setSuccessId(submissionId);
      setSubmitterName('');
      setSubmitterContact('');
      setTitle('');
      setDescription('');
      setOrigin('');
      setPeriodInfo('');
      setNotes('');
      setMediaFile(null);
      setDocFile(null);
      setUploadProgress(0);
    } catch (err) {
      setErrorMsg(toVietnameseError(err, 'Chưa thể gửi tư liệu. Vui lòng thử lại sau.'));
    } finally {
      setSubmitting(false);
    }
  };

  const mapsQuery = encodeURIComponent(
    `Đình Thần Mỹ Thọ, ${settings.address || 'Ấp Mỹ Thuận, xã Mỹ Thọ, tỉnh Đồng Tháp'}`
  );

  return (
    <div className="bg-[#F8F3EA]">
      <PageBanner
        kicker="Kết nối & Bảo tồn cộng đồng"
        title="Liên hệ & Đóng góp tư liệu"
        subtitle="Thông tin liên hệ chính thức, bản đồ chỉ đường và cổng tiếp nhận tư liệu cộng đồng gửi về Ban Tế Tự."
        breadcrumbs={[{ label: 'Liên hệ' }]}
        onNavigate={onNavigate}
        backdropUrl={AUTHENTIC_TEMPLE_IMAGES.gate}
      />

      <section className="py-14 sm:py-20">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-8 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
          {/* Official Contact & Map */}
          <div className="lg:col-span-5 space-y-6">
            <div className="bg-[#FFFFFF] border border-[#DFD3BF] rounded-sm p-6 sm:p-7 space-y-5">
              <h2 className="font-serif-heritage text-2xl font-semibold text-[#5E1B16]">
                {settings.siteName}
              </h2>

              <div className="space-y-3.5 text-sm text-[#624E42]">
                <div className="flex items-start gap-3">
                  <MapPin className="w-4 h-4 text-[#B88A3B] shrink-0 mt-1" strokeWidth={1.7} />
                  <div>
                    <span className="block font-semibold text-[#5E1B16]">Địa chỉ chính thức</span>
                    <span>{settings.address}</span>
                  </div>
                </div>

                {settings.contactPhone && settings.contactPhone.trim() !== '' ? (
                  <div className="flex items-start gap-3">
                    <Phone className="w-4 h-4 text-[#B88A3B] shrink-0 mt-1" strokeWidth={1.7} />
                    <div>
                      <span className="block font-semibold text-[#5E1B16]">Điện thoại Ban Quản lý</span>
                      <a
                        href={`tel:${settings.contactPhone.replace(/\s+/g, '')}`}
                        className="hover:text-[#5E1B16] transition-colors"
                      >
                        {settings.contactPhone}
                      </a>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-start gap-3 text-xs text-[#624E42]">
                    <Phone className="w-4 h-4 text-[#B88A3B] shrink-0 mt-0.5" strokeWidth={1.7} />
                    <span>Số điện thoại Ban Quản lý đang được cập nhật trên hệ thống.</span>
                  </div>
                )}

                {settings.contactEmail && settings.contactEmail.trim() !== '' && (
                  <div className="flex items-start gap-3">
                    <Mail className="w-4 h-4 text-[#B88A3B] shrink-0 mt-1" strokeWidth={1.7} />
                    <div>
                      <span className="block font-semibold text-[#5E1B16]">Thư điện tử chính thức</span>
                      <a
                        href={`mailto:${settings.contactEmail}`}
                        className="hover:text-[#5E1B16] transition-colors break-all"
                      >
                        {settings.contactEmail}
                      </a>
                    </div>
                  </div>
                )}
              </div>

              <div className="pt-4 border-t border-[#DFD3BF] space-y-3">
                <h3 className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#B88A3B]">
                  Hướng dẫn đường đi
                </h3>
                <p className="text-xs text-[#624E42] leading-relaxed">
                  Đình tọa lạc trên tuyến Quốc lộ 30, thuộc Ấp Mỹ Thuận, xã Mỹ Thọ, tỉnh Đồng Tháp. Quý khách có thể xem bản đồ và mở chỉ đường trực tiếp.
                </p>
                <div className="rounded-sm overflow-hidden border border-[#DFD3BF] bg-[#F8F3EA]">
                  <iframe
                    title={`Bản đồ vị trí ${settings.siteName}`}
                    src={`https://maps.google.com/maps?q=${mapsQuery}&t=&z=16&ie=UTF8&iwloc=&output=embed`}
                    className="w-full h-[260px] sm:h-[290px] border-0"
                    loading="lazy"
                    referrerPolicy="no-referrer-when-downgrade"
                    allowFullScreen
                  />
                </div>
                <a
                  href={`https://www.google.com/maps/search/?api=1&query=${mapsQuery}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-sm border border-[#DFD3BF] bg-[#F8F3EA] text-[#5E1B16] hover:border-[#B88A3B] text-xs font-medium transition-colors"
                >
                  <MapPin className="w-4 h-4 text-[#B88A3B]" />
                  <span>Mở chỉ đường trên Google Maps</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>

            <div className="bg-[#FFFFFF] border border-[#DFD3BF] rounded-sm p-6 space-y-3">
              <div className="flex items-center gap-2 text-[#B88A3B]">
                <Users className="w-4 h-4 shrink-0" strokeWidth={1.7} />
                <h3 className="font-serif-heritage text-lg font-semibold text-[#5E1B16]">
                  Đại diện Ban Tế Tự đương nhiệm
                </h3>
              </div>

              {currentCommittee.length === 0 ? (
                <p className="text-xs text-[#624E42] leading-relaxed">
                  Danh sách thành viên Ban Tế Tự đang được cập nhật tại trang Giới thiệu.
                </p>
              ) : (
                <div className="divide-y divide-[#DFD3BF]">
                  {currentCommittee.map((m) => (
                    <div key={m.id || m.fullName} className="py-3 flex items-center gap-3">
                      {m.avatarUrl ? (
                        <img
                          src={m.avatarUrl}
                          alt={m.fullName}
                          referrerPolicy="no-referrer"
                          className="w-11 h-12 rounded-sm object-contain bg-[#F8F3EA] border border-[#DFD3BF] shrink-0"
                        />
                      ) : (
                        <div className="w-11 h-12 rounded-sm bg-[#F8F3EA] border border-[#DFD3BF] flex items-center justify-center text-[#B88A3B] shrink-0">
                          <User className="w-5 h-5" strokeWidth={1.5} />
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-[#5E1B16] truncate">{m.fullName}</p>
                        <p className="text-xs text-[#7A281E] truncate">
                          {m.position} · {m.termLabel}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <button
                type="button"
                onClick={() => onNavigate('/gioi-thieu')}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5E1B16] hover:text-[#7A281E]"
              >
                <span>Xem toàn bộ Ban Tế Tự &amp; Mạnh thường quân</span>
                <ArrowRight className="w-3.5 h-3.5 text-[#B88A3B]" />
              </button>
            </div>

            <div className="bg-[#5E1B16] text-[#F8F3EA] border border-[#B88A3B]/40 rounded-sm p-6 space-y-2 text-xs leading-relaxed">
              <h3 className="text-[11px] font-semibold text-[#B88A3B] uppercase tracking-[0.18em]">
                Quy trình tiếp nhận &amp; kiểm duyệt tư liệu
              </h3>
              <p>1. Người dân gửi thông tin và tệp đính kèm không cần đăng nhập tài khoản.</p>
              <p>2. Tư liệu được lưu bảo mật ở trạng thái chờ duyệt nội bộ, chưa hiển thị công khai ngay.</p>
              <p>3. Ban Quản lý kiểm tra, xác minh nguồn gốc trước khi công bố vào thư viện chính thức.</p>
            </div>
          </div>

          {/* Community Heritage Contribution Form */}
          <div className="lg:col-span-7 bg-[#FFFFFF] border border-[#DFD3BF] border-t-4 border-t-[#B88A3B] rounded-sm p-6 sm:p-10">
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#B88A3B] mb-2">
              Cổng đóng góp tư liệu cộng đồng
            </p>
            <h2 className="font-serif-heritage text-2xl sm:text-3xl font-semibold text-[#5E1B16]">
              Chung tay lưu giữ di sản Đình Thần Mỹ Thọ
            </h2>
            <p className="text-sm text-[#624E42] mt-2 mb-4 leading-relaxed">
              Kính mời quý vị gửi hình ảnh, video lễ hội, tư liệu gia phả, sắc phong hoặc ký ức lịch sử liên quan đến Đình Thần Mỹ Thọ. Hệ thống hiện hỗ trợ biểu mẫu tiếp nhận tư liệu cộng đồng để Ban Tế Tự thẩm định và lưu trữ lâu dài.
            </p>
            <p className="text-xs text-[#7A281E] bg-[#F8F3EA] border border-[#DFD3BF] rounded-sm px-3.5 py-2.5 mb-7 leading-relaxed">
              Lưu ý: Với các liên hệ hành chính chung ngoài việc đóng góp tư liệu, quý vị vui lòng trao đổi trực tiếp qua số điện thoại, thư điện tử hoặc địa chỉ chính thức của Đình ở cột bên cạnh.
            </p>

            {successId && (
              <div className="mb-6 p-4 rounded-sm bg-[#F8F3EA] border border-[#B88A3B] text-[#5E1B16] flex items-start gap-3">
                <CheckCircle2 className="w-5 h-5 text-[#5E1B16] shrink-0 mt-0.5" />
                <div className="text-sm space-y-1">
                  <p className="font-semibold">Đã tiếp nhận tư liệu thành công!</p>
                  <p className="text-xs text-[#624E42]">
                    Tư liệu của quý vị đã được lưu vào hàng đợi chờ Ban Quản lý kiểm tra và xác minh trước khi công bố.
                  </p>
                </div>
              </div>
            )}

            {errorMsg && (
              <div className="mb-6 p-3.5 rounded-sm bg-[#fdf3f2] border border-[#b45348]/40 text-sm text-[#8a2e24]">
                {errorMsg}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-5">
              {/* Honeypot anti-spam */}
              <div className="hidden" aria-hidden="true">
                <label htmlFor="website_hp">Website</label>
                <input
                  id="website_hp"
                  type="text"
                  tabIndex={-1}
                  autoComplete="off"
                  value={honeypot}
                  onChange={(e) => setHoneypot(e.target.value)}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#5E1B16] mb-1.5">
                    Họ và tên người gửi <span className="text-[#8a2e24]">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={120}
                    value={submitterName}
                    onChange={(e) => setSubmitterName(e.target.value)}
                    placeholder="Ví dụ: Nguyễn Văn A"
                    className="w-full px-3.5 py-2.5 rounded-sm bg-[#F8F3EA]/60 border border-[#DFD3BF] text-sm text-[#2B1F19] focus:outline-none focus:border-[#B88A3B]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#5E1B16] mb-1.5">
                    Số điện thoại hoặc Email <span className="text-[#8a2e24]">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={160}
                    value={submitterContact}
                    onChange={(e) => setSubmitterContact(e.target.value)}
                    placeholder="Số điện thoại hoặc địa chỉ email"
                    className="w-full px-3.5 py-2.5 rounded-sm bg-[#F8F3EA]/60 border border-[#DFD3BF] text-sm text-[#2B1F19] focus:outline-none focus:border-[#B88A3B]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#5E1B16] mb-1.5">
                  Tên tư liệu / Tiêu đề đóng góp <span className="text-[#8a2e24]">*</span>
                </label>
                <input
                  type="text"
                  required
                  maxLength={220}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Ví dụ: Ảnh Lễ hội Kỳ yên năm 2005"
                  className="w-full px-3.5 py-2.5 rounded-sm bg-[#F8F3EA]/60 border border-[#DFD3BF] text-sm text-[#2B1F19] focus:outline-none focus:border-[#B88A3B]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#5E1B16] mb-1.5">
                  Nội dung giới thiệu <span className="text-[#8a2e24]">*</span>
                </label>
                <textarea
                  required
                  rows={4}
                  maxLength={5000}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Mô tả chi tiết nội dung, bối cảnh, nhân vật hoặc sự kiện liên quan đến tư liệu..."
                  className="w-full px-3.5 py-2.5 rounded-sm bg-[#F8F3EA]/60 border border-[#DFD3BF] text-sm text-[#2B1F19] focus:outline-none focus:border-[#B88A3B]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#5E1B16] mb-1.5">
                    Nguồn gốc tư liệu
                  </label>
                  <input
                    type="text"
                    maxLength={300}
                    value={origin}
                    onChange={(e) => setOrigin(e.target.value)}
                    placeholder="Gia đình lưu giữ, sưu tầm tại..."
                    className="w-full px-3.5 py-2.5 rounded-sm bg-[#F8F3EA]/60 border border-[#DFD3BF] text-sm text-[#2B1F19] focus:outline-none focus:border-[#B88A3B]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#5E1B16] mb-1.5">
                    Thời gian / Niên đại (nếu biết)
                  </label>
                  <input
                    type="text"
                    maxLength={120}
                    value={periodInfo}
                    onChange={(e) => setPeriodInfo(e.target.value)}
                    placeholder="Ví dụ: Khoảng năm 1998"
                    className="w-full px-3.5 py-2.5 rounded-sm bg-[#F8F3EA]/60 border border-[#DFD3BF] text-sm text-[#2B1F19] focus:outline-none focus:border-[#B88A3B]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#5E1B16] mb-1.5">
                    Hình ảnh hoặc Video đính kèm (tối đa 25 MB)
                  </label>
                  <label className="flex items-center gap-2 px-3.5 py-2.5 rounded-sm bg-[#F8F3EA] border border-dashed border-[#B88A3B] text-xs text-[#624E42] cursor-pointer hover:bg-[#efe8d8] transition-colors">
                    <Upload className="w-4 h-4 text-[#5E1B16] shrink-0" />
                    <span className="truncate">
                      {mediaFile ? mediaFile.name : 'Chọn ảnh (JPG/PNG/WEBP) hoặc video (MP4/MOV)'}
                    </span>
                    <input
                      type="file"
                      accept="image/*,video/mp4,video/quicktime,video/webm"
                      className="hidden"
                      onChange={(e) => setMediaFile(e.target.files?.[0] || null)}
                    />
                  </label>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#5E1B16] mb-1.5">
                    Tệp tài liệu đính kèm (PDF, Word)
                  </label>
                  <label className="flex items-center gap-2 px-3.5 py-2.5 rounded-sm bg-[#F8F3EA] border border-dashed border-[#B88A3B] text-xs text-[#624E42] cursor-pointer hover:bg-[#efe8d8] transition-colors">
                    <Upload className="w-4 h-4 text-[#5E1B16] shrink-0" />
                    <span className="truncate">
                      {docFile ? docFile.name : 'Chọn tệp PDF, DOC hoặc DOCX'}
                    </span>
                    <input
                      type="file"
                      accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                      className="hidden"
                      onChange={(e) => setDocFile(e.target.files?.[0] || null)}
                    />
                  </label>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#5E1B16] mb-1.5">
                  Ghi chú bổ sung
                </label>
                <textarea
                  rows={2}
                  maxLength={2000}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Thông tin thêm hoặc lời nhắn gửi Ban Quản lý..."
                  className="w-full px-3.5 py-2.5 rounded-sm bg-[#F8F3EA]/60 border border-[#DFD3BF] text-sm text-[#2B1F19] focus:outline-none focus:border-[#B88A3B]"
                />
              </div>

              {submitting && uploadProgress > 0 && (
                <div className="space-y-1">
                  <div className="flex justify-between text-xs text-[#624E42]">
                    <span>Đang tải tệp lên khu vực chờ duyệt...</span>
                    <span className="tabular-nums font-medium">{uploadProgress}%</span>
                  </div>
                  <div className="w-full h-1.5 bg-[#DFD3BF] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#5E1B16] transition-all"
                      style={{ width: `${uploadProgress}%` }}
                    />
                  </div>
                </div>
              )}

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center justify-center gap-2 px-7 py-3 rounded-sm bg-[#5E1B16] hover:bg-[#7A281E] disabled:opacity-60 text-[#FFFFFF] text-sm font-semibold transition-colors"
                >
                  <Send className="w-4 h-4 text-[#B88A3B]" />
                  <span>{submitting ? 'Đang gửi tư liệu...' : 'Gửi tư liệu đến Ban Quản lý'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      </section>
    </div>
  );
}
