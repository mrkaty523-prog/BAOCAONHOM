import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { IosAuthorizationStatus } from 'expo-notifications';
import { Platform } from 'react-native';

// Khi module được nạp, handler này đăng ký cách Expo trình bày thông báo trong khi app đang mở.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: false,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});


export async function registerForPushNotifications(): Promise<string | null> {
  // Luồng native bắt đầu bằng kiểm tra nền tảng, rồi lấy/quyền thông báo trước khi tạo Expo token.
  if (Platform.OS === 'web') return null;

  // Kiểm tra quyền hiện có; xin quyền chỉ khi chưa được granted/provisional, rồi dừng nếu người dùng vẫn từ chối.
  const permission = await Notifications.getPermissionsAsync();
  const status =
    permission.granted || permission.ios?.status === IosAuthorizationStatus.PROVISIONAL
      ? permission
      : await Notifications.requestPermissionsAsync();

  if (!status.granted && status.ios?.status !== IosAuthorizationStatus.PROVISIONAL) {
    return null;
  }

  // EAS/expo project ID là đầu vào để Expo tạo token thiết bị; token trả về được StoreContext gửi lên API.
  // Thiếu ID thì dừng tại đây; lỗi khi gọi Expo được ném lên cho StoreContext ghi nhận.
  const projectId =
    Constants.easConfig?.projectId ?? Constants.expoConfig?.extra?.eas?.projectId;
  if (!projectId) return null;

  const token = await Notifications.getExpoPushTokenAsync({ projectId });
  return token.data;
}


export async function showLocalNotification(title: string, body: string): Promise<void> {
  // StoreContext gọi hàm này sau WebSocket nhận products; native đưa tiêu đề/nội dung vào hàng hệ điều hành.
  if (Platform.OS === 'web') return;
  await Notifications.scheduleNotificationAsync({
    content: { title, body },
    trigger: null,
  });
}
