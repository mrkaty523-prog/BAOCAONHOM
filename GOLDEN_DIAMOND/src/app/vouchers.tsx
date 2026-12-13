import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { BackButton, BrandHeader, Button, colors, Page, SectionTitle } from '@/components/ui';
import * as api from '@/services/api';
import { getVoucherDescription } from '@/services/vouchers';
import type { Voucher } from '@/types/store';

/** Hiển thị ưu đãi đang phát hành; khách chọn dùng sẽ chuyển sang giỏ để kiểm tra điều kiện và áp mã. */
export default function VouchersScreen() {
  const [vouchers, setVouchers] = useState<Voucher[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void api.getVouchers()
      .then((availableVouchers) => {
        if (active) setVouchers(availableVouchers);
      })
      .catch((loadError: unknown) => {
        if (active) setError(loadError instanceof Error ? loadError.message : String(loadError));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  return (
    <Page>
      <BrandHeader subtitle="ĐẶC QUYỀN THÀNH VIÊN" right={<BackButton />} />
      <SectionTitle title="Voucher của bạn" />
      <Text style={styles.intro}>Chọn ưu đãi rồi áp dụng mã trong giỏ hàng. Hệ thống sẽ kiểm tra điều kiện lần nữa khi tạo đơn.</Text>
      {loading && <Text style={styles.details}>Đang tải voucher…</Text>}
      {error && <Text style={styles.details}>Không tải được voucher: {error}</Text>}
      {!loading && !error && vouchers.length === 0 && <Text style={styles.details}>Hiện chưa có voucher đang phát hành.</Text>}
      {vouchers.map((voucher) => (
        <View key={voucher.id} style={styles.voucher}>
          <View style={styles.voucherHead}>
            <Text style={styles.discount}>
              {voucher.discount_type === 'percent' ? `−${voucher.discount_value}%` : `−${Math.round(voucher.discount_value).toLocaleString('vi-VN')}đ`}
            </Text>
            <Text style={styles.active}>ĐANG PHÁT HÀNH</Text>
          </View>
          <Text style={styles.name}>{voucher.name}</Text>
          <Text style={styles.details}>{getVoucherDescription(voucher)}</Text>
          {voucher.expires_at && (
            <Text style={styles.details}>Hết hạn: {new Date(voucher.expires_at).toLocaleDateString('vi-VN')}</Text>
          )}
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push({ pathname: '/cart', params: { voucherCode: voucher.code } })}
            style={styles.codeButton}>
            <Text style={styles.code}>{voucher.code}</Text>
            <Text style={styles.use}>DÙNG VOUCHER →</Text>
          </Pressable>
        </View>
      ))}
      <Button title="ĐẾN GIỎ HÀNG" secondary onPress={() => router.push('/cart')} />
    </Page>
  );
}

// Style phần mô tả điều kiện, thẻ voucher và hàng chứa mã/nút chuyển sang giỏ.
const styles = StyleSheet.create({
  intro: { color: colors.muted, fontSize: 13, lineHeight: 20 },
  voucher: { backgroundColor: colors.surface, borderRadius: 10, borderWidth: 1, borderColor: colors.line, padding: 18, gap: 12 },
  voucherHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  discount: { color: colors.gold, fontSize: 30, fontFamily: 'Georgia' },
  active: { color: '#427A56', fontSize: 9, letterSpacing: 1, fontWeight: '700' },
  name: { color: colors.ink, fontSize: 17, fontWeight: '600' },
  details: { color: colors.muted, fontSize: 13, lineHeight: 19 },
  codeButton: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderTopWidth: 1, borderColor: colors.line, paddingTop: 13 },
  code: { color: colors.ink, fontWeight: '700', letterSpacing: 1.2 },
  use: { color: colors.gold, fontSize: 10, fontWeight: '700', letterSpacing: 0.6 },
});
