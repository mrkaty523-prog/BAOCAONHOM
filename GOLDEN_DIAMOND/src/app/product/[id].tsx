/**
 * Expo Router lấy id từ URL để tìm sản phẩm; khi dữ liệu store đổi, trang cập nhật thông tin,
 * đánh giá và sản phẩm liên quan. Bộ lọc sao/ẩn danh chỉ lọc review đang hiển thị.
 * Các nút mua/giỏ/đánh giá kiểm tra đăng nhập rồi gọi StoreContext; chưa đăng nhập thì mở auth,
 * còn lỗi gửi đánh giá được báo ngay trên màn hình.
 */
import { Link, router, useLocalSearchParams } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useMemo, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import {
  BackButton,
  BrandHeader,
  Button,
  colors,
  formatPrice,
  Input,
  Page,
  ProductImage,
  SectionTitle,
  Stars,
} from '@/components/ui';
import { ProductCard } from '@/components/product-card';
import { useStore } from '@/context/store-context';
import { getProductGroup, getProductType } from '@/services/product-categories';


/** Các chế độ lọc đánh giá theo trạng thái hiển thị tên người nhận xét. */
type AnonymousFilter = 'all' | 'anonymous' | 'identified';


/** Trang chi tiết mặt hàng, luồng thêm/mua, đánh giá và lọc nhận xét theo route id. */
export default function ProductDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { products, reviews, user, cart, addToCart, submitReview } = useStore();
  const cartCount = cart.reduce((total, item) => total + item.quantity, 0);
  const product = products.find((item) => item.id === id);
  const relatedProducts = product
    ? products.filter((item) =>
        item.id !== product.id &&
        (getProductGroup(product)
          ? getProductGroup(item) === getProductGroup(product)
          : item.category === product.category),
      ).slice(0, 4)
    : [];
  const productReviews = reviews.filter((review) => review.product_id === id);
  const average = productReviews.length
    ? productReviews.reduce((sum, review) => sum + review.rating, 0) / productReviews.length
    : 0;
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [anonymous, setAnonymous] = useState(false);
  const [starFilter, setStarFilter] = useState<number | null>(null);
  const [anonymousFilter, setAnonymousFilter] = useState<AnonymousFilter>('all');

  // Route lấy id rồi tìm products; chỉ còn danh sách đánh giá của id đó và lọc sao/ẩn danh trước khi render.
  const filteredReviews = useMemo(
    () =>
      productReviews.filter(
        (review) =>
          (starFilter === null || review.rating === starFilter) &&
          (anonymousFilter === 'all' ||
            review.is_anonymous === (anonymousFilter === 'anonymous')),
      ),
    [productReviews, starFilter, anonymousFilter],
  );

  if (!product) {
    return (
      <Page>
        <BrandHeader subtitle="SERENA JEWELRY" right={<ProductHeaderActions cartCount={cartCount} />} />
        <Text style={styles.empty}>Sản phẩm không còn tồn tại hoặc chưa được tải.</Text>
      </Page>
    );
  }

  
  // Nhánh chưa đăng nhập chuyển sang auth; đã đăng nhập thì addToCart cập nhật context và báo tên sản phẩm vừa thêm.
  const addProduct = () => {
    if (!user) {
      Alert.alert('Cần đăng nhập', 'Vui lòng đăng nhập để thêm sản phẩm vào giỏ hàng.');
      router.push('/auth');
      return;
    }
    addToCart(product);
    Alert.alert('Đã thêm vào giỏ', product.name);
  };

  
  // Mua ngay kiểm tra phiên, thêm vào giỏ qua context rồi mở route giỏ; chưa đăng nhập mở auth thay vì mua.
  const buyNow = () => {
    if (!user) {
      Alert.alert('Cần đăng nhập', 'Vui lòng đăng nhập để tiến hành mua hàng.');
      router.push('/auth');
      return;
    }
    addToCart(product);
    router.push('/cart');
  };

  
  // Gửi đánh giá kiểm tra phiên/bình luận rỗng, gọi submitReview để backend lưu rồi xóa form; lỗi được hiện trong Alert.
  const publishReview = async () => {
    if (!user) {
      Alert.alert('Cần đăng nhập', 'Vui lòng đăng nhập để gửi đánh giá.');
      router.push('/auth');
      return;
    }
    if (!comment.trim()) {
      Alert.alert('Thiếu bình luận', 'Hãy viết vài dòng chia sẻ trải nghiệm của bạn.');
      return;
    }
    try {
      await submitReview(product.id, rating, comment, anonymous);
      setComment('');
      Alert.alert('Cảm ơn bạn', 'Đánh giá của bạn đã được gửi.');
    } catch (error) {
      Alert.alert('Chưa thể gửi đánh giá', error instanceof Error ? error.message : 'Vui lòng thử lại.');
    }
  };

  return (
    <Page
      footer={
        <View style={styles.stickyActions}>
          <View style={styles.stickyActionsInner}>
            <Pressable accessibilityRole="button" onPress={addProduct} style={styles.stickySecondary}>
              <Text style={styles.stickySecondaryText}>THÊM VÀO GIỎ</Text>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={buyNow} style={styles.stickyPrimary}>
              <Text style={styles.stickyPrimaryText}>MUA NGAY</Text>
            </Pressable>
          </View>
        </View>
      }>
      <BrandHeader subtitle="SERENA JEWELRY" right={<ProductHeaderActions cartCount={cartCount} />} />
      <ProductImage uri={product.image_url} height={330} />
      <View style={styles.productInfo}>
        <Text style={styles.category}>
          {`${getProductGroup(product) ? `${getProductGroup(product)} · ` : ''}${getProductType(product)}`.toUpperCase()}
        </Text>
        <Text style={styles.name}>{product.name}</Text>
        <Text style={styles.price}>{formatPrice(product.price)}</Text>
        <View style={styles.ratingRow}>
          <Stars rating={average} size={16} />
          <Text style={styles.ratingText}>
            {average ? average.toFixed(1) : 'Chưa có'} · {productReviews.length} đánh giá
          </Text>
        </View>
        <Text style={styles.description}>{product.description}</Text>
        <View style={styles.facts}>
          <Text style={styles.fact}>Trọng lượng  <Text style={styles.factValue}>{product.weight}</Text></Text>
          <Text style={styles.fact}>Chất liệu  <Text style={styles.factValue}>{product.material}</Text></Text>
        </View>
        {!user && (
          <Link href="/auth" style={styles.loginHint}>
            Đăng nhập để mua hàng và lưu sản phẩm yêu thích
          </Link>
        )}
      </View>

      <View style={styles.reviewSection}>
        <SectionTitle title="Đánh giá & cảm nhận" />
        <View style={styles.summary}>
          <Text style={styles.average}>{average ? average.toFixed(1) : '—'}</Text>
          <View style={styles.summaryStars}>
            <Stars rating={average} size={16} />
            <Text style={styles.ratingText}>{productReviews.length} đánh giá</Text>
          </View>
        </View>

        <Text style={styles.filterHeading}>LỌC THEO SỐ SAO</Text>
        <View style={styles.chips}>
          <FilterChip label="Tất cả" selected={starFilter === null} onPress={() => setStarFilter(null)} />
          {[5, 4, 3, 2, 1].map((stars) => (
            <FilterChip
              key={stars}
              label={`${stars} ★`}
              selected={starFilter === stars}
              onPress={() => setStarFilter(starFilter === stars ? null : stars)}
            />
          ))}
        </View>
        <Text style={styles.filterHeading}>LỌC THEO TÊN HIỂN THỊ</Text>
        <View style={styles.chips}>
          <FilterChip label="Tất cả" selected={anonymousFilter === 'all'} onPress={() => setAnonymousFilter('all')} />
          <FilterChip label="Ẩn danh" selected={anonymousFilter === 'anonymous'} onPress={() => setAnonymousFilter('anonymous')} />
          <FilterChip label="Có tên" selected={anonymousFilter === 'identified'} onPress={() => setAnonymousFilter('identified')} />
        </View>

        {filteredReviews.length ? (
          filteredReviews.map((review) => (
            <View key={review.id} style={styles.review}>
              <View style={styles.reviewTop}>
                <Text style={styles.reviewer}>{review.is_anonymous ? 'Người dùng ẩn danh' : review.author_name}</Text>
                <Text style={styles.reviewDate}>{new Date(review.created_at).toLocaleDateString('vi-VN')}</Text>
              </View>
              <Stars rating={review.rating} />
              <Text style={styles.reviewComment}>{review.comment}</Text>
            </View>
          ))
        ) : (
          <Text style={styles.empty}>Chưa có đánh giá khớp với bộ lọc.</Text>
        )}

        <View style={styles.writeReview}>
          <Text style={styles.formTitle}>Chia sẻ cảm nhận của bạn</Text>
          {!user && <Text style={styles.loginHint}>Đăng nhập để đánh giá sản phẩm.</Text>}
          <View style={styles.starPicker}>
            {[1, 2, 3, 4, 5].map((value) => (
              <Pressable key={value} onPress={() => setRating(value)} accessibilityRole="button">
                <Text style={[styles.pickStar, value <= rating && styles.pickStarActive]}>★</Text>
              </Pressable>
            ))}
          </View>
          <Input
            multiline
            value={comment}
            onChangeText={setComment}
            placeholder="Viết bình luận..."
            style={styles.commentInput}
          />
          <Pressable
            accessibilityRole="checkbox"
            accessibilityState={{ checked: anonymous }}
            onPress={() => setAnonymous((value) => !value)}
            style={styles.anonymousOption}>
            <Text style={styles.checkbox}>{anonymous ? '☑' : '□'}</Text>
            <Text style={styles.ratingText}>Đăng đánh giá ẩn danh</Text>
          </Pressable>
          <Button title="GỬI ĐÁNH GIÁ" onPress={publishReview} />
        </View>
      </View>

      {relatedProducts.length > 0 && (
        <View style={styles.relatedSection}>
          <SectionTitle title="Có thể bạn cũng thích" />
          <View style={styles.relatedGrid}>
            {relatedProducts.map((relatedProduct) => (
              <ProductCard key={relatedProduct.id} product={relatedProduct} />
            ))}
          </View>
        </View>
      )}
    </Page>
  );
}


