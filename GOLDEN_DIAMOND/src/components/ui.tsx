/**
 * Các màn nhập props vào đây để dựng khung trang, tiêu đề, nút, input, sao và ảnh theo cùng kiểu.
 * Component hiển thị giá trị hiện tại; sự kiện bấm/nhập được gọi ngược qua callback của màn.
 * ProductImage còn chuẩn hóa URL tương đối bằng service API trước khi Image tải ảnh.
 */
import { Image } from 'expo-image';
import { router } from 'expo-router';
import type { PropsWithChildren, ReactNode } from 'react';
import {
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
} from 'react-native';

import { resolveImageUrl } from '@/services/api';


/** Palette thương hiệu được các màn hình dùng để thống nhất nền, chữ, đường viền và điểm nhấn. */
export const colors = {
  background: '#FAF8F3',
  surface: '#FFFFFF',
  ink: '#211D18',
  muted: '#827A6D',
  gold: '#B28A45',
  paleGold: '#F2E9D7',
  line: '#E8E2D6',
  dark: '#201C16',
};


// Mọi màn gọi formatter này nhận số tiền; giá được làm tròn, nhóm hàng nghìn theo locale Việt Nam rồi thêm ký hiệu đồng.
export const formatPrice = (amount: number) =>
  `${Math.round(amount).toLocaleString('vi-VN')} ₫`;


// Màn truyền nội dung và footer; Page giữ nội dung trong vùng an toàn/cuộn, đồng thời chừa chỗ cho footer nếu có.
export function Page({ children, footer }: PropsWithChildren<{ footer?: ReactNode }>) {
  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        style={footer ? styles.scrollWithFooter : undefined}
        contentContainerStyle={[styles.page, footer ? styles.pageWithFooter : undefined]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}>
        <View style={styles.maxWidth}>{children}</View>
      </ScrollView>
      {footer}
    </SafeAreaView>
  );
}


// Nhận subtitle và cụm nút tùy chọn từ từng màn, rồi dựng chung một hàng nhận diện thương hiệu.
export function BrandHeader({
  subtitle,
  right,
}: {
  subtitle?: string;
  right?: ReactNode;
}) {
  return (
    <View style={styles.brandHeader}>
      <View style={styles.brandBlock}>
        <Text numberOfLines={1} style={styles.brand}>SERENA</Text>
        <Text numberOfLines={1} style={styles.brandCaption}>
          {subtitle ?? 'JEWELRY · SINCE 1994'}
        </Text>
      </View>
      {right}
    </View>
  );
}


// Quay lại route trước; nếu màn được mở trực tiếp không có lịch sử, về nhóm tab chính.
export function BackButton() {
  return (
    <Pressable
      accessibilityLabel="Quay lại trang trước"
      accessibilityRole="button"
      onPress={() => router.canGoBack() ? router.back() : router.replace('/(tabs)')}
      style={styles.homeButton}>
      <Text style={styles.homeButtonText}>‹  Quay lại</Text>
    </Pressable>
  );
}


// Hiển thị tiêu đề và render action tùy chọn bên phải; action thường là nút làm mới hoặc liên kết xem thêm.
export function SectionTitle({
  title,
  action,
}: {
  title: string;
  action?: ReactNode;
}) {
  return (
    <View style={styles.sectionTitle}>
      <Text style={styles.sectionText}>{title}</Text>
      {action}
    </View>
  );
}


// Chuyển nhấn/disabled/secondary từ nơi gọi thành Pressable có kiểu chung; sự kiện được gọi ngược qua onPress.
export function Button({
  title,
  onPress,
  secondary = false,
  disabled = false,
}: {
  title: string;
  onPress: () => void;
  secondary?: boolean;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={[
        styles.button,
        secondary && styles.secondaryButton,
        disabled && styles.disabledButton,
      ]}>
      <Text style={[styles.buttonText, secondary && styles.secondaryButtonText]}>{title}</Text>
    </Pressable>
  );
}


// Áp style mặc định cho TextInput rồi ghép style và các thuộc tính mà màn hình truyền vào.
export function Input({ style, ...props }: TextInputProps) {
  return (
    <TextInput
      placeholderTextColor={colors.muted}
      style={[styles.input, style]}
      {...props}
    />
  );
}


// Làm tròn và giới hạn rating trong khoảng 0–5, sau đó render sao vàng đã đạt và sao xám còn thiếu.
export function Stars({ rating, size = 14 }: { rating: number; size?: number }) {
  return (
    <Text style={{ color: colors.gold, fontSize: size, letterSpacing: 1 }}>
      {'★'.repeat(Math.max(0, Math.min(5, Math.round(rating))))}
      <Text style={{ color: '#D8D1C4' }}>
        {'★'.repeat(5 - Math.max(0, Math.min(5, Math.round(rating))))}
      </Text>
    </Text>
  );
}


// Chuẩn hóa đường dẫn ảnh tương đối theo host backend trước khi Image tải; URL tuyệt đối được giữ nguyên.
export function ProductImage({ uri, height = 172 }: { uri: string; height?: number }) {
  return (
    <Image
      source={{ uri: resolveImageUrl(uri) }}
      contentFit="cover"
      transition={180}
      style={{ width: '100%', height, backgroundColor: colors.paleGold }}
    />
  );
}


// Các style nền tảng cho khung trang, header thương hiệu, tiêu đề, nút, input và trạng thái disabled.
const styles = StyleSheet.create({
  safeArea: { flex: 1, width: '100%', backgroundColor: colors.background },
  scrollWithFooter: { flex: 1 },
  page: { width: '100%', paddingHorizontal: 20, paddingTop: 24, paddingBottom: 28 },
  pageWithFooter: { paddingBottom: 112 },
  maxWidth: { width: '100%', minWidth: 0, maxWidth: 620, alignSelf: 'center', gap: 20 },
  brandHeader: { width: '100%', minWidth: 0, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  brandBlock: { flex: 1, minWidth: 0 },
  brand: { color: colors.ink, fontSize: 24, letterSpacing: 4, fontWeight: '600' },
  brandCaption: { color: colors.gold, fontSize: 9, letterSpacing: 1.6, marginTop: 2 },
  homeButton: { minHeight: 38, justifyContent: 'center', paddingHorizontal: 10, borderWidth: 1, borderColor: colors.line, borderRadius: 4, backgroundColor: colors.surface },
  homeButtonText: { color: colors.ink, fontSize: 12, fontWeight: '600' },
  sectionTitle: { width: '100%', minWidth: 0, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  sectionText: { color: colors.ink, fontSize: 20, fontFamily: 'Georgia', fontWeight: '500', flexShrink: 1 },
  button: {
    minHeight: 48,
    borderRadius: 4,
    backgroundColor: colors.dark,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
  },
  buttonText: { color: '#FFFDF8', fontWeight: '600', letterSpacing: 0.6 },
  secondaryButton: { backgroundColor: colors.paleGold, borderWidth: 1, borderColor: '#E5D6B8' },
  secondaryButtonText: { color: colors.ink },
  disabledButton: { opacity: 0.5 },
  input: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 4,
    backgroundColor: colors.surface,
    paddingHorizontal: 14,
    color: colors.ink,
    fontSize: 15,
  },
});
