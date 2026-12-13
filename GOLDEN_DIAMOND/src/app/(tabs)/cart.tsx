/**
 * Mỗi lần giỏ thay đổi, màn hình đọc lại các dòng hàng và tính tổng từ giá × số lượng.
 * Render riêng ba trường hợp: cần đăng nhập, giỏ rỗng, hoặc có hàng để nhập địa chỉ.
 * Khi đặt hàng, nút gọi placeOrder của StoreContext; thành công xóa giỏ và mở đơn vừa tạo,
 * còn lỗi hiện Alert. State ordering khóa nút trong lúc chờ để tránh gửi đơn lặp.
 */
import { Link, router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import { BackButton, Button, BrandHeader, colors, formatPrice, Input, Page, SectionTitle } from '@/components/ui';
import { useStore } from '@/context/store-context';
import * as api from '@/services/api';
import { getVoucherDescription, getVoucherDiscount } from '@/services/vouchers';
import type { Voucher } from '@/types/store';


/** Giỏ hàng tính tiền/voucher và gửi yêu cầu đặt hàng sau khi thu thập thông tin giao nhận. */
export default function CartScreen() {
  const { voucherCode: voucherFromRoute } = useLocalSearchParams<{ voucherCode?: string }>();
  const { user, cart, removeFromCart, placeOrder } = useStore();
  const [addressOverride, setAddressOverride] = useState<string | null>(null);
  const shippingAddress = addressOverride ?? user?.address ?? '';
  const [voucherCode, setVoucherCode] = useState(voucherFromRoute ?? '');
  const [appliedVoucher, setAppliedVoucher] = useState(false);
  const [vouchers, setVouchers] = useState<Voucher[]>([]);
  const [voucherError, setVoucherError] = useState<string | null>(null);
  const [ordering, setOrdering] = useState(false);
  useEffect(() => {
    let active = true;
    void api.getVouchers()
      .then((availableVouchers) => {
        if (active) {
          setVouchers(availableVouchers);
          setVoucherError(null);
        }
      })
      .catch((error: unknown) => {
        if (active) setVoucherError(error instanceof Error ? error.message : String(error));
      });
    return () => { active = false; };
  }, []);
  // Tổng tiền được suy ra từ store mỗi render nên mọi thêm/xóa/đổi số lượng cập nhật ngay.
  const total = cart.reduce((sum, line) => sum + line.product.price * line.quantity, 0);
  const selectedVoucher = vouchers.find((voucher) => voucher.code === voucherCode.trim().toUpperCase());
  const discount = appliedVoucher && selectedVoucher ? getVoucherDiscount(selectedVoucher, total) : 0;
  const payableTotal = total - discount;

  const applyVoucher = () => {
    const code = voucherCode.trim().toUpperCase();
    const voucher = vouchers.find((item) => item.code === code);
    if (!voucher) {
      setAppliedVoucher(false);
      Alert.alert('Mã không hợp lệ', 'Kiểm tra lại mã voucher rồi thử lại.');
      return;
    }
    const voucherDiscount = getVoucherDiscount(voucher, total);
    if (voucherDiscount <= 0) {
      setAppliedVoucher(false);
      Alert.alert('Chưa đủ điều kiện', `Voucher ${voucher.code} ${getVoucherDescription(voucher)}`);
      return;
    }
    setVoucherCode(code);
    setAppliedVoucher(true);
    Alert.alert('Đã áp dụng voucher', getVoucherDescription(voucher));
  };

  // Bấm đặt hàng bật trạng thái bận, gọi context để kiểm tra và lưu; thành công mở đơn mới,
  // thất bại báo lý do, còn finally luôn mở lại nút để khách có thể thử tiếp.
  const checkout = async () => {
    if (appliedVoucher && (!selectedVoucher || getVoucherDiscount(selectedVoucher, total) <= 0)) {
      setAppliedVoucher(false);
      Alert.alert('Voucher không còn hợp lệ', 'Kiểm tra lại mã, điều kiện hoặc thời hạn rồi thử lại.');
      return;
    }
    setOrdering(true);
    try {
      const order = await placeOrder(shippingAddress, user?.phone ?? '', appliedVoucher ? voucherCode : undefined);
      Alert.alert('Đặt hàng thành công', 'Đơn hàng đã được tạo. Thanh toán sẽ được xác nhận trực tiếp.');
      router.push({ pathname: '/orders/[id]', params: { id: order.id } });
    } catch (error) {
      Alert.alert('Chưa thể đặt hàng', error instanceof Error ? error.message : 'Vui lòng thử lại.');
    } finally {
      setOrdering(false);
    }
  };

  return (
    <Page>
      <BrandHeader subtitle="LỰA CHỌN CỦA BẠN" right={<BackButton />} />
      <SectionTitle title="Giỏ hàng" />
      {/* UI lần lượt chặn khách chưa đăng nhập, hướng dẫn giỏ rỗng, hoặc hiển thị dòng hàng và form giao hàng. */}
      {!user ? (
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>Đăng nhập để tiếp tục</Text>
          <Text style={styles.copy}>Giỏ hàng và thanh toán chỉ dành cho thành viên đã đăng nhập.</Text>
          <Link href="/auth" asChild><Pressable style={styles.loginLink}><Text style={styles.loginText}>Đăng nhập / Đăng ký</Text></Pressable></Link>
        </View>
      ) : cart.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>Giỏ hàng đang trống</Text>
          <Text style={styles.copy}>Khám phá những thiết kế tinh tuyển từ Serena.</Text>
          <Button title="Khám phá sản phẩm" onPress={() => router.push('/search')} />
        </View>
      ) : (
        <>
          <View style={styles.items}>
            {cart.map((line) => (
              <View key={line.product.id} style={styles.item}>
                <View style={styles.itemText}>
                  <Text style={styles.name}>{line.product.name}</Text>
                  <Text style={styles.muted}>{line.quantity} × {formatPrice(line.product.price)}</Text>
                </View>
                <View style={styles.itemEnd}>
                  <Text style={styles.price}>{formatPrice(line.product.price * line.quantity)}</Text>
                  {/* Xóa theo id gọi context; tổng tiền và bản lưu cục bộ đổi theo state giỏ mới. */}
                  <Pressable onPress={() => removeFromCart(line.product.id)}><Text style={styles.remove}>Xóa</Text></Pressable>
                </View>
              </View>
            ))}
          </View>
          <View style={styles.totalRow}><Text style={styles.totalLabel}>Tạm tính</Text><Text style={styles.total}>{formatPrice(total)}</Text></View>
          <View style={styles.voucherBox}>
            <Text style={styles.addressTitle}>Voucher</Text>
            <Text style={styles.copy}>Nhập mã đang được cửa hàng phát hành. {voucherError ? `Không tải được danh sách voucher: ${voucherError}` : ''}</Text>
            <View style={styles.voucherEntry}>
              <Input value={voucherCode} onChangeText={(value) => { setVoucherCode(value); setAppliedVoucher(false); }} placeholder="Nhập mã voucher" autoCapitalize="characters" />
              <Button title={appliedVoucher ? 'ĐÃ ÁP DỤNG' : 'ÁP DỤNG'} secondary onPress={applyVoucher} />
            </View>
            {discount > 0 && <View style={styles.totalRow}><Text style={styles.discountLabel}>Ưu đãi {selectedVoucher?.code}</Text><Text style={styles.discountLabel}>−{formatPrice(discount)}</Text></View>}
            <View style={styles.totalRow}><Text style={styles.totalLabel}>Cần thanh toán</Text><Text style={styles.total}>{formatPrice(payableTotal)}</Text></View>
          </View>
          <View style={styles.addressSection}>
            <Text style={styles.addressTitle}>Địa chỉ nhận hàng</Text>
            <Text style={styles.copy}>
              Người nhận: {user?.name} · Điện thoại: {user?.phone || 'Chưa cập nhật'}
            </Text>
            <Text style={styles.copy}>Địa chỉ đã lưu được điền sẵn. Cập nhật trong mục Tài khoản nếu cần thay đổi.</Text>
            <Input
              value={shippingAddress}
              onChangeText={setAddressOverride}
              placeholder="Ví dụ: 12 Nguyễn Trãi, Phường ..., Quận ..., TP. ..."
              accessibilityLabel="Địa chỉ giao hàng"
              multiline
              maxLength={300}
              style={styles.addressInput}
            />
            <Pressable onPress={() => router.push('/profile')}><Text style={styles.profileLink}>QUẢN LÝ THÔNG TIN GIAO HÀNG →</Text></Pressable>
            <Text style={styles.addressLength}>{shippingAddress.length}/300</Text>
          </View>
          <Text style={styles.paymentNote}>
            Demo thanh toán: đơn hàng được lưu với trạng thái chờ xác nhận; ứng dụng không thu thập thông tin thẻ.
          </Text>
          <Button
            title={ordering ? 'ĐANG TẠO ĐƠN…' : 'ĐẶT HÀNG · THANH TOÁN SAU'}
            onPress={checkout}
            disabled={ordering}
          />
        </>
      )}
    </Page>
  );
}


