
/**
 * TypeScript chỉ dùng các khai báo này lúc kiểm tra/build, không tạo dữ liệu lúc chạy.
 * API trả JSON, StoreContext lưu JSON theo các kiểu dưới đây, rồi route/component đọc trường
 * tương ứng để render hoặc gửi lại khi người dùng thực hiện thao tác.
 */
/** Nhóm chất liệu dùng ở bộ lọc cấp cao; các giá trị cũ được giữ để đọc sản phẩm đã có. */
export type ProductCategory =
  | 'Vàng' | 'Bạc' | 'Kim cương & đá quý'
  | 'Vàng miếng' | 'Nhẫn tròn' | 'Trang sức';


/** Kiểu dáng cụ thể nằm dưới một nhóm sản phẩm, dùng chung cho bộ lọc và biểu mẫu quản trị. */
export type ProductType =
  | 'Vàng miếng' | 'Nhẫn tròn' | 'Dây chuyền' | 'Vòng' | 'Lắc tay'
  | 'Nhẫn' | 'Bông tai' | 'Mặt dây chuyền' | 'Khác';


/**
 * Hồ sơ công khai của phiên đăng nhập. Token không nằm trong object này;
 * quyền isAdmin chỉ là trạng thái UI, API vẫn phải kiểm tra quyền ở mỗi thao tác.
 */
export type AuthUser = {
  id: string;
  name: string;
  email: string;
  phone: string;
  address?: string;
  isAdmin: boolean;
};


/**
 * Thông tin app cần để hiển thị và mua một mặt hàng.
 * product_type/featured/active là tùy chọn để tương thích dữ liệu cũ.
 */
export type Product = {
  id: string;
  name: string;
  category: ProductCategory;
  product_type?: ProductType;
  price: number;
  description: string;
  weight: string;
  material: string;
  image_url: string;
  featured?: boolean;
  active?: boolean;
};


/** Một nhận xét gắn với sản phẩm và người gửi; is_anonymous quyết định cách hiện tên. */
export type Review = {
  id: string;
  product_id: string;
  user_id: string;
  author_name: string;
  is_anonymous: boolean;
  rating: number;
  comment: string;
  created_at: string;
};


/** Nội dung tạp chí; is_published phân biệt bài khách được xem với bản nháp quản trị. */
export type NewsArticle = {
  id: string;
  title: string;
  category: string;
  summary: string;
  content: string;
  is_published: boolean;
  created_at: string;
  updated_at: string;
};

/**
 * Quy tắc ưu đãi mà UI dùng để mô tả và ước tính giảm giá.
 * API phải xác minh lại trạng thái, hạn dùng và điều kiện khi tạo đơn.
 */
export type Voucher = {
  id: string;
  code: string;
  name: string;
  discount_type: 'percent' | 'fixed';
  discount_value: number;
  min_subtotal: number;
  max_discount: number | null;
  expires_at: string | null;
  active: boolean;
  created_at: string;
  updated_at: string;
};

/** Nội dung banner mở ứng dụng cùng route được phép cho nút hành động. */
export type CampaignBanner = {
  id: string;
  title: string;
  message: string;
  image_url: string;
  action_label: string;
  action_path: '' | '/' | '/search' | '/vouchers' | '/cart' | '/news';
  active: boolean;
  created_at: string;
  updated_at: string;
};


/** Báo giá tham khảo XAU/USD và các mốc lịch sử để vẽ biểu đồ; không phải giá vàng nội địa. */
export type GoldPriceQuote = {
  symbol: 'XAU/USD';
  price: number;
  currency: 'USD';
  unit: 'ounce';
  updated_at: string;
  source_url: string;
  history: { price: number; updated_at: string }[];
  is_stale: boolean;
};


/**
 * Đơn khách có thể xem: trạng thái, tổng tiền, giao nhận, voucher và các dòng hàng.
 * Các thuộc tính discount/voucher/phone/xác nhận là tùy chọn để hỗ trợ đơn cũ.
 */
export type Order = {
  id: string;
  user_id: string;
  status: OrderStatus;
  total: number;
  discount?: number;
  voucher_code?: string;
  created_at: string;
  shipping_address: string;
  shipping_phone?: string;
  delivery_confirmed_by_customer?: boolean;
  items: OrderItem[];
};


/** Ảnh chụp tên/giá tại thời điểm đặt hàng để trang đơn không phụ thuộc catalog hiện tại. */
export type OrderItem = {
  product_id: string | null;
  product_name: string;
  unit_price: number;
  quantity: number;
};


/** Các bước trạng thái được chia sẻ giữa nhãn khách hàng và thao tác quản trị. */
export type OrderStatus = 'pending' | 'processing' | 'shipped' | 'completed' | 'cancelled';


/** Dữ liệu đơn mở rộng cho danh sách admin để nhận biết người đặt hàng. */
export type AdminOrder = Order & {
  customer_name: string;
  customer_email: string;
  customer_phone: string;
};


/** Một dòng trong giỏ cục bộ: thông tin sản phẩm hiện tại kèm số lượng khách chọn. */
export type CartLine = { product: Product; quantity: number };