/** Các nút trên header chi tiết; badge phản ánh tổng số sản phẩm đang có trong giỏ. */
function ProductHeaderActions({ cartCount }: { cartCount: number }) {
  return (
    <View style={styles.headerActions}>
      <BackButton />
      <Link href="/cart" asChild>
        <Pressable
          accessibilityLabel={`Giỏ hàng${cartCount > 0 ? `, ${cartCount} sản phẩm` : ''}`}
          accessibilityRole="button"
          style={styles.cartAction}>
          <SymbolView
            name={{ ios: 'cart', android: 'shopping_cart', web: 'shopping_cart' }}
            size={20}
            tintColor={colors.ink}
            weight="medium"
          />
          {cartCount > 0 && (
            <View style={styles.cartBadge}>
              <Text style={styles.cartBadgeText}>{cartCount > 99 ? '99+' : cartCount}</Text>
            </View>
          )}
        </Pressable>
      </Link>
    </View>
  );
}


/** Chip chọn một giá trị lọc, dùng chung cho số sao và chế độ ẩn danh của đánh giá. */
function FilterChip({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable onPress={onPress} style={[styles.chip, selected && styles.chipSelected]}>
      <Text style={[styles.chipText, selected && styles.chipTextSelected]}>{label}</Text>
    </Pressable>
  );
}


