/**
 * Khi trang chủ render, lấy sản phẩm và giỏ từ StoreContext, rồi lọc danh sách bằng hai state:
 * nhóm chất liệu trước, kiểu dáng sau. Bấm nhóm sẽ bật/tắt nhóm và xóa bộ lọc kiểu cũ;
 * bấm kiểu sẽ lọc tiếp. Kết quả được đưa vào ProductCard để mở chi tiết, còn lỗi tải dữ liệu
 * hiện cảnh báo nhưng không xóa danh sách mẫu đang có.
 */
import { Link } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { ImageBackground, Pressable, StyleSheet, Text, View } from 'react-native';

import { ProductCard } from '@/components/product-card';
import { BrandHeader, colors, Page, SectionTitle } from '@/components/ui';
import { useStore } from '@/context/store-context';
import { getProductGroup, getProductType, getProductTypes, type ProductGroup } from '@/services/product-categories';
import type { ProductType } from '@/types/store';


const categories: { id: ProductGroup; mark: string }[] = [
  { id: 'Vàng', mark: '◈' },
  { id: 'Bạc', mark: '◇' },
  { id: 'Kim cương & đá quý', mark: '✧' },
];


/** Trang mua sắm chính: lọc sản phẩm theo nhóm/kiểu dáng và hiển thị các thẻ sản phẩm. */
export default function HomeScreen() {
  const { products, error, cart } = useStore();
  // useStore cung cấp dữ liệu; mỗi lần người dùng đổi nhóm hoặc kiểu, React chạy lại hai bộ lọc dưới đây.
  // Khi đổi nhóm, handler xóa kiểu cũ để không giữ bộ lọc không thuộc nhóm mới.
  const [category, setCategory] = useState<ProductGroup | null>(null);
  const [productType, setProductType] = useState<ProductType | null>(null);
  const visibleProducts = products
    .filter((product) => !category || getProductGroup(product) === category)
    .filter((product) => !productType || getProductType(product) === productType);
  const cartCount = cart.reduce((total, item) => total + item.quantity, 0);

  return (
    <Page>
      <BrandHeader
        right={
          <View style={styles.headerActions}>
            <Link href="/cart" asChild>
              <Pressable
                accessibilityLabel={`Giỏ hàng${cartCount > 0 ? `, ${cartCount} sản phẩm` : ''}`}
                accessibilityRole="button"
                style={styles.headerAction}>
                <SymbolView
                  name={{ ios: 'cart', android: 'shopping_cart', web: 'shopping_cart' }}
                  size={21}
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
            <Link href="/auth" asChild>
              <Pressable accessibilityLabel="Tài khoản" accessibilityRole="button" style={styles.headerAction}>
                <SymbolView
                  name={{ ios: 'person.crop.circle', android: 'account_circle', web: 'account_circle' }}
                  size={21}
                  tintColor={colors.ink}
                  weight="medium"
                />
              </Pressable>
            </Link>
          </View>
        }
      />
      <ImageBackground
        source={{
          uri: 'https://images.unsplash.com/photo-1617038220319-276d3cfab638?auto=format&fit=crop&w=1400&q=85',
        }}
        imageStyle={styles.heroImage}
        style={styles.hero}>
        <View style={styles.heroShade} />
        <Text style={styles.heroEyebrow}>VẺ ĐẸP VƯỢT THỜI GIAN</Text>
        <Text style={styles.heroTitle}>Giá trị tinh hoa,{'\n'}trao gửi yêu thương</Text>
        <Text style={styles.heroCopy}>Tuyển chọn trang sức và vàng bạc quý phái.</Text>
        <Link href="/search" asChild>
          <Pressable style={styles.heroButton}>
            <Text style={styles.heroButtonText}>KHÁM PHÁ BỘ SƯU TẬP  →</Text>
          </Pressable>
        </Link>
      </ImageBackground>

      <View style={styles.trustRow}>
        <Text style={styles.trustText}>✦  TINH TUYỂN</Text>
        <Text style={styles.trustText}>◈  CHUẨN TUỔI VÀNG</Text>
        <Text style={styles.trustText}>♧  AN TÂM GIAO DỊCH</Text>
      </View>

      <View style={styles.section}>
        <SectionTitle title="Danh mục tinh tuyển" />
        <View style={styles.categories}>
          {categories.map((item) => {
            const selected = category === item.id;
            return (
              <Pressable
                key={item.id}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                onPress={() => {
                  setCategory(selected ? null : item.id);
                  setProductType(null);
                }}
                style={[styles.category, selected && styles.categorySelected]}>
                <Text style={[styles.categoryMark, selected && styles.categorySelectedText]}>
                  {item.mark}
                </Text>
                <Text style={[styles.categoryLabel, selected && styles.categorySelectedText]}>
                  {item.id}
                </Text>
              </Pressable>
            );
          })}
        </View>
        {/* Chỉ sau khi chọn một nhóm mới hiện các loại con hợp lệ cho nhóm đó. */}
        {category && (
          <View style={styles.typeFilters}>
            {[null, ...getProductTypes(category)].map((type) => {
              const selected = productType === type;
              return (
                <Pressable
                  key={type ?? 'all'}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  onPress={() => setProductType(type)}
                  style={[styles.typeChip, selected && styles.typeChipSelected]}>
                  <Text style={[styles.typeText, selected && styles.typeTextSelected]}>
                    {type ?? 'Tất cả'}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        )}
      </View>

      <View style={styles.section}>
        <SectionTitle
          title={category ? `${category}${productType ? ` · ${productType}` : ''}` : 'Tuyển chọn nổi bật'}
          action={
            <Link href="/search" style={styles.viewAll}>
              Xem tất cả  →
            </Link>
          }
        />
        {/* Nếu API nạp lỗi, vẫn render products hiện có (thường là dữ liệu mẫu) và báo lỗi riêng. */}
        {error && <Text style={styles.notice}>Dữ liệu đang dùng bản xem trước. {error}</Text>}
        <View style={styles.productGrid}>
          {visibleProducts.map((product) => <ProductCard key={product.id} product={product} />)}
        </View>
        {visibleProducts.length === 0 && (
          <Text style={styles.empty}>Chưa có sản phẩm trong danh mục này.</Text>
        )}
      </View>
      <Text style={styles.disclaimer}>
        Giá hiển thị là dữ liệu minh họa, không phải giá vàng giao dịch trực tiếp.
      </Text>
    </Page>
  );
}


// Nhóm style cho hero, bộ lọc danh mục, huy hiệu giỏ, lưới sản phẩm và thông báo lỗi.
const styles = StyleSheet.create({
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  headerAction: {
    width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center',
    backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line,
  },
  cartBadge: {
    position: 'absolute', top: -4, right: -4, minWidth: 17, height: 17, borderRadius: 9,
    paddingHorizontal: 3, alignItems: 'center', justifyContent: 'center',
    backgroundColor: colors.dark, borderWidth: 1, borderColor: colors.background,
  },
  cartBadgeText: { color: colors.surface, fontSize: 9, lineHeight: 12, fontWeight: '700' },
  hero: { minHeight: 310, justifyContent: 'flex-end', padding: 22, overflow: 'hidden' },
  heroImage: { borderRadius: 7 },
  heroShade: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(24,18,11,0.48)' },
  heroEyebrow: { color: '#E9D2A0', fontSize: 10, letterSpacing: 2, marginBottom: 12 },
  heroTitle: { color: '#FFFDF7', fontSize: 31, lineHeight: 39, fontFamily: 'Georgia' },
  heroCopy: { color: '#F2EEE5', fontSize: 13, marginTop: 9 },
  heroButton: { alignSelf: 'flex-start', borderBottomWidth: 1, borderBottomColor: '#D6B46F', paddingBottom: 5, marginTop: 21 },
  heroButtonText: { color: '#E9D2A0', fontSize: 10, letterSpacing: 1.2 },
  trustRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 8, borderBottomWidth: 1, borderBottomColor: colors.line, paddingBottom: 16 },
  trustText: { color: colors.muted, fontSize: 8, letterSpacing: 0.4, flexShrink: 1 },
  section: { gap: 14 },
  categories: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  category: {
    flex: 1, minHeight: 80, borderRadius: 5, backgroundColor: colors.surface, borderWidth: 1,
    borderColor: colors.line, alignItems: 'center', justifyContent: 'center', gap: 5,
  },
  categorySelected: { backgroundColor: colors.dark, borderColor: colors.dark },
  categoryMark: { fontSize: 24, color: colors.gold },
  categoryLabel: { fontSize: 10, color: colors.ink },
  categorySelectedText: { color: '#FFFDF7' },
  typeFilters: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  typeChip: { borderWidth: 1, borderColor: colors.line, borderRadius: 18, paddingVertical: 7, paddingHorizontal: 12, backgroundColor: colors.surface },
  typeChipSelected: { backgroundColor: colors.dark, borderColor: colors.dark },
  typeText: { color: colors.ink, fontSize: 11 },
  typeTextSelected: { color: '#FFFDF7' },
  viewAll: { fontSize: 12, color: colors.gold },
  productGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  empty: { textAlign: 'center', color: colors.muted, padding: 25 },
  notice: { color: colors.muted, fontSize: 12, lineHeight: 18 },
  disclaimer: { color: colors.muted, fontSize: 10, textAlign: 'center', marginTop: -4 },
});
