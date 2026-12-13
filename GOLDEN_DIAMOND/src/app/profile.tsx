import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, StyleSheet, Text } from 'react-native';

import { BackButton, BrandHeader, Button, colors, Input, Page, SectionTitle } from '@/components/ui';
import { useStore } from '@/context/store-context';

/** Hồ sơ giao hàng được lưu theo tài khoản để tự điền tên, điện thoại và địa chỉ ở lần mua sau. */
export default function ProfileScreen() {
  const { user, updateProfile } = useStore();
  const [name, setName] = useState(user?.name ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [address, setAddress] = useState(user?.address ?? '');
  const [saving, setSaving] = useState(false);

  const save = async () => {
    const cleanName = name.trim();
    const cleanPhone = phone.trim();
    const cleanAddress = address.trim();
    if (cleanName.length < 2 || cleanName.length > 80) {
      Alert.alert('Kiểm tra họ tên', 'Họ tên cần có từ 2 đến 80 ký tự.');
      return;
    }
    const phoneDigits = cleanPhone.replace(/[\s().-]/g, '');
    if (cleanPhone && !/^(?:0\d{8,10}|0084\d{8,10}|\+\d{8,15})$/.test(phoneDigits)) {
      Alert.alert('Kiểm tra số điện thoại', 'Nhập số Việt Nam 9–11 số hoặc số quốc tế bắt đầu bằng +.');
      return;
    }
    if (cleanAddress && (cleanAddress.length < 8 || cleanAddress.length > 300)) {
      Alert.alert('Kiểm tra địa chỉ', 'Địa chỉ cần từ 8 đến 300 ký tự.');
      return;
    }

    setSaving(true);
    try {
      await updateProfile({ name: cleanName, phone: cleanPhone, address: cleanAddress });
      Alert.alert('Đã lưu hồ sơ', 'Thông tin sẽ được dùng để điền sẵn khi đặt hàng.');
      router.back();
    } catch (error) {
      Alert.alert('Không thể lưu hồ sơ', error instanceof Error ? error.message : 'Vui lòng thử lại.');
    } finally {
      setSaving(false);
    }
  };

  if (!user) {
    return (
      <Page>
        <BrandHeader subtitle="HỒ SƠ CỦA BẠN" right={<BackButton />} />
        <Text style={styles.notice}>Đăng nhập để quản lý thông tin giao hàng.</Text>
        <Button title="ĐĂNG NHẬP" onPress={() => router.push('/auth')} />
      </Page>
    );
  }

  return (
    <Page>
      <BrandHeader subtitle="HỒ SƠ CỦA BẠN" right={<BackButton />} />
      <SectionTitle title="Thông tin cá nhân" />
      <Text style={styles.help}>Cập nhật một lần để Serena tự điền thông tin nhận hàng trong các đơn tiếp theo.</Text>
      <Text style={styles.label}>Họ và tên người nhận</Text>
      <Input value={name} onChangeText={setName} placeholder="Họ và tên" maxLength={80} autoComplete="name" />
      <Text style={styles.label}>Số điện thoại</Text>
      <Input value={phone} onChangeText={setPhone} placeholder="Ví dụ: 0901234567" keyboardType="phone-pad" maxLength={30} autoComplete="tel" />
      <Text style={styles.label}>Địa chỉ nhận hàng</Text>
      <Input
        value={address}
        onChangeText={setAddress}
        placeholder="Số nhà, đường, phường/xã, quận/huyện, tỉnh/thành"
        multiline
        maxLength={300}
        style={styles.address}
      />
      <Text style={styles.email}>Email tài khoản: {user.email}</Text>
      <Button title={saving ? 'ĐANG LƯU…' : 'LƯU THÔNG TIN'} onPress={() => void save()} disabled={saving} />
    </Page>
  );
}

// Style nhãn, phần trợ giúp, vùng nhập địa chỉ và thông báo cần đăng nhập.
const styles = StyleSheet.create({
  help: { color: colors.muted, fontSize: 13, lineHeight: 20 },
  label: { color: colors.ink, fontSize: 13, fontWeight: '600', marginBottom: -12 },
  address: { minHeight: 110, textAlignVertical: 'top', paddingTop: 12 },
  email: { color: colors.muted, fontSize: 12 },
  notice: { color: colors.muted, lineHeight: 22 },
});
