/**
 * ProductCard nhận một Product từ trang danh sách, dò review theo product_id và tính điểm trung bình.
 * Các trường của sản phẩm được định dạng để hiển thị; bấm bất kỳ đâu trên thẻ chuyển id sang route chi tiết.
 */
import { Link } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, formatPrice, ProductImage, Stars } from '@/components/ui';
import { useStore } from '@/context/store-context';
import { getProductGroup, getProductType } from '@/services/product-categories';
import type { Product } from '@/types/store';


/** Thẻ catalog chỉ đọc Product/reviews và dẫn người dùng sang route chi tiết theo id. */
export function ProductCard({ product }: { product: Product }) {
  const { reviews } = useStore();
  // Khi store cập nhật đánh giá, chỉ lấy review có product_id trùng sản phẩm đang vẽ để tính điểm trung bình.
  const ratings = reviews.filter((review) => review.product_id === product.id);
  const average = ratings.length
    ? ratings.reduce((sum, review) => sum + review.rating, 0) / ratings.length
    : 0;

  // Toàn bộ thẻ là một link; thông tin từ product và điểm vừa tính chỉ dùng để hiển thị, không sửa dữ liệu.
  return (
    <Link href={`/product/${product.id}`} asChild>
      <Pressable style={styles.card}>
        <View style={styles.imageWrap}>
          <ProductImage uri={product.image_url} height={164} />
          {product.featured && (
            <Text style={styles.tag}>ĐƯỢC YÊU THÍCH</Text>
          )}
        </View>
        <View style={styles.details}>
          <Text style={styles.category}>
            {`${getProductGroup(product) ? `${getProductGroup(product)} · ` : ''}${getProductType(product)}`.toUpperCase()}
          </Text>
          <Text numberOfLines={2} style={styles.name}>{product.name}</Text>
          <Text style={styles.price}>{formatPrice(product.price)}</Text>
          <View style={styles.rating}>
            <Stars rating={average} size={11} />
            <Text style={styles.ratingCount}>({ratings.length})</Text>
          </View>
        </View>
      </Pressable>
    </Link>
  );
}


// Nhóm style điều khiển lưới hai cột, ảnh, nhãn nổi bật và khối thông tin sản phẩm.
const styles = StyleSheet.create({
  card: {
    width: '48.5%',
    overflow: 'hidden',
    borderRadius: 6,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    marginBottom: 14,
  },
  imageWrap: { position: 'relative' },
  tag: {
    position: 'absolute',
    left: 8,
    top: 8,
    backgroundColor: colors.paleGold,
    color: colors.ink,
    fontSize: 8,
    letterSpacing: 0.6,
    paddingVertical: 5,
    paddingHorizontal: 6,
  },
  details: { paddingHorizontal: 11, paddingVertical: 11, gap: 5 },
  category: { color: colors.muted, fontSize: 9, letterSpacing: 1.1 },
  name: { color: colors.ink, fontSize: 14, lineHeight: 19, minHeight: 38 },
  price: { color: colors.gold, fontSize: 14, fontWeight: '700' },
  rating: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  ratingCount: { color: colors.muted, fontSize: 10 },
});
