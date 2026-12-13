/**
 * Bản web nối React với Appearance: mỗi component đăng ký listener khi mount,
 * React đọc snapshot theme để render, và cleanup listener khi component unmount.
 */
import { useSyncExternalStore } from 'react';
import { Appearance } from 'react-native';


function subscribe(onStoreChange: () => void) {
  // Listener báo React đọc lại snapshot; hàm trả về được React gọi để gỡ đăng ký.
  const subscription = Appearance.addChangeListener(onStoreChange);
  return () => subscription.remove();
}


/** Hook web đăng ký Appearance bằng useSyncExternalStore để React theo dõi thay đổi theme. */
export function useColorScheme() {
  // useSyncExternalStore đồng bộ theme với nguồn Appearance; lần render phía server mặc định light.
  return useSyncExternalStore(subscribe, Appearance.getColorScheme, () => 'light');
}
