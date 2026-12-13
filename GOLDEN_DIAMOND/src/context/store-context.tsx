/**
 * StoreProvider là điểm nối dữ liệu cho toàn app: khôi phục phiên/giỏ khi khởi động,
 * nạp API hoặc demo vào state, rồi đưa dữ liệu và các thao tác xuống màn qua useStore.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { ImagePickerAsset } from 'expo-image-picker';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

import * as api from '@/services/api';
import { demoProducts } from '@/services/demo-products';
import { registerForPushNotifications, showLocalNotification } from '@/services/notifications';
import type { AdminOrder, AuthUser, CartLine, Order, OrderStatus, Product, Review } from '@/types/store';

const CART_KEY = 'serena-cart-v1';

/**
 * Hợp đồng dữ liệu/action mà các route được phép dùng. Việc giữ API ở đây giúp màn hình
 * không tự quản lý token, cache giỏ hoặc đồng bộ lại danh sách sau mỗi thao tác ghi.
 */
type StoreContextValue = {
  user: AuthUser | null;
  isAdmin: boolean;
  products: Product[];
  reviews: Review[];
  orders: Order[];
  adminOrders: AdminOrder[];
  cart: CartLine[];
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (name: string, email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  updateProfile: (profile: Pick<AuthUser, 'name' | 'phone' | 'address'>) => Promise<void>;
  addToCart: (product: Product) => boolean;
  removeFromCart: (productId: string) => void;
  placeOrder: (shippingAddress: string, shippingPhone: string, voucherCode?: string) => Promise<Order>;
  submitReview: (
    productId: string,
    rating: number,
    comment: string,
    anonymous: boolean,
  ) => Promise<void>;
  saveProduct: (product: Omit<Product, 'id'> & { id?: string }) => Promise<void>;
  uploadProductImage: (asset: ImagePickerAsset) => Promise<string>;
  deleteProduct: (productId: string) => Promise<void>;
  saveReview: (review: Pick<Review, 'id' | 'rating' | 'comment'>) => Promise<void>;
  deleteReview: (reviewId: string) => Promise<void>;
  updateOrderStatus: (orderId: string, status: OrderStatus) => Promise<void>;
  confirmOrderDelivery: (orderId: string) => Promise<void>;
};

/** Context khởi đầu null để useStore có thể phát hiện route bị render ngoài provider. */
const StoreContext = createContext<StoreContextValue | null>(null);


/** Khôi phục state chung, đồng bộ backend và cung cấp các thao tác cho toàn bộ cây route. */
export function StoreProvider({ children }: React.PropsWithChildren) {
  // State dữ liệu dùng chung; products có dữ liệu demo ban đầu để giao diện vẫn có nội dung xem trước.
  const [user, setUser] = useState<AuthUser | null>(null);
  const [products, setProducts] = useState<Product[]>(demoProducts);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [adminOrders, setAdminOrders] = useState<AdminOrder[]>([]);
  const [cart, setCart] = useState<CartLine[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  // Quyền quản trị chỉ suy ra từ user hiện tại; backend vẫn phải xác thực mọi endpoint nhạy cảm.
  const isAdmin = user?.isAdmin === true;

  // Màn hình không gọi API đọc trực tiếp: chúng gọi refresh qua context; các callback này
  // chọn API thật hay dữ liệu demo, cập nhật state và giữ lỗi để UI có thể hiển thị.
  
  const refreshProducts = useCallback(async () => {
    if (!api.isBackendConfigured) {
      // products đã khởi tạo bằng demoProducts; không cần setState đồng bộ khi effect gọi refresh.
      return;
    }
    try {
      setProducts(await api.getProducts(isAdmin));
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : String(requestError));
    }
  }, [isAdmin]);

  
  const refreshReviews = useCallback(async () => {
    if (!api.isBackendConfigured) {
      // reviews khởi tạo là mảng rỗng; giữ nguyên để tránh cập nhật state thừa khi chưa có API.
      return;
    }
    try {
      setReviews(await api.getReviews());
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : String(requestError));
    }
  }, []);

  
  const refreshOrders = useCallback(async () => {
    if (!user || !api.isBackendConfigured) {
      // Khi đăng xuất, signOut đã xóa hai danh sách; lúc khởi động chúng vốn rỗng.
      // Vì vậy nhánh này chỉ dừng, không gọi setState đồng bộ từ effect.
      return;
    }
    try {
      const [customerOrders, allOrders] = await Promise.all([
        api.getOrders(),
        isAdmin ? api.getAdminOrders() : Promise.resolve([]),
      ]);
      setOrders(customerOrders);
      setAdminOrders(allOrders);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : String(requestError));
    }
  }, [isAdmin, user]);

  
  const refresh = useCallback(async () => {
    setError(null);
    await Promise.all([refreshProducts(), refreshReviews(), refreshOrders()]);
  }, [refreshOrders, refreshProducts, refreshReviews]);

  // Khi provider mount, khôi phục giỏ và token song song; nếu có token thì xác minh user.
  // Cleanup ngăn kết quả bất đồng bộ cập nhật state sau khi provider đã unmount.
  useEffect(() => {
    let active = true;
    const initialize = async () => {
      try {
        const [savedCart, savedToken] = await Promise.all([
          AsyncStorage.getItem(CART_KEY),
          api.restoreAuthToken(),
        ]);
        if (active && savedCart) setCart(JSON.parse(savedCart) as CartLine[]);
        if (api.isBackendConfigured && savedToken) {
          try {
            const currentUser = await api.getCurrentUser();
            if (active) setUser(currentUser);
          } catch (authError) {
            await api.saveAuthToken(null);
            if (active) setError(authError instanceof Error ? authError.message : String(authError));
          }
        }
      } catch (initializeError) {
        if (active) setError(initializeError instanceof Error ? initializeError.message : String(initializeError));
      } finally {
        if (active) setLoading(false);
      }
    };
    void initialize();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    // Tải bằng promise để chỉ cập nhật state sau khi phản hồi bất đồng bộ về.
    // Nếu quyền admin đổi hoặc provider bị gỡ trước đó, bỏ qua kết quả cũ.
    if (!api.isBackendConfigured) return;
    let active = true;
    void api.getProducts(isAdmin)
      .then((loadedProducts) => {
        if (active) setProducts(loadedProducts);
      })
      .catch((requestError: unknown) => {
        if (active) setError(requestError instanceof Error ? requestError.message : String(requestError));
      });
    return () => { active = false; };
  }, [isAdmin]);

  useEffect(() => {
    // Đánh giá công khai không cần user; khi backend trả dữ liệu mới thì đồng bộ state.
    if (!api.isBackendConfigured) return;
    let active = true;
    void api.getReviews()
      .then((loadedReviews) => {
        if (active) setReviews(loadedReviews);
      })
      .catch((requestError: unknown) => {
        if (active) setError(requestError instanceof Error ? requestError.message : String(requestError));
      });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    // Chỉ gọi khi đã có user; Promise.all gom đơn cá nhân và (nếu admin) toàn bộ đơn.
    // Cleanup bỏ response của phiên cũ nếu user đổi hoặc provider unmount trong lúc chờ.
    if (!user || !api.isBackendConfigured) return;
    let active = true;
    void Promise.all([
      api.getOrders(),
      isAdmin ? api.getAdminOrders() : Promise.resolve([]),
    ])
      .then(([customerOrders, allOrders]) => {
        if (!active) return;
        setOrders(customerOrders);
        setAdminOrders(allOrders);
      })
      .catch((requestError: unknown) => {
        if (active) setError(requestError instanceof Error ? requestError.message : String(requestError));
      });
    return () => { active = false; };
  }, [isAdmin, user]);

  useEffect(() => {
    // Mỗi thay đổi giỏ được ghi lại để lần khởi chạy sau khôi phục đúng các dòng hàng.
    AsyncStorage.setItem(CART_KEY, JSON.stringify(cart)).catch((storageError: unknown) =>
      setError(String(storageError)),
    );
  }, [cart]);

  // Khi backend bật, mở WebSocket; từng loại sự kiện tải lại nhóm dữ liệu tương ứng.
  // Cập nhật products ngoài ra còn gọi thông báo local; timer 10 giây là đường dự phòng khi không có Change Streams.
  useEffect(() => {
    if (!api.isBackendConfigured) return;
    const socket = new WebSocket(api.getRealtimeUrl());
    socket.onmessage = (event) => {
      try {
        const update = JSON.parse(String(event.data)) as { type?: string };
        if (update.type === 'products') {
          void refreshProducts();
          void showLocalNotification('Danh mục sản phẩm', 'Sản phẩm tại Serena vừa được cập nhật.');
        } else if (update.type === 'reviews') {
          void refreshReviews();
        } else if (update.type === 'orders') {
          void refreshOrders();
        }
      } catch (parseError) {
        setError(parseError instanceof Error ? parseError.message : 'Dữ liệu cập nhật trực tiếp không hợp lệ.');
      }
    };

    const polling = setInterval(() => {
      void Promise.all([refreshProducts(), refreshReviews(), refreshOrders()]);
    }, 10000);
    return () => {
      socket.close();
      clearInterval(polling);
    };
  }, [refreshOrders, refreshProducts, refreshReviews]);

  // Khi user xuất hiện: xin/quyền/cấp Expo token, rồi POST token về backend; không có token hoặc lỗi thì dừng/báo lỗi.
  useEffect(() => {
    if (!user || !api.isBackendConfigured) return;
    registerForPushNotifications()
      .then((token) => token ? api.savePushToken(token) : undefined)
      .catch((notificationError: unknown) => setError(String(notificationError)));
  }, [user]);

  
  // Gửi thông tin đến service API; chỉ sau khi backend trả token/user mới lưu phiên vào state.
  const signIn = useCallback(async (email: string, password: string) => {
    const result = await api.signIn(email, password);
    await api.saveAuthToken(result.token);
    setUser(result.user);
  }, []);

  
  // Tạo tài khoản, sau đó lưu token giống đăng nhập để người dùng không cần đăng nhập lần hai.
  const signUp = useCallback(async (name: string, email: string, password: string) => {
    const result = await api.signUp(name, email, password);
    await api.saveAuthToken(result.token);
    setUser(result.user);
  }, []);

  
  // Dù backend logout lỗi, finally vẫn xóa user và các đơn gắn với phiên khỏi giao diện.
  const signOut = useCallback(async () => {
    try {
      await api.signOut();
    } finally {
      setUser(null);
      setOrders([]);
      setAdminOrders([]);
    }
  }, []);

  /** Chặn khách chưa đăng nhập, lưu hồ sơ qua API rồi cập nhật user dùng chung trong mọi route. */
  const updateProfile = useCallback(async (profile: Pick<AuthUser, 'name' | 'phone' | 'address'>) => {
    if (!user) throw new Error('Vui lòng đăng nhập để cập nhật thông tin.');
    const updatedUser = await api.updateProfile(profile);
    setUser(updatedUser);
  }, [user]);

  
  // Không có phiên thì từ chối; nếu có sản phẩm cùng id thì tăng số lượng, nếu chưa thì thêm dòng mới.
  const addToCart = useCallback(
    (product: Product) => {
      if (!user) return false;
      setCart((current) => {
        const existing = current.find((line) => line.product.id === product.id);
        return existing
          ? current.map((line) =>
              line.product.id === product.id ? { ...line, quantity: line.quantity + 1 } : line,
            )
          : [...current, { product, quantity: 1 }];
      });
      return true;
    },
    [user],
  );

  
  // Xóa cả dòng theo productId; effect lưu giỏ sẽ đồng bộ thay đổi này xuống thiết bị.
  const removeFromCart = useCallback((productId: string) => {
    setCart((current) => current.filter((line) => line.product.id !== productId));
  }, []);

  
  // Kiểm tra phiên/cấu hình/giỏ/địa chỉ trước khi gửi; thành công xóa giỏ, cập nhật lịch sử và đồng bộ đơn lại.
  const placeOrder = useCallback(async (shippingAddress: string, shippingPhone: string, voucherCode?: string) => {
    if (!user) throw new Error('Vui lòng đăng nhập để tiến hành mua hàng.');
    if (!api.isBackendConfigured) throw new Error('Hãy cấu hình API trong file .env để lưu đơn hàng.');
    if (cart.length === 0) throw new Error('Giỏ hàng đang trống.');
    if (shippingAddress.trim().length < 8) throw new Error('Vui lòng nhập địa chỉ giao hàng đầy đủ.');
    if (shippingPhone.trim().length < 8) throw new Error('Hãy bổ sung số điện thoại trong hồ sơ trước khi đặt hàng.');
    const order = await api.createOrder(
      cart.map(({ product, quantity }) => ({ productId: product.id, quantity })),
      shippingAddress.trim(),
      shippingPhone.trim(),
      voucherCode,
    );
    setCart([]);
    setOrders((current) => [order, ...current.filter((item) => item.id !== order.id)]);
    await refreshOrders();
    return order;
  }, [cart, refreshOrders, user]);

  
  // Khách gửi đánh giá qua API; sau khi backend lưu xong tải lại danh sách để UI nhận đánh giá mới.
  const submitReview = useCallback(
    async (productId: string, rating: number, comment: string, anonymous: boolean) => {
      if (!user) throw new Error('Vui lòng đăng nhập để gửi đánh giá.');
      if (!api.isBackendConfigured) throw new Error('Hãy cấu hình API để lưu đánh giá.');
      await api.createReview(productId, rating, comment, anonymous);
      await refreshReviews();
    },
    [refreshReviews, user],
  );

  // Các thao tác quản trị kiểm tra isAdmin tại context, gửi thay đổi qua service rồi tải lại dữ liệu liên quan.
  const saveProduct = useCallback(
    async (product: Omit<Product, 'id'> & { id?: string }) => {
      if (!isAdmin) throw new Error('Chỉ quản trị viên mới có thể sửa sản phẩm.');
      const savedProduct = await api.saveProduct(product);
      setProducts((current) => {
        const existingIndex = current.findIndex((item) => item.id === savedProduct.id);
        if (existingIndex < 0) return [savedProduct, ...current];
        return current.map((item) => item.id === savedProduct.id ? savedProduct : item);
      });
    },
    [isAdmin],
  );

  
  const uploadProductImage = useCallback(
    async (asset: ImagePickerAsset) => {
      if (!isAdmin) throw new Error('Chỉ quản trị viên mới có thể tải ảnh sản phẩm lên.');
      return api.uploadProductImage(asset);
    },
    [isAdmin],
  );

  
  const deleteProduct = useCallback(
    async (productId: string) => {
      if (!isAdmin) throw new Error('Chỉ quản trị viên mới có thể xóa sản phẩm.');
      await api.deleteProduct(productId);
      await refreshProducts();
    },
    [isAdmin, refreshProducts],
  );

  
  const saveReview = useCallback(
    async (review: Pick<Review, 'id' | 'rating' | 'comment'>) => {
      if (!isAdmin) throw new Error('Chỉ quản trị viên mới có thể sửa đánh giá.');
      await api.saveReview(review);
      await refreshReviews();
    },
    [isAdmin, refreshReviews],
  );

  
  const deleteReview = useCallback(
    async (reviewId: string) => {
      if (!isAdmin) throw new Error('Chỉ quản trị viên mới có thể xóa đánh giá.');
      await api.deleteReview(reviewId);
      await refreshReviews();
    },
    [isAdmin, refreshReviews],
  );

  
  const updateOrderStatus = useCallback(
    async (orderId: string, status: OrderStatus) => {
      if (!isAdmin) throw new Error('Chỉ quản trị viên mới có thể cập nhật đơn hàng.');
      await api.updateOrderStatus(orderId, status);
      await refreshOrders();
    },
    [isAdmin, refreshOrders],
  );

  /** Gửi xác nhận nhận hàng của khách tới API rồi tải lại đơn để mọi màn phản ánh trạng thái mới. */
  const confirmOrderDelivery = useCallback(async (orderId: string) => {
    if (!user) throw new Error('Vui lòng đăng nhập để xác nhận đơn hàng.');
    await api.confirmOrderDelivery(orderId);
    await refreshOrders();
  }, [refreshOrders, user]);

  // Giữ object context ổn định nếu các state/hàm bên trong chưa đổi, rồi cung cấp cho mọi route con.
  const value = useMemo(
    () => ({
      user, isAdmin, products, reviews, orders, adminOrders, cart, loading, error, refresh,
      signIn, signUp, signOut, updateProfile, addToCart, removeFromCart, placeOrder, submitReview,
      saveProduct, uploadProductImage, deleteProduct, saveReview, deleteReview, updateOrderStatus,
      confirmOrderDelivery,
    }),
    [
      user, isAdmin, products, reviews, orders, adminOrders, cart, loading, error, refresh, signIn, signUp,
      signOut, updateProfile, addToCart, removeFromCart, placeOrder, submitReview, saveProduct, uploadProductImage, deleteProduct,
      saveReview, deleteReview, updateOrderStatus, confirmOrderDelivery,
    ],
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}


/** Route lấy dữ liệu và action từ provider; ném lỗi ngay nếu component được render ngoài StoreProvider. */
export function useStore() {
  const context = useContext(StoreContext);
  if (!context) throw new Error('useStore must be used inside StoreProvider.');
  return context;
}

export { isBackendConfigured } from '@/services/api';