// Bố cục trạng thái trống, dòng hàng, voucher, nhập địa chỉ và phần tổng thanh toán.
const styles = StyleSheet.create({
  empty: { backgroundColor: colors.surface, padding: 24, borderRadius: 5, borderWidth: 1, borderColor: colors.line, gap: 14 },
  emptyTitle: { color: colors.ink, fontFamily: 'Georgia', fontSize: 21 },
  copy: { color: colors.muted, fontSize: 14, lineHeight: 21 },
  loginLink: { paddingVertical: 8 },
  loginText: { color: colors.gold, fontWeight: '600' },
  items: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: 5, paddingHorizontal: 15 },
  item: { width: '100%', minWidth: 0, flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 15, borderBottomWidth: 1, borderColor: colors.line, gap: 10 },
  itemText: { flex: 1, minWidth: 0, gap: 6 },
  itemEnd: { alignItems: 'flex-end', gap: 7, flexShrink: 1 },
  name: { color: colors.ink, fontSize: 14, flexShrink: 1 },
  muted: { color: colors.muted, fontSize: 12 },
  price: { color: colors.gold, fontWeight: '700', fontSize: 13 },
  remove: { color: colors.muted, fontSize: 12, textDecorationLine: 'underline' },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4 },
  totalLabel: { color: colors.ink, fontSize: 15 },
  total: { color: colors.ink, fontWeight: '700', fontSize: 17 },
  addressSection: { gap: 8, minWidth: 0 },
  voucherBox: { gap: 8, borderWidth: 1, borderColor: colors.line, borderRadius: 6, backgroundColor: colors.surface, padding: 14 },
  voucherEntry: { gap: 8 },
  discountLabel: { color: '#427A56', fontSize: 13, fontWeight: '600' },
  addressTitle: { color: colors.ink, fontSize: 15, fontWeight: '600' },
  profileLink: { color: colors.gold, fontSize: 11, fontWeight: '700', letterSpacing: 0.5 },
  addressInput: { minHeight: 96, textAlignVertical: 'top', paddingTop: 12 },
  addressLength: { color: colors.muted, fontSize: 11, textAlign: 'right' },
  paymentNote: { color: colors.muted, fontSize: 12, lineHeight: 18 },
});
