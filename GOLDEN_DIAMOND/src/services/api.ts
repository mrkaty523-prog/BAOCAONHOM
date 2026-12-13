/**
 * Luồng gọi API: màn hình gọi action trong StoreContext, context gọi một hàm trong file này,
 * hàm đó tạo path/body rồi chuyển request chung gửi HTTP. request thêm token phiên, đọc JSON
 * và ném Error khi kết nối/phản hồi lỗi; kết quả đã tách trường được trả lại cho context cập nhật state.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import { File as ExpoFile, UploadType } from 'expo-file-system';
import type { ImagePickerAsset } from 'expo-image-picker';
import { Platform } from 'react-native';

import type {
  AdminOrder,
  CampaignBanner,
  GoldPriceQuote,
  NewsArticle,
  Order,
  OrderStatus,
  Product,
  Review,
  AuthUser,
  Voucher,
} from '@/types/store';

/** Khi chưa có URL cấu hình, suy ra host backend từ Expo/dev server hoặc hostname web hiện tại. */
function getDevelopmentApiUrl(): string {
  const hostUri = Constants.expoConfig?.hostUri;
  if (hostUri) {
    try {
      const metroUrl = new URL(hostUri.includes('://') ? hostUri : `http://${hostUri}`);
      return `http://${metroUrl.hostname}:4000`;
    } catch {
      // Fall through to the platform-specific development host when Expo gives no usable host.
    }
  }

  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    return `http://${window.location.hostname}:4000`;
  }
  return '';
}

// Biến môi trường được ưu tiên; bỏ dấu / cuối để ghép path thống nhất ở request().
const configuredApiUrl = process.env.EXPO_PUBLIC_API_URL?.trim().replace(/\/+$/, '');
const API_BASE_URL = configuredApiUrl || getDevelopmentApiUrl();
// Khóa riêng trên thiết bị dành cho token xác thực, không lưu dữ liệu giỏ trong service này.
const AUTH_TOKEN_KEY = 'serena-api-token-v1';

// Các request dùng token trong biến này; khi app mở lại, StoreContext đọc token trong AsyncStorage nạp vào đây.
let accessToken: string | null = null;


/** Màn hình/context dùng cờ này để chọn luồng API hoặc trạng thái xem trước không có backend. */
export const isBackendConfigured = Boolean(API_BASE_URL);
/** Trả host đã chuẩn hóa để các lỗi kết nối nêu đúng địa chỉ backend đang được cấu hình. */
export const getApiBaseUrl = () => API_BASE_URL;


/** ProductImage gọi trước lúc tải ảnh: URL đầy đủ giữ nguyên, URL /uploads được ghép với host backend. */
export function resolveImageUrl(uri: string): string {
  if (/^(https?:|data:|blob:|file:)/i.test(uri) || !API_BASE_URL) return uri;
  return `${API_BASE_URL}${uri.startsWith('/') ? '' : '/'}${uri}`;
}


/** Hình dạng phản hồi đăng nhập/đăng ký mà context dùng để lưu phiên. */
type AuthResponse = { token: string; user: AuthUser };

/** Bao bọc mảng trong key cụ thể của API; generic giúp mỗi endpoint giữ đúng kiểu phần tử. */
type ApiList<T> = { [key: string]: T[] };


async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  // Tất cả hàm API đi qua đây: kiểm tra host, dựng header JSON/token, gửi fetch,
  // đọc body một lần, parse JSON rồi trả payload hoặc ném lỗi để màn hình xử lý.
  if (!API_BASE_URL) {
    throw new Error('Hãy cấu hình EXPO_PUBLIC_API_URL để kết nối BACKEND.');
  }

  const headers = new Headers(init.headers);
  if (init.body && !(init.body instanceof FormData)) headers.set('Content-Type', 'application/json');
  if (accessToken) headers.set('Authorization', `Bearer ${accessToken}`);

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, { ...init, headers });
  } catch {
    throw new Error(`Không kết nối được API tại ${API_BASE_URL}. Kiểm tra địa chỉ và trạng thái BACKEND.`);
  }

  const text = response.status === 204 ? '' : await response.text();
  let payload: { error?: string } & Record<string, unknown> = {};
  if (text) {
    try {
      payload = JSON.parse(text) as typeof payload;
    } catch {
      throw new Error(`API trả về dữ liệu không hợp lệ (HTTP ${response.status}).`);
    }
  }
  if (!response.ok) {
    throw new Error(payload.error || `Yêu cầu API thất bại (HTTP ${response.status}).`);
  }
  return payload as T;
}


