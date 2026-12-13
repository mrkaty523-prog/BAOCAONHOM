/**
 * Admin gọi các helper khi mở/sửa form để khôi phục nhóm/loại; trang chủ gọi chúng
 * trên từng sản phẩm trước khi lọc. Sản phẩm mới dùng giá trị đã lưu, còn dữ liệu cũ
 * được suy luận từ category/name/material/description để không cần sửa database ngay.
 */
import type { Product, ProductCategory, ProductType } from '@/types/store';


/** Ba nhóm lớn làm bộ lọc cấp một trên trang chủ và lựa chọn trong form quản trị. */
export type ProductGroup = 'Vàng' | 'Bạc' | 'Kim cương & đá quý';

/** Các kiểu dáng phổ biến dùng chung cho nhóm bạc và trang sức/đá quý. */
export const commonProductTypes: ProductType[] = [
  'Dây chuyền',
  'Vòng',
  'Lắc tay',
  'Nhẫn',
  'Bông tai',
  'Mặt dây chuyền',
  'Khác',
];


export function getProductTypes(group: ProductGroup): ProductType[] {
  // Danh sách này tạo chips bộ lọc và lựa chọn admin; nhóm vàng có thêm hai loại đặc thù.
  return group === 'Vàng'
    ? ['Vàng miếng', 'Nhẫn tròn', ...commonProductTypes]
    : commonProductTypes;
}


export function getProductGroup(product: Pick<Product, 'category' | 'name' | 'material' | 'description'>): ProductGroup | null {
  // Ưu tiên danh mục mới; nếu là danh mục cũ thì dùng tên/chất liệu/mô tả để ước lượng nhóm, không nhận diện được thì bỏ khỏi bộ lọc.
  const category = product.category as ProductCategory;
  if (category === 'Vàng' || category === 'Bạc' || category === 'Kim cương & đá quý') return category;
  if (category === 'Vàng miếng' || category === 'Nhẫn tròn') return 'Vàng';

  const details = `${product.name} ${product.material}`.toLocaleLowerCase('vi');
  if (/\bbạc\b/.test(details)) return 'Bạc';
  if (/kim cương|đá quý|đính đá|ngọc trai|ngọc bích|ruby|sapphire|emerald|moissanite|zircon|cubic zirconia/i.test(`${details} ${product.description}`)) {
    return 'Kim cương & đá quý';
  }
  if (/\bvàng\b/.test(details)) return 'Vàng';
  return null;
}


export function getProductType(product: Pick<Product, 'category' | 'name' | 'product_type'>): ProductType {
  // Loại đã lưu luôn được ưu tiên; chỉ dò theo tên/danh mục cho bản ghi cũ, cuối cùng xếp vào Khác.
  if (product.product_type) return product.product_type;
  if (product.category === 'Vàng miếng') return 'Vàng miếng';
  if (product.category === 'Nhẫn tròn') return 'Nhẫn tròn';

  const name = product.name.toLocaleLowerCase('vi');
  if (/dây chuyền/.test(name)) return 'Dây chuyền';
  if (/lắc/.test(name)) return 'Lắc tay';
  if (/vòng/.test(name)) return 'Vòng';
  if (/bông tai|hoa tai|khuyên tai/.test(name)) return 'Bông tai';
  if (/mặt dây/.test(name)) return 'Mặt dây chuyền';
  if (/nhẫn/.test(name)) return 'Nhẫn';
  return 'Khác';
}
