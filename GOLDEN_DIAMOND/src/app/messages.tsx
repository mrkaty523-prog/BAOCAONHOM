import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { BackButton, BrandHeader, colors, Page, SectionTitle } from '@/components/ui';
import { useStore } from '@/context/store-context';

/** Nội dung thông báo suy ra từ trạng thái hiện tại của đơn; không phải hộp chat trực tiếp. */
const shopMessages = {
  pending: { title: 'Shop đã nhận đơn hàng', body: 'Đơn của bạn đang chờ Serena xác nhận.' },
  processing: { title: 'Đơn hàng đã được xác nhận', body: 'Shop đang chuẩn bị đơn hàng của bạn.' },
  shipped: { title: 'Đơn hàng đang được giao', body: 'Khi nhận hàng, hãy mở đơn và xác nhận đã nhận được hàng.' },
  completed: { title: 'Đơn hàng đã giao thành công', body: 'Cảm ơn bạn đã mua sắm tại Serena Jewelry.' },
  cancelled: { title: 'Đơn hàng đã bị hủy', body: 'Đơn này không còn được xử lý.' },
} as const;

/** Hộp tin dựng thông báo từ trạng thái đơn hiện tại để khách biết shop đang xử lý đến bước nào. */
export default function MessagesScreen() {
  const { user, orders } = useStore();

  return (
    <Page>
      <BrandHeader subtitle="TIN NHẮN TỪ SERENA" right={<BackButton />} />
      <SectionTitle title="Tin nhắn từ shop" />
      {!user ? (
        <Text style={styles.empty}>Đăng nhập để xem tin nhắn liên quan đến đơn hàng của bạn.</Text>
      ) : orders.length === 0 ? (
        <Text style={styles.empty}>Khi bạn đặt hàng, cập nhật từ shop sẽ xuất hiện tại đây.</Text>
      ) : (
        orders.map((order) => {
          const message = shopMessages[order.status];
          return (
            <Pressable
              key={order.id}
              onPress={() => router.push({ pathname: '/orders/[id]', params: { id: order.id } })}
              style={styles.card}>
              <View style={styles.heading}>
                <Text style={styles.title}>{message.title}</Text>
                <Text style={styles.date}>{new Date(order.created_at).toLocaleDateString('vi-VN')}</Text>
              </View>
              <Text style={styles.body}>{message.body}</Text>
              <Text style={styles.order}>Đơn #{order.id.slice(0, 8).toUpperCase()} · Xem chi tiết →</Text>
            </Pressable>
          );
        })
      )}
    </Page>
  );
}

// Style thẻ tin đơn hàng, ngày cập nhật, nội dung và liên kết mở chi tiết.
const styles = StyleSheet.create({
  empty: { color: colors.muted, textAlign: 'center', lineHeight: 22, paddingVertical: 28 },
  card: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: 8, padding: 16, gap: 9 },
  heading: { flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 },
  title: { color: colors.ink, fontSize: 15, fontWeight: '600', flexShrink: 1 },
  date: { color: colors.muted, fontSize: 11 },
  body: { color: colors.muted, fontSize: 13, lineHeight: 20 },
  order: { color: colors.gold, fontSize: 11, fontWeight: '600' },
});
