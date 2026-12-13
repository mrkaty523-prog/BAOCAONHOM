"use strict";

const fs = require("node:fs");
const path = require("node:path");
const mongoose = require("mongoose");

// Đọc BACKEND/.env để chạy seed độc lập; giữ nguyên cấu hình do môi trường hệ điều hành cấp.
function loadEnvFile() {
  const envPath = path.join(__dirname, ".env");
  if (!fs.existsSync(envPath)) return;
  for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const separator = trimmed.indexOf("=");
    if (separator < 1) continue;
    const key = trimmed.slice(0, separator).trim();
    const value = trimmed.slice(separator + 1).trim().replace(/^(['"])(.*)\1$/, "$2");
    if (process.env[key] === undefined) process.env[key] = value;
  }
}

loadEnvFile();

// Cấu hình MongoDB chỉ được dùng phía backend, không gửi thông tin kết nối cho ứng dụng.
const mongoUri = process.env.MONGODB_URI;
const databaseName = process.env.MONGODB_DB_NAME || "serena_jewelry";

// Danh sách sản phẩm minh họa tối thiểu cho cửa hàng mới. Khi seed, sản phẩm cùng
// tên đã có trong collection sẽ được giữ nguyên thay vì bị ghi đè bởi các giá trị mẫu.
const products = [
  {
    name: "Vàng miếng SJC 1 lượng",
    category: "Vàng miếng",
    price: 98500000,
    description: "Vàng miếng 999.9, lựa chọn tích lũy giá trị bền vững.",
    weight: "1 lượng",
    material: "Vàng 999.9",
    imageUrl: "https://images.unsplash.com/photo-1610375461246-83df859d849d?auto=format&fit=crop&w=900&q=85",
    featured: true,
    active: true,
  },
  {
    name: "Nhẫn tròn Phú Quý 999.9",
    category: "Nhẫn tròn",
    price: 9850000,
    description: "Nhẫn tròn trơn tinh xảo, dễ dàng tích lũy và trao tặng.",
    weight: "1 chỉ",
    material: "Vàng 999.9",
    imageUrl: "https://images.unsplash.com/photo-1605100804763-247f67b3557e?auto=format&fit=crop&w=900&q=85",
    featured: true,
    active: true,
  },
  {
    name: "Thần Tài Phú Quý",
    category: "Vàng miếng",
    price: 10150000,
    description: "Vàng ép vỉ hình tượng Thần Tài, gửi gắm lời chúc may mắn.",
    weight: "1 chỉ",
    material: "Vàng 999.9",
    imageUrl: "https://images.unsplash.com/photo-1617038220319-276d3cfab638?auto=format&fit=crop&w=900&q=85",
    featured: true,
    active: true,
  },
  {
    name: "Bạc Thanh Long",
    category: "Bạc",
    price: 890000,
    description: "Bạc mỹ nghệ chế tác họa tiết Thanh Long thanh lịch.",
    weight: "20 g",
    material: "Bạc 999",
    imageUrl: "https://images.unsplash.com/photo-1611652022419-a9419f74343d?auto=format&fit=crop&w=900&q=85",
    featured: true,
    active: true,
  },
  {
    name: "Nhẫn vàng Ánh Dương",
    category: "Trang sức",
    price: 12800000,
    description: "Thiết kế tối giản với bề mặt hoàn thiện sáng bóng.",
    weight: "1.2 chỉ",
    material: "Vàng 18K",
    imageUrl: "https://images.unsplash.com/photo-1603561596112-db1d2b1d667b?auto=format&fit=crop&w=900&q=85",
    featured: false,
    active: true,
  },
  {
    name: "Dây chuyền Ngọc Lan",
    category: "Trang sức",
    price: 18900000,
    description: "Dây chuyền vàng thanh mảnh, điểm nhấn cho phong cách tinh tế.",
    weight: "2 chỉ",
    material: "Vàng 18K",
    imageUrl: "https://images.unsplash.com/photo-1599643478518-a784e5dc4c8f?auto=format&fit=crop&w=900&q=85",
    featured: false,
    active: true,
  },
];

/**
 * Thêm từng sản phẩm nếu chưa có sản phẩm cùng tên.
 * $setOnInsert chỉ ghi dữ liệu khi upsert tạo bản ghi mới, vì vậy chạy seed nhiều
 * lần không ghi đè chỉnh sửa của cửa hàng; giá trị trả về là số bản ghi mới thêm.
 */
async function seedDemoProducts(Product) {
  let inserted = 0;
  for (const product of products) {
    const result = await Product.updateOne({ name: product.name }, { $setOnInsert: product }, { upsert: true });
    if (result.upsertedCount) inserted += 1;
  }
  return inserted;
}

/**
 * Lệnh seed độc lập: yêu cầu cấu hình MongoDB, kết nối đúng database, khai báo
 * schema tối thiểu cần cho collection products rồi thêm những sản phẩm còn thiếu.
 */
async function seed() {
  if (!mongoUri) throw new Error("Thiếu MONGODB_URI. Hãy cấu hình BACKEND/.env để kết nối MongoDB.");
  await mongoose.connect(mongoUri, { dbName: databaseName, serverSelectionTimeoutMS: 10000 });
  const productSchema = new mongoose.Schema({
    name: String,
    category: String,
    price: Number,
    description: String,
    weight: String,
    material: String,
    imageUrl: String,
    featured: Boolean,
    active: Boolean,
  }, { timestamps: true });
  const Product = mongoose.models.JewelryProduct || mongoose.model("JewelryProduct", productSchema, "products");
  const inserted = await seedDemoProducts(Product);
  console.log(`Đã thêm ${inserted} sản phẩm Serena (giữ nguyên sản phẩm đã có).`);
}

// Khi chạy trực tiếp (npm run seed:demo), thực hiện seed và luôn ngắt kết nối.
// Khi file được import từ server.js, không tự chạy mà chỉ cung cấp hàm seed dùng chung.
if (require.main === module) {
  seed()
    .catch((error) => {
      console.error("Không thể tạo dữ liệu mẫu:", error.message);
      process.exitCode = 1;
    })
    .finally(() => mongoose.disconnect());
}

module.exports = { seedDemoProducts };
