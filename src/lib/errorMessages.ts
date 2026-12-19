/**
 * Converts technical / Firebase / network errors into friendly, natural Vietnamese messages.
 * Never exposes stack traces, API paths, table names, or raw English errors to visitors.
 */
export function toVietnameseError(error: unknown, fallback = 'Đã xảy ra sự cố. Vui lòng thử lại sau.'): string {
  const raw =
    error instanceof Error
      ? error.message
      : typeof error === 'string'
        ? error
        : '';

  const lower = raw.toLowerCase();

  if (lower.includes('permission-denied') || lower.includes('insufficient permissions') || lower.includes('unauthorized') || lower.includes('403')) {
    return 'Bạn chưa được cấp quyền thực hiện thao tác này.';
  }
  if (lower.includes('unauthenticated') || lower.includes('401') || lower.includes('session') || lower.includes('id-token-expired')) {
    return 'Phiên đăng nhập đã kết thúc. Vui lòng đăng nhập lại.';
  }
  if (lower.includes('offline') || lower.includes('network') || lower.includes('failed to fetch') || lower.includes('unavailable')) {
    return 'Hiện chưa thể kết nối với hệ thống. Vui lòng kiểm tra kết nối mạng và thử lại.';
  }
  if (lower.includes('quota') || lower.includes('resource-exhausted') || lower.includes('429')) {
    return 'Hệ thống đang tạm thời quá tải hoặc vượt hạn mức trong ngày. Vui lòng thử lại sau.';
  }
  if (lower.includes('popup-closed-by-user')) {
    return 'Bạn đã đóng cửa sổ đăng nhập trước khi hoàn tất.';
  }
  if (lower.includes('popup-blocked')) {
    return 'Trình duyệt đang chặn cửa sổ đăng nhập. Vui lòng cho phép mở cửa sổ bật lên và thử lại.';
  }
  if (lower.includes('not-found') || lower.includes('404')) {
    return 'Không tìm thấy thông tin hoặc tư liệu yêu cầu.';
  }
  if (lower.includes('invalid-argument') || lower.includes('validation')) {
    return 'Thông tin nhập vào chưa hợp lệ hoặc vượt quá giới hạn ký tự. Vui lòng kiểm tra lại.';
  }

  // If the message is already a clean Vietnamese sentence from our Express API, preserve it
  if (/[àáảãạăắằẳẵặâấầẩẫậđèéẻẽẹêếềểễệìíỉĩịòóỏõọôốồổỗộơớờởỡợùúủũụưứừửữựỳýỷỹỵ]/i.test(raw) && !raw.includes('{')) {
    return raw;
  }

  return fallback;
}

export function formatTimestampVi(value: unknown): string {
  if (!value) return 'Chưa cập nhật';
  let date: Date | null = null;
  if (value instanceof Date) {
    date = value;
  } else if (typeof value === 'object' && value !== null && 'toDate' in value && typeof (value as { toDate: () => Date }).toDate === 'function') {
    date = (value as { toDate: () => Date }).toDate();
  } else if (typeof value === 'string' || typeof value === 'number') {
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) date = parsed;
  }
  if (!date) return 'Chưa cập nhật';
  return new Intl.DateTimeFormat('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function formatDateOnlyVi(value: unknown): string {
  if (!value) return 'Đang cập nhật';
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [y, m, d] = value.split('-');
    return `${d}/${m}/${y}`;
  }
  let date: Date | null = null;
  if (value instanceof Date) {
    date = value;
  } else if (typeof value === 'object' && value !== null && 'toDate' in value && typeof (value as { toDate: () => Date }).toDate === 'function') {
    date = (value as { toDate: () => Date }).toDate();
  } else if (typeof value === 'string' || typeof value === 'number') {
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) date = parsed;
  }
  if (!date) return 'Đang cập nhật';
  return new Intl.DateTimeFormat('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(date);
}

export function formatBytesVi(bytes?: number): string {
  if (!bytes || bytes <= 0) return 'Không rõ';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
