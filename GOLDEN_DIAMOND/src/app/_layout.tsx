/**
 * Luồng khởi động: Expo Router mở file này trước các màn hình, tạo StoreProvider để khôi phục
 * phiên đăng nhập/giỏ hàng và chia sẻ dữ liệu qua useStore. Sau đó Stack chọn màn theo URL:
 * nhóm tab là màn chính, sản phẩm/đơn nhận id trên URL, còn đăng nhập/quản trị được mở dạng modal.
 */
import { router, Stack, type Href } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { Button, colors, ProductImage } from '@/components/ui';
import { StoreProvider } from '@/context/store-context';
import * as api from '@/services/api';
import type { CampaignBanner } from '@/types/store';


/** Khai báo provider toàn cục, status bar, popup banner và các route/modal của ứng dụng. */
export default function RootLayout() {
  // Provider bọc Stack để mọi route gọi useStore; Stack sau đó điều hướng sản phẩm, auth, admin và đơn bằng tham số route.
  return (
    <StoreProvider>
      <StatusBar style="dark" />
      <CampaignBannerOnLaunch />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: '#FAF8F3' } }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="product/[id]" options={{ presentation: 'card' }} />
        <Stack.Screen name="auth" options={{ presentation: 'modal' }} />
        <Stack.Screen name="admin" options={{ presentation: 'modal' }} />
        <Stack.Screen name="admin-vouchers" options={{ presentation: 'modal' }} />
        <Stack.Screen name="admin-banners" options={{ presentation: 'modal' }} />
        <Stack.Screen name="orders" options={{ presentation: 'card' }} />
        <Stack.Screen name="orders/[id]" options={{ presentation: 'card' }} />
      </Stack>
    </StoreProvider>
  );
}

/** Tải banner đang hoạt động một lần và hiển thị modal; nút hành động điều hướng tới route đã cấu hình. */
function CampaignBannerOnLaunch() {
  const [banner, setBanner] = useState<CampaignBanner | null>(null);

  useEffect(() => {
    if (!api.isBackendConfigured) return;
    let active = true;
    void api.getActiveBanner()
      .then((activeBanner) => {
        if (active) setBanner(activeBanner);
      })
      .catch((error: unknown) => {
        if (__DEV__) console.warn('Không tải được banner khuyến mãi:', error);
      });
    return () => { active = false; };
  }, []);

  const close = () => setBanner(null);
  const followBanner = () => {
    const destination = banner?.action_path;
    close();
    if (destination) router.push(destination as Href);
  };

  return (
    <Modal visible={Boolean(banner)} transparent animationType="fade" onRequestClose={close}>
      <View style={styles.overlay}>
        <View style={styles.bannerCard}>
          {banner && (
            <>
              <ProductImage uri={banner.image_url} height={220} />
              <Text style={styles.bannerTitle}>{banner.title}</Text>
              {banner.message ? <Text style={styles.bannerMessage}>{banner.message}</Text> : null}
              {banner.action_label && banner.action_path
                ? <Button title={banner.action_label} onPress={followBanner} />
                : null}
              <Pressable accessibilityRole="button" onPress={close} style={styles.closeButton}>
                <Text style={styles.closeText}>Đóng</Text>
              </Pressable>
            </>
          )}
        </View>
      </View>
    </Modal>
  );
}

// Style lớp phủ modal toàn màn hình và thẻ banner căn giữa với nội dung co giãn.
const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.58)', justifyContent: 'center', alignItems: 'center', padding: 20 },
  bannerCard: { width: '100%', maxWidth: 480, padding: 14, gap: 12, borderRadius: 10, backgroundColor: colors.surface },
  bannerTitle: { color: colors.ink, fontSize: 21, fontWeight: '700', textAlign: 'center' },
  bannerMessage: { color: colors.muted, fontSize: 14, lineHeight: 21, textAlign: 'center' },
  closeButton: { alignSelf: 'center', paddingHorizontal: 20, paddingVertical: 8 },
  closeText: { color: colors.muted, fontSize: 13, fontWeight: '600' },
});
