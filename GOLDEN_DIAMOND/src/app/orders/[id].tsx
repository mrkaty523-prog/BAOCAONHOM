/**
 * Expo Router đưa id từ URL vào màn hình; màn dò id trong orders mà StoreContext đã nạp.
 * Nếu chưa thấy đơn, phân biệt đang tải với tải xong nhưng id không thuộc tài khoản.
 * Nếu thấy, render trạng thái/địa chỉ/các dòng hàng từ bản chụp đơn; nút dưới cùng quay về lịch sử.
 */
import { router, useLocalSearchParams } from 'expo-router';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { useState } from 'react';

import { BackButton, BrandHeader, Button, colors, formatPrice, Page, SectionTitle } from '@/components/ui';
import { useStore } from '@/context/store-context';
import type { OrderStatus } from '@/types/store';

/** Nhãn đầy đủ cho từng trạng thái được hiển thị tại trang chi tiết đơn hàng. */
const statusNames: Record<OrderStatus, string> = {
  pending: 'Chờ xác nhận',
  processing: 'Đã xác nhận · Đang xử lý',
  shipped: 'Đang giao',
  completed: 'Khách đã xác nhận nhận hàng',
  cancelled: 'Đã hủy',
};


/** Đọc id từ URL, trình bày bản chụp đơn và cho khách xác nhận đã nhận khi phù hợp. */
export default function OrderDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { orders, loading, confirmOrderDelivery } = useStore();
  const order = orders.find((item) => item.id === id);
  const [confirmingDelivery, setConfirmingDelivery] = useState(false);

  const markDelivered = async () => {
    setConfirmingDelivery(true);
    try {
      await confirmOrderDelivery(id);
      Alert.alert('Đã xác nhận', 'Cảm ơn bạn đã xác nhận nhận được đơn hàng.');
    } catch (error) {
      Alert.alert('Chưa thể xác nhận', error instanceof Error ? error.message : 'Vui lòng thử lại.');
    } finally {
      setConfirmingDelivery(false);
    }
  };

  // id từ URL tìm trong orders; lúc đang tải báo trạng thái chờ, sau khi tải xong mà thiếu id thì báo không tìm thấy.
  if (!order) {
    return (
      <Page>
        <BrandHeader subtitle="CHI TIẾT ĐƠN HÀNG" right={<BackButton />} />
        <Text style={styles.empty}>
          {loading ? 'Đang tải thông tin đơn hàng…' : 'Không tìm thấy đơn hàng trong tài khoản này.'}
        </Text>
        <Button title="QUAY LẠI" onPress={() => router.canGoBack() ? router.back() : router.replace('/orders')} />
      </Page>
    );
  }

  return (
    <Page>
      <BrandHeader subtitle="CHI TIẾT ĐƠN HÀNG" right={<BackButton />} />
      <SectionTitle title={`Đơn #${order.id.slice(0, 8).toUpperCase()}`} />
      <View style={styles.card}>
        <View style={styles.row}>
          <Text style={styles.label}>Trạng thái</Text>
          <Text style={styles.status}>{statusNames[order.status]}</Text>
        </View>
        <View style={styles.row}>
          <Text style={styles.label}>Ngày đặt</Text>
          <Text style={styles.value}>{new Date(order.created_at).toLocaleString('vi-VN')}</Text>
        </View>
      </View>

      <SectionTitle title="Địa chỉ nhận hàng" />
      <View style={styles.card}>
        <Text style={styles.value}>
          {order.shipping_address || 'Đơn hàng cũ chưa lưu địa chỉ giao hàng.'}
        </Text>
        {order.shipping_phone ? <Text style={styles.value}>Điện thoại nhận hàng: {order.shipping_phone}</Text> : null}
      </View>

      <SectionTitle title="Sản phẩm đã đặt" />
      <View style={styles.card}>
        {order.items.map((item, index) => (
          <View
            key={`${item.product_id ?? item.product_name}-${index}`}
            style={[styles.item, index > 0 && styles.itemBorder]}>
            <View style={styles.itemInfo}>
              <Text style={styles.productName}>{item.product_name}</Text>
              <Text style={styles.label}>{item.quantity} × {formatPrice(item.unit_price)}</Text>
            </View>
            <Text style={styles.itemTotal}>{formatPrice(item.quantity * item.unit_price)}</Text>
          </View>
        ))}
        {Boolean(order.discount) && (
          <>
            <View style={[styles.row, styles.totalRow]}>
              <Text style={styles.label}>Tạm tính</Text>
              <Text style={styles.value}>{formatPrice(order.total + (order.discount ?? 0))}</Text>
            </View>
            <View style={styles.row}>
              <Text style={styles.label}>Voucher {order.voucher_code}</Text>
              <Text style={styles.discount}>−{formatPrice(order.discount ?? 0)}</Text>
            </View>
          </>
        )}
        <View style={[styles.row, styles.totalRow]}>
          <Text style={styles.label}>{order.discount ? 'Cần thanh toán' : 'Tổng cộng'}</Text>
          <Text style={styles.total}>{formatPrice(order.total)}</Text>
        </View>
      </View>
      {(order.status === 'processing' || order.status === 'shipped') && (
        <Button
          title={confirmingDelivery ? 'ĐANG XÁC NHẬN…' : 'TÔI ĐÃ NHẬN ĐƯỢC HÀNG'}
          onPress={() => void markDelivered()}
          disabled={confirmingDelivery}
        />
      )}
      <Button title="QUAY LẠI" secondary onPress={() => router.canGoBack() ? router.back() : router.replace('/orders')} />
    </Page>
  );
}

// Nhóm style cho thẻ thông tin giao nhận, các dòng hàng, tổng tiền và trạng thái đơn.
const styles = StyleSheet.create({
  empty: { color: colors.muted, textAlign: 'center', lineHeight: 22, paddingVertical: 18 },
  card: { width: '100%', minWidth: 0, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: 5, padding: 15, gap: 12 },
  row: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 },
  label: { color: colors.muted, fontSize: 12, flexShrink: 1 },
  value: { color: colors.ink, fontSize: 14, lineHeight: 21, flexShrink: 1 },
  status: { color: colors.gold, fontSize: 13, flexShrink: 1, textAlign: 'right' },
  item: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 },
  itemBorder: { borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 12 },
  itemInfo: { flex: 1, minWidth: 0, gap: 5 },
  productName: { color: colors.ink, fontSize: 14, lineHeight: 20, flexShrink: 1 },
  itemTotal: { color: colors.ink, fontSize: 13, fontWeight: '600', flexShrink: 1, textAlign: 'right' },
  totalRow: { borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 12 },
  total: { color: colors.gold, fontSize: 16, fontWeight: '700', flexShrink: 1 },
  discount: { color: '#427A56', fontSize: 13, fontWeight: '600' },
});