/** Khi StoreProvider khởi động, đọc token lưu trên thiết bị và đặt vào bộ nhớ để request dùng cho các API tiếp theo. */
export async function restoreAuthToken(): Promise<string | null> {
  accessToken = await AsyncStorage.getItem(AUTH_TOKEN_KEY);
  return accessToken;
}


/** Sau đăng nhập/đăng xuất, đồng bộ token trong bộ nhớ và AsyncStorage để phiên được giữ qua lần mở app. */
export async function saveAuthToken(token: string | null): Promise<void> {
  accessToken = token;
  if (token) await AsyncStorage.setItem(AUTH_TOKEN_KEY, token);
  else await AsyncStorage.removeItem(AUTH_TOKEN_KEY);
}


/** Gửi thông tin đăng nhập qua request chung; token và user trả về được StoreContext lưu vào phiên. */
export async function signIn(email: string, password: string): Promise<AuthResponse> {
  return request<AuthResponse>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
}


/** Tạo tài khoản mới; phản hồi dùng cùng cấu trúc đăng nhập để StoreContext khởi tạo phiên ngay. */
export async function signUp(
  name: string,
  email: string,
  password: string,
): Promise<AuthResponse> {
  return request<AuthResponse>('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({ name, email, password }),
  });
}


/** Kiểm tra token đã khôi phục bằng cách hỏi backend user hiện tại trước khi app coi phiên là hợp lệ. */
export async function getCurrentUser(): Promise<AuthUser> {
  const result = await request<{ user: AuthUser }>('/api/auth/me');
  return result.user;
}

/** Gửi hồ sơ đã chỉnh sửa, rồi trả user mới để StoreContext cập nhật thông tin tài khoản trên mọi màn hình. */
export async function updateProfile(
  profile: Pick<AuthUser, 'name' | 'phone' | 'address'>,
): Promise<AuthUser> {
  const result = await request<{ user: AuthUser }>('/api/auth/profile', {
    method: 'PATCH',
    body: JSON.stringify(profile),
  });
  return result.user;
}


/** Báo backend đăng xuất; dù request thành công hay thất bại vẫn xóa token cục bộ trong finally. */
export async function signOut(): Promise<void> {
  try {
    await request<void>('/api/auth/logout', { method: 'POST' });
  } finally {
    await saveAuthToken(null);
  }
}


/** Context truyền admin=true khi cần danh sách quản trị; response được rút về products trước khi trả lên UI. */
export async function getProducts(admin = false): Promise<Product[]> {
  const path = admin ? '/api/admin/products' : '/api/products';
  const result = await request<ApiList<Product>>(path);
  return result.products;
}


// Các hàm đọc công khai chọn endpoint, dùng request chung rồi lấy mảng cần thiết từ response.
/** Đọc đánh giá công khai để trang sản phẩm và quản trị dùng chung danh sách mới nhất. */
export async function getReviews(): Promise<Review[]> {
  const result = await request<ApiList<Review>>('/api/reviews');
  return result.reviews;
}

/** Đọc bài viết đã xuất bản cho khách; endpoint quản trị có hàm riêng phía dưới. */
export async function getNewsArticles(): Promise<NewsArticle[]> {
  const result = await request<ApiList<NewsArticle>>('/api/news');
  return result.articles;
}

/** Đọc cả bản nháp và bài đã xuất bản tại màn quản trị. */
export async function getAdminNewsArticles(): Promise<NewsArticle[]> {
  const result = await request<ApiList<NewsArticle>>('/api/admin/news');
  return result.articles;
}

/** Lấy báo giá XAU/USD và các điểm lịch sử từ dịch vụ thị trường. */
export async function getGoldPriceQuote(): Promise<GoldPriceQuote> {
  return request<GoldPriceQuote>('/api/market/gold');
}


// Khi admin lưu bài: id phân biệt tạo mới (POST) hay sửa (PUT); đổi is_published sang tên API trước khi gửi.
export async function saveNewsArticle(
  article: Omit<NewsArticle, 'id' | 'created_at' | 'updated_at'> & { id?: string },
): Promise<void> {
  const { id, is_published, ...values } = article;
  await request(id ? `/api/admin/news/${id}` : '/api/admin/news', {
    method: id ? 'PUT' : 'POST',
    body: JSON.stringify({ ...values, isPublished: is_published }),
  });
}


// Admin gọi sau khi xác nhận xóa; lỗi HTTP từ request được trả lên để giao diện báo cho người dùng.
export async function deleteNewsArticle(articleId: string): Promise<void> {
  await request(`/api/admin/news/${articleId}`, { method: 'DELETE' });
}

/** Đọc voucher công khai hoặc toàn bộ voucher khi context gọi với quyền admin. */
export async function getVouchers(admin = false): Promise<Voucher[]> {
  const result = await request<ApiList<Voucher>>(admin ? '/api/admin/vouchers' : '/api/vouchers');
  return result.vouchers;
}

