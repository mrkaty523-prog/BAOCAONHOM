/**
 * Trang lấy danh sách sản phẩm dùng chung từ StoreContext. Mỗi lần gõ, query đổi và useMemo
 * chuẩn hóa chữ hoa/thường rồi lọc tên; chuỗi rỗng khớp tất cả sản phẩm. Kết quả được render
 * thành ProductCard, còn danh sách rỗng hiển thị thông báo thay vì lưới trống.
 */
import { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { ProductCard } from '@/components/product-card';
import { BackButton, BrandHeader, colors, Input, Page, SectionTitle } from '@/components/ui';
import { useStore } from '@/context/store-context';


/** Tìm sản phẩm theo tên không phân biệt hoa thường và hiển thị kết quả bằng ProductCard. */
export default function SearchScreen() {
  const { products } = useStore();
  const [query, setQuery] = useState('');
  // Gõ chuỗi rỗng sẽ khớp mọi sản phẩm; khi có từ khóa, chuyển cả hai về chữ thường để tìm không phân biệt hoa/thường.
  // useMemo chỉ lọc lại khi danh sách products hoặc query đổi.
  const results = useMemo(() => {
    const term = query.trim().toLocaleLowerCase('vi');
    return products.filter((product) => product.name.toLocaleLowerCase('vi').includes(term));
  }, [products, query]);

  return (
    <Page>
      <BrandHeader subtitle="BỘ SƯU TẬP SERENA" right={<BackButton />} />
      <SectionTitle title="Tìm món trang sức của bạn" />
      <Input
        value={query}
        onChangeText={setQuery}
        placeholder="Tìm vàng miếng, nhẫn, trang sức..."
        returnKeyType="search"
        accessibilityLabel="Tìm kiếm sản phẩm theo tên"
      />
      <Text style={styles.resultCount}>{results.length} sản phẩm</Text>
      <View style={styles.grid}>
        {results.map((product) => <ProductCard key={product.id} product={product} />)}
      </View>
      {results.length === 0 && <Text style={styles.empty}>Không tìm thấy sản phẩm phù hợp.</Text>}
    </Page>
  );
}


// Style số kết quả, lưới thẻ responsive và thông báo khi không có kết quả.
const styles = StyleSheet.create({
  resultCount: { color: colors.muted, fontSize: 12, marginTop: -12 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  empty: { color: colors.muted, textAlign: 'center', paddingVertical: 28 },
});
