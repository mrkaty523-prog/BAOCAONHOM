/**
 * Khi được render, ThemedView đọc palette qua useTheme, dùng type để chọn nền mặc định,
 * rồi áp style và props còn lại từ màn gọi trước khi trả View ra giao diện.
 */
import { View, type ViewProps } from 'react-native';

import { ThemeColor } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';


/** Props View gốc cộng màu nền sáng/tối tùy chọn hoặc loại nền trong theme. */
export type ThemedViewProps = ViewProps & {
  lightColor?: string;
  darkColor?: string;
  type?: ThemeColor;
};


/** Khung View chọn màu nền theo theme; style truyền vào ghi đè màu mặc định nếu cần. */
export function ThemedView({ style, lightColor, darkColor, type, ...otherProps }: ThemedViewProps) {
  const theme = useTheme();

  // type chọn màu nền trong palette hiện hành; style truyền vào được áp sau để ghi đè khi cần.
  return <View style={[{ backgroundColor: theme[type ?? 'background'] }, style]} {...otherProps} />;
}
