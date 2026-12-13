/**
 * Khi người dùng mở địa chỉ gốc "/", Expo Router render Redirect thay vì dựng nội dung mới.
 * Redirect thay URL sang nhóm tab; từ đó layout tab quyết định mở trang chủ mặc định.
 */
import { Redirect } from 'expo-router';


/** Route gốc chỉ chuyển hướng; nội dung mua sắm được phục vụ bởi nhóm tab. */
export default function IndexRoute() {
  return <Redirect href="/(tabs)" />;
}
