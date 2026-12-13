/**
 * Đây là dữ liệu dự phòng tĩnh, không tự gọi mạng hay thay đổi. Khi EXPO_PUBLIC_API_URL
 * chưa cấu hình hoặc chưa kết nối backend, StoreContext đưa mảng này vào state products;
 * các màn trang chủ/tìm kiếm dùng cùng luồng hiển thị như dữ liệu lấy từ API.
 */
import type { Product } from '@/types/store';


export const demoProducts: Product[] = [
  {
    id: 'sj-001',
    name: 'Vàng miếng SJC 1 lượng',
    category: 'Vàng miếng',
    price: 98500000,
    description: 'Vàng miếng 999.9, lựa chọn tích lũy giá trị bền vững.',
    weight: '1 lượng',
    material: 'Vàng 999.9',
    image_url:
      'https://images.unsplash.com/photo-1610375461246-83df859d849d?auto=format&fit=crop&w=900&q=85',
    featured: true,
    active: true,
  },
  {
    id: 'sj-002',
    name: 'Nhẫn tròn Phú Quý 999.9',
    category: 'Nhẫn tròn',
    price: 9850000,
    description: 'Nhẫn tròn trơn tinh xảo, dễ dàng tích lũy và trao tặng.',
    weight: '1 chỉ',
    material: 'Vàng 999.9',
    image_url:
      'https://images.unsplash.com/photo-1605100804763-247f67b3557e?auto=format&fit=crop&w=900&q=85',
    featured: true,
    active: true,
  },
  {
    id: 'sj-003',
    name: 'Thần Tài Phú Quý',
    category: 'Vàng miếng',
    price: 10150000,
    description: 'Vàng ép vỉ hình tượng Thần Tài, gửi gắm lời chúc may mắn.',
    weight: '1 chỉ',
    material: 'Vàng 999.9',
    image_url:
      'https://images.unsplash.com/photo-1617038220319-276d3cfab638?auto=format&fit=crop&w=900&q=85',
    featured: true,
    active: true,
  },
  {
    id: 'sj-004',
    name: 'Bạc Thanh Long',
    category: 'Bạc',
    price: 890000,
    description: 'Bạc mỹ nghệ chế tác họa tiết Thanh Long thanh lịch.',
    weight: '20 g',
    material: 'Bạc 999',
    image_url:
      'https://images.unsplash.com/photo-1611652022419-a9419f74343d?auto=format&fit=crop&w=900&q=85',
    featured: true,
    active: true,
  },
  {
    id: 'sj-005',
    name: 'Nhẫn vàng Ánh Dương',
    category: 'Trang sức',
    price: 12800000,
    description: 'Thiết kế tối giản với bề mặt hoàn thiện sáng bóng.',
    weight: '1.2 chỉ',
    material: 'Vàng 18K',
    image_url:
      'https://images.unsplash.com/photo-1603561596112-db1d2b1d667b?auto=format&fit=crop&w=900&q=85',
    featured: false,
    active: true,
  },
  {
    id: 'sj-006',
    name: 'Dây chuyền Ngọc Lan',
    category: 'Trang sức',
    price: 18900000,
    description: 'Dây chuyền vàng thanh mảnh, điểm nhấn cho phong cách tinh tế.',
    weight: '2 chỉ',
    material: 'Vàng 18K',
    image_url:
      'https://images.unsplash.com/photo-1599643478518-a784e5dc4c8f?auto=format&fit=crop&w=900&q=85',
    featured: false,
    active: true,
  },
];
