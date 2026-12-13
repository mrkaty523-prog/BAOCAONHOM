/**
 * Màn hình quản lý banner khuyến mãi: tải danh sách riêng cho admin, tạo/sửa/xóa
 * nội dung và tải ảnh đã chọn lên trước khi lưu đường dẫn. Form và trạng thái
 * bật/tắt chỉ điều khiển giao diện; API quyết định quyền và trạng thái banner thật.
 */
import { useCallback, useEffect, useState } from 'react';
import * as ImagePicker from 'expo-image-picker';
import type { ImagePickerAsset } from 'expo-image-picker';
import { router } from 'expo-router';
import { Alert, Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { BackButton, BrandHeader, Button, colors, Input, Page, ProductImage, SectionTitle } from '@/components/ui';
import { useStore } from '@/context/store-context';
import * as api from '@/services/api';
import type { CampaignBanner } from '@/types/store';

/** Bản nháp chỉ chứa trường có thể sửa; id và mốc thời gian do service quản lý. */
type BannerDraft = Omit<CampaignBanner, 'id' | 'created_at' | 'updated_at'>;

/** Giá trị ban đầu để mở form tạo mới và xóa trạng thái đang chỉnh sửa. */
const blankDraft: BannerDraft = {
  title: '',
  message: '',
  image_url: '',
  action_label: 'Xem ưu đãi',
  action_path: '/vouchers',
  active: true,
};

/** Chỉ cho phép các route nội bộ mà ứng dụng hỗ trợ làm đích cho nút banner. */
const actionOptions: { path: BannerDraft['action_path']; label: string }[] = [
  { path: '/vouchers', label: 'Voucher' },
  { path: '/search', label: 'Sản phẩm' },
  { path: '/cart', label: 'Giỏ hàng' },
  { path: '/', label: 'Trang chủ' },
  { path: '', label: 'Không có nút' },
];

/** Điều phối quyền admin, form banner, upload ảnh và danh sách banner hiện có. */
export default function AdminBannersScreen() {
  const { isAdmin } = useStore();
  // State form tách ảnh vừa chọn khỏi URL đã lưu để có thể preview và chỉ upload khi bấm lưu.
  const [banners, setBanners] = useState<CampaignBanner[]>([]);
  const [draft, setDraft] = useState<BannerDraft>(blankDraft);
  const [selectedImage, setSelectedImage] = useState<ImagePickerAsset | null>(null);
  const [editingId, setEditingId] = useState<string | undefined>();
  // Trạng thái riêng cho tải, lưu, mở thư viện và xóa giúp mỗi nút phản hồi đúng thao tác đang chạy.
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [pickingImage, setPickingImage] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  /** Tải lại danh sách sau lưu/xóa; không gọi endpoint quản trị nếu phiên không có quyền. */
  const loadBanners = useCallback(async () => {
    if (!isAdmin) return;
    try {
      setBanners(await api.getAdminBanners());
      setError(null);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : String(loadError));
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  // Tải ban đầu; biến active ngăn response cũ cập nhật state sau khi rời màn hình hoặc mất quyền.
  useEffect(() => {
    if (!isAdmin) return;
    let active = true;
    void api.getAdminBanners()
      .then((items) => {
        if (active) {
          setBanners(items);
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

  /** Quay form về chế độ tạo mới, bỏ ảnh preview và xóa id đang sửa. */
  const resetForm = () => {
    setDraft(blankDraft);
    setSelectedImage(null);
    setEditingId(undefined);
  };

  /** Mở thư viện ảnh của thiết bị và giữ asset cục bộ để preview trước khi upload. */
  const pickImage = async () => {
    setPickingImage(true);
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: false,
        quality: 0.8,
        preferredAssetRepresentationMode: ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Compatible,
      });
      if (!result.canceled && result.assets[0]) setSelectedImage(result.assets[0]);
    } catch (pickError) {
      Alert.alert('Không mở được thư viện ảnh', pickError instanceof Error ? pickError.message : 'Vui lòng thử lại.');
    } finally {
      setPickingImage(false);
    }
  };

  /**
   * Kiểm tra nội dung trước, upload ảnh mới nếu có, rồi tạo/cập nhật banner.
   * Nếu lưu banner lỗi sau upload, giữ URL ảnh đã upload trong form để có thể thử lại.
   */
  const save = async () => {
    const title = draft.title.trim();
    const message = draft.message.trim();
    const savedImage = draft.image_url.trim();
    if (title.length < 2 || title.length > 120 || message.length > 500) {
      Alert.alert('Thông tin chưa hợp lệ', 'Tiêu đề cần 2–120 ký tự, nội dung tối đa 500 ký tự.');
      return;
    }
    if (!selectedImage && !/^https?:\/\//i.test(savedImage) && !/^\/uploads\/banners\/[a-f0-9]{32}\.(?:jpg|png|webp)$/i.test(savedImage)) {
      Alert.alert('Thiếu ảnh banner', 'Hãy chọn ảnh JPEG, PNG hoặc WebP cho banner.');
      return;
    }
    setSaving(true);
    let uploadedImageUrl: string | null = null;
    try {
      const imageUrl = selectedImage ? await api.uploadBannerImage(selectedImage) : savedImage;
      if (selectedImage) uploadedImageUrl = imageUrl;
      await api.saveBanner({ ...draft, id: editingId, title, message, image_url: imageUrl });
      resetForm();
      await loadBanners();
    } catch (saveError) {
      if (uploadedImageUrl) {
        const savedUrl = uploadedImageUrl;
        setDraft((current) => ({ ...current, image_url: savedUrl }));
        setSelectedImage(null);
      }
      Alert.alert('Không thể lưu banner', saveError instanceof Error ? saveError.message : 'Vui lòng thử lại.');
    } finally {
      setSaving(false);
    }
  };

  /** Chép banner đã chọn vào form; không tải lại ảnh nếu người dùng chưa chọn ảnh thay thế. */
  const edit = (banner: CampaignBanner) => {
    setEditingId(banner.id);
    setDraft({
      title: banner.title,
      message: banner.message,
      image_url: banner.image_url,
      action_label: banner.action_label,
      action_path: banner.action_path,
      active: banner.active,
    });
    setSelectedImage(null);
  };

  /** Yêu cầu xác nhận xóa theo dialog phù hợp nền tảng rồi tải lại danh sách sau kết quả API. */
  const remove = (banner: CampaignBanner) => {
    const performDelete = async () => {
      setDeletingId(banner.id);
      try {
        await api.deleteBanner(banner.id);
        await loadBanners();
      } catch (deleteError) {
        const message = deleteError instanceof Error ? deleteError.message : 'Vui lòng thử lại.';
        if (Platform.OS === 'web') window.alert(`Không thể xóa banner\n${message}`);
        else Alert.alert('Không thể xóa banner', message);
      } finally {
        setDeletingId(null);
      }
    };
    const question = `Xóa banner “${banner.title}”?`;
    if (Platform.OS === 'web') {
      if (window.confirm(question)) void performDelete();
      return;
    }
    Alert.alert('Xóa banner?', question, [
      { text: 'Hủy', style: 'cancel' },
      { text: 'Xóa', style: 'destructive', onPress: () => void performDelete() },
    ]);
  };

  // Đây chỉ là chặn hiển thị; endpoint admin vẫn phải tự xác minh quyền trên server.
  if (!isAdmin) {
    return <Page><BrandHeader subtitle="QUẢN LÝ BANNER" right={<BackButton />} /><Text style={styles.copy}>Khu vực này chỉ dành cho quản trị viên.</Text></Page>;
  }

  // Giao diện gồm form preview/chỉnh sửa ở trên và trạng thái rỗng/lỗi/danh sách ở dưới.
  return (
    <Page>
      <BrandHeader subtitle="QUẢN LÝ KHUYẾN MÃI" right={<BackButton />} />
      <SectionTitle title="Banner bật khi mở ứng dụng" />
      <Text style={styles.copy}>Chỉ một banner được bật cùng lúc. Banner đang bật sẽ hiện mỗi lần khách mở app; khách có thể đóng để tiếp tục.</Text>
      <View style={styles.panel}>
        <Text style={styles.title}>{editingId ? 'Chỉnh sửa banner' : 'Thêm banner mới'}</Text>
        {(selectedImage || draft.image_url) ? (
          <ProductImage uri={selectedImage?.uri ?? draft.image_url} height={180} />
        ) : (
          <View style={styles.emptyImage}><Text style={styles.copy}>Chưa chọn ảnh banner</Text></View>
        )}
        <Button title={pickingImage ? 'ĐANG MỞ THƯ VIỆN…' : selectedImage || draft.image_url ? 'CHỌN ẢNH KHÁC' : 'CHỌN ẢNH BANNER'} secondary onPress={() => void pickImage()} disabled={pickingImage || saving} />
        <Text style={styles.help}>Ảnh JPEG, PNG hoặc WebP, tối đa 10 MB.</Text>
        <Input value={draft.title} onChangeText={(title) => setDraft((current) => ({ ...current, title }))} placeholder="Tiêu đề banner" maxLength={120} />
        <Input value={draft.message} onChangeText={(message) => setDraft((current) => ({ ...current, message }))} placeholder="Nội dung giới thiệu" maxLength={500} multiline style={styles.message} />
        <Input value={draft.action_label} onChangeText={(action_label) => setDraft((current) => ({ ...current, action_label }))} placeholder="Chữ trên nút (có thể bỏ trống)" maxLength={40} />
        <Text style={styles.label}>Nút sẽ mở:</Text>
        <View style={styles.options}>
          {actionOptions.map((option) => (
            <Pressable key={option.path || 'none'} onPress={() => setDraft((current) => ({ ...current, action_path: option.path }))} style={[styles.chip, draft.action_path === option.path && styles.selectedChip]}>
              <Text style={[styles.chipText, draft.action_path === option.path && styles.selectedText]}>{option.label}</Text>
            </Pressable>
          ))}
        </View>
        <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: draft.active }} onPress={() => setDraft((current) => ({ ...current, active: !current.active }))}>
          <Text style={styles.copy}>{draft.active ? '☑' : '□'}  Bật banner (banner đang bật khác sẽ tự tắt)</Text>
        </Pressable>
        <Button title={saving ? selectedImage ? 'ĐANG TẢI ẢNH & LƯU…' : 'ĐANG LƯU…' : editingId ? 'LƯU THAY ĐỔI' : 'THÊM BANNER'} onPress={() => void save()} disabled={saving} />
        {editingId && <Button title="HỦY CHỈNH SỬA" secondary onPress={resetForm} />}
      </View>
      <SectionTitle title={`Danh sách · ${banners.length}`} />
      {loading && <Text style={styles.copy}>Đang tải banner…</Text>}
      {error && <Text style={styles.error}>Không tải được banner: {error}</Text>}
      {!loading && !error && banners.length === 0 && <Text style={styles.copy}>Chưa có banner nào.</Text>}
      {banners.map((banner) => (
        <View key={banner.id} style={styles.card}>
          <ProductImage uri={banner.image_url} height={150} />
          <Text style={styles.title}>{banner.title}</Text>
          {banner.message ? <Text style={styles.copy}>{banner.message}</Text> : null}
          <Text style={banner.active ? styles.enabled : styles.copy}>{banner.active ? 'ĐANG HIỆN KHI MỞ APP' : 'ĐANG TẮT'}</Text>
          <View style={styles.actions}>
            <Pressable accessibilityRole="button" onPress={() => edit(banner)}><Text style={styles.edit}>Sửa</Text></Pressable>
            <Pressable accessibilityRole="button" disabled={deletingId === banner.id} onPress={() => remove(banner)}>
              <Text style={styles.delete}>{deletingId === banner.id ? 'Đang xóa…' : 'Xóa'}</Text>
            </Pressable>
          </View>
        </View>
      ))}
      <Button title="QUAY LẠI QUẢN TRỊ" secondary onPress={() => router.back()} />
    </Page>
  );
}

// Nhóm style cho panel nhập liệu, trạng thái ảnh rỗng, thẻ danh sách và các nút thao tác.
const styles = StyleSheet.create({
  panel: { padding: 14, gap: 10, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, borderRadius: 6 },
  card: { padding: 12, gap: 8, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, borderRadius: 6 },
  emptyImage: { height: 150, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.paleGold },
  title: { color: colors.ink, fontSize: 16, fontWeight: '700' },
  copy: { color: colors.muted, fontSize: 13, lineHeight: 20 },
  help: { color: colors.muted, fontSize: 11 },
  error: { color: '#9B453E', fontSize: 13, lineHeight: 20 },
  message: { minHeight: 90, textAlignVertical: 'top', paddingTop: 12 },
  label: { color: colors.ink, fontSize: 13, fontWeight: '600' },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  chip: { paddingHorizontal: 10, paddingVertical: 8, borderRadius: 16, borderWidth: 1, borderColor: colors.line },
  selectedChip: { backgroundColor: colors.dark, borderColor: colors.dark },
  chipText: { color: colors.muted, fontSize: 11 },
  selectedText: { color: colors.surface },
  enabled: { color: '#427A56', fontSize: 11, fontWeight: '700' },
  actions: { flexDirection: 'row', gap: 20 },
  edit: { color: colors.gold, fontWeight: '700', paddingVertical: 6 },
  delete: { color: '#9B453E', fontWeight: '700', paddingVertical: 6 },
});
