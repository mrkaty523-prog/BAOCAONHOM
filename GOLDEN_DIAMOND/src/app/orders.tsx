/**
 * Màn hình đọc user và danh sách đơn đã được StoreContext tải theo phiên. Chưa đăng nhập
 * thì yêu cầu đăng nhập; danh sách rỗng thì đưa về khám phá; nếu có đơn thì dựng từng thẻ
 * và truyền id của đơn được bấm sang route chi tiết.
 */
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { BackButton, BrandHeader, Button, colors, formatPrice, Page, SectionTitle } from '@/components/ui';
import { useStore } from '@/context/store-context';


/** Tên trạng thái đơn ngắn gọn dành cho thẻ trong danh sách lịch sử khách hàng. */
const statusNames: Record<string, string> = {
  pending: 'Chờ xác nhận',
  processing: 'Đã đặt',
  shipped: 'Đang giao',
  completed: 'Đã nhận hàng',
  cancelled: 'Đã hủy',
};


/** Danh sách đơn của user hiện tại; mỗi thẻ mở route chi tiết bằng id đơn. */
export default function OrdersScreen() {
  const { user, orders } = useStore();

  // Context đã tải đơn theo phiên; chưa đăng nhập và chưa có đơn có nhánh hướng dẫn riêng.
  // Với danh sách có dữ liệu, mỗi thẻ chuyển order.id sang route chi tiết.
  return (
    <Page>
      <BrandHeader subtitle="HÀNH TRÌNH ĐƠN HÀNG" right={<BackButton />} />
      <SectionTitle title="Lịch sử đơn hàng" />
      {!user ? (
        <Text style={styles.empty}>Vui lòng đăng nhập để xem đơn hàng.</Text>
      ) : orders.length === 0 ? (
        <View style={styles.emptyWrap}>
          <Text style={styles.empty}>Bạn chưa có đơn hàng nào.</Text>
          <Button title="Khám phá sản phẩm" onPress={() => router.replace('/')} />
        </View>
      ) : (
        <>
          {orders.map((order) => (
            <Pressable
              key={order.id}
              accessibilityRole="button"
              onPress={() => router.push({ pathname: '/orders/[id]', params: { id: order.id } })}
              style={styles.order}>
              <View style={styles.orderHead}>
                <Text style={styles.orderId}>ĐƠN #{order.id.slice(0, 8).toUpperCase()}</Text>
                <Text style={styles.status}>{statusNames[order.status] ?? order.status}</Text>
              </View>
              <Text style={styles.date}>{new Date(order.created_at).toLocaleDateString('vi-VN')}</Text>
              <Text style={styles.total}>{formatPrice(order.total)}</Text>
              <Text style={styles.detailsLink}>Nhấn để xem chi tiết đơn hàng →</Text>
            </Pressable>
          ))}
          <Button title="QUAY LẠI" secondary onPress={() => router.canGoBack() ? router.back() : router.replace('/(tabs)')} />
        </>
      )}
    </Page>
  );
}


// Style cho trạng thái danh sách rỗng, thẻ đơn và các nhãn trạng thái/tổng tiền.
const styles = StyleSheet.create({
  emptyWrap: { gap: 15 },
  empty: { color: colors.muted, textAlign: 'center', lineHeight: 22, paddingVertical: 18 },
  order: { width: '100%', backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: 5, padding: 16, gap: 9 },
  orderHead: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 10 },
  orderId: { color: colors.ink, fontSize: 11, letterSpacing: 0.8, fontWeight: '600', flexShrink: 1 },
  status: { color: colors.gold, fontSize: 11 },
  date: { color: colors.muted, fontSize: 12 },
  total: { color: colors.ink, fontSize: 16, fontWeight: '700' },
  detailsLink: { color: colors.gold, fontSize: 12, marginTop: 2 },
});
