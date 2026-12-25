import React, { useState } from 'react';
import { ArrowLeft, HelpCircle, Lock, LogIn, ShieldAlert } from 'lucide-react';
import type { SiteSettings, StaffAccount } from '../../types.ts';
import { AUTHENTIC_TEMPLE_IMAGES, resolveStaffAccountOnLogin } from '../../lib/db.ts';
import { toVietnameseError } from '../../lib/errorMessages.ts';
import { logOut, signInWithGoogle } from '../../lib/firebase.ts';

export function AdminLoginPage({
  settings,
  onLoginSuccess,
  onNavigate,
}: {
  settings: SiteSettings;
  onLoginSuccess: (account: StaffAccount) => void;
  onNavigate: (path: string) => void;
}) {
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [showHelp, setShowHelp] = useState(false);
  const [failedAttempts, setFailedAttempts] = useState(0);

  const handleGoogleLogin = async () => {
    if (failedAttempts >= 5) {
      setErrorMsg('Bạn đã thử đăng nhập không thành công nhiều lần. Vui lòng đợi ít phút hoặc liên hệ Quản trị viên.');
      return;
    }

    setErrorMsg('');
    setLoading(true);
    try {
      const cred = await signInWithGoogle();
      if (!cred.user.emailVerified) {
        await logOut();
        setErrorMsg('Tài khoản cần được xác minh địa chỉ email trước khi truy cập hệ thống quản trị.');
        setFailedAttempts((n) => n + 1);
        return;
      }

      const resolution = await resolveStaffAccountOnLogin(cred.user);
      if (resolution.state === 'unauthorized') {
        await logOut();
        setFailedAttempts((n) => n + 1);
        setErrorMsg(
          'Tài khoản của bạn chưa được cấp quyền truy cập khu vực quản trị nội bộ. Vui lòng liên hệ Quản trị viên cao nhất để được phân quyền.',
        );
        return;
      }

      if (resolution.state === 'locked') {
        await logOut();
        setErrorMsg(
          'Tài khoản nội bộ của bạn hiện đang bị tạm khóa. Vui lòng liên hệ Ban Quản lý hoặc Quản trị viên để mở khóa.',
        );
        return;
      }

      onLoginSuccess(resolution.account);
    } catch (err) {
      setFailedAttempts((n) => n + 1);
      setErrorMsg(toVietnameseError(err, 'Không thể đăng nhập. Vui lòng thử lại.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F5EBD6] flex flex-col justify-center items-center px-4 py-10">
      <div className="w-full max-w-md bg-[#FBF8F0] border border-[#D7B875] rounded-lg shadow-lg overflow-hidden">
        <div className="bg-[#7D1F25] text-[#FBF8F0] px-6 py-6 text-center space-y-2 border-b border-[#D7B875]/40">
          <img
            src={settings.logoUrl || AUTHENTIC_TEMPLE_IMAGES.emblem}
            alt={settings.siteName}
            className="w-16 h-16 rounded-full mx-auto object-contain bg-[#FBF8F0] border-2 border-[#D7B875]"
          />
          <h1 className="font-serif-heritage text-2xl font-bold">{settings.siteName}</h1>
          <p className="text-xs text-[#F5EBD6]/90">Cổng đăng nhập Hệ thống Quản trị &amp; Lưu trữ Tư liệu số</p>
        </div>

        <div className="p-6 sm:p-8 space-y-5">
          <div className="text-sm text-[#493326] leading-relaxed text-center">
            <p>
              Dành riêng cho Quản trị viên, Ban Quản lý / Ban Tế tự, Biên tập viên và Cộng tác viên đã được cấp quyền.
            </p>
          </div>

          {errorMsg && (
            <div className="p-3.5 rounded-md bg-[#7D1F25]/10 border border-[#7D1F25]/45 text-xs sm:text-sm text-[#7D1F25] flex items-start gap-2.5">
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          <button
            type="button"
            onClick={handleGoogleLogin}
            disabled={loading || failedAttempts >= 5}
            className="w-full flex items-center justify-center gap-3 px-5 py-3.5 rounded-md bg-[#7D1F25] hover:bg-[#632027] disabled:opacity-60 text-[#FBF8F0] text-sm font-semibold transition-colors min-h-[46px]"
          >
            <LogIn className="w-4 h-4" />
            <span>{loading ? 'Đang xác thực tài khoản...' : 'Đăng nhập bằng tài khoản Google nội bộ'}</span>
          </button>

          <div className="bg-[#F5EBD6]/70 border border-[#D7B875]/50 rounded-md p-3.5 text-xs text-[#493326] space-y-1.5">
            <div className="flex items-center gap-1.5 font-semibold text-[#7D1F25]">
              <Lock className="w-3.5 h-3.5" />
              <span>Chính sách bảo mật tài khoản</span>
            </div>
            <p>
              Hệ thống không cho phép khách truy cập tự đăng ký tài khoản quản trị. Mọi phiên đăng nhập đều được ghi nhận vào nhật ký an toàn.
            </p>
          </div>

          <div className="pt-2 border-t border-[#D7B875]/40 space-y-3">
            <button
              type="button"
              onClick={() => setShowHelp((prev) => !prev)}
              className="w-full flex items-center justify-center gap-1.5 text-xs font-medium text-[#7D1F25] hover:underline"
            >
              <HelpCircle className="w-3.5 h-3.5" />
              <span>Quên mật khẩu hoặc không đăng nhập được?</span>
            </button>

            {showHelp && (
              <div className="p-3.5 rounded-md bg-[#FFFFFF] border border-[#D7B875]/60 text-xs text-[#493326] space-y-2 leading-relaxed">
                <p>
                  <strong>1. Khôi phục mật khẩu:</strong> Sử dụng tính năng khôi phục tài khoản của Google tại trang đăng nhập để đặt lại mật khẩu an toàn.
                </p>
                <p>
                  <strong>2. Chưa được phân quyền hoặc bị khóa:</strong> Liên hệ trực tiếp Quản trị viên cao nhất của Ban Quản lý Đình Thần Mỹ Thọ để kiểm tra email được cấp quyền hoặc mở khóa tài khoản.
                </p>
              </div>
            )}

            <button
              type="button"
              onClick={() => onNavigate('/')}
              className="w-full flex items-center justify-center gap-1.5 text-xs text-[#493326]/80 hover:text-[#332A23] py-1"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Quay về trang chủ công khai</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
