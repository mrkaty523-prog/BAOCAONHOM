

/**
 * Import file này nạp font CSS cho web; sau đó use-theme đọc Colors theo chế độ sáng/tối.
 * Component chọn Fonts và Spacing từ cùng cấu hình để tạo kiểu chữ/khoảng cách nhất quán;
 * Platform.select trả cấu hình phù hợp iOS, Android hoặc web ngay khi module được nạp.
 */
import '@/global.css';

import { Platform } from 'react-native';


/** Hai bảng màu theo chế độ; useTheme trả về đúng một bảng cho component đang render. */
export const Colors = {
  light: {
    text: '#000000',
    background: '#ffffff',
    backgroundElement: '#F0F0F3',
    backgroundSelected: '#E0E1E6',
    textSecondary: '#60646C',
  },
  dark: {
    text: '#ffffff',
    background: '#000000',
    backgroundElement: '#212225',
    backgroundSelected: '#2E3135',
    textSecondary: '#B0B4BA',
  },
} as const;


// ThemeColor được suy ra từ hai palette để component chỉ được yêu cầu màu có ở cả sáng lẫn tối.
export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;


// Khi import, chọn tên font theo nền tảng; trình duyệt dùng biến CSS được nạp ở đầu file.
export const Fonts = Platform.select({
  ios: {
    
    sans: 'system-ui',
    
    serif: 'ui-serif',
    
    rounded: 'ui-rounded',
    
    mono: 'ui-monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: 'var(--font-display)',
    serif: 'var(--font-serif)',
    rounded: 'var(--font-rounded)',
    mono: 'var(--font-mono)',
  },
});


// Các component đọc cùng thang đo này để khoảng cách đồng nhất trên các màn hình.
export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;


/** Khoảng đệm dưới tab theo hệ điều hành để màn hình cuộn không bị thanh điều hướng che. */
export const BottomTabInset = Platform.select({ ios: 50, android: 80 }) ?? 0;
/** Chiều rộng nội dung tối đa trên màn hình lớn, giúp trang không bị kéo quá rộng. */
export const MaxContentWidth = 800;