// Style cho ảnh/thông tin sản phẩm, thanh mua cố định, form đánh giá và thẻ nhận xét.
const styles = StyleSheet.create({
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  homeAction: {
    minHeight: 38, flexDirection: 'row', alignItems: 'center', gap: 4,
    paddingHorizontal: 7, borderRadius: 19, backgroundColor: colors.surface,
    borderWidth: 1, borderColor: colors.line,
  },
  homeActionText: { color: colors.ink, fontSize: 10, fontWeight: '600' },
  cartAction: {
    width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center',
    backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line,
  },
  cartBadge: {
    position: 'absolute', top: -4, right: -4, minWidth: 17, height: 17, borderRadius: 9,
    paddingHorizontal: 3, alignItems: 'center', justifyContent: 'center',
    backgroundColor: colors.dark, borderWidth: 1, borderColor: colors.background,
  },
  cartBadgeText: { color: colors.surface, fontSize: 9, lineHeight: 12, fontWeight: '700' },
  productInfo: { gap: 12 },
  category: { color: colors.gold, fontSize: 10, letterSpacing: 1.5 },
  name: { color: colors.ink, fontSize: 27, lineHeight: 34, fontFamily: 'Georgia' },
  price: { color: colors.gold, fontSize: 21, fontWeight: '700' },
  ratingRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  ratingText: { color: colors.muted, fontSize: 12 },
  description: { color: colors.muted, fontSize: 14, lineHeight: 22 },
  facts: { borderTopWidth: 1, borderBottomWidth: 1, borderColor: colors.line, paddingVertical: 14, gap: 10 },
  fact: { color: colors.muted, fontSize: 13 },
  factValue: { color: colors.ink, fontWeight: '600' },
  stickyActions: {
    borderTopWidth: 1,
    borderTopColor: colors.line,
    backgroundColor: colors.surface,
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 8,
  },
  stickyActionsInner: { flexDirection: 'row', gap: 10, width: '100%', maxWidth: 620, alignSelf: 'center' },
  stickySecondary: {
    flex: 1,
    minHeight: 48,
    borderWidth: 1,
    borderColor: '#E5D6B8',
    borderRadius: 4,
    backgroundColor: colors.paleGold,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  stickyPrimary: {
    flex: 1,
    minHeight: 48,
    borderRadius: 4,
    backgroundColor: colors.dark,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  stickySecondaryText: { color: colors.ink, fontSize: 11, fontWeight: '700', letterSpacing: 0.3 },
  stickyPrimaryText: { color: '#FFFDF8', fontSize: 11, fontWeight: '700', letterSpacing: 0.6 },
  relatedSection: { gap: 14, paddingTop: 6 },
  relatedGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  loginHint: { color: colors.gold, fontSize: 12, textAlign: 'center' },
  reviewSection: { gap: 15, paddingTop: 6 },
  summary: { flexDirection: 'row', alignItems: 'center', gap: 13 },
  average: { color: colors.ink, fontFamily: 'Georgia', fontSize: 36 },
  summaryStars: { gap: 5 },
  filterHeading: { color: colors.muted, fontSize: 9, letterSpacing: 1.3, marginBottom: -7 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  chip: { borderRadius: 16, paddingHorizontal: 11, paddingVertical: 7, borderColor: colors.line, borderWidth: 1, backgroundColor: colors.surface },
  chipSelected: { backgroundColor: colors.dark, borderColor: colors.dark },
  chipText: { color: colors.muted, fontSize: 11 },
  chipTextSelected: { color: '#FFFDF7' },
  review: { padding: 14, backgroundColor: colors.surface, borderRadius: 5, borderWidth: 1, borderColor: colors.line, gap: 8 },
  reviewTop: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  reviewer: { color: colors.ink, fontWeight: '600', fontSize: 13 },
  reviewDate: { color: colors.muted, fontSize: 11 },
  reviewComment: { color: colors.muted, lineHeight: 20, fontSize: 13 },
  empty: { color: colors.muted, paddingVertical: 10, textAlign: 'center' },
  writeReview: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: 5, padding: 15, gap: 12 },
  formTitle: { color: colors.ink, fontFamily: 'Georgia', fontSize: 19 },
  starPicker: { flexDirection: 'row', gap: 9 },
  pickStar: { color: '#D8D1C4', fontSize: 28 },
  pickStarActive: { color: colors.gold },
  commentInput: { minHeight: 95, textAlignVertical: 'top', paddingTop: 12 },
  anonymousOption: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  checkbox: { color: colors.gold, fontSize: 19 },
});
