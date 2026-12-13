/**
 * Các hàm thuần để UI ước tính và diễn giải voucher trong giỏ.
 * Chúng không lưu mã hay quyết định đơn hàng cuối cùng: API xác minh lại khi checkout.
 */
import type { Voucher } from '@/types/store';

/**
 * Tính mức giảm hợp lệ trên subtotal hiện tại.
 * Trả 0 nếu voucher tắt, chưa đạt mức tối thiểu hoặc đã hết hạn; mức giảm
 * phần trăm được làm tròn và luôn bị chặn bởi subtotal cùng max_discount.
 */
export function getVoucherDiscount(voucher: Voucher, subtotal: number): number {
  if (!voucher.active || subtotal < voucher.min_subtotal) return 0;
  if (voucher.expires_at && new Date(voucher.expires_at).getTime() <= Date.now()) return 0;

  const discount = voucher.discount_type === 'percent'
    ? Math.round(subtotal * voucher.discount_value / 100)
    : voucher.discount_value;
  return Math.min(subtotal, discount, voucher.max_discount ?? Number.POSITIVE_INFINITY);
}

/** Chuyển các trường điều kiện thành câu ngắn để dùng ở thẻ ưu đãi và thông báo giỏ hàng. */
export function getVoucherDescription(voucher: Voucher): string {
  const amount = voucher.discount_type === 'percent'
    ? `giảm ${voucher.discount_value}%`
    : `giảm ${Math.round(voucher.discount_value).toLocaleString('vi-VN')}đ`;
  const minimum = voucher.min_subtotal > 0
    ? ` cho đơn từ ${Math.round(voucher.min_subtotal).toLocaleString('vi-VN')}đ`
    : '';
  const maximum = voucher.max_discount && voucher.discount_type === 'percent'
    ? `, tối đa ${Math.round(voucher.max_discount).toLocaleString('vi-VN')}đ`
    : '';
  return `${amount}${minimum}${maximum}.`;
}
