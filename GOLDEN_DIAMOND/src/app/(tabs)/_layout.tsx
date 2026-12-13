/**
 * Khi vào nhóm tab, Expo Router dùng Tabs để chọn một trong năm route cùng tên file.
 * Mỗi render đọc giỏ từ StoreContext, cộng số lượng để cập nhật badge, rồi chọn icon
 * theo nền tảng và trạng thái đang chọn; nội dung màn hình nằm trong các file tab tương ứng.
 */
import { Tabs } from 'expo-router';
import { SymbolView } from 'expo-symbols';

import { colors } from '@/components/ui';
import { useStore } from '@/context/store-context';


/** Đăng ký các tab chính và tính badge giỏ từ số lượng từng dòng trong StoreContext. */
export default function TabLayout() {
  const { cart } = useStore();
  const cartCount = cart.reduce((total, item) => total + item.quantity, 0);

  // Tổng số lượng giỏ quyết định badge tab; Tabs cấu hình từng tên route và biểu tượng theo nền tảng/trạng thái focus.
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.gold,
        tabBarInactiveTintColor: colors.muted,
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.line,
          height: 62,
          paddingTop: 5,
          paddingBottom: 7,
        },
        tabBarIconStyle: { marginTop: 1 },
        tabBarLabelStyle: { fontSize: 10, letterSpacing: 0.3 },
      }}>
      <Tabs.Screen
        name="index"
        options={{
          title: 'Khám phá',
          tabBarLabel: 'Trang chủ',
          tabBarIcon: ({ color, focused }) => (
            <SymbolView
              name={{ ios: focused ? 'house.fill' : 'house', android: focused ? 'home_filled' : 'home', web: focused ? 'home_filled' : 'home' }}
              size={22}
              tintColor={color}
              weight="medium"
            />
          ),
        }}
      />
      <Tabs.Screen
        name="search"
        options={{
          title: 'Tìm kiếm',
          tabBarLabel: 'Tìm kiếm',
          tabBarIcon: ({ color }) => (
            <SymbolView
              name={{ ios: 'magnifyingglass', android: 'search', web: 'search' }}
              size={22}
              tintColor={color}
              weight="medium"
            />
          ),
        }}
      />
      <Tabs.Screen
        name="cart"
        options={{
          title: 'Giỏ hàng',
          tabBarLabel: 'Giỏ hàng',
          tabBarBadge: cartCount > 0 ? (cartCount > 99 ? '99+' : cartCount) : undefined,
          tabBarBadgeStyle: { backgroundColor: colors.dark, color: colors.surface, fontSize: 9 },
          tabBarIcon: ({ color, focused }) => (
            <SymbolView
              name={{ ios: focused ? 'cart.fill' : 'cart', android: 'shopping_cart', web: 'shopping_cart' }}
              size={22}
              tintColor={color}
              weight="medium"
            />
          ),
        }}
      />
      <Tabs.Screen
        name="news"
        options={{
          title: 'Tin tức',
          tabBarLabel: 'Tin tức',
          tabBarIcon: ({ color }) => (
            <SymbolView
              name={{ ios: 'newspaper', android: 'newspaper', web: 'newspaper' }}
              size={22}
              tintColor={color}
              weight="medium"
            />
          ),
        }}
      />
      <Tabs.Screen
        name="account"
        options={{
          title: 'Tài khoản',
          tabBarLabel: 'Tài khoản',
          tabBarIcon: ({ color, focused }) => (
            <SymbolView
              name={{ ios: focused ? 'person.crop.circle.fill' : 'person.crop.circle', android: 'account_circle', web: 'account_circle' }}
              size={22}
              tintColor={color}
              weight="medium"
            />
          ),
        }}
      />
    </Tabs>
  );
}
