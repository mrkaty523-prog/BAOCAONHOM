/**
 * Khi được render, ThemedText gọi useTheme để lấy palette hiện tại, chọn kiểu chữ qua type
 * và chọn màu qua themeColor. Style/props từ nơi gọi được ghép sau để có thể tùy chỉnh kết quả.
 */
import { Platform, StyleSheet, Text, type TextProps } from 'react-native';

import { Fonts, ThemeColor } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';


/** Props Text gốc cộng kiểu typography và khóa màu được định nghĩa trong palette. */
export type ThemedTextProps = TextProps & {
  type?: 'default' | 'title' | 'small' | 'smallBold' | 'subtitle' | 'link' | 'linkPrimary' | 'code';
  themeColor?: ThemeColor;
};


/** Text dùng màu theme mặc định; style của màn gọi được áp cuối để có thể tinh chỉnh. */
export function ThemedText({ style, type = 'default', themeColor, ...rest }: ThemedTextProps) {
  const theme = useTheme();

  // Mỗi render chọn màu từ theme, kiểu chữ từ type; style/props của nơi gọi được áp sau để có thể tùy chỉnh.
  return <Text style={[{ color: theme[themeColor ?? 'text'] }, styles[type], style]} {...rest} />;
}


// Bộ kiểu chữ dùng chung; mỗi khóa tương ứng với một giá trị type trong ThemedTextProps.
const styles = StyleSheet.create({
  small: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: 500,
  },
  smallBold: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: 700,
  },
  default: {
    fontSize: 16,
    lineHeight: 24,
    fontWeight: 500,
  },
  title: {
    fontSize: 48,
    fontWeight: 600,
    lineHeight: 52,
  },
  subtitle: {
    fontSize: 32,
    lineHeight: 44,
    fontWeight: 600,
  },
  link: {
    lineHeight: 30,
    fontSize: 14,
  },
  linkPrimary: {
    lineHeight: 30,
    fontSize: 14,
    color: '#3c87f7',
  },
  code: {
    fontFamily: Fonts.mono,
    fontWeight: Platform.select({ android: 700 }) ?? 500,
    fontSize: 12,
  },
});