/** Tạo mới hoặc cập nhật voucher; phản hồi trả về bản ghi server đã chuẩn hóa. */
export async function saveVoucher(
  voucher: Omit<Voucher, 'id' | 'created_at' | 'updated_at'> & { id?: string },
): Promise<Voucher> {
  const { id, ...values } = voucher;
  const result = await request<{ voucher: Voucher }>(id ? `/api/admin/vouchers/${id}` : '/api/admin/vouchers', {
    method: id ? 'PUT' : 'POST',
    body: JSON.stringify(values),
  });
  return result.voucher;
}

/** Xóa voucher theo id; lỗi quyền hoặc trạng thái được request() ném lên cho màn hình xử lý. */
export async function deleteVoucher(voucherId: string): Promise<void> {
  await request(`/api/admin/vouchers/${voucherId}`, { method: 'DELETE' });
}

/** Lấy banner đang được phát hành; null nghĩa là hiện không có banner cần bật khi mở app. */
export async function getActiveBanner(): Promise<CampaignBanner | null> {
  const result = await request<{ banner: CampaignBanner | null }>('/api/banner');
  return result.banner;
}

/** Lấy danh sách đầy đủ để admin xem cả banner tắt và đang bật. */
export async function getAdminBanners(): Promise<CampaignBanner[]> {
  const result = await request<ApiList<CampaignBanner>>('/api/admin/banners');
  return result.banners;
}

/** Tạo hoặc cập nhật nội dung banner và trả về bản ghi chính thức từ backend. */
export async function saveBanner(
  banner: Omit<CampaignBanner, 'id' | 'created_at' | 'updated_at'> & { id?: string },
): Promise<CampaignBanner> {
  const { id, ...values } = banner;
  const result = await request<{ banner: CampaignBanner }>(id ? `/api/admin/banners/${id}` : '/api/admin/banners', {
    method: id ? 'PUT' : 'POST',
    body: JSON.stringify(values),
  });
  return result.banner;
}

/** Xóa banner quản trị theo id. */
export async function deleteBanner(bannerId: string): Promise<void> {
  await request(`/api/admin/banners/${bannerId}`, { method: 'DELETE' });
}


// Context dùng endpoint cá nhân để tải đơn của user; các hàm admin dùng endpoint riêng để xem/cập nhật mọi đơn.
/** Tải đơn thuộc tài khoản đang đăng nhập; request tự gắn access token nếu có. */
export async function getOrders(): Promise<Order[]> {
  const result = await request<ApiList<Order>>('/api/orders');
  return result.orders;
}

/** Tải danh sách đơn toàn cửa hàng dành cho màn quản trị. */
export async function getAdminOrders(): Promise<AdminOrder[]> {
  const result = await request<ApiList<AdminOrder>>('/api/admin/orders');
  return result.orders;
}

