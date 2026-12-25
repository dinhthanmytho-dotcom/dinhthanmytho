import React, { useState } from 'react';
import { ArrowRight, CheckCircle2, ExternalLink, Mail, MapPin, Phone, Send, Upload, User, Users } from 'lucide-react';
import type { CommitteeMember, SiteSettings } from '../../types.ts';
import { submitCommunityContribution } from '../../lib/db.ts';
import { toVietnameseError } from '../../lib/errorMessages.ts';
import { uploadCommunityFile } from '../../lib/uploadClient.ts';
import { auth } from '../../lib/firebase.ts';
import { maskPersonalContact } from '../../lib/privacyMask.ts';
import { SectionHeader } from '../../components/HeritageMotifs.tsx';

export function ContactPage({
  settings,
  committeeMembers = [],
  onNavigate,
}: {
  settings: SiteSettings;
  committeeMembers?: CommitteeMember[];
  onNavigate?: (path: string) => void;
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
  const [honeypot, setHoneypot] = useState(''); // Anti-spam hidden field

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

    if (submitterName.trim().length < 2 || submitterContact.trim().length < 3 || title.trim().length < 2 || description.trim().length < 5) {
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
    `Đình Thần Mỹ Thọ, ${settings.address || 'Ấp Mỹ Thuận, xã Mỹ Thọ, tỉnh Đồng Tháp'}`,
  );

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-12 sm:py-16 space-y-12">
      <SectionHeader
        kicker="Kết nối & Đóng góp"
        title="Liên hệ & Tiếp nhận tư liệu cộng đồng"
        subtitle="Thông tin địa chỉ Đình Thần Mỹ Thọ và cổng tiếp nhận hình ảnh, video, tài liệu lịch sử từ người dân đóng góp."
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Official Location Info */}
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-[#FFFFFF] border border-[#D7B875]/55 rounded-lg p-6 space-y-4">
            <h3 className="font-serif-heritage text-2xl font-semibold text-[#332A23]">
              {settings.siteName}
            </h3>

            <div className="space-y-3 text-sm text-[#493326]">
              <div className="flex items-start gap-3">
                <MapPin className="w-5 h-5 text-[#7D1F25] shrink-0 mt-0.5" />
                <div>
                  <span className="block font-semibold text-[#332A23]">Địa chỉ chính thức</span>
                  <span>{settings.address}</span>
                </div>
              </div>

              {settings.contactPhone && settings.contactPhone.trim() !== '' ? (
                <div className="flex items-start gap-3">
                  <Phone className="w-5 h-5 text-[#7D1F25] shrink-0 mt-0.5" />
                  <div>
                    <span className="block font-semibold text-[#332A23]">Điện thoại Ban Quản lý</span>
                    <span>{settings.contactPhone}</span>
                  </div>
                </div>
              ) : (
                <div className="flex items-start gap-3 text-xs text-[#493326]/75">
                  <Phone className="w-4 h-4 text-[#A77B38] shrink-0 mt-0.5" />
                  <span>Số điện thoại Ban Quản lý đang được cập nhật trên hệ thống.</span>
                </div>
              )}

              {settings.contactEmail && settings.contactEmail.trim() !== '' && (
                <div className="flex items-start gap-3">
                  <Mail className="w-5 h-5 text-[#7D1F25] shrink-0 mt-0.5" />
                  <div>
                    <span className="block font-semibold text-[#332A23]">Thư điện tử</span>
                    <span>{settings.contactEmail}</span>
                  </div>
                </div>
              )}
            </div>

            <div className="pt-3 border-t border-[#D7B875]/35 space-y-2.5">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-[#7D1F25]">
                Hướng dẫn đường đi
              </h4>
              <p className="text-xs text-[#493326]/90 leading-relaxed">
                Đình tọa lạc ngay tuyến Quốc lộ 30, thuộc địa bàn Ấp Mỹ Thuận, xã Mỹ Thọ, tỉnh Đồng Tháp. Quý khách đi theo Quốc lộ 30 hướng về trung tâm xã Mỹ Thọ sẽ thấy Cổng Tam Quan Đình Thần Mỹ Thọ.
              </p>
              <div className="rounded-md overflow-hidden border border-[#D7B875]/70 bg-[#F5EBD6]/40">
                <iframe
                  title={`Bản đồ vị trí ${settings.siteName}`}
                  src={`https://maps.google.com/maps?q=${mapsQuery}&t=&z=16&ie=UTF8&iwloc=&output=embed`}
                  className="w-full h-[280px] sm:h-[320px] border-0"
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                  allowFullScreen
                />
              </div>
              <a
                href={`https://www.google.com/maps/search/?api=1&query=${mapsQuery}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-md border border-[#7D1F25] text-[#7D1F25] hover:bg-[#7D1F25] hover:text-[#FBF8F0] text-xs font-medium transition-colors"
              >
                <MapPin className="w-4 h-4" />
                <span>Mở chỉ đường trên Google Maps</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>

          <div className="bg-[#FFFFFF] border border-[#D7B875]/55 rounded-lg p-5 space-y-3">
            <div className="flex items-center gap-2 text-[#7D1F25]">
              <Users className="w-4 h-4 shrink-0" />
              <h4 className="font-serif-heritage text-lg font-semibold text-[#332A23]">
                Đại diện Ban Tế tự đương nhiệm
              </h4>
            </div>

            {currentCommittee.length === 0 ? (
              <p className="text-xs text-[#493326]/85 leading-relaxed">
                Thông tin liên hệ các thành viên Ban Tế tự đương nhiệm và danh sách qua các nhiệm kỳ đang được cập nhật tại trang Giới thiệu.
              </p>
            ) : (
              <div className="divide-y divide-[#D7B875]/30">
                {currentCommittee.map((m) => (
                  <div key={m.id} className="py-2.5 flex items-center gap-3">
                    {m.avatarUrl ? (
                      <img
                        src={m.avatarUrl}
                        alt={m.fullName}
                        referrerPolicy="no-referrer"
                        className="w-11 h-12 rounded-md object-contain bg-[#FBF8F0] border border-[#D7B875]/70 shrink-0"
                      />
                    ) : (
                      <div className="w-11 h-12 rounded-md bg-[#F5EBD6] border border-[#D7B875]/70 flex items-center justify-center text-[#7D1F25]/70 shrink-0">
                        <User className="w-5 h-5" />
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-[#332A23] truncate">{m.fullName}</p>
                      <p className="text-xs text-[#7D1F25] truncate">
                        {m.position} · {m.termLabel}
                      </p>
                      {m.contactInfo && (
                        <p className="text-xs text-[#493326]/85 truncate">
                          {maskPersonalContact(m.contactInfo)}
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {onNavigate && (
              <button
                type="button"
                onClick={() => onNavigate('/gioi-thieu')}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#7D1F25] hover:underline"
              >
                <span>Xem toàn bộ Ban Tế tự &amp; Mạnh thường quân</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="bg-[#F5EBD6]/70 border border-[#D7B875]/60 rounded-lg p-5 space-y-2 text-xs text-[#493326] leading-relaxed">
            <h4 className="font-semibold text-[#7D1F25] uppercase tracking-wider">
              Quy trình tiếp nhận &amp; kiểm duyệt tư liệu
            </h4>
            <p>1. Người dân gửi thông tin và tệp đính kèm không cần đăng nhập tài khoản.</p>
            <p>2. Tư liệu được lưu bảo mật tại khu vực chờ duyệt nội bộ, chưa hiển thị công khai ngay.</p>
            <p>3. Ban Quản lý kiểm tra, đối chiếu xác minh nguồn gốc trước khi xuất bản vào Thư viện chính thức.</p>
          </div>
        </div>

        {/* Community Contribution Form */}
        <div className="lg:col-span-7 bg-[#FFFFFF] border border-[#D7B875]/60 rounded-lg p-6 sm:p-8">
          <h3 className="font-serif-heritage text-2xl font-semibold text-[#332A23]">
            Biểu mẫu gửi thông tin &amp; đóng góp tư liệu
          </h3>
          <p className="text-sm text-[#493326]/85 mt-1 mb-6">
            Mọi hình ảnh, video lễ hội, gia phả, sắc phong hoặc ký ức lịch sử gửi lên sẽ được Ban Quản lý trân trọng ghi nhận và kiểm duyệt.
          </p>

          {successId && (
            <div className="mb-6 p-4 rounded-md bg-[#F5EBD6] border border-[#A77B38] text-[#332A23] flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 text-[#7D1F25] shrink-0 mt-0.5" />
              <div className="text-sm space-y-1">
                <p className="font-semibold text-[#7D1F25]">
                  Đã tiếp nhận tư liệu thành công!
                </p>
                <p className="text-xs text-[#493326]">
                  Tư liệu của bạn đã được lưu vào hàng đợi chờ Ban Quản lý kiểm tra và xác minh trước khi công bố.
                </p>
              </div>
            </div>
          )}

          {errorMsg && (
            <div className="mb-6 p-3.5 rounded-md bg-[#7D1F25]/10 border border-[#7D1F25]/40 text-sm text-[#7D1F25]">
              {errorMsg}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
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
                <label className="block text-xs font-semibold text-[#493326] mb-1">
                  Họ và tên người gửi <span className="text-[#7D1F25]">*</span>
                </label>
                <input
                  type="text"
                  required
                  maxLength={120}
                  value={submitterName}
                  onChange={(e) => setSubmitterName(e.target.value)}
                  placeholder="Ví dụ: Nguyễn Văn A"
                  className="w-full px-3.5 py-2.5 rounded-md bg-[#FBF8F0] border border-[#D7B875]/75 text-sm text-[#332A23] focus:outline-none focus:border-[#7D1F25]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#493326] mb-1">
                  Số điện thoại hoặc Email <span className="text-[#7D1F25]">*</span>
                </label>
                <input
                  type="text"
                  required
                  maxLength={160}
                  value={submitterContact}
                  onChange={(e) => setSubmitterContact(e.target.value)}
                  placeholder="Số điện thoại hoặc địa chỉ email"
                  className="w-full px-3.5 py-2.5 rounded-md bg-[#FBF8F0] border border-[#D7B875]/75 text-sm text-[#332A23] focus:outline-none focus:border-[#7D1F25]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#493326] mb-1">
                Tên tư liệu / Tiêu đề đóng góp <span className="text-[#7D1F25]">*</span>
              </label>
              <input
                type="text"
                required
                maxLength={220}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ví dụ: Ảnh Lễ hội Kỳ yên năm 2005"
                className="w-full px-3.5 py-2.5 rounded-md bg-[#FBF8F0] border border-[#D7B875]/75 text-sm text-[#332A23] focus:outline-none focus:border-[#7D1F25]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#493326] mb-1">
                Nội dung giới thiệu <span className="text-[#7D1F25]">*</span>
              </label>
              <textarea
                required
                rows={4}
                maxLength={5000}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Mô tả chi tiết nội dung, bối cảnh, nhân vật hoặc sự kiện liên quan đến tư liệu..."
                className="w-full px-3.5 py-2.5 rounded-md bg-[#FBF8F0] border border-[#D7B875]/75 text-sm text-[#332A23] focus:outline-none focus:border-[#7D1F25]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#493326] mb-1">
                  Nguồn gốc tư liệu
                </label>
                <input
                  type="text"
                  maxLength={300}
                  value={origin}
                  onChange={(e) => setOrigin(e.target.value)}
                  placeholder="Gia đình lưu giữ, sưu tầm tại..."
                  className="w-full px-3.5 py-2.5 rounded-md bg-[#FBF8F0] border border-[#D7B875]/75 text-sm text-[#332A23] focus:outline-none focus:border-[#7D1F25]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#493326] mb-1">
                  Thời gian / Niên đại (nếu biết)
                </label>
                <input
                  type="text"
                  maxLength={120}
                  value={periodInfo}
                  onChange={(e) => setPeriodInfo(e.target.value)}
                  placeholder="Ví dụ: Khoảng năm 1998"
                  className="w-full px-3.5 py-2.5 rounded-md bg-[#FBF8F0] border border-[#D7B875]/75 text-sm text-[#332A23] focus:outline-none focus:border-[#7D1F25]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#493326] mb-1">
                  Hình ảnh hoặc Video đính kèm (tối đa 25 MB)
                </label>
                <label className="flex items-center gap-2 px-3.5 py-2.5 rounded-md bg-[#F5EBD6]/70 border border-dashed border-[#A77B38] text-xs text-[#493326] cursor-pointer hover:bg-[#F5EBD6]">
                  <Upload className="w-4 h-4 text-[#7D1F25] shrink-0" />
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
                <label className="block text-xs font-semibold text-[#493326] mb-1">
                  Tệp tài liệu đính kèm (PDF, Word)
                </label>
                <label className="flex items-center gap-2 px-3.5 py-2.5 rounded-md bg-[#F5EBD6]/70 border border-dashed border-[#A77B38] text-xs text-[#493326] cursor-pointer hover:bg-[#F5EBD6]">
                  <Upload className="w-4 h-4 text-[#7D1F25] shrink-0" />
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
              <label className="block text-xs font-semibold text-[#493326] mb-1">
                Ghi chú bổ sung
              </label>
              <textarea
                rows={2}
                maxLength={2000}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Thông tin thêm hoặc lời nhắn gửi Ban Quản lý..."
                className="w-full px-3.5 py-2.5 rounded-md bg-[#FBF8F0] border border-[#D7B875]/75 text-sm text-[#332A23] focus:outline-none focus:border-[#7D1F25]"
              />
            </div>

            {submitting && uploadProgress > 0 && (
              <div className="space-y-1">
                <div className="flex justify-between text-xs text-[#493326]">
                  <span>Đang tải tệp lên khu vực chờ duyệt...</span>
                  <span className="tabular-nums font-medium">{uploadProgress}%</span>
                </div>
                <div className="w-full h-2 bg-[#F5EBD6] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#7D1F25] transition-all"
                    style={{ width: `${uploadProgress}%` }}
                  />
                </div>
              </div>
            )}

            <div className="pt-2">
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-md bg-[#7D1F25] hover:bg-[#632027] disabled:opacity-60 text-[#FBF8F0] text-sm font-medium transition-colors"
              >
                <Send className="w-4 h-4" />
                <span>{submitting ? 'Đang gửi tư liệu...' : 'Gửi tư liệu đến Ban Quản lý'}</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
