/**
 * Khi tab được mở, màn hình lấy user/quyền admin từ StoreContext. Nếu chưa đăng nhập thì
 * hiện nút mở form xác thực; nếu đã đăng nhập thì hiện lịch sử đơn và đăng xuất, đồng thời
 * chỉ admin mới thấy nút quản trị. Đăng xuất chờ context xóa phiên; lỗi được báo và giữ nguyên tab.
 */
import { Link, router } from 'expo-router';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import { BackButton, BrandHeader, Button, colors, Page, SectionTitle } from '@/components/ui';
import { isBackendConfigured, useStore } from '@/context/store-context';


/** Trang tài khoản đổi nội dung theo phiên đăng nhập và chỉ hiện điều khiển admin khi có quyền. */
export default function AccountScreen() {
  const { user, isAdmin, signOut, cart, orders } = useStore();
  const cartCount = cart.reduce((total, item) => total + item.quantity, 0);

  // Nút đăng xuất chờ context xóa phiên; nếu API báo lỗi thì hiện lỗi và không điều hướng khỏi tab.
  const logOut = async () => {
    try {
      await signOut();
    } catch (error) {
      Alert.alert('Không thể đăng xuất', error instanceof Error ? error.message : 'Vui lòng thử lại.');
    }
  };

  return (
    <Page>
      <BrandHeader subtitle="THÀNH VIÊN SERENA" right={<BackButton />} />
      <SectionTitle title="Tài khoản của bạn" />
      <View style={styles.profile}>
        <View style={styles.avatar}><Text style={styles.avatarText}>{user?.name?.trim().charAt(0).toUpperCase() || 'S'}</Text></View>
        <Text style={styles.name}>{user?.name ?? 'Chào mừng bạn đến Serena'}</Text>
        {user && <Text style={styles.email}>{user.email}</Text>}
        {user?.phone ? <Text style={styles.profileMeta}>Điện thoại · {user.phone}</Text> : null}
        {user?.address ? <Text style={styles.profileMeta}>{user.address}</Text> : null}
        <Text style={styles.status}>
          {user ? (isAdmin ? 'QUẢN TRỊ VIÊN' : 'THÀNH VIÊN') : 'ĐĂNG NHẬP ĐỂ MUA SẮM'}
        </Text>
        {!isBackendConfigured && <Text style={styles.note}>Chế độ xem trước · Cần cấu hình API để dùng tài khoản.</Text>}
      </View>
      {/* Phiên hợp lệ mới hiện lịch sử/đăng xuất; nút quản trị chỉ xuất hiện nếu quyền isAdmin bật. */}
      {user ? (
        <>
          <View style={styles.menu}>
            <Link href="/profile" asChild><Pressable style={styles.row}><Text style={styles.rowIcon}>♙</Text><View style={styles.rowText}><Text style={styles.rowLabel}>Thông tin cá nhân</Text><Text style={styles.rowHint}>Tên, số điện thoại và địa chỉ nhận hàng</Text></View><Text style={styles.arrow}>›</Text></Pressable></Link>
            <Link href="/cart" asChild><Pressable style={styles.row}><Text style={styles.rowIcon}>🛒</Text><View style={styles.rowText}><Text style={styles.rowLabel}>Giỏ hàng</Text><Text style={styles.rowHint}>{cartCount} sản phẩm đang chọn</Text></View><Text style={styles.arrow}>›</Text></Pressable></Link>
            <Link href="/orders" asChild><Pressable style={styles.row}><Text style={styles.rowIcon}>▤</Text><View style={styles.rowText}><Text style={styles.rowLabel}>Đơn hàng</Text><Text style={styles.rowHint}>{orders.length} đơn hàng của bạn</Text></View><Text style={styles.arrow}>›</Text></Pressable></Link>
            <Link href="/messages" asChild><Pressable style={styles.row}><Text style={styles.rowIcon}>✉</Text><View style={styles.rowText}><Text style={styles.rowLabel}>Tin nhắn từ shop</Text><Text style={styles.rowHint}>Cập nhật tình trạng đơn hàng</Text></View><Text style={styles.arrow}>›</Text></Pressable></Link>
            <Link href="/vouchers" asChild><Pressable style={styles.row}><Text style={styles.rowIcon}>◇</Text><View style={styles.rowText}><Text style={styles.rowLabel}>Ưu đãi của bạn</Text><Text style={styles.rowHint}>Xem voucher và điều kiện áp dụng</Text></View><Text style={styles.arrow}>›</Text></Pressable></Link>
          </View>
          {isAdmin && <Button title="MỞ TRANG QUẢN TRỊ" onPress={() => router.push('/admin')} />}
          <Button title="Đăng xuất" secondary onPress={logOut} />
        </>
      ) : (
        <Button title="ĐĂNG NHẬP / TẠO TÀI KHOẢN" onPress={() => router.push('/auth')} />
      )}
      <View style={styles.help}>
        <Text style={styles.helpTitle}>Serena Jewelry</Text>
        <Text style={styles.helpText}>Tôn vinh vẻ đẹp tinh tuyển, trân trọng từng giá trị.</Text>
      </View>
    </Page>
  );
}


// Bố cục hồ sơ, các hàng điều hướng, trạng thái phiên và khối thông tin hỗ trợ.
const styles = StyleSheet.create({
  profile: { alignItems: 'center', padding: 25, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: 5, gap: 9 },
  avatar: { width: 68, height: 68, backgroundColor: colors.paleGold, borderRadius: 34, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: colors.gold, fontFamily: 'Georgia', fontSize: 30, textTransform: 'uppercase' },
  name: { color: colors.ink, fontSize: 18, fontWeight: '600' },
  email: { color: colors.muted, fontSize: 12 },
  profileMeta: { color: colors.muted, fontSize: 11, textAlign: 'center', lineHeight: 17 },
  status: { color: colors.gold, fontSize: 10, letterSpacing: 1.5, marginTop: 3 },
  note: { color: colors.muted, textAlign: 'center', fontSize: 12, lineHeight: 18 },
  menu: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: 8, paddingHorizontal: 15 },
  row: { minHeight: 70, flexDirection: 'row', alignItems: 'center', gap: 14, borderBottomWidth: 1, borderColor: colors.line, paddingVertical: 11 },
  rowIcon: { color: colors.gold, fontSize: 20, width: 28, textAlign: 'center' },
  rowText: { flex: 1, gap: 4 },
  rowLabel: { color: colors.ink, fontSize: 14, fontWeight: '600' },
  rowHint: { color: colors.muted, fontSize: 11 },
  arrow: { color: colors.gold, fontSize: 23, paddingHorizontal: 3 },
  help: { paddingTop: 10, gap: 6 },
  helpTitle: { color: colors.ink, fontFamily: 'Georgia', fontSize: 19 },
  helpText: { color: colors.muted, fontSize: 13, lineHeight: 20 },
});
