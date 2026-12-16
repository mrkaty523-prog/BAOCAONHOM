/** Không thể bỏ nếu giữ quản trị cửa hàng: mất dashboard quản lý sản phẩm, đơn, đánh giá và bài viết. */
/**
 * Khi route mở, useStore cung cấp quyền và dữ liệu cửa hàng; người không phải admin chỉ thấy
 * màn từ chối và nút đăng nhập. Admin được tải danh sách tin, rồi state section điều khiển
 * màn con nào xuất hiện. Form kiểm tra dữ liệu, tải ảnh nếu chọn, gọi API/context để lưu,
 * sau đó nạp lại danh sách; thao tác xóa/xác nhận luôn đợi kết quả và báo lỗi cho admin. */
// Nhập router từ expo-router để điều hướng bằng lệnh.
import { router } from 'expo-router';
// Nhập ImagePicker từ expo-image-picker để chọn ảnh từ thư viện thiết bị.
import * as ImagePicker from 'expo-image-picker';
// Nhập ImagePickerAsset từ expo-image-picker để chọn ảnh từ thư viện thiết bị.
import type { ImagePickerAsset } from 'expo-image-picker';
// Nhập useCallback, useEffect, useState từ react để ghi nhớ hàm callback, chạy hiệu ứng theo vòng đời component và quản lý trạng thái component.
import { useCallback, useEffect, useState } from 'react';
// Nhập Alert, Platform, Pressable, StyleSheet, Text, View từ react-native để hiển thị cảnh báo, chọn nhánh theo nền tảng, nhận thao tác nhấn.
import { Alert, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
// Nhập BackButton, BrandHeader, Button, colors, formatPrice, Input, Page, ProductImage, SectionTitle từ @/components/ui để nút quay lại màn hình trước, tiêu đề thương hiệu ở đầu trang, nút thao tác dùng chung, palette màu giao diện, định dạng giá theo locale Việt Nam, ô nhập liệu dùng chung, khung bố cục trang, ảnh sản phẩm có xử lý trạng thái tải và tiêu đề phân đoạn nội dung.
import { BackButton, BrandHeader, Button, colors, formatPrice, Input, Page, ProductImage, SectionTitle } from '@/components/ui';
// Nhập useStore từ @/context/store-context để đọc state và thao tác cửa hàng dùng chung.
import { useStore } from '@/context/store-context';
// Nhập api từ @/services/api để gọi backend và chuẩn hóa dữ liệu API.
import * as api from '@/services/api';
// Nhập getProductGroup, getProductType, getProductTypes, type ProductGroup từ @/services/product-categories để xác định nhóm sản phẩm.
import { getProductGroup, getProductType, getProductTypes, type ProductGroup } from '@/services/product-categories';
// Nhập AdminOrder, NewsArticle, OrderStatus, Product, ProductType, Review từ @/types/store để kiểu dữ liệu đơn hàng quản trị, kiểu dữ liệu bài viết, kiểu trạng thái đơn hàng, kiểu dữ liệu sản phẩm, kiểu phân loại sản phẩm và kiểu đánh giá.
import type { AdminOrder, NewsArticle, OrderStatus, Product, ProductType, Review } from '@/types/store';/** Giá trị nhập của form sản phẩm; price vẫn là chuỗi cho tới bước kiểm tra/lưu. */
// Kiểu dữ liệu nhập sản phẩm trong màn quản trị.
type ProductDraft = {
// Trường name lưu tên hiển thị.
  name: string;
// Trường category lưu nhóm danh mục.
  category: ProductGroup;
// Trường product_type lưu loại sản phẩm.
  product_type: ProductType;
// Trường price lưu đơn giá sản phẩm.
  price: string;
// Trường description lưu mô tả chi tiết.
  description: string;
// Trường weight lưu khối lượng sản phẩm.
  weight: string;
// Trường material lưu chất liệu.
  material: string;
// Trường image_url lưu đường dẫn ảnh.
  image_url: string;
  image_urls: string[];
// Trường featured lưu cờ ưu tiên hiển thị.
  featured: boolean;
// Trường active lưu trạng thái bật/tắt.
  active: boolean;
// Kết thúc khai báo kiểu ProductDraft.
};
// Khởi tạo biểu mẫu trống với các giá trị mặc định.
const blankDraft: ProductDraft = {
// Trường name lưu tên hiển thị.
  name: '',
// Trường category lưu nhóm danh mục.
  category: 'Vàng',
// Trường product_type lưu loại sản phẩm.
  product_type: 'Dây chuyền',
// Trường price lưu đơn giá sản phẩm.
  price: '',
// Trường description lưu mô tả chi tiết.
  description: '',
// Trường weight lưu khối lượng sản phẩm.
  weight: '',
// Trường material lưu chất liệu.
  material: '',
// Trường image_url lưu đường dẫn ảnh.
  image_url: '',
  image_urls: [],
// Trường featured lưu cờ ưu tiên hiển thị.
  featured: false,
// Trường active lưu trạng thái bật/tắt.
  active: true,
// Kết thúc object `blankDraft`.
};/** Chỉ lấy các trường biên tập được từ bài viết; id và timestamp do API quản lý. */
// Kiểu biểu mẫu bài viết gồm các trường được chỉnh sửa.
type NewsDraft = Pick<NewsArticle, 'title' | 'category' | 'summary' | 'content' | 'is_published'>;/** Giá trị khởi tạo cho biểu mẫu soạn bài mới. */
// Khởi tạo biểu mẫu bài viết mới.
const blankNewsDraft: NewsDraft = {
// Trường title lưu tiêu đề hiển thị.
  title: '',
// Trường category lưu nhóm danh mục.
  category: 'Tin tức',
// Trường summary lưu đoạn tóm tắt bài viết.
  summary: '',
// Trường content lưu nội dung thông báo.
  content: '',
// Trường is_published lưu trạng thái xuất bản.
  is_published: true,
// Kết thúc object `blankNewsDraft`.
};/** Các vùng nội dung được chọn trong dashboard mà không cần rời route admin. */
// Danh sách các khu vực trong màn quản trị.
type AdminSection = 'home' | 'orders-pending' | 'orders-other' | 'orders-delivered' | 'product-form' | 'products' | 'news' | 'reviews' | 'vouchers' | 'banners';/** Danh mục lối tắt trên dashboard; id khớp với các nhánh render của AdminSection. */
// Danh sách các khu vực có thể mở trong dashboard quản trị.
const adminSections: { id: Exclude<AdminSection, 'home'>; title: string; description: string }[] = [
// Khu vực quản trị orders-pending có nhãn “Đơn chờ xác nhận”.
  { id: 'orders-pending', title: 'Đơn chờ xác nhận', description: 'Xem riêng các đơn mới cần xử lý.' },
// Khu vực quản trị orders-other có nhãn “Đơn đang xử lý / đang giao”.
  { id: 'orders-other', title: 'Đơn đang xử lý / đang giao', description: 'Theo dõi đơn đang vận chuyển và dữ liệu hoàn tất cũ cần kiểm tra.' },
// Khu vực quản trị orders-delivered có nhãn “Đã giao thành công”.
  { id: 'orders-delivered', title: 'Đã giao thành công', description: 'Chỉ hiện đơn khách đã xác nhận nhận hàng.' },
// Khu vực quản trị product-form có nhãn “Thêm sản phẩm”.
  { id: 'product-form', title: 'Thêm sản phẩm', description: 'Tạo sản phẩm và tải ảnh từ thiết bị.' },
// Khu vực quản trị products có nhãn “Quản lý sản phẩm”.
  { id: 'products', title: 'Quản lý sản phẩm', description: 'Chỉnh sửa hoặc gỡ sản phẩm đang có.' },
// Khu vực quản trị news có nhãn “Quản lý tin tức”.
  { id: 'news', title: 'Quản lý tin tức', description: 'Soạn, chỉnh sửa, đăng hoặc lưu nháp bài viết.' },
// Khu vực quản trị reviews có nhãn “Quản lý đánh giá”.
  { id: 'reviews', title: 'Quản lý đánh giá', description: 'Kiểm tra và xử lý đánh giá sản phẩm.' },
// Khu vực quản trị vouchers có nhãn “Quản lý voucher”.
  { id: 'vouchers', title: 'Quản lý voucher', description: 'Tạo, sửa, bật/tắt hoặc xóa mã giảm giá.' },
// Khu vực quản trị banners có nhãn “Quản lý banner mở app”.
  { id: 'banners', title: 'Quản lý banner mở app', description: 'Đăng ảnh khuyến mãi bật lên khi khách mở ứng dụng.' },
// Kết thúc danh sách dữ liệu vừa khai báo.
];/** Nhóm sản phẩm hiện được phép chọn trong biểu mẫu. */
// Ba nhóm sản phẩm có thể chọn khi tạo sản phẩm.
const categoryOptions: ProductGroup[] = ['Vàng', 'Bạc', 'Kim cương & đá quý'];/** Chuyển mã trạng thái API thành nhãn đọc được trong danh sách đơn quản trị. */
// Bảng chuyển mã trạng thái đơn thành nhãn tiếng Việt.
const orderStatusNames: Record<OrderStatus, string> = {
// Trường pending lưu nhãn đơn chờ xác nhận.
  pending: 'Chờ xác nhận',
// Trường processing lưu nhãn đơn đang xử lý.
  processing: 'Đã xác nhận · Đang xử lý',
// Trường shipped lưu nhãn đơn đang giao.
  shipped: 'Đang giao',
// Trường completed lưu nhãn đơn hoàn tất.
  completed: 'Khách đã xác nhận nhận hàng',
// Trường cancelled lưu nhãn đơn đã hủy.
  cancelled: 'Đã hủy',
// Kết thúc object `orderStatusNames`.
};/** Dashboard quản trị tổng hợp đơn, sản phẩm, đánh giá, tin tức và liên kết tới màn quản lý riêng. */
// Khai báo màn hình AdminScreen.
export default function AdminScreen() {
// Lấy giá trị cần dùng từ state hoặc context.
  const {
// Truyền dữ liệu và action cần thiết vào StoreProvider.
    isAdmin, products, reviews, adminOrders, saveProduct, deleteProduct, saveReview, deleteReview,
// Truyền dữ liệu và action cần thiết vào StoreProvider.
    uploadProductImage, updateOrderStatus,
// Kết thúc giải cấu trúc state và action từ StoreContext.
  } = useStore();
// State form sản phẩm: bản nháp, asset preview, id đang sửa và cờ khóa các thao tác bất đồng bộ.
// Khởi tạo state draft cho component.
  const [draft, setDraft] = useState<ProductDraft>(blankDraft);
  const [selectedImages, setSelectedImages] = useState<ImagePickerAsset[]>([]);
// Khởi tạo state editingProductId cho component.
  const [editingProductId, setEditingProductId] = useState<string | undefined>();
// Khởi tạo state savingProduct cho component.
  const [savingProduct, setSavingProduct] = useState(false);
// Khởi tạo state deletingProductId cho component.
  const [deletingProductId, setDeletingProductId] = useState<string | null>(null);
// Khởi tạo state pickingImage cho component.
  const [pickingImage, setPickingImage] = useState(false);
// State biên tập đánh giá và bài viết; các id/null xác định form đang tạo mới hay chỉnh sửa.
// Khởi tạo state editingReview cho component.
  const [editingReview, setEditingReview] = useState<Review | null>(null);
// Khởi tạo state reviewComment cho component.
  const [reviewComment, setReviewComment] = useState('');
// Khởi tạo state reviewRating cho component.
  const [reviewRating, setReviewRating] = useState(5);
// Khởi tạo state newsArticles cho component.
  const [newsArticles, setNewsArticles] = useState<NewsArticle[]>([]);
// Khởi tạo state newsDraft cho component.
  const [newsDraft, setNewsDraft] = useState<NewsDraft>(blankNewsDraft);
// Khởi tạo state editingNewsId cho component.
  const [editingNewsId, setEditingNewsId] = useState<string | undefined>();
// Khởi tạo state savingNews cho component.
  const [savingNews, setSavingNews] = useState(false);
// Khởi tạo state newsError cho component.
  const [newsError, setNewsError] = useState<string | null>(null);
// section điều khiển nội dung dashboard đang hiển thị sau khi quyền admin được xác nhận.
// Khởi tạo state section cho component.
  const [section, setSection] = useState<AdminSection>('home');
// Chỉ admin mới gọi API tin tức; tải thành công thay state, tải lỗi ghi thông báo để form/danh sách hiển thị.
// Ghi nhớ callback loadNewsArticles giữa các lần render.
  const loadNewsArticles = useCallback(async () => {
// Kiểm tra điều kiện `!isAdmin`.
    if (!isAdmin) return;
// Bắt đầu khối có xử lý lỗi.
    try {
// Chờ tác vụ bất đồng bộ gán cho articles hoàn tất.
      const articles = await api.getAdminNewsArticles();
// Cập nhật state qua `setNewsArticles`.
      setNewsArticles(articles);
// Cập nhật state qua `setNewsError`.
      setNewsError(null);
// Kết thúc khối try; lỗi có thể chuyển sang catch.
    } catch (error) {
// Cập nhật state qua `setNewsError`.
      setNewsError(error instanceof Error ? error.message : String(error));
// Kết thúc khối xử lý lỗi catch.
    }
// Kết thúc callback xử lý.
  }, [isAdmin]);
// Đăng ký hiệu ứng đồng bộ khi các giá trị dependency thay đổi.
  useEffect(() => {
// Kiểm tra điều kiện `!isAdmin`.
    if (!isAdmin) return;
// Đặt cờ để ngăn cập nhật state sau khi component đã unmount.
    let active = true;
// Hàm AdminScreen xử lý logic của màn hình.
    void api.getAdminNewsArticles()
// Xử lý kết quả khi tác vụ bất đồng bộ hoàn tất.
      .then((articles) => {
// Kiểm tra điều kiện `active`.
        if (active) {
// Cập nhật state qua `setNewsArticles`.
          setNewsArticles(articles);
// Cập nhật state qua `setNewsError`.
          setNewsError(null);
// Kết thúc nhánh đúng của điều kiện `active`.
        }
// Kết thúc callback xử lý.
      })
// Bắt lỗi của tác vụ bất đồng bộ để cập nhật trạng thái lỗi.
      .catch((error: unknown) => {
// Kiểm tra điều kiện `active`.
        if (active) setNewsError(error instanceof Error ? error.message : String(error));
// Kết thúc callback xử lý.
      });
// Bắt đầu render giao diện của admin.
    return () => { active = false; };
// Kết thúc callback xử lý.
  }, [isAdmin]);
// Kiểm tra điều kiện `!isAdmin`.
  if (!isAdmin) {
// Bắt đầu render giao diện của admin.
    return (      <Page>        
        <BrandHeader subtitle="SERENA JEWELRY" right={<BackButton />} />        
        <Text style={styles.denied}>Khu vực này chỉ dành cho quản trị viên. Đăng nhập bằng tài khoản được cấp quyền trong MongoDB/BACKEND.</Text>        
        <Button title="ĐĂNG NHẬP" onPress={() => router.push('/auth')} />      
      </Page>
// Hàm AdminScreen xử lý logic của màn hình.
    );
// Kết thúc nhánh đúng của điều kiện `!isAdmin`.
  }
// Mỗi ô form đi qua helper này để chỉ đổi một khóa và giữ nguyên các trường nháp còn lại.
// Cập nhật một trường trong bản nháp sản phẩm.
  const setField = <K extends keyof ProductDraft>(key: K, value: ProductDraft[K]) =>
// Cập nhật state qua `setDraft`.
    setDraft((current) => ({ ...current, [key]: value }));
// Mở form sửa bằng cách chép dữ liệu đang lưu vào state; loại cũ được suy luận để admin có thể cập nhật.
// Callback startEditProduct nạp sản phẩm đã chọn vào biểu mẫu.
  const startEditProduct = (product: Product) => {
// Cập nhật state qua `setSection`.
    setSection('product-form');
// Cập nhật state qua `setEditingProductId`.
    setEditingProductId(product.id);
// Cập nhật state qua `setDraft`.
    setDraft({
// Trường name lưu tên hiển thị.
      name: product.name,
// Trường category lưu nhóm danh mục.
      category: getProductGroup(product) ?? 'Vàng',
// Trường product_type lưu loại sản phẩm.
      product_type: getProductType(product),
// Trường price lưu đơn giá sản phẩm.
      price: String(product.price),
// Trường description lưu mô tả chi tiết.
      description: product.description,
// Trường weight lưu khối lượng sản phẩm.
      weight: product.weight,
// Trường material lưu chất liệu.
      material: product.material,
// Trường image_url lưu đường dẫn ảnh.
      image_url: product.image_url,
      image_urls: product.image_urls?.length ? product.image_urls : [product.image_url],
// Trường featured lưu cờ ưu tiên hiển thị.
      featured: Boolean(product.featured),
// Trường active lưu trạng thái bật/tắt.
      active: product.active !== false,
// Kết thúc object tùy chọn của lời gọi.
    });
    setSelectedImages([]);
// Kết thúc callback startEditProduct.
  };
// Sau lưu/hủy, xóa id sửa và dữ liệu tạm rồi quay về danh sách sản phẩm.
// Callback resetProductForm xóa bản nháp và đóng chế độ chỉnh sửa.
  const resetProductForm = () => {
// Cập nhật state qua `setEditingProductId`.
    setEditingProductId(undefined);
// Cập nhật state qua `setDraft`.
    setDraft(blankDraft);
    setSelectedImages([]);
// Cập nhật state qua `setSection`.
    setSection('products');
// Kết thúc callback resetProductForm.
  };
// Mở thư viện ảnh của thiết bị; ảnh được giữ làm preview và chỉ tải lên khi admin bấm lưu.
// Mở thư viện ảnh để chọn ảnh sản phẩm.
  const chooseProductImages = async () => {
    const remainingSlots = 10 - draft.image_urls.length - selectedImages.length;
    if (remainingSlots <= 0) {
      Alert.alert('Đã đủ ảnh', 'Mỗi sản phẩm có thể có tối đa 10 ảnh. Hãy xóa ảnh cũ trước.');
      return;
    }
// Cập nhật state qua `setPickingImage`.
    setPickingImage(true);
// Bắt đầu khối có xử lý lỗi.
    try {
// Chờ tác vụ bất đồng bộ gán cho result hoàn tất.
      const result = await ImagePicker.launchImageLibraryAsync({
// Trường mediaTypes lưu chỉ cho phép chọn ảnh.
        mediaTypes: ['images'],
// Trường allowsEditing lưu không mở trình cắt ảnh sau khi chọn.
        allowsEditing: false,
        allowsMultipleSelection: true,
        selectionLimit: remainingSlots,
// Trường quality lưu chất lượng ảnh nén.
        quality: 0.8,
// Trường preferredAssetRepresentationMode lưu ưu tiên định dạng ảnh tương thích.
        preferredAssetRepresentationMode: ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Compatible,
// Kết thúc object tùy chọn của lời gọi.
      });
      if (!result.canceled && result.assets.length) {
        setSelectedImages((current) => {
          const knownUris = new Set(current.map((image) => image.uri));
          const newImages = result.assets.filter((image) => !knownUris.has(image.uri));
          return [...current, ...newImages].slice(0, current.length + remainingSlots);
        });
// Kết thúc nhánh đúng của điều kiện `!result.canceled && result.assets[0]`.
      }
// Kết thúc khối try; lỗi có thể chuyển sang catch.
    } catch (error) {
// Hiển thị hộp thoại “Không mở được thư viện ảnh” cho người dùng.
      Alert.alert('Không mở được thư viện ảnh', error instanceof Error ? error.message : 'Vui lòng thử lại.');
// Kết thúc khối xử lý lỗi catch.
    } finally {
// Cập nhật state qua `setPickingImage`.
      setPickingImage(false);
// Kết thúc khối dọn dẹp finally.
    }
// Kết thúc callback chooseProductImages.
  };
// Khi lưu: kiểm tra từng nhóm dữ liệu/ảnh trước, upload ảnh nếu có chọn mới rồi gọi context lưu và reset form.
// Kiểm tra và lưu dữ liệu sản phẩm, gồm cả ảnh nếu cần.
  const saveProductForm = async () => {
// Chuyển giá trị nhập thành số cho price.
    const price = Number(draft.price.replace(/[^\d]/g, ''));
// Lấy name sau khi bỏ khoảng trắng ở hai đầu.
    const name = draft.name.trim();
// Lấy savedImage sau khi bỏ khoảng trắng ở hai đầu.
    const savedImages = draft.image_urls.length ? draft.image_urls : (draft.image_url ? [draft.image_url] : []);
// Kiểm tra điều kiện `name.length < 2 || name.length > 120 || !Number.isFinite(price`.
    if (name.length < 2 || name.length > 120 || !Number.isFinite(price) || price <= 0) {
// Hiển thị hộp thoại “Kiểm tra sản phẩm” cho người dùng.
      Alert.alert('Kiểm tra sản phẩm', 'Tên cần từ 2 đến 120 ký tự và giá phải lớn hơn 0.');
// Kết thúc hàm mà không trả về giá trị.
      return;
// Kết thúc nhánh đúng của điều kiện `name.length < 2 || name.length > 120 || !Number.isFinite(price) || price <= 0`.
    }
    const validImageUrl = (imageUrl: string) => imageUrl.length <= 2048 && (
      /^https?:\/\//i.test(imageUrl) ||
      /^\/uploads\/products\/[a-f0-9]{32}\.(?:jpg|png|webp)$/i.test(imageUrl)
    );
    if (
      savedImages.length + selectedImages.length < 1 ||
      savedImages.length + selectedImages.length > 10 ||
      !savedImages.every(validImageUrl)
    ) {
      Alert.alert('Kiểm tra ảnh sản phẩm', 'Hãy chọn từ 1 đến 10 ảnh hợp lệ cho sản phẩm.');
// Kết thúc hàm mà không trả về giá trị.
      return;
    }
// Kiểm tra điều kiện `draft.description.length > 2000 || draft.weight.length > 80 || draft.material.length > 120`.
    if (draft.description.length > 2000 || draft.weight.length > 80 || draft.material.length > 120) {
// Hiển thị hộp thoại “Thông tin quá dài” cho người dùng.
      Alert.alert('Thông tin quá dài', 'Mô tả tối đa 2000, trọng lượng 80 và chất liệu 120 ký tự.');
// Kết thúc hàm mà không trả về giá trị.
      return;
// Kết thúc nhánh đúng của điều kiện `draft.description.length > 2000 || draft.weight.length > 80 || draft.material.length > 120`.
    }
// Kiểm tra điều kiện `!getProductTypes(draft.category`.
    if (!getProductTypes(draft.category).includes(draft.product_type)) {
// Hiển thị hộp thoại “Chọn loại sản phẩm” cho người dùng.
      Alert.alert('Chọn loại sản phẩm', 'Loại sản phẩm không phù hợp với danh mục đã chọn.');
// Kết thúc hàm mà không trả về giá trị.
      return;
// Kết thúc nhánh đúng của điều kiện `!getProductTypes(draft.category).includes(draft.product_type)`.
    }
// Cập nhật state qua `setSavingProduct`.
    setSavingProduct(true);
    const uploadedImageUrls: string[] = [];
// Bắt đầu khối có xử lý lỗi.
    try {
      for (const image of selectedImages) {
        uploadedImageUrls.push(await uploadProductImage(image));
      }
      const imageUrls = [...savedImages, ...uploadedImageUrls];
// Chờ `saveProduct` hoàn tất.
      await saveProduct({
// Sao chép các trường biểu mẫu vào payload gửi API.
        ...draft,
// Trường id lưu mã định danh.
        id: editingProductId,
// Gửi tên sản phẩm đã chuẩn hóa trong payload.
        name,
// Gửi giá sản phẩm đã xác thực trong payload.
        price,
// Trường description lưu mô tả chi tiết.
        description: draft.description.trim(),
// Trường weight lưu khối lượng sản phẩm.
        weight: draft.weight.trim(),
// Trường material lưu chất liệu.
        material: draft.material.trim(),
// Trường image_url lưu đường dẫn ảnh.
        image_url: imageUrls[0],
        image_urls: imageUrls,
// Kết thúc object tùy chọn của lời gọi.
      });
// Đặt lại dữ liệu biểu mẫu và đóng chế độ chỉnh sửa.
      resetProductForm();
// Kết thúc khối try; lỗi có thể chuyển sang catch.
    } catch (error) {
      if (uploadedImageUrls.length) {
        const imageUrls = [...savedImages, ...uploadedImageUrls];
        setDraft((current) => ({ ...current, image_url: imageUrls[0], image_urls: imageUrls }));
        setSelectedImages((current) => current.slice(uploadedImageUrls.length));
      }
// Hiển thị hộp thoại “Không thể lưu sản phẩm” cho người dùng.
      Alert.alert('Không thể lưu sản phẩm', error instanceof Error ? error.message : 'Vui lòng thử lại.');
// Kết thúc khối xử lý lỗi catch.
    } finally {
// Cập nhật state qua `setSavingProduct`.
      setSavingProduct(false);
// Kết thúc khối dọn dẹp finally.
    }
// Kết thúc callback saveProductForm.
  };
// Xóa sau xác nhận; web dùng confirm vì Alert.alert không mở hộp thoại nhất quán trên trình duyệt.
// Callback removeProduct xác nhận rồi xóa sản phẩm.
  const removeProduct = (product: Product) => {
// Gửi yêu cầu xóa bản ghi sau khi người dùng xác nhận.
    const performDelete = async () => {
// Cập nhật state qua `setDeletingProductId`.
      setDeletingProductId(product.id);
// Bắt đầu khối có xử lý lỗi.
      try {
// Chờ `deleteProduct` hoàn tất.
        await deleteProduct(product.id);
// Kết thúc khối try; lỗi có thể chuyển sang catch.
      } catch (error) {
// Lấy nội dung lỗi hoặc dùng thông báo thử lại mặc định.
        const message = error instanceof Error ? error.message : 'Vui lòng thử lại.';
// Kiểm tra điều kiện `Platform.OS === 'web'`.
        if (Platform.OS === 'web') {
// Hiển thị cảnh báo lỗi xóa sản phẩm trên trình duyệt web.
          window.alert(`Không thể xóa sản phẩm\n${message}`);
// Thực hiện nhánh thay thế khi điều kiện trước không đúng.
        } else {
// Hiển thị hộp thoại “Không thể xóa sản phẩm” cho người dùng.
          Alert.alert('Không thể xóa sản phẩm', message);
// Kết thúc nhánh thay thế cho điều kiện `Platform.OS === 'web'`.
        }
// Kết thúc khối xử lý lỗi catch.
      } finally {
// Cập nhật state qua `setDeletingProductId`.
        setDeletingProductId(null);
// Kết thúc khối dọn dẹp finally.
      }
// Kết thúc callback performDelete.
    };
// Kiểm tra điều kiện `Platform.OS === 'web'`.
    if (Platform.OS === 'web') {
// Kiểm tra điều kiện `window.confirm(`Xóa “${product.name}” khỏi danh mục?``.
      if (window.confirm(`Xóa “${product.name}” khỏi danh mục?`)) void performDelete();
// Kết thúc hàm mà không trả về giá trị.
      return;
// Kết thúc nhánh đúng của điều kiện `Platform.OS === 'web'`.
    }
// Hiển thị hộp thoại “Xóa sản phẩm?” cho người dùng.
    Alert.alert('Xóa sản phẩm?', `Xóa “${product.name}” khỏi danh mục?`, [
// Nút Hủy đóng hộp thoại mà không xóa dữ liệu.
      { text: 'Hủy', style: 'cancel' },
// Nút Xóa yêu cầu thực hiện thao tác xóa.
      { text: 'Xóa', style: 'destructive', onPress: () => void performDelete() },
// Kết thúc danh sách nút của hộp thoại xác nhận.
    ]);
// Kết thúc callback removeProduct.
  };
// Nếu đang sửa đánh giá thì gửi rating/comment mới qua store, rồi đóng chế độ sửa khi thành công.
// Lưu nội dung đánh giá đã chỉnh sửa.
  const updateReview = async () => {
// Kiểm tra điều kiện `!editingReview`.
    if (!editingReview) return;
// Bắt đầu khối có xử lý lỗi.
    try {
// Chờ `saveReview` hoàn tất.
      await saveReview({ id: editingReview.id, rating: reviewRating, comment: reviewComment });
// Cập nhật state qua `setEditingReview`.
      setEditingReview(null);
// Kết thúc khối try; lỗi có thể chuyển sang catch.
    } catch (error) {
// Hiển thị hộp thoại “Không thể lưu đánh giá” cho người dùng.
      Alert.alert('Không thể lưu đánh giá', error instanceof Error ? error.message : 'Vui lòng thử lại.');
// Kết thúc khối xử lý lỗi catch.
    }
// Kết thúc callback updateReview.
  };
// Chép nội dung đánh giá được chọn vào form để người quản trị chỉnh sửa.
// Callback startEditReview nạp đánh giá đã chọn vào biểu mẫu.
  const startEditReview = (review: Review) => {
// Cập nhật state qua `setReviewComment`.
    setReviewComment(review.comment);
// Cập nhật state qua `setReviewRating`.
    setReviewRating(review.rating);
// Cập nhật state qua `setEditingReview`.
    setEditingReview(review);
// Kết thúc callback startEditReview.
  };
// Hỏi xác nhận trước khi xóa vĩnh viễn; nếu request thất bại thì giữ nguyên danh sách và báo lỗi.
// Callback removeReview xác nhận rồi xóa đánh giá.
  const removeReview = (review: Review) => {
// Hiển thị hộp thoại “Xóa đánh giá?” cho người dùng.
    Alert.alert('Xóa đánh giá?', 'Đánh giá này sẽ bị xóa vĩnh viễn.', [
// Nút Hủy đóng hộp thoại mà không xóa dữ liệu.
      { text: 'Hủy', style: 'cancel' },
// Bắt đầu cấu hình nút xác nhận trong hộp thoại.
      {
// Trường text xác định nhãn của nút hộp thoại.
        text: 'Xóa',
// Trường style xác định kiểu hiển thị của nút hộp thoại.
        style: 'destructive',
// Trường onPress lưu hàm xử lý khi nhấn.
        onPress: () =>
// Gửi yêu cầu xóa đánh giá và cập nhật danh sách.
          deleteReview(review.id).catch((error: unknown) =>
// Hiển thị hộp thoại “Không thể xóa” cho người dùng.
            Alert.alert('Không thể xóa', error instanceof Error ? error.message : 'Vui lòng thử lại.'),
// Kết thúc callback lồng nhau trong cấu hình.
          ),
// Kết thúc object cấu hình.
      },
// Kết thúc danh sách nút của hộp thoại xác nhận.
    ]);
// Kết thúc callback removeReview.
  };
// Chuyển đơn đang chờ sang processing qua store; chỉ báo đã xác nhận sau khi backend trả thành công.
// Cập nhật trạng thái đơn hàng qua API.
  const changeOrderStatus = async (order: AdminOrder, status: OrderStatus) => {
// Bắt đầu khối có xử lý lỗi.
    try {
// Chờ `updateOrderStatus` hoàn tất.
      await updateOrderStatus(order.id, status);
// Hiển thị hộp thoại “Đã cập nhật” cho người dùng.
      Alert.alert('Đã cập nhật', `Đơn hàng #${order.id.slice(0, 8).toUpperCase()} · ${orderStatusNames[status]}.`);
// Kết thúc khối try; lỗi có thể chuyển sang catch.
    } catch (error) {
// Hiển thị hộp thoại “Không thể xác nhận đơn” cho người dùng.
      Alert.alert('Không thể xác nhận đơn', error instanceof Error ? error.message : 'Vui lòng thử lại.');
// Kết thúc khối xử lý lỗi catch.
    }
// Kết thúc callback changeOrderStatus.
  };
// Khi chọn bài trong danh sách, nạp toàn bộ nội dung vào form và giữ id để saveNews gọi API cập nhật.
// Callback startEditNews nạp bài viết đã chọn vào biểu mẫu.
  const startEditNews = (article: NewsArticle) => {
// Cập nhật state qua `setEditingNewsId`.
    setEditingNewsId(article.id);
// Cập nhật state qua `setNewsDraft`.
    setNewsDraft({
// Trường title lưu tiêu đề hiển thị.
      title: article.title,
// Trường category lưu nhóm danh mục.
      category: article.category,
// Trường summary lưu đoạn tóm tắt bài viết.
      summary: article.summary,
// Trường content lưu nội dung thông báo.
      content: article.content,
// Trường is_published lưu trạng thái xuất bản.
      is_published: article.is_published,
// Kết thúc object tùy chọn của lời gọi.
    });
// Kết thúc callback startEditNews.
  };
// Xóa id sửa và trả form về trạng thái tạo bài mới.
// Callback resetNewsForm xóa nội dung biểu mẫu bài viết.
  const resetNewsForm = () => {
// Cập nhật state qua `setEditingNewsId`.
    setEditingNewsId(undefined);
// Cập nhật state qua `setNewsDraft`.
    setNewsDraft(blankNewsDraft);
// Kết thúc callback resetNewsForm.
  };
// Khi lưu bài: trim/kiểm tra độ dài, gọi API tạo/sửa theo editingNewsId rồi tải lại danh sách quản trị.
// Kiểm tra dữ liệu rồi lưu hoặc đăng bài viết.
  const saveNews = async () => {
// Lấy title sau khi bỏ khoảng trắng ở hai đầu.
    const title = newsDraft.title.trim();
// Lấy category sau khi bỏ khoảng trắng ở hai đầu.
    const category = newsDraft.category.trim();
// Lấy summary sau khi bỏ khoảng trắng ở hai đầu.
    const summary = newsDraft.summary.trim();
// Lấy content sau khi bỏ khoảng trắng ở hai đầu.
    const content = newsDraft.content.trim();
// Kiểm tra độ dài tiêu đề, chuyên mục, tóm tắt và nội dung bài viết.
    if (
// Giới hạn tiêu đề bài viết từ 2 đến 160 ký tự.
      title.length < 2 || title.length > 160 ||
// Yêu cầu chọn chuyên mục và giới hạn độ dài.
      !category || category.length > 60 ||
// Yêu cầu đoạn tóm tắt và giới hạn 300 ký tự.
      !summary || summary.length > 300 ||
// Yêu cầu nội dung bài viết và giới hạn 10.000 ký tự.
      !content || content.length > 10000
// Bắt đầu nhánh xử lý khi dữ liệu không hợp lệ.
    ) {
// Hiển thị hộp thoại “Kiểm tra bài viết” cho người dùng.
      Alert.alert('Kiểm tra bài viết', 'Tiêu đề tối đa 160, chuyên mục 60, tóm tắt 300 và nội dung 10.000 ký tự.');
// Kết thúc hàm mà không trả về giá trị.
      return;
// Kết thúc nhánh từ chối bài viết không hợp lệ.
    }
// Cập nhật state qua `setSavingNews`.
    setSavingNews(true);
// Bắt đầu khối có xử lý lỗi.
    try {
// Chờ `api.saveNewsArticle` hoàn tất.
      await api.saveNewsArticle({
// Sao chép các trường biểu mẫu vào payload gửi API.
        ...newsDraft,
// Trường id lưu mã định danh.
        id: editingNewsId,
// Gửi tiêu đề đã chuẩn hóa trong payload.
        title,
// Gửi nhóm bài viết đã chọn trong payload.
        category,
// Gửi đoạn tóm tắt đã kiểm tra trong payload.
        summary,
// Gửi nội dung bài viết đã kiểm tra trong payload.
        content,
// Kết thúc object tùy chọn của lời gọi.
      });
// Đặt lại dữ liệu biểu mẫu và đóng chế độ chỉnh sửa.
      resetNewsForm();
// Chờ `loadNewsArticles` hoàn tất.
      await loadNewsArticles();
// Kết thúc khối try; lỗi có thể chuyển sang catch.
    } catch (error) {
// Hiển thị hộp thoại “Không thể lưu bài viết” cho người dùng.
      Alert.alert('Không thể lưu bài viết', error instanceof Error ? error.message : 'Vui lòng thử lại.');
// Kết thúc khối xử lý lỗi catch.
    } finally {
// Cập nhật state qua `setSavingNews`.
      setSavingNews(false);
// Kết thúc khối dọn dẹp finally.
    }
// Kết thúc callback saveNews.
  };
// Chờ xác nhận xóa, gọi API rồi tải lại danh sách để giao diện phản ánh kết quả backend.
// Callback removeNewsArticle xác nhận rồi xóa bài viết.
  const removeNewsArticle = (article: NewsArticle) => {
// Hiển thị hộp thoại “Xóa bài viết?” cho người dùng.
    Alert.alert('Xóa bài viết?', `Xóa “${article.title}” khỏi Tạp chí Serena?`, [
// Nút Hủy đóng hộp thoại mà không xóa dữ liệu.
      { text: 'Hủy', style: 'cancel' },
// Bắt đầu cấu hình nút xác nhận trong hộp thoại.
      {
// Trường text xác định nhãn của nút hộp thoại.
        text: 'Xóa',
// Trường style xác định kiểu hiển thị của nút hộp thoại.
        style: 'destructive',
// Trường onPress lưu hàm xử lý khi nhấn.
        onPress: () => {
// Kết thúc callback lồng nhau trong cấu hình.
          void api.deleteNewsArticle(article.id)
// Xử lý kết quả khi tác vụ bất đồng bộ hoàn tất.
            .then(loadNewsArticles)
// Bắt lỗi của tác vụ bất đồng bộ để cập nhật trạng thái lỗi.
            .catch((error: unknown) =>
// Hiển thị hộp thoại “Không thể xóa bài viết” cho người dùng.
              Alert.alert('Không thể xóa bài viết', error instanceof Error ? error.message : 'Vui lòng thử lại.'),
// Kết thúc callback lồng nhau trong cấu hình.
            );
// Kết thúc callback onPress.
        },
// Kết thúc object cấu hình.
      },
// Kết thúc danh sách nút của hộp thoại xác nhận.
    ]);
// Kết thúc callback removeNewsArticle.
  };
// Render một khu vực theo section; các action thay section thay nội dung giữa danh sách và biểu mẫu.
// Bắt đầu render giao diện của admin.
  return (    <Page>      
      <BrandHeader subtitle="QUẢN LÝ CỬA HÀNG" right={<BackButton />} />      
      <SectionTitle title={section === 'home' ? 'Quản trị Serena' : adminSections.find((item) => item.id === section)?.title ?? 'Quản trị Serena'} />      
      {section !== 'home' && (        <Button title="← QUAY LẠI BẢNG QUẢN TRỊ" secondary onPress={() => setSection('home')} />      )}      
      {section === 'home' && (        <View style={styles.sectionMenu}>          
          <Text style={styles.menuIntro}>Chọn một khu vực để quản lý riêng, tránh gộp tất cả thao tác trên cùng màn hình.</Text>          
          {adminSections.map((item) => {            const count = item.id === 'orders-pending'              ? adminOrders.filter((order) => order.status === 'pending').length              : item.id === 'orders-other'                ? adminOrders.filter((order) =>                    ['processing', 'shipped', 'cancelled'].includes(order.status) ||                    (order.status === 'completed' && order.delivery_confirmed_by_customer !== true),                  ).length                : item.id === 'orders-delivered'                  ? adminOrders.filter((order) => order.delivery_confirmed_by_customer === true).length                : item.id === 'products'                  ? products.length                  : item.id === 'news'                    ? newsArticles.length                    : item.id === 'reviews'                      ? reviews.length                      : null;            return (              <Pressable                key={item.id}                onPress={() => {                  if (item.id === 'vouchers') {                    router.push('/admin-vouchers');                    return;                  }                  if (item.id === 'banners') {                    router.push('/admin-banners');                    return;                  }                  setSection(item.id);                }}                style={styles.menuCard}>                
                <View style={styles.orderHead}>                  
                  <Text style={styles.menuTitle}>{item.title}</Text>                  
                  {count !== null && <Text style={styles.menuCount}>{count}</Text>}                
                </View>                
                <Text style={styles.menuDescription}>{item.description}</Text>              
              </Pressable>            );          })}        
        </View>      )}      
      {(section === 'orders-pending' || section === 'orders-other' || section === 'orders-delivered') && (        <>          
          <Text style={styles.menuIntro}>            
            {section === 'orders-pending'              ? 'Các đơn mới đang chờ bạn xác nhận.'              : section === 'orders-delivered'                ? 'Đơn chỉ xuất hiện ở đây sau khi khách bấm xác nhận đã nhận hàng.'                : 'Theo dõi đơn đang xử lý hoặc vận chuyển; khách sẽ tự xác nhận khi đã nhận hàng.'}          
          </Text>          
          {(() => {            const visibleOrders = adminOrders.filter((order) =>              section === 'orders-pending'                ? order.status === 'pending'                : section === 'orders-delivered'                  ? order.delivery_confirmed_by_customer === true                  : ['processing', 'shipped', 'cancelled'].includes(order.status) ||                    (order.status === 'completed' && order.delivery_confirmed_by_customer !== true),            );            return visibleOrders.length === 0 ? (              <Text style={styles.reviewBody}>                
                {section === 'orders-pending'                  ? 'Không có đơn nào đang chờ xác nhận.'                  : section === 'orders-delivered'                    ? 'Chưa có khách hàng xác nhận đã nhận đơn.'                    : 'Chưa có đơn đang xử lý hoặc đang giao.'}              
              </Text>            ) : visibleOrders.map((order) => (              <View key={order.id} style={styles.reviewCard}>                
                <View style={styles.orderHead}>                  
                  <Text style={styles.productName}>ĐƠN #{order.id.slice(0, 8).toUpperCase()}</Text>                  
                  <Text style={styles.action}>                    
                    {order.status === 'completed' && order.delivery_confirmed_by_customer !== true                      ? 'Đơn cũ · chưa xác minh khách nhận'                      : orderStatusNames[order.status]}                  
                  </Text>                
                </View>                
                <Text style={styles.reviewer}>{order.customer_name || 'Khách hàng'}</Text>                
                <Text style={styles.reviewBody}>{order.customer_email}</Text>                
                {order.customer_phone ? <Text style={styles.reviewBody}>{order.customer_phone}</Text> : null}                
                {order.shipping_phone ? <Text style={styles.reviewBody}>Điện thoại nhận hàng: {order.shipping_phone}</Text> : null}                
                <Text style={styles.reviewBody}>                  Địa chỉ giao hàng: {order.shipping_address || 'Đơn cũ chưa có thông tin địa chỉ.'}                
                </Text>                
                {order.items.map((item, index) => (                  <Text key={`${item.product_id ?? item.product_name}-${index}`} style={styles.reviewBody}>                    
                    {item.product_name} · {item.quantity} × {formatPrice(item.unit_price)}                  
                  </Text>                ))}                
                <Text style={styles.productPrice}>{formatPrice(order.total)}</Text>                
                {order.status === 'pending' && (                  <Button title="XÁC NHẬN ĐƠN HÀNG" onPress={() => void changeOrderStatus(order, 'processing')} />                )}                
                {order.status === 'processing' && (                  <Button title="CHUYỂN SANG ĐANG GIAO" secondary onPress={() => void changeOrderStatus(order, 'shipped')} />                )}              
              </View>            ));          })()}        
        </>      )}      
      {section === 'product-form' && (        <View style={styles.panel}>          
          <Text style={styles.formTitle}>{editingProductId ? 'Chỉnh sửa sản phẩm' : 'Thêm sản phẩm mới'}</Text>          
          <Input value={draft.name} onChangeText={(value) => setField('name', value)} placeholder="Tên sản phẩm" />          
          <View style={styles.categories}>            
            {categoryOptions.map((category) => (              <Pressable                key={category}                onPress={() =>                  setDraft((current) => ({                    ...current,                    category,                    product_type: getProductTypes(category).includes(current.product_type)                      ? current.product_type                      : 'Dây chuyền',                  }))                }                style={[styles.categoryChip, draft.category === category && styles.selectedChip]}>                
                <Text style={[styles.categoryText, draft.category === category && styles.selectedText]}>{category}</Text>              
              </Pressable>            ))}          
          </View>          
          <Text style={styles.fieldLabel}>Loại sản phẩm</Text>          
          <View style={styles.categories}>            
            {getProductTypes(draft.category).map((productType) => (              <Pressable                key={productType}                accessibilityRole="button"                accessibilityState={{ selected: draft.product_type === productType }}                onPress={() => setField('product_type', productType)}                style={[styles.categoryChip, draft.product_type === productType && styles.selectedChip]}>                
                <Text style={[styles.categoryText, draft.product_type === productType && styles.selectedText]}>{productType}</Text>              
              </Pressable>            ))}          
          </View>          
          <Input value={draft.price} onChangeText={(value) => setField('price', value)} placeholder="Giá (VND)" keyboardType="numeric" />          
          <Input value={draft.weight} onChangeText={(value) => setField('weight', value)} placeholder="Trọng lượng" />          
          <Input value={draft.material} onChangeText={(value) => setField('material', value)} placeholder="Chất liệu" />          
          <View style={styles.imagePicker}>
            <View style={styles.imagePreviews}>
              {draft.image_urls.map((imageUrl, index) => (
                <View key={`saved-${imageUrl}`} style={styles.imagePreview}>
                  <ProductImage uri={imageUrl} height={100} />
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Xóa ảnh ${index + 1}`}
                    onPress={() => setDraft((current) => {
                      const image_urls = current.image_urls.filter((_, imageIndex) => imageIndex !== index);
                      return { ...current, image_urls, image_url: image_urls[0] ?? '' };
                    })}
                    style={styles.removeImage}
                  >
                    <Text style={styles.removeImageText}>×</Text>
                  </Pressable>
                </View>
              ))}
              {selectedImages.map((image, index) => (
                <View key={`new-${image.uri}`} style={styles.imagePreview}>
                  <ProductImage uri={image.uri} height={100} />
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Xóa ảnh mới ${index + 1}`}
                    onPress={() => setSelectedImages((current) => current.filter((_, imageIndex) => imageIndex !== index))}
                    style={styles.removeImage}
                  >
                    <Text style={styles.removeImageText}>×</Text>
                  </Pressable>
                </View>
              ))}
              {!draft.image_urls.length && !selectedImages.length && (
                <View style={styles.emptyImage}>
                  <Text style={styles.reviewBody}>Chưa chọn ảnh sản phẩm</Text>
                </View>
              )}
            </View>
            <Button
              title={pickingImage ? 'ĐANG MỞ THƯ VIỆN…' : `THÊM ẢNH (${draft.image_urls.length + selectedImages.length}/10)`}
              onPress={() => void chooseProductImages()}
              secondary
              disabled={pickingImage || savingProduct || draft.image_urls.length + selectedImages.length >= 10}
            />
            <Text style={styles.imageHelp}>Chọn tối đa 10 ảnh JPEG, PNG hoặc WebP (mỗi ảnh tối đa 10 MB). Ảnh đầu tiên làm ảnh bìa.</Text>
          </View>          
          <Input value={draft.description} onChangeText={(value) => setField('description', value)} placeholder="Mô tả" multiline style={styles.description} />          
          <View style={styles.flags}>            
            <Pressable onPress={() => setField('featured', !draft.featured)}><Text style={styles.flagText}>{draft.featured ? '☑' : '□'}  Nổi bật</Text></Pressable>            
            <Pressable onPress={() => setField('active', !draft.active)}><Text style={styles.flagText}>{draft.active ? '☑' : '□'}  Đang bán</Text></Pressable>          
          </View>          
          <Button            title={savingProduct ? selectedImages.length ? 'ĐANG TẢI ẢNH & LƯU…' : 'ĐANG LƯU…' : editingProductId ? 'LƯU THAY ĐỔI' : 'THÊM SẢN PHẨM'}            onPress={saveProductForm}            disabled={savingProduct}          />          
          {editingProductId && <Button title="HỦY CHỈNH SỬA" secondary onPress={resetProductForm} />}        
        </View>      )}      
      {section === 'products' && (        <>          
          <Button            title="THÊM SẢN PHẨM MỚI"            onPress={() => {              setEditingProductId(undefined);              setDraft(blankDraft);              setSelectedImages([]);              setSection('product-form');            }}          />          
          {products.length === 0 ? <Text style={styles.reviewBody}>Chưa có sản phẩm nào.</Text> : null}          
          {products.map((product) => (            <View key={product.id} style={styles.listCard}>              
              <ProductImage uri={product.image_url} height={112} />              
              <View style={styles.listInfo}>                
                <Text style={styles.productName}>{product.name}</Text>                
                <Text style={styles.reviewProduct}>                  
                  {getProductGroup(product) ?? product.category} · {getProductType(product)}                
                </Text>                
                <Text style={styles.productPrice}>{formatPrice(product.price)}</Text>                
                <View style={styles.productActions}>                  
                  <Pressable                    accessibilityRole="button"                    onPress={() => startEditProduct(product)}                    style={styles.productEditButton}>                    
                    <Text style={styles.action}>Chỉnh sửa</Text>                  
                  </Pressable>                  
                  <Pressable                    accessibilityRole="button"                    accessibilityLabel={`Xóa ${product.name}`}                    disabled={deletingProductId === product.id}                    hitSlop={10}                    onPress={() => removeProduct(product)}                    style={styles.productDeleteButton}>                    
                    <Text style={styles.delete}>{deletingProductId === product.id ? 'Đang xóa…' : 'Xóa'}</Text>                  
                  </Pressable>                
                </View>              
              </View>            
            </View>          ))}        
        </>      )}      
      {section === 'news' && (        <>          
          <SectionTitle title={`Bài viết · ${newsArticles.length}`} />          
          {newsError ? <Text style={styles.reviewBody}>{newsError}</Text> : null}          
          <View style={styles.panel}>            
            <Text style={styles.formTitle}>{editingNewsId ? 'Chỉnh sửa bài viết' : 'Tạo bài viết mới'}</Text>            
            <Input value={newsDraft.title} onChangeText={(title) => setNewsDraft((current) => ({ ...current, title }))} placeholder="Tiêu đề bài viết" maxLength={160} />            
            <Input value={newsDraft.category} onChangeText={(category) => setNewsDraft((current) => ({ ...current, category }))} placeholder="Chuyên mục" maxLength={60} />            
            <Input value={newsDraft.summary} onChangeText={(summary) => setNewsDraft((current) => ({ ...current, summary }))} placeholder="Tóm tắt bài viết" multiline maxLength={300} style={styles.description} />            
            <Input value={newsDraft.content} onChangeText={(content) => setNewsDraft((current) => ({ ...current, content }))} placeholder="Nội dung bài viết" multiline maxLength={10000} style={styles.newsContent} />            
            <Pressable              accessibilityRole="checkbox"              accessibilityState={{ checked: newsDraft.is_published }}              onPress={() => setNewsDraft((current) => ({ ...current, is_published: !current.is_published }))}>              
              <Text style={styles.flagText}>{newsDraft.is_published ? '☑' : '□'}  Đăng công khai cho khách</Text>            
            </Pressable>            
            <Button title={savingNews ? 'ĐANG LƯU…' : editingNewsId ? 'LƯU THAY ĐỔI' : 'TẠO BÀI VIẾT'} onPress={() => void saveNews()} disabled={savingNews} />            
            {editingNewsId && <Button title="HỦY CHỈNH SỬA" secondary onPress={resetNewsForm} />}          
          </View>          
          {newsArticles.map((article) => (            <View key={article.id} style={styles.reviewCard}>              
              <View style={styles.orderHead}>                
                <Text style={styles.productName}>{article.title}</Text>                
                <Text style={styles.reviewProduct}>{article.is_published ? 'Đã đăng' : 'Bản nháp'}</Text>              
              </View>              
              <Text style={styles.reviewProduct}>{article.category} · {new Date(article.created_at).toLocaleDateString('vi-VN')}</Text>              
              <Text style={styles.reviewBody}>{article.summary}</Text>              
              <View style={styles.inlineActions}>                
                <Pressable onPress={() => startEditNews(article)}><Text style={styles.action}>Chỉnh sửa</Text></Pressable>                
                <Pressable onPress={() => removeNewsArticle(article)}><Text style={styles.delete}>Xóa</Text></Pressable>              
              </View>            
            </View>          ))}        
        </>      )}      
      {section === 'reviews' && (        <>          
          <SectionTitle title={`Đánh giá · ${reviews.length}`} />          
          {reviews.map((review) => (            <View key={review.id} style={styles.reviewCard}>              
              <Text style={styles.reviewer}>{review.is_anonymous ? 'Người dùng ẩn danh' : review.author_name}</Text>              
              <Text style={styles.reviewProduct}>                
                {products.find((product) => product.id === review.product_id)?.name ?? 'Sản phẩm'}              
              </Text>              
              {editingReview?.id === review.id ? (                <>                  
                  <View style={styles.stars}>                    
                    {[1, 2, 3, 4, 5].map((star) => (                      <Pressable key={star} onPress={() => setReviewRating(star)}>                        
                        <Text style={[styles.star, star <= reviewRating && styles.starActive]}>★</Text>                      
                      </Pressable>                    ))}                  
                  </View>                  
                  <Input value={reviewComment} onChangeText={setReviewComment} multiline style={styles.description} />                  
                  <View style={styles.inlineActions}>                    
                    <Pressable onPress={updateReview}><Text style={styles.action}>Lưu</Text></Pressable>                    
                    <Pressable onPress={() => setEditingReview(null)}><Text style={styles.action}>Hủy</Text></Pressable>                  
                  </View>                
                </>              ) : (                <>                  
                  <Text style={styles.reviewBody}>{'★'.repeat(review.rating)}  
  {review.comment}</Text>                  
                  <View style={styles.inlineActions}>                    
                    <Pressable onPress={() => startEditReview(review)}><Text style={styles.action}>Chỉnh sửa</Text></Pressable>                    
                    <Pressable onPress={() => removeReview(review)}><Text style={styles.delete}>Xóa</Text></Pressable>                  
                  </View>                
                </>              )}            
            </View>          ))}        
        </>      )}    
    </Page>
// Hàm AdminScreen xử lý logic của màn hình.
  );
// Kết thúc hàm AdminScreen.
}
// Nhóm style cho dashboard, thẻ đơn/sản phẩm, biểu mẫu và trạng thái quản trị.
// Khai báo style dùng chung cho giao diện.
const styles = StyleSheet.create({
// Style denied định dạng nhóm thành phần giao diện.
  denied: { color: colors.muted, fontSize: 15, lineHeight: 23, paddingVertical: 20 },
// Style panel định dạng khung nhập liệu.
  panel: { padding: 15, backgroundColor: colors.surface, borderRadius: 5, borderColor: colors.line, borderWidth: 1, gap: 11 },
// Style sectionMenu định dạng nhóm thành phần giao diện.
  sectionMenu: { gap: 10 },
// Style menuIntro định dạng nhóm thành phần giao diện.
  menuIntro: { color: colors.muted, fontSize: 13, lineHeight: 20 },
// Style menuCard định dạng nhóm thành phần giao diện.
  menuCard: { padding: 15, backgroundColor: colors.surface, borderColor: colors.line, borderWidth: 1, borderRadius: 5, gap: 7 },
// Style menuTitle định dạng nhóm thành phần giao diện.
  menuTitle: { color: colors.ink, fontSize: 15, fontWeight: '600', flexShrink: 1 },
// Style menuDescription định dạng nhóm thành phần giao diện.
  menuDescription: { color: colors.muted, fontSize: 12, lineHeight: 18 },
// Style menuCount định dạng nhóm thành phần giao diện.
  menuCount: { color: colors.gold, fontSize: 14, fontWeight: '700' },
// Style formTitle định dạng nhóm thành phần giao diện.
  formTitle: { color: colors.ink, fontFamily: 'Georgia', fontSize: 19, marginBottom: 3 },
// Style fieldLabel định dạng nhóm thành phần giao diện.
  fieldLabel: { color: colors.ink, fontSize: 13, fontWeight: '600' },
// Style categories định dạng nhóm thành phần giao diện.
  categories: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, minWidth: 0 },
// Style categoryChip định dạng nhóm thành phần giao diện.
  categoryChip: { paddingHorizontal: 9, paddingVertical: 8, borderRadius: 15, borderColor: colors.line, borderWidth: 1 },
// Style selectedChip định dạng nút lựa chọn đang chọn.
  selectedChip: { backgroundColor: colors.dark, borderColor: colors.dark },
// Style categoryText định dạng nhóm thành phần giao diện.
  categoryText: { color: colors.muted, fontSize: 10 },
// Style selectedText định dạng chữ trong nút đang chọn.
  selectedText: { color: '#FFFDF7' },
// Trường description lưu mô tả chi tiết.
  description: { minHeight: 82, textAlignVertical: 'top', paddingTop: 12 },
// Style imagePicker định dạng nhóm thành phần giao diện.
  imagePicker: { gap: 8 },
  imagePreviews: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  imagePreview: { width: '48%', position: 'relative', overflow: 'hidden', borderRadius: 4 },
  removeImage: {
    position: 'absolute', top: 5, right: 5, width: 25, height: 25, borderRadius: 13,
    alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(32,28,22,0.78)',
  },
  removeImageText: { color: '#FFFFFF', fontSize: 20, lineHeight: 22 },
// Style emptyImage định dạng vùng xem trước ảnh trống.
  emptyImage: {
// Thuộc tính minHeight điều chỉnh chiều cao tối thiểu.
    minHeight: 120, alignItems: 'center', justifyContent: 'center',
// Trong style emptyImage, backgroundColor: colors.background đặt màu nền.
    backgroundColor: colors.background, borderWidth: 1, borderColor: colors.line,
// Kết thúc cấu hình `emptyImage`.
  },
// Style imageHelp định dạng nhóm thành phần giao diện.
  imageHelp: { color: colors.muted, fontSize: 11, lineHeight: 16 },
// Style flags định dạng nhóm thành phần giao diện.
  flags: { flexDirection: 'row', gap: 22 },
// Style newsContent định dạng nhóm thành phần giao diện.
  newsContent: { minHeight: 180, textAlignVertical: 'top', paddingTop: 12 },
// Style flagText định dạng nhóm thành phần giao diện.
  flagText: { color: colors.ink, fontSize: 13 },
// Style listCard định dạng nhóm thành phần giao diện.
  listCard: { width: '100%', backgroundColor: colors.surface, borderColor: colors.line, borderWidth: 1, borderRadius: 5, overflow: 'hidden' },
// Style listInfo định dạng nhóm thành phần giao diện.
  listInfo: { padding: 12, gap: 7, minWidth: 0 },
// Style productName định dạng nhóm thành phần giao diện.
  productName: { color: colors.ink, fontSize: 15, fontWeight: '600' },
// Style productPrice định dạng nhóm thành phần giao diện.
  productPrice: { color: colors.gold, fontWeight: '600' },
// Style inlineActions định dạng nhóm thành phần giao diện.
  inlineActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 18, marginTop: 3 },
