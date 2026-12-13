/**
 * Khi component xuất hiện, đọc theme hệ thống để chọn ảnh huy hiệu có độ tương phản phù hợp.
 * Số phiên bản lấy từ package Expo đang chạy và được render cạnh ảnh.
 */
import { version } from 'expo/package.json';
import { Image } from 'expo-image';
import { useColorScheme, StyleSheet } from 'react-native';

import { ThemedText } from './themed-text';
import { ThemedView } from './themed-view';

import { Spacing } from '@/constants/theme';


/** Badge minh họa Expo web; ghép nhãn phiên bản với ảnh logo nhỏ. */
export function WebBadge() {
  const scheme = useColorScheme();

  // Theme đổi thì chọn lại ảnh tương phản; phiên bản được lấy trực tiếp từ package Expo đang cài.
  return (
    <ThemedView style={styles.container}>
      <ThemedText type="code" themeColor="textSecondary" style={styles.versionText}>
        v{version}
      </ThemedText>
      <Image
        source={
          scheme === 'dark'
            ? require('@/assets/images/expo-badge-white.png')
            : require('@/assets/images/expo-badge.png')
        }
        style={styles.badgeImage}
      />
    </ThemedView>
  );
}


// Canh giữa phiên bản Expo và ảnh badge theo cùng khoảng cách theme.
const styles = StyleSheet.create({
  container: {
    padding: Spacing.five,
    alignItems: 'center',
    gap: Spacing.two,
  },
  versionText: {
    textAlign: 'center',
  },
  badgeImage: {
    width: 123,
    aspectRatio: 123 / 24,
  },
});
