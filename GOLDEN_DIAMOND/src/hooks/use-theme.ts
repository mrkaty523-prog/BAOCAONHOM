

/**
 * Component gọi hook này để lấy toàn bộ palette: useColorScheme đọc theme hiện tại,
 * sau đó hook chọn bảng dark nếu đúng dark, còn light/null thì dùng bảng light.
 */
import { Colors } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';


/** Chuyển kết quả useColorScheme thành palette sáng/tối, mặc định sáng nếu scheme chưa rõ. */
export function useTheme() {
  const scheme = useColorScheme();
  const theme = scheme === 'dark' ? 'dark' : 'light';

  return Colors[theme];
}