// Style productActions định dạng nhóm thành phần giao diện.
  productActions: { flexDirection: 'row', flexWrap: 'nowrap', alignItems: 'center', gap: 12, marginTop: 3 },
// Style productEditButton định dạng nút sửa sản phẩm.
  productEditButton: { width: 88, minHeight: 36, justifyContent: 'center' },
// Style productDeleteButton định dạng nút xóa sản phẩm.
  productDeleteButton: { width: 56, minHeight: 36, justifyContent: 'center' },
// Style action định dạng nhóm nút thao tác.
  action: { color: colors.gold, fontSize: 13, fontWeight: '600' },
// Style delete định dạng nút xóa.
  delete: { color: '#9B453E', fontSize: 13 },
// Style reviewCard định dạng thẻ đánh giá.
  reviewCard: { padding: 14, backgroundColor: colors.surface, borderColor: colors.line, borderWidth: 1, borderRadius: 5, gap: 8 },
// Style orderHead định dạng phần đầu thẻ đơn hàng.
  orderHead: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 10 },
// Style reviewer định dạng tên người đánh giá.
  reviewer: { color: colors.ink, fontWeight: '600' },
// Style reviewProduct định dạng tên sản phẩm được đánh giá.
  reviewProduct: { color: colors.muted, fontSize: 11 },
// Style reviewBody định dạng nội dung đánh giá.
  reviewBody: { color: colors.muted, lineHeight: 19 },
// Style stars định dạng hàng điểm sao.
  stars: { flexDirection: 'row', gap: 7 },
// Style star định dạng biểu tượng sao.
  star: { color: '#D8D1C4', fontSize: 25 },
// Style starActive định dạng sao đang được chọn.
  starActive: { color: colors.gold },
// Kết thúc object tùy chọn của lời gọi.
});