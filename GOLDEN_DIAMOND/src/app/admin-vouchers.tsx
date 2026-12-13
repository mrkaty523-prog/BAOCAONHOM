/**
 * Màn hình admin phát hành và quản lý voucher. Form giữ số liệu dưới dạng chuỗi
 * để người dùng nhập liệu tự nhiên; trước khi gọi API, màn hình chuyển sang số,
 * chuẩn hóa mã và kiểm tra điều kiện cơ bản. Backend vẫn là nơi xác minh cuối.
 */
import { useCallback, useEffect, useState } from 'react';
import { Alert, Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { BackButton, BrandHeader, Button, colors, formatPrice, Input, Page, SectionTitle } from '@/components/ui';
import { useStore } from '@/context/store-context';
import * as api from '@/services/api';
import { getVoucherDescription } from '@/services/vouchers';
import type { Voucher } from '@/types/store';

/** Kiểu form nhập liệu: các số và ngày là string cho tới lúc kiểm tra/lưu. */
type VoucherDraft = {
  code: string;
  name: string;
  discount_type: 'percent' | 'fixed';
  discount_value: string;
  min_subtotal: string;
  max_discount: string;
  expires_at: string;
  active: boolean;
};

/** Giá trị form tạo mới; mặc định phần trăm, đơn tối thiểu bằng 0 và đang phát hành. */
const blankDraft: VoucherDraft = {
  code: '',
  name: '',
  discount_type: 'percent',
  discount_value: '',
  min_subtotal: '0',
  max_discount: '',
  expires_at: '',
  active: true,
};

/** Chuyển voucher đã lưu về giá trị form, đổi số/ngày thành chuỗi hiển thị. */
const toDraft = (voucher: Voucher): VoucherDraft => ({
  code: voucher.code,
  name: voucher.name,
  discount_type: voucher.discount_type,
  discount_value: String(voucher.discount_value),
  min_subtotal: String(voucher.min_subtotal),
  max_discount: voucher.max_discount === null ? '' : String(voucher.max_discount),
  expires_at: voucher.expires_at ? voucher.expires_at.slice(0, 10) : '',
  active: voucher.active,
});

/** Nạp voucher cho admin, xác thực dữ liệu form và điều phối CRUD qua API service. */
export default function AdminVouchersScreen() {
  const { isAdmin } = useStore();
  // State danh sách và form tách khỏi trạng thái tải/lưu/xóa để UI khóa đúng thao tác.
  const [vouchers, setVouchers] = useState<Voucher[]>([]);
  const [draft, setDraft] = useState<VoucherDraft>(blankDraft);
  const [editingId, setEditingId] = useState<string | undefined>();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  /** Tải danh sách quản trị sau khi tạo, sửa hoặc xóa thành công. */
  const loadVouchers = useCallback(async () => {
    if (!isAdmin) return;
    try {
      setVouchers(await api.getVouchers(true));
      setError(null);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : String(loadError));
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  // Tải lần đầu; active bảo vệ component khỏi response đến trễ sau khi route bị đóng.
  useEffect(() => {
    if (!isAdmin) return;
    let active = true;
    void api.getVouchers(true)
      .then((items) => {
        if (active) {
          setVouchers(items);
          setError(null);
        }
      })
      .catch((loadError: unknown) => {
        if (active) setError(loadError instanceof Error ? loadError.message : String(loadError));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [isAdmin]);

  /** Bỏ chế độ sửa và khôi phục form về mặc định tạo voucher mới. */
  const resetForm = () => {
    setEditingId(undefined);
    setDraft(blankDraft);
  };

  /**
   * Chuyển chuỗi nhập thành số, phân tích ngày hết hạn và chặn giá trị không hợp lệ
   * trước khi gửi payload. API còn xác minh mã, quyền và điều kiện nghiệp vụ.
   */
  const save = async () => {
    const discountValue = Number(draft.discount_value);
    const minSubtotal = Number(draft.min_subtotal);
    const maxDiscount = draft.max_discount.trim() ? Number(draft.max_discount) : null;
    let expiresAt: string | null = null;
    if (draft.expires_at.trim()) {
      const parsed = new Date(`${draft.expires_at.trim()}T23:59:59`);
      if (Number.isNaN(parsed.getTime())) {
        Alert.alert('Ngày hết hạn không hợp lệ', 'Nhập ngày theo định dạng YYYY-MM-DD.');
        return;
      }
      expiresAt = parsed.toISOString();
    }
    if (!Number.isFinite(discountValue) || discountValue <= 0 || !Number.isFinite(minSubtotal) || minSubtotal < 0 ||
      (maxDiscount !== null && (!Number.isFinite(maxDiscount) || maxDiscount <= 0))) {
      Alert.alert('Thông tin chưa hợp lệ', 'Kiểm tra giá trị giảm, đơn tối thiểu và mức giảm tối đa.');
      return;
    }
    setSaving(true);
    try {
      await api.saveVoucher({
        id: editingId,
        code: draft.code.trim().toUpperCase(),
        name: draft.name.trim(),
        discount_type: draft.discount_type,
        discount_value: discountValue,
        min_subtotal: minSubtotal,
        max_discount: maxDiscount,
        expires_at: expiresAt,
        active: draft.active,
      });
      resetForm();
      await loadVouchers();
    } catch (saveError) {
      Alert.alert('Không thể lưu voucher', saveError instanceof Error ? saveError.message : 'Vui lòng thử lại.');
    } finally {
      setSaving(false);
    }
  };

  /** Xác nhận xóa qua dialog web/native, hiển thị lỗi và làm mới danh sách sau kết quả. */
  const remove = (voucher: Voucher) => {
    const performDelete = async () => {
      setDeletingId(voucher.id);
      try {
        await api.deleteVoucher(voucher.id);
        await loadVouchers();
      } catch (deleteError) {
        const message = deleteError instanceof Error ? deleteError.message : 'Vui lòng thử lại.';
        if (Platform.OS === 'web') window.alert(`Không thể xóa voucher\n${message}`);
        else Alert.alert('Không thể xóa voucher', message);
      } finally {
        setDeletingId(null);
      }
    };
    const question = `Xóa voucher ${voucher.code}?`;
    if (Platform.OS === 'web') {
      if (window.confirm(question)) void performDelete();
      return;
    }
    Alert.alert('Xóa voucher?', question, [
      { text: 'Hủy', style: 'cancel' },
      { text: 'Xóa', style: 'destructive', onPress: () => void performDelete() },
    ]);
  };

  // Không hiển thị công cụ quản trị cho khách; đây không thay thế kiểm tra quyền của API.
  if (!isAdmin) {
    return <Page><BrandHeader subtitle="QUẢN LÝ VOUCHER" right={<BackButton />} /><Text style={styles.copy}>Khu vực này chỉ dành cho quản trị viên.</Text></Page>;
  }

  // Form tạo/sửa dùng chung; bên dưới hiển thị trạng thái tải, lỗi, rỗng hoặc các voucher.
  return (
    <Page>
      <BrandHeader subtitle="QUẢN LÝ KHUYẾN MÃI" right={<BackButton />} />
      <SectionTitle title="Voucher" />
      <Text style={styles.copy}>Tạo mã giảm giá; hệ thống sẽ kiểm tra trạng thái, thời hạn và giá trị đơn ở máy chủ khi khách đặt hàng.</Text>
      <View style={styles.panel}>
        <Text style={styles.title}>{editingId ? 'Chỉnh sửa voucher' : 'Thêm voucher mới'}</Text>
        <Input value={draft.code} onChangeText={(code) => setDraft((current) => ({ ...current, code }))} placeholder="Mã voucher (VD: SERENA10)" autoCapitalize="characters" maxLength={40} />
        <Input value={draft.name} onChangeText={(name) => setDraft((current) => ({ ...current, name }))} placeholder="Tên ưu đãi" maxLength={100} />
        <View style={styles.options}>
          {(['percent', 'fixed'] as const).map((discountType) => (
            <Pressable
              key={discountType}
              onPress={() => setDraft((current) => ({
                ...current,
                discount_type: discountType,
                max_discount: discountType === 'fixed' ? '' : current.max_discount,
              }))}
              style={[styles.chip, draft.discount_type === discountType && styles.selectedChip]}>
              <Text style={[styles.chipText, draft.discount_type === discountType && styles.selectedText]}>
                {discountType === 'percent' ? 'Giảm theo %' : 'Giảm số tiền'}
              </Text>
            </Pressable>
          ))}
        </View>
        <Input value={draft.discount_value} onChangeText={(discount_value) => setDraft((current) => ({ ...current, discount_value }))} placeholder={draft.discount_type === 'percent' ? 'Phần trăm giảm' : 'Số tiền giảm (VND)'} keyboardType="numeric" />
        {draft.discount_type === 'percent' && (
          <Input value={draft.max_discount} onChangeText={(max_discount) => setDraft((current) => ({ ...current, max_discount }))} placeholder="Giảm tối đa (VND, bỏ trống nếu không giới hạn)" keyboardType="numeric" />
        )}
        <Input value={draft.min_subtotal} onChangeText={(min_subtotal) => setDraft((current) => ({ ...current, min_subtotal }))} placeholder="Đơn tối thiểu (VND)" keyboardType="numeric" />
        <Input value={draft.expires_at} onChangeText={(expires_at) => setDraft((current) => ({ ...current, expires_at }))} placeholder="Ngày hết hạn YYYY-MM-DD (có thể bỏ trống)" />
        <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: draft.active }} onPress={() => setDraft((current) => ({ ...current, active: !current.active }))}>
          <Text style={styles.copy}>{draft.active ? '☑' : '□'}  Đang phát hành</Text>
        </Pressable>
        <Button title={saving ? 'ĐANG LƯU…' : editingId ? 'LƯU THAY ĐỔI' : 'THÊM VOUCHER'} onPress={() => void save()} disabled={saving} />
        {editingId && <Button title="HỦY CHỈNH SỬA" secondary onPress={resetForm} />}
      </View>
      <SectionTitle title={`Danh sách · ${vouchers.length}`} />
      {loading && <Text style={styles.copy}>Đang tải voucher…</Text>}
      {error && <Text style={styles.error}>Không tải được voucher: {error}</Text>}
      {!loading && !error && vouchers.length === 0 && <Text style={styles.copy}>Chưa có voucher nào.</Text>}
      {vouchers.map((voucher) => (
        <View key={voucher.id} style={styles.card}>
          <View style={styles.row}>
            <Text style={styles.title}>{voucher.name}</Text>
            <Text style={voucher.active ? styles.enabled : styles.disabled}>{voucher.active ? 'ĐANG BẬT' : 'ĐANG TẮT'}</Text>
          </View>
          <Text style={styles.code}>{voucher.code}</Text>
          <Text style={styles.copy}>{getVoucherDescription(voucher)}</Text>
          {voucher.expires_at && <Text style={styles.copy}>Hết hạn {new Date(voucher.expires_at).toLocaleDateString('vi-VN')}</Text>}
          <View style={styles.row}>
            <Pressable accessibilityRole="button" onPress={() => { setEditingId(voucher.id); setDraft(toDraft(voucher)); }}>
              <Text style={styles.edit}>Sửa</Text>
            </Pressable>
            <Pressable accessibilityRole="button" disabled={deletingId === voucher.id} onPress={() => remove(voucher)}>
              <Text style={styles.delete}>{deletingId === voucher.id ? 'Đang xóa…' : 'Xóa'}</Text>
            </Pressable>
            <Text style={styles.copy}>Đơn tối thiểu {formatPrice(voucher.min_subtotal)}</Text>
          </View>
        </View>
      ))}
    </Page>
  );
}

// Style chia cho form voucher, lựa chọn loại giảm, thẻ danh sách và nhãn trạng thái.
const styles = StyleSheet.create({
  panel: { padding: 14, gap: 10, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, borderRadius: 6 },
  card: { padding: 14, gap: 8, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, borderRadius: 6 },
  title: { color: colors.ink, fontSize: 16, fontWeight: '700' },
  copy: { color: colors.muted, fontSize: 13, lineHeight: 20 },
  error: { color: '#9B453E', fontSize: 13, lineHeight: 20 },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 12, paddingVertical: 9, borderRadius: 18, borderWidth: 1, borderColor: colors.line },
  selectedChip: { backgroundColor: colors.dark, borderColor: colors.dark },
  chipText: { color: colors.muted, fontSize: 12 },
  selectedText: { color: colors.surface },
  row: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12 },
  code: { color: colors.gold, fontWeight: '700', letterSpacing: 1 },
  enabled: { color: '#427A56', fontSize: 11, fontWeight: '700' },
  disabled: { color: colors.muted, fontSize: 11, fontWeight: '700' },
  edit: { color: colors.gold, fontWeight: '700', paddingVertical: 6 },
  delete: { color: '#9B453E', fontWeight: '700', paddingVertical: 6 },
});
