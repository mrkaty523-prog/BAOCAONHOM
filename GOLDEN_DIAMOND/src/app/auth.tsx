/**
 * Route bắt đầu ở chế độ đăng nhập; nút chuyển chế độ sẽ hiện thêm ô tên khi đăng ký.
 * Khi gửi form, submit chuẩn hóa và kiểm tra email/mật khẩu/tên, khóa nút rồi gọi signIn hoặc
 * signUp từ StoreContext. StoreContext gửi yêu cầu backend và lưu token/user trước khi trả về.
 * Thành công thì quay lại màn vừa mở form; lỗi email trùng chuyển sang chế độ đăng nhập,
 * lỗi khác giữ nguyên dữ liệu để thử lại, và finally luôn mở lại nút gửi.
 */
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text } from 'react-native';

import { BackButton, BrandHeader, Button, colors, Input, Page, SectionTitle } from '@/components/ui';
import { isBackendConfigured, useStore } from '@/context/store-context';


/** Biểu mẫu đăng nhập/đăng ký; xác thực đầu vào và chỉ điều hướng sau khi context lưu phiên thành công. */
export default function AuthScreen() {
  const { signIn, signUp } = useStore();
  const [registering, setRegistering] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  // Sau xác thực quay về nơi người dùng vừa bấm đăng nhập; nếu route được mở trực tiếp thì vào nhóm tab chính.
  const continueAfterAuth = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(tabs)');
    }
  };
  // Mỗi lần gửi chuẩn hóa email/tên trước, kiểm tra theo ràng buộc backend rồi gọi đúng action theo chế độ.
  // StoreContext chỉ trả thành công sau khi lưu token/user; khi đó mới điều hướng khỏi form.
  const submit = async () => {
    const normalizedEmail = email.trim();
    const normalizedName = name.trim();
    const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail);
    if (
      !validEmail ||
      password.length < 8 ||
      (registering && (normalizedName.length < 2 || normalizedName.length > 80))
    ) {
      Alert.alert(
        'Kiểm tra thông tin',
        'Nhập email hợp lệ, mật khẩu có ít nhất 8 ký tự và tên đăng ký từ 2 đến 80 ký tự.',
      );
      return;
    }
    // Chặn thao tác gửi lặp trong lúc chờ backend, đồng thời đổi nhãn/nút thành trạng thái đang xử lý.
    setSubmitting(true);
    try {
      if (registering) {
        await signUp(normalizedName, normalizedEmail, password);
      } else {
        await signIn(normalizedEmail, password);
      }
      continueAfterAuth();
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Vui lòng thử lại.';
      // Email đăng ký trùng được đổi sang chế độ đăng nhập; các lỗi khác giữ nguyên form để người dùng thử lại.
      if (registering && message.includes('đã được đăng ký')) {
        setRegistering(false);
        Alert.alert('Email đã tồn tại', 'Hãy đăng nhập bằng email này hoặc dùng email khác để tạo tài khoản.');
      } else {
        Alert.alert('Không thể xác thực', message);
      }
    } finally {
      // Dù request thành công hay thất bại, mở lại nút gửi khi đã xử lý xong.
      setSubmitting(false);
    }
  };

  return (
    <Page>
      <BrandHeader subtitle="CHÀO MỪNG ĐẾN SERENA" right={<BackButton />} />
      <SectionTitle title={registering ? 'Tạo tài khoản' : 'Đăng nhập'} />
      {!isBackendConfigured && (
        <Text style={styles.warning}>
          Cấu hình EXPO_PUBLIC_API_URL trong file .env và chạy BACKEND để bật xác thực.
        </Text>
      )}
      {registering && (
        <Input value={name} onChangeText={setName} placeholder="Họ và tên" autoComplete="name" maxLength={80} />
      )}
      <Input value={email} onChangeText={setEmail} placeholder="Email" autoCapitalize="none" keyboardType="email-address" autoComplete="email" />
      <Input value={password} onChangeText={setPassword} placeholder="Mật khẩu (ít nhất 8 ký tự)" secureTextEntry autoComplete={registering ? 'new-password' : 'current-password'} />
      <Button title={submitting ? 'ĐANG XỬ LÝ…' : registering ? 'TẠO TÀI KHOẢN' : 'ĐĂNG NHẬP'} onPress={submit} disabled={submitting || !isBackendConfigured} />
      <Pressable onPress={() => setRegistering((value) => !value)} style={styles.switch}>
        <Text style={styles.switchText}>
          {registering ? 'Đã có tài khoản? Đăng nhập' : 'Chưa có tài khoản? Đăng ký'}
        </Text>
      </Pressable>
    </Page>
  );
}


// Bố trí khung xác thực, nhãn/trợ giúp và thông báo trạng thái trên form.
const styles = StyleSheet.create({
  warning: { color: colors.muted, backgroundColor: colors.paleGold, padding: 14, fontSize: 13, lineHeight: 20 },
  switch: { alignItems: 'center', paddingVertical: 12 },
  switchText: { color: colors.gold, fontSize: 14 },
});