/** Chuyển trạng thái đơn theo thao tác quản trị; server chịu trách nhiệm kiểm tra chuyển trạng thái hợp lệ. */
export async function updateOrderStatus(orderId: string, status: OrderStatus): Promise<void> {
  await request(`/api/admin/orders/${orderId}`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
}


/** Checkout gửi các productId/quantity và địa chỉ; response chứa đơn mới để StoreContext cập nhật lịch sử/điều hướng. */
export async function createOrder(
  items: { productId: string; quantity: number }[],
  shippingAddress: string,
  shippingPhone: string,
  voucherCode?: string,
): Promise<Order> {
  const result = await request<{ order: Order }>('/api/orders', {
    method: 'POST',
    body: JSON.stringify({ items, shippingAddress, shippingPhone, voucherCode }),
  });
  return result.order;
}

/** Gửi xác nhận nhận hàng của khách tới endpoint riêng; server chỉ chấp nhận đơn đang ở trạng thái shipped. */
export async function confirmOrderDelivery(orderId: string): Promise<void> {
  await request(`/api/orders/${orderId}/confirm-delivery`, { method: 'PATCH' });
}


// Trang chi tiết gọi sau khi khách chọn sao/nội dung; server gắn đánh giá với user đang có token.
export async function createReview(
  productId: string,
  rating: number,
  comment: string,
  isAnonymous: boolean,
): Promise<void> {
  await request('/api/reviews', {
    method: 'POST',
    body: JSON.stringify({ productId, rating, comment, isAnonymous }),
  });
}


// Các thao tác ghi bên dưới chuyển payload từ form thành request; StoreContext kiểm tra quyền trước khi gọi.
/** Có id thì PUT cập nhật, chưa có id thì POST tạo mới; cả hai gửi payload tới endpoint quản trị. */
export async function saveProduct(product: Omit<Product, 'id'> & { id?: string }): Promise<Product> {
  const { id, image_url, ...values } = product;
  const body = JSON.stringify({ ...values, image_url });
  const result = await request<{ product: Product }>(id ? `/api/admin/products/${id}` : '/api/admin/products', {
    method: id ? 'PUT' : 'POST',
    body,
  });
  return result.product;
}


/**
 * Đổi ảnh được chọn thành multipart theo nền tảng, gửi backend và trả đường dẫn ảnh để lưu cùng sản phẩm/banner.
 * Web dùng File từ asset, native dùng ExpoFile; cả hai nhánh xác minh phản hồi và báo lỗi rõ ràng.
 */
async function uploadAdminImage(asset: ImagePickerAsset, endpoint: string): Promise<string> {
  const mimeType = asset.mimeType ?? 'image/jpeg';
  const extension = mimeType === 'image/png' ? 'png' : mimeType === 'image/webp' ? 'webp' : 'jpg';
  const fileName = `${endpoint.includes('banner') ? 'campaign-banner' : 'product-image'}.${extension}`;

  if (Platform.OS === 'web') {
    if (!asset.file) throw new Error('Không đọc được ảnh đã chọn trên trình duyệt. Hãy chọn lại ảnh.');
    const formData = new FormData();
    formData.append('image', asset.file, fileName);
    const result = await request<{ image_url: string }>(endpoint, {
      method: 'POST',
      body: formData,
    });
    return result.image_url;
  }

  if (!API_BASE_URL) {
    throw new Error('Hãy cấu hình EXPO_PUBLIC_API_URL để tải ảnh lên BACKEND.');
  }

  const result = await new ExpoFile(asset.uri).upload(`${API_BASE_URL}${endpoint}`, {
      uploadType: UploadType.MULTIPART,
      fieldName: 'image',
      mimeType,
      headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {},
    }).catch((error: unknown) => {
      const reason = error instanceof Error ? ` ${error.message}` : '';
      throw new Error(`Tidak tải được ảnh tới API tại ${API_BASE_URL}${endpoint}.${reason}`);
    });
  let payload: { image_url?: string; error?: string } = {};
  if (result.body) {
    try {
      payload = JSON.parse(result.body) as typeof payload;
    } catch {
      throw new Error(`BACKEND trả dữ liệu ảnh không hợp lệ (HTTP ${result.status}).`);
    }
  }
  if (result.status < 200 || result.status >= 300) {
    throw new Error(payload.error || `Tải ảnh thất bại (HTTP ${result.status}).`);
  }
  if (!payload.image_url) throw new Error('BACKEND không trả về đường dẫn ảnh.');
  return payload.image_url;
}

/** Tải ảnh sản phẩm qua endpoint quản trị và trả URL lưu trong trường image_url. */
export async function uploadProductImage(asset: ImagePickerAsset): Promise<string> {
  return uploadAdminImage(asset, '/api/admin/product-images');
}

/** Tải ảnh banner qua endpoint quản trị, dùng chung bộ xử lý multipart với ảnh sản phẩm. */
export async function uploadBannerImage(asset: ImagePickerAsset): Promise<string> {
  return uploadAdminImage(asset, '/api/admin/banner-images');
}


// Gửi id sản phẩm tới endpoint xóa; không tự sửa state ở service, context sẽ tải danh sách mới.
export async function deleteProduct(productId: string): Promise<void> {
  await request(`/api/admin/products/${productId}`, { method: 'DELETE' });
}


// Admin gửi nội dung/sao mới hoặc id cần xóa; sau khi request thành công StoreContext tải lại đánh giá.
export async function saveReview(
  review: Pick<Review, 'id' | 'rating' | 'comment'>,
): Promise<void> {
  await request(`/api/admin/reviews/${review.id}`, {
    method: 'PUT',
    body: JSON.stringify({ rating: review.rating, comment: review.comment }),
  });
}


export async function deleteReview(reviewId: string): Promise<void> {
  await request(`/api/admin/reviews/${reviewId}`, { method: 'DELETE' });
}


// StoreContext gửi token thiết bị sau khi người dùng cấp quyền; server dùng token để gửi push sau này.
/** Đăng ký token push của thiết bị với tài khoản đang đăng nhập. */
export async function savePushToken(expoPushToken: string): Promise<void> {
  await request('/api/device-tokens', {
    method: 'POST',
    body: JSON.stringify({ expoPushToken }),
  });
}


// StoreContext đổi URL backend từ http(s) sang ws(s) rồi mở đường dẫn live để nghe sự kiện cập nhật.
export function getRealtimeUrl(): string {
  return API_BASE_URL.replace(/^http/, 'ws') + '/api/live';
}
