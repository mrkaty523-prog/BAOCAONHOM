/**
 * Khi route mở, useStore cung cấp quyền và dữ liệu cửa hàng; người không phải admin chỉ thấy
 * màn từ chối và nút đăng nhập. Admin được tải danh sách tin, rồi state section điều khiển
 * màn con nào xuất hiện. Form kiểm tra dữ liệu, tải ảnh nếu chọn, gọi API/context để lưu,
 * sau đó nạp lại danh sách; thao tác xóa/xác nhận luôn đợi kết quả và báo lỗi cho admin.
 */
import { router } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import type { ImagePickerAsset } from 'expo-image-picker';
import { useCallback, useEffect, useState } from 'react';
import { Alert, Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { BackButton, BrandHeader, Button, colors, formatPrice, Input, Page, ProductImage, SectionTitle } from '@/components/ui';
import { useStore } from '@/context/store-context';
import * as api from '@/services/api';
import { getProductGroup, getProductType, getProductTypes, type ProductGroup } from '@/services/product-categories';
import type { AdminOrder, NewsArticle, OrderStatus, Product, ProductType, Review } from '@/types/store';


/** Giá trị nhập của form sản phẩm; price vẫn là chuỗi cho tới bước kiểm tra/lưu. */
type ProductDraft = {
  name: string;
  category: ProductGroup;
  product_type: ProductType;
  price: string;
  description: string;
  weight: string;
  material: string;
  image_url: string;
  featured: boolean;
  active: boolean;
};


const blankDraft: ProductDraft = {
  name: '',
  category: 'Vàng',
  product_type: 'Dây chuyền',
  price: '',
  description: '',
  weight: '',
  material: '',
  image_url: '',
  featured: false,
  active: true,
};


/** Chỉ lấy các trường biên tập được từ bài viết; id và timestamp do API quản lý. */
type NewsDraft = Pick<NewsArticle, 'title' | 'category' | 'summary' | 'content' | 'is_published'>;
/** Giá trị khởi tạo cho biểu mẫu soạn bài mới. */
const blankNewsDraft: NewsDraft = {
  title: '',
  category: 'Tin tức',
  summary: '',
  content: '',
  is_published: true,
};

/** Các vùng nội dung được chọn trong dashboard mà không cần rời route admin. */
type AdminSection = 'home' | 'orders-pending' | 'orders-other' | 'orders-delivered' | 'product-form' | 'products' | 'news' | 'reviews' | 'vouchers' | 'banners';

/** Danh mục lối tắt trên dashboard; id khớp với các nhánh render của AdminSection. */
const adminSections: { id: Exclude<AdminSection, 'home'>; title: string; description: string }[] = [
  { id: 'orders-pending', title: 'Đơn chờ xác nhận', description: 'Xem riêng các đơn mới cần xử lý.' },
  { id: 'orders-other', title: 'Đơn đang xử lý / đang giao', description: 'Theo dõi đơn đang vận chuyển và dữ liệu hoàn tất cũ cần kiểm tra.' },
  { id: 'orders-delivered', title: 'Đã giao thành công', description: 'Chỉ hiện đơn khách đã xác nhận nhận hàng.' },
  { id: 'product-form', title: 'Thêm sản phẩm', description: 'Tạo sản phẩm và tải ảnh từ thiết bị.' },
  { id: 'products', title: 'Quản lý sản phẩm', description: 'Chỉnh sửa hoặc gỡ sản phẩm đang có.' },
  { id: 'news', title: 'Quản lý tin tức', description: 'Soạn, chỉnh sửa, đăng hoặc lưu nháp bài viết.' },
  { id: 'reviews', title: 'Quản lý đánh giá', description: 'Kiểm tra và xử lý đánh giá sản phẩm.' },
  { id: 'vouchers', title: 'Quản lý voucher', description: 'Tạo, sửa, bật/tắt hoặc xóa mã giảm giá.' },
  { id: 'banners', title: 'Quản lý banner mở app', description: 'Đăng ảnh khuyến mãi bật lên khi khách mở ứng dụng.' },
];


/** Nhóm sản phẩm hiện được phép chọn trong biểu mẫu. */
const categoryOptions: ProductGroup[] = ['Vàng', 'Bạc', 'Kim cương & đá quý'];

/** Chuyển mã trạng thái API thành nhãn đọc được trong danh sách đơn quản trị. */
const orderStatusNames: Record<OrderStatus, string> = {
  pending: 'Chờ xác nhận',
  processing: 'Đã xác nhận · Đang xử lý',
  shipped: 'Đang giao',
  completed: 'Khách đã xác nhận nhận hàng',
  cancelled: 'Đã hủy',
};


/** Dashboard quản trị tổng hợp đơn, sản phẩm, đánh giá, tin tức và liên kết tới màn quản lý riêng. */
export default function AdminScreen() {
  const {
    isAdmin, products, reviews, adminOrders, saveProduct, deleteProduct, saveReview, deleteReview,
    uploadProductImage, updateOrderStatus,
  } = useStore();
  // State form sản phẩm: bản nháp, asset preview, id đang sửa và cờ khóa các thao tác bất đồng bộ.
  const [draft, setDraft] = useState<ProductDraft>(blankDraft);
  const [selectedImage, setSelectedImage] = useState<ImagePickerAsset | null>(null);
  const [editingProductId, setEditingProductId] = useState<string | undefined>();
  const [savingProduct, setSavingProduct] = useState(false);
  const [deletingProductId, setDeletingProductId] = useState<string | null>(null);
  const [pickingImage, setPickingImage] = useState(false);
  // State biên tập đánh giá và bài viết; các id/null xác định form đang tạo mới hay chỉnh sửa.
  const [editingReview, setEditingReview] = useState<Review | null>(null);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewRating, setReviewRating] = useState(5);
  const [newsArticles, setNewsArticles] = useState<NewsArticle[]>([]);
  const [newsDraft, setNewsDraft] = useState<NewsDraft>(blankNewsDraft);
  const [editingNewsId, setEditingNewsId] = useState<string | undefined>();
  const [savingNews, setSavingNews] = useState(false);
  const [newsError, setNewsError] = useState<string | null>(null);
  // section điều khiển nội dung dashboard đang hiển thị sau khi quyền admin được xác nhận.
  const [section, setSection] = useState<AdminSection>('home');

  // Chỉ admin mới gọi API tin tức; tải thành công thay state, tải lỗi ghi thông báo để form/danh sách hiển thị.
  const loadNewsArticles = useCallback(async () => {
    if (!isAdmin) return;
    try {
      const articles = await api.getAdminNewsArticles();
      setNewsArticles(articles);
      setNewsError(null);
    } catch (error) {
      setNewsError(error instanceof Error ? error.message : String(error));
    }
  }, [isAdmin]);

  useEffect(() => {
    if (!isAdmin) return;
    let active = true;
    void api.getAdminNewsArticles()
      .then((articles) => {
        if (active) {
          setNewsArticles(articles);
          setNewsError(null);
        }
      })
      .catch((error: unknown) => {
        if (active) setNewsError(error instanceof Error ? error.message : String(error));
      });
    return () => { active = false; };
  }, [isAdmin]);

  if (!isAdmin) {
    return (
      <Page>
        <BrandHeader subtitle="SERENA JEWELRY" right={<BackButton />} />
        <Text style={styles.denied}>Khu vực này chỉ dành cho quản trị viên. Đăng nhập bằng tài khoản được cấp quyền trong MongoDB/BACKEND.</Text>
        <Button title="ĐĂNG NHẬP" onPress={() => router.push('/auth')} />
      </Page>
    );
  }

  // Mỗi ô form đi qua helper này để chỉ đổi một khóa và giữ nguyên các trường nháp còn lại.
  const setField = <K extends keyof ProductDraft>(key: K, value: ProductDraft[K]) =>
    setDraft((current) => ({ ...current, [key]: value }));

  // Mở form sửa bằng cách chép dữ liệu đang lưu vào state; loại cũ được suy luận để admin có thể cập nhật.
  const startEditProduct = (product: Product) => {
    setSection('product-form');
    setEditingProductId(product.id);
    setDraft({
      name: product.name,
      category: getProductGroup(product) ?? 'Vàng',
      product_type: getProductType(product),
      price: String(product.price),
      description: product.description,
      weight: product.weight,
      material: product.material,
      image_url: product.image_url,
      featured: Boolean(product.featured),
      active: product.active !== false,
    });
    setSelectedImage(null);
  };

  // Sau lưu/hủy, xóa id sửa và dữ liệu tạm rồi quay về danh sách sản phẩm.
  const resetProductForm = () => {
    setEditingProductId(undefined);
    setDraft(blankDraft);
    setSelectedImage(null);
    setSection('products');
  };

  // Mở thư viện ảnh của thiết bị; ảnh được giữ làm preview và chỉ tải lên khi admin bấm lưu.
  const chooseProductImage = async () => {
    setPickingImage(true);
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: false,
        quality: 0.8,
        preferredAssetRepresentationMode: ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Compatible,
      });
      if (!result.canceled && result.assets[0]) {
        setSelectedImage(result.assets[0]);
      }
    } catch (error) {
      Alert.alert('Không mở được thư viện ảnh', error instanceof Error ? error.message : 'Vui lòng thử lại.');
    } finally {
      setPickingImage(false);
    }
  };

  
  // Khi lưu: kiểm tra từng nhóm dữ liệu/ảnh trước, upload ảnh nếu có chọn mới rồi gọi context lưu và reset form.
  const saveProductForm = async () => {
    const price = Number(draft.price.replace(/[^\d]/g, ''));
    const name = draft.name.trim();
    const savedImage = draft.image_url.trim();
    if (name.length < 2 || name.length > 120 || !Number.isFinite(price) || price <= 0) {
      Alert.alert('Kiểm tra sản phẩm', 'Tên cần từ 2 đến 120 ký tự và giá phải lớn hơn 0.');
      return;
    }
    const hasSavedImage = /^https?:\/\//i.test(savedImage) ||
      /^\/uploads\/products\/[a-f0-9]{32}\.(?:jpg|png|webp)$/i.test(savedImage);
    if (!selectedImage && (!hasSavedImage || savedImage.length > 2048)) {
      Alert.alert('Thiếu ảnh sản phẩm', 'Hãy chọn một ảnh từ thư viện ảnh trên thiết bị.');
      return;
    }
    if (draft.description.length > 2000 || draft.weight.length > 80 || draft.material.length > 120) {
      Alert.alert('Thông tin quá dài', 'Mô tả tối đa 2000, trọng lượng 80 và chất liệu 120 ký tự.');
      return;
    }
    if (!getProductTypes(draft.category).includes(draft.product_type)) {
      Alert.alert('Chọn loại sản phẩm', 'Loại sản phẩm không phù hợp với danh mục đã chọn.');
      return;
    }
    setSavingProduct(true);
    let uploadedImageUrl: string | null = null;
    try {
      const imageUrl = selectedImage ? await uploadProductImage(selectedImage) : savedImage;
      if (selectedImage) uploadedImageUrl = imageUrl;
      await saveProduct({
        ...draft,
        id: editingProductId,
        name,
        price,
        description: draft.description.trim(),
        weight: draft.weight.trim(),
        material: draft.material.trim(),
        image_url: imageUrl,
      });
      resetProductForm();
    } catch (error) {
      if (uploadedImageUrl) {
        setField('image_url', uploadedImageUrl);
        setSelectedImage(null);
      }
      Alert.alert('Không thể lưu sản phẩm', error instanceof Error ? error.message : 'Vui lòng thử lại.');
    } finally {
      setSavingProduct(false);
    }
  };

  // Xóa sau xác nhận; web dùng confirm vì Alert.alert không mở hộp thoại nhất quán trên trình duyệt.
  const removeProduct = (product: Product) => {
    const performDelete = async () => {
      setDeletingProductId(product.id);
      try {
        await deleteProduct(product.id);
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Vui lòng thử lại.';
        if (Platform.OS === 'web') {
          window.alert(`Không thể xóa sản phẩm\n${message}`);
        } else {
          Alert.alert('Không thể xóa sản phẩm', message);
        }
      } finally {
        setDeletingProductId(null);
      }
    };

    if (Platform.OS === 'web') {
      if (window.confirm(`Xóa “${product.name}” khỏi danh mục?`)) void performDelete();
      return;
    }

    Alert.alert('Xóa sản phẩm?', `Xóa “${product.name}” khỏi danh mục?`, [
      { text: 'Hủy', style: 'cancel' },
      { text: 'Xóa', style: 'destructive', onPress: () => void performDelete() },
    ]);
  };

  // Nếu đang sửa đánh giá thì gửi rating/comment mới qua store, rồi đóng chế độ sửa khi thành công.
  const updateReview = async () => {
    if (!editingReview) return;
    try {
      await saveReview({ id: editingReview.id, rating: reviewRating, comment: reviewComment });
      setEditingReview(null);
    } catch (error) {
      Alert.alert('Không thể lưu đánh giá', error instanceof Error ? error.message : 'Vui lòng thử lại.');
    }
  };

  // Chép nội dung đánh giá được chọn vào form để người quản trị chỉnh sửa.
  const startEditReview = (review: Review) => {
    setReviewComment(review.comment);
    setReviewRating(review.rating);
    setEditingReview(review);
  };

  // Hỏi xác nhận trước khi xóa vĩnh viễn; nếu request thất bại thì giữ nguyên danh sách và báo lỗi.
  const removeReview = (review: Review) => {
    Alert.alert('Xóa đánh giá?', 'Đánh giá này sẽ bị xóa vĩnh viễn.', [
      { text: 'Hủy', style: 'cancel' },
      {
        text: 'Xóa',
        style: 'destructive',
        onPress: () =>
          deleteReview(review.id).catch((error: unknown) =>
            Alert.alert('Không thể xóa', error instanceof Error ? error.message : 'Vui lòng thử lại.'),
          ),
      },
    ]);
  };

  // Chuyển đơn đang chờ sang processing qua store; chỉ báo đã xác nhận sau khi backend trả thành công.
  const changeOrderStatus = async (order: AdminOrder, status: OrderStatus) => {
    try {
      await updateOrderStatus(order.id, status);
      Alert.alert('Đã cập nhật', `Đơn hàng #${order.id.slice(0, 8).toUpperCase()} · ${orderStatusNames[status]}.`);
    } catch (error) {
      Alert.alert('Không thể xác nhận đơn', error instanceof Error ? error.message : 'Vui lòng thử lại.');
    }
  };

  // Khi chọn bài trong danh sách, nạp toàn bộ nội dung vào form và giữ id để saveNews gọi API cập nhật.
  const startEditNews = (article: NewsArticle) => {
    setEditingNewsId(article.id);
    setNewsDraft({
      title: article.title,
      category: article.category,
      summary: article.summary,
      content: article.content,
      is_published: article.is_published,
    });
  };

  // Xóa id sửa và trả form về trạng thái tạo bài mới.
  const resetNewsForm = () => {
    setEditingNewsId(undefined);
    setNewsDraft(blankNewsDraft);
  };

  
  // Khi lưu bài: trim/kiểm tra độ dài, gọi API tạo/sửa theo editingNewsId rồi tải lại danh sách quản trị.
  const saveNews = async () => {
    const title = newsDraft.title.trim();
    const category = newsDraft.category.trim();
    const summary = newsDraft.summary.trim();
    const content = newsDraft.content.trim();
    if (
      title.length < 2 || title.length > 160 ||
      !category || category.length > 60 ||
      !summary || summary.length > 300 ||
      !content || content.length > 10000
    ) {
      Alert.alert('Kiểm tra bài viết', 'Tiêu đề tối đa 160, chuyên mục 60, tóm tắt 300 và nội dung 10.000 ký tự.');
      return;
    }
    setSavingNews(true);
    try {
      await api.saveNewsArticle({
        ...newsDraft,
        id: editingNewsId,
        title,
        category,
        summary,
        content,
      });
      resetNewsForm();
      await loadNewsArticles();
    } catch (error) {
      Alert.alert('Không thể lưu bài viết', error instanceof Error ? error.message : 'Vui lòng thử lại.');
    } finally {
      setSavingNews(false);
    }
  };

  // Chờ xác nhận xóa, gọi API rồi tải lại danh sách để giao diện phản ánh kết quả backend.
  const removeNewsArticle = (article: NewsArticle) => {
    Alert.alert('Xóa bài viết?', `Xóa “${article.title}” khỏi Tạp chí Serena?`, [
      { text: 'Hủy', style: 'cancel' },
      {
        text: 'Xóa',
        style: 'destructive',
        onPress: () => {
          void api.deleteNewsArticle(article.id)
            .then(loadNewsArticles)
            .catch((error: unknown) =>
              Alert.alert('Không thể xóa bài viết', error instanceof Error ? error.message : 'Vui lòng thử lại.'),
            );
        },
      },
    ]);
  };

  // Render một khu vực theo section; các action thay section thay nội dung giữa danh sách và biểu mẫu.
  return (
    <Page>
      <BrandHeader subtitle="QUẢN LÝ CỬA HÀNG" right={<BackButton />} />
      <SectionTitle title={section === 'home' ? 'Quản trị Serena' : adminSections.find((item) => item.id === section)?.title ?? 'Quản trị Serena'} />
      {section !== 'home' && (
        <Button title="← QUAY LẠI BẢNG QUẢN TRỊ" secondary onPress={() => setSection('home')} />
      )}

      {section === 'home' && (
        <View style={styles.sectionMenu}>
          <Text style={styles.menuIntro}>Chọn một khu vực để quản lý riêng, tránh gộp tất cả thao tác trên cùng màn hình.</Text>
          {adminSections.map((item) => {
            const count = item.id === 'orders-pending'
              ? adminOrders.filter((order) => order.status === 'pending').length
              : item.id === 'orders-other'
                ? adminOrders.filter((order) =>
                    ['processing', 'shipped', 'cancelled'].includes(order.status) ||
                    (order.status === 'completed' && order.delivery_confirmed_by_customer !== true),
                  ).length
                : item.id === 'orders-delivered'
                  ? adminOrders.filter((order) => order.delivery_confirmed_by_customer === true).length
                : item.id === 'products'
                  ? products.length
                  : item.id === 'news'
                    ? newsArticles.length
                    : item.id === 'reviews'
                      ? reviews.length
                      : null;
            return (
              <Pressable
                key={item.id}
                onPress={() => {
                  if (item.id === 'vouchers') {
                    router.push('/admin-vouchers');
                    return;
                  }
                  if (item.id === 'banners') {
                    router.push('/admin-banners');
                    return;
                  }
                  setSection(item.id);
                }}
                style={styles.menuCard}>
                <View style={styles.orderHead}>
                  <Text style={styles.menuTitle}>{item.title}</Text>
                  {count !== null && <Text style={styles.menuCount}>{count}</Text>}
                </View>
                <Text style={styles.menuDescription}>{item.description}</Text>
              </Pressable>
            );
          })}
        </View>
      )}

      {(section === 'orders-pending' || section === 'orders-other' || section === 'orders-delivered') && (
        <>
          <Text style={styles.menuIntro}>
            {section === 'orders-pending'
              ? 'Các đơn mới đang chờ bạn xác nhận.'
              : section === 'orders-delivered'
                ? 'Đơn chỉ xuất hiện ở đây sau khi khách bấm xác nhận đã nhận hàng.'
                : 'Theo dõi đơn đang xử lý hoặc vận chuyển; khách sẽ tự xác nhận khi đã nhận hàng.'}
          </Text>
          {(() => {
            const visibleOrders = adminOrders.filter((order) =>
              section === 'orders-pending'
                ? order.status === 'pending'
                : section === 'orders-delivered'
                  ? order.delivery_confirmed_by_customer === true
                  : ['processing', 'shipped', 'cancelled'].includes(order.status) ||
                    (order.status === 'completed' && order.delivery_confirmed_by_customer !== true),
            );
            return visibleOrders.length === 0 ? (
              <Text style={styles.reviewBody}>
                {section === 'orders-pending'
                  ? 'Không có đơn nào đang chờ xác nhận.'
                  : section === 'orders-delivered'
                    ? 'Chưa có khách hàng xác nhận đã nhận đơn.'
                    : 'Chưa có đơn đang xử lý hoặc đang giao.'}
              </Text>
            ) : visibleOrders.map((order) => (
              <View key={order.id} style={styles.reviewCard}>
                <View style={styles.orderHead}>
                  <Text style={styles.productName}>ĐƠN #{order.id.slice(0, 8).toUpperCase()}</Text>
                  <Text style={styles.action}>
                    {order.status === 'completed' && order.delivery_confirmed_by_customer !== true
                      ? 'Đơn cũ · chưa xác minh khách nhận'
                      : orderStatusNames[order.status]}
                  </Text>
                </View>
                <Text style={styles.reviewer}>{order.customer_name || 'Khách hàng'}</Text>
                <Text style={styles.reviewBody}>{order.customer_email}</Text>
                {order.customer_phone ? <Text style={styles.reviewBody}>{order.customer_phone}</Text> : null}
                {order.shipping_phone ? <Text style={styles.reviewBody}>Điện thoại nhận hàng: {order.shipping_phone}</Text> : null}
                <Text style={styles.reviewBody}>
                  Địa chỉ giao hàng: {order.shipping_address || 'Đơn cũ chưa có thông tin địa chỉ.'}
                </Text>
                {order.items.map((item, index) => (
                  <Text key={`${item.product_id ?? item.product_name}-${index}`} style={styles.reviewBody}>
                    {item.product_name} · {item.quantity} × {formatPrice(item.unit_price)}
                  </Text>
                ))}
                <Text style={styles.productPrice}>{formatPrice(order.total)}</Text>
                {order.status === 'pending' && (
                  <Button title="XÁC NHẬN ĐƠN HÀNG" onPress={() => void changeOrderStatus(order, 'processing')} />
                )}
                {order.status === 'processing' && (
                  <Button title="CHUYỂN SANG ĐANG GIAO" secondary onPress={() => void changeOrderStatus(order, 'shipped')} />
                )}
              </View>
            ));
          })()}
        </>
      )}

      {section === 'product-form' && (
        <View style={styles.panel}>
          <Text style={styles.formTitle}>{editingProductId ? 'Chỉnh sửa sản phẩm' : 'Thêm sản phẩm mới'}</Text>
          <Input value={draft.name} onChangeText={(value) => setField('name', value)} placeholder="Tên sản phẩm" />
          <View style={styles.categories}>
            {categoryOptions.map((category) => (
              <Pressable
                key={category}
                onPress={() =>
                  setDraft((current) => ({
                    ...current,
                    category,
                    product_type: getProductTypes(category).includes(current.product_type)
                      ? current.product_type
                      : 'Dây chuyền',
                  }))
                }
                style={[styles.categoryChip, draft.category === category && styles.selectedChip]}>
                <Text style={[styles.categoryText, draft.category === category && styles.selectedText]}>{category}</Text>
              </Pressable>
            ))}
          </View>
          <Text style={styles.fieldLabel}>Loại sản phẩm</Text>
          <View style={styles.categories}>
            {getProductTypes(draft.category).map((productType) => (
              <Pressable
                key={productType}
                accessibilityRole="button"
                accessibilityState={{ selected: draft.product_type === productType }}
                onPress={() => setField('product_type', productType)}
                style={[styles.categoryChip, draft.product_type === productType && styles.selectedChip]}>
                <Text style={[styles.categoryText, draft.product_type === productType && styles.selectedText]}>{productType}</Text>
              </Pressable>
            ))}
          </View>
          <Input value={draft.price} onChangeText={(value) => setField('price', value)} placeholder="Giá (VND)" keyboardType="numeric" />
          <Input value={draft.weight} onChangeText={(value) => setField('weight', value)} placeholder="Trọng lượng" />
          <Input value={draft.material} onChangeText={(value) => setField('material', value)} placeholder="Chất liệu" />
          <View style={styles.imagePicker}>
            {selectedImage || draft.image_url ? (
              <ProductImage uri={selectedImage?.uri ?? draft.image_url} height={180} />
            ) : (
              <View style={styles.emptyImage}>
                <Text style={styles.reviewBody}>Chưa chọn ảnh sản phẩm</Text>
              </View>
            )}
            <Button
              title={pickingImage ? 'ĐANG MỞ THƯ VIỆN…' : selectedImage || draft.image_url ? 'CHỌN ẢNH KHÁC' : 'CHỌN ẢNH TỪ THƯ VIỆN'}
              onPress={() => void chooseProductImage()}
              secondary
              disabled={pickingImage || savingProduct}
            />
            <Text style={styles.imageHelp}>Chọn ảnh JPEG, PNG hoặc WebP (tối đa 10 MB). Ảnh sẽ được lưu trên máy chủ cửa hàng.</Text>
          </View>
          <Input value={draft.description} onChangeText={(value) => setField('description', value)} placeholder="Mô tả" multiline style={styles.description} />
          <View style={styles.flags}>
            <Pressable onPress={() => setField('featured', !draft.featured)}><Text style={styles.flagText}>{draft.featured ? '☑' : '□'}  Nổi bật</Text></Pressable>
            <Pressable onPress={() => setField('active', !draft.active)}><Text style={styles.flagText}>{draft.active ? '☑' : '□'}  Đang bán</Text></Pressable>
          </View>
          <Button
            title={savingProduct ? selectedImage ? 'ĐANG TẢI ẢNH & LƯU…' : 'ĐANG LƯU…' : editingProductId ? 'LƯU THAY ĐỔI' : 'THÊM SẢN PHẨM'}
            onPress={saveProductForm}
            disabled={savingProduct}
          />
          {editingProductId && <Button title="HỦY CHỈNH SỬA" secondary onPress={resetProductForm} />}
        </View>
      )}

      {section === 'products' && (
        <>
          <Button
            title="THÊM SẢN PHẨM MỚI"
            onPress={() => {
              setEditingProductId(undefined);
              setDraft(blankDraft);
              setSelectedImage(null);
              setSection('product-form');
            }}
          />
          {products.length === 0 ? <Text style={styles.reviewBody}>Chưa có sản phẩm nào.</Text> : null}
          {products.map((product) => (
            <View key={product.id} style={styles.listCard}>
              <ProductImage uri={product.image_url} height={112} />
              <View style={styles.listInfo}>
                <Text style={styles.productName}>{product.name}</Text>
                <Text style={styles.reviewProduct}>
                  {getProductGroup(product) ?? product.category} · {getProductType(product)}
                </Text>
                <Text style={styles.productPrice}>{formatPrice(product.price)}</Text>
                <View style={styles.inlineActions}>
                  <Pressable onPress={() => startEditProduct(product)}><Text style={styles.action}>Chỉnh sửa</Text></Pressable>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Xóa ${product.name}`}
                    disabled={deletingProductId === product.id}
                    hitSlop={10}
                    onPress={() => removeProduct(product)}
                    style={styles.actionButton}>
                    <Text style={styles.delete}>{deletingProductId === product.id ? 'Đang xóa…' : 'Xóa'}</Text>
                  </Pressable>
                </View>
              </View>
            </View>
          ))}
        </>
      )}

      {section === 'news' && (
        <>
          <SectionTitle title={`Bài viết · ${newsArticles.length}`} />
          {newsError ? <Text style={styles.reviewBody}>{newsError}</Text> : null}
          <View style={styles.panel}>
            <Text style={styles.formTitle}>{editingNewsId ? 'Chỉnh sửa bài viết' : 'Tạo bài viết mới'}</Text>
            <Input value={newsDraft.title} onChangeText={(title) => setNewsDraft((current) => ({ ...current, title }))} placeholder="Tiêu đề bài viết" maxLength={160} />
            <Input value={newsDraft.category} onChangeText={(category) => setNewsDraft((current) => ({ ...current, category }))} placeholder="Chuyên mục" maxLength={60} />
            <Input value={newsDraft.summary} onChangeText={(summary) => setNewsDraft((current) => ({ ...current, summary }))} placeholder="Tóm tắt bài viết" multiline maxLength={300} style={styles.description} />
            <Input value={newsDraft.content} onChangeText={(content) => setNewsDraft((current) => ({ ...current, content }))} placeholder="Nội dung bài viết" multiline maxLength={10000} style={styles.newsContent} />
            <Pressable
              accessibilityRole="checkbox"
              accessibilityState={{ checked: newsDraft.is_published }}
              onPress={() => setNewsDraft((current) => ({ ...current, is_published: !current.is_published }))}>
              <Text style={styles.flagText}>{newsDraft.is_published ? '☑' : '□'}  Đăng công khai cho khách</Text>
            </Pressable>
            <Button title={savingNews ? 'ĐANG LƯU…' : editingNewsId ? 'LƯU THAY ĐỔI' : 'TẠO BÀI VIẾT'} onPress={() => void saveNews()} disabled={savingNews} />
            {editingNewsId && <Button title="HỦY CHỈNH SỬA" secondary onPress={resetNewsForm} />}
          </View>
          {newsArticles.map((article) => (
            <View key={article.id} style={styles.reviewCard}>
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
            </View>
          ))}
        </>
      )}

      {section === 'reviews' && (
        <>
          <SectionTitle title={`Đánh giá · ${reviews.length}`} />
          {reviews.map((review) => (
            <View key={review.id} style={styles.reviewCard}>
              <Text style={styles.reviewer}>{review.is_anonymous ? 'Người dùng ẩn danh' : review.author_name}</Text>
              <Text style={styles.reviewProduct}>
                {products.find((product) => product.id === review.product_id)?.name ?? 'Sản phẩm'}
              </Text>
              {editingReview?.id === review.id ? (
                <>
                  <View style={styles.stars}>
                    {[1, 2, 3, 4, 5].map((star) => (
                      <Pressable key={star} onPress={() => setReviewRating(star)}>
                        <Text style={[styles.star, star <= reviewRating && styles.starActive]}>★</Text>
                      </Pressable>
                    ))}
                  </View>
                  <Input value={reviewComment} onChangeText={setReviewComment} multiline style={styles.description} />
                  <View style={styles.inlineActions}>
                    <Pressable onPress={updateReview}><Text style={styles.action}>Lưu</Text></Pressable>
                    <Pressable onPress={() => setEditingReview(null)}><Text style={styles.action}>Hủy</Text></Pressable>
                  </View>
                </>
              ) : (
                <>
                  <Text style={styles.reviewBody}>{'★'.repeat(review.rating)}  {review.comment}</Text>
                  <View style={styles.inlineActions}>
                    <Pressable onPress={() => startEditReview(review)}><Text style={styles.action}>Chỉnh sửa</Text></Pressable>
                    <Pressable onPress={() => removeReview(review)}><Text style={styles.delete}>Xóa</Text></Pressable>
                  </View>
                </>
              )}
            </View>
          ))}
        </>
      )}
    </Page>
  );
}


// Nhóm style cho dashboard, thẻ đơn/sản phẩm, biểu mẫu và trạng thái quản trị.
const styles = StyleSheet.create({
  denied: { color: colors.muted, fontSize: 15, lineHeight: 23, paddingVertical: 20 },
  panel: { padding: 15, backgroundColor: colors.surface, borderRadius: 5, borderColor: colors.line, borderWidth: 1, gap: 11 },
  sectionMenu: { gap: 10 },
  menuIntro: { color: colors.muted, fontSize: 13, lineHeight: 20 },
  menuCard: { padding: 15, backgroundColor: colors.surface, borderColor: colors.line, borderWidth: 1, borderRadius: 5, gap: 7 },
  menuTitle: { color: colors.ink, fontSize: 15, fontWeight: '600', flexShrink: 1 },
  menuDescription: { color: colors.muted, fontSize: 12, lineHeight: 18 },
  menuCount: { color: colors.gold, fontSize: 14, fontWeight: '700' },
  formTitle: { color: colors.ink, fontFamily: 'Georgia', fontSize: 19, marginBottom: 3 },
  fieldLabel: { color: colors.ink, fontSize: 13, fontWeight: '600' },
  categories: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, minWidth: 0 },
  categoryChip: { paddingHorizontal: 9, paddingVertical: 8, borderRadius: 15, borderColor: colors.line, borderWidth: 1 },
  selectedChip: { backgroundColor: colors.dark, borderColor: colors.dark },
  categoryText: { color: colors.muted, fontSize: 10 },
  selectedText: { color: '#FFFDF7' },
  description: { minHeight: 82, textAlignVertical: 'top', paddingTop: 12 },
  imagePicker: { gap: 8 },
  emptyImage: {
    minHeight: 120, alignItems: 'center', justifyContent: 'center',
    backgroundColor: colors.background, borderWidth: 1, borderColor: colors.line,
  },
  imageHelp: { color: colors.muted, fontSize: 11, lineHeight: 16 },
  flags: { flexDirection: 'row', gap: 22 },
  newsContent: { minHeight: 180, textAlignVertical: 'top', paddingTop: 12 },
  flagText: { color: colors.ink, fontSize: 13 },
  listCard: { width: '100%', backgroundColor: colors.surface, borderColor: colors.line, borderWidth: 1, borderRadius: 5, overflow: 'hidden' },
  listInfo: { padding: 12, gap: 7, minWidth: 0 },
  productName: { color: colors.ink, fontSize: 15, fontWeight: '600' },
  productPrice: { color: colors.gold, fontWeight: '600' },
  inlineActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 18, marginTop: 3 },
  actionButton: { minHeight: 36, justifyContent: 'center' },
  action: { color: colors.gold, fontSize: 13, fontWeight: '600' },
  delete: { color: '#9B453E', fontSize: 13 },
  reviewCard: { padding: 14, backgroundColor: colors.surface, borderColor: colors.line, borderWidth: 1, borderRadius: 5, gap: 8 },
  orderHead: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 10 },
  reviewer: { color: colors.ink, fontWeight: '600' },
  reviewProduct: { color: colors.muted, fontSize: 11 },
  reviewBody: { color: colors.muted, lineHeight: 19 },
  stars: { flexDirection: 'row', gap: 7 },
  star: { color: '#D8D1C4', fontSize: 25 },
  starActive: { color: colors.gold },
});
