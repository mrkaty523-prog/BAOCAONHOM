"use strict";

const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");
const crypto = require("node:crypto");
const { promisify } = require("node:util");
const express = require("express");
const cors = require("cors");
const multer = require("multer");
const mongoose = require("mongoose");
const { WebSocketServer } = require("ws");
const { seedDemoProducts } = require("./seed-demo");

// Đọc cấu hình cục bộ từ BACKEND/.env để chạy thuận tiện khi phát triển.
// Giá trị đã có trong môi trường hệ điều hành luôn được giữ nguyên.
function loadEnvFile() {
  const envPath = path.join(__dirname, ".env");
  if (!fs.existsSync(envPath)) return;

  for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const separator = trimmed.indexOf("=");
    if (separator < 1) continue;
    const key = trimmed.slice(0, separator).trim();
    let value = trimmed.slice(separator + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    if (process.env[key] === undefined) process.env[key] = value;
  }
}

loadEnvFile();

// Đọc cấu hình dùng chung cho server: cổng HTTP, database, CORS và quyền admin.
// ADMIN_EMAILS là danh sách email được chuẩn hóa chữ thường để so sánh nhất quán.
const PORT = Number(process.env.PORT || 4000);
const MONGODB_URI = process.env.MONGODB_URI;
const MONGODB_DB_NAME = process.env.MONGODB_DB_NAME || "serena_jewelry";
const CORS_ORIGINS = (process.env.CORS_ORIGINS || "").split(",").map((origin) => origin.trim()).filter(Boolean);
const ADMIN_EMAILS = new Set((process.env.ADMIN_EMAILS || "").split(",").map((email) => email.trim().toLowerCase()).filter(Boolean));
const scrypt = promisify(crypto.scrypt);
const PRODUCT_UPLOAD_DIR = path.join(__dirname, "uploads", "products");
const BANNER_UPLOAD_DIR = path.join(__dirname, "uploads", "banners");
const GOLD_PRICE_API_URL = "https://api.gold-api.com/price/XAU";
const GOLD_PRICE_CACHE_MS = 60 * 1000;
const GOLD_PRICE_HISTORY_LIMIT = 360;
const PRODUCT_IMAGE_TYPES = new Map([
  ["image/jpeg", ".jpg"],
  ["image/png", ".png"],
  ["image/webp", ".webp"],
]);
fs.mkdirSync(PRODUCT_UPLOAD_DIR, { recursive: true });
fs.mkdirSync(BANNER_UPLOAD_DIR, { recursive: true });

// Cache và lịch sử giá dùng chung giữa các request; lịch sử chỉ tồn tại trong bộ nhớ.
let goldPriceLastAttemptAt = 0;
let goldPriceLastError = null;
let goldPriceIsStale = false;
let goldPriceQuote = null;
const goldPriceHistory = [];

// Chỉ nhận một ảnh JPEG/PNG/WebP, tối đa 10 MB; tên tệp ngẫu nhiên tránh ghi đè.
function createImageUploader(destination) {
  return multer({
    storage: multer.diskStorage({
      destination: (_req, _file, callback) => callback(null, destination),
      filename: (_req, file, callback) => {
        const extension = PRODUCT_IMAGE_TYPES.get(file.mimetype);
        callback(null, `${crypto.randomBytes(16).toString("hex")}${extension}`);
      },
    }),
    limits: { fileSize: 10 * 1024 * 1024, files: 1 },
    fileFilter: (_req, file, callback) => {
      if (!PRODUCT_IMAGE_TYPES.has(file.mimetype)) {
        return callback(new Error("Chỉ nhận ảnh JPEG, PNG hoặc WebP."));
      }
      callback(null, true);
    },
  });
}

const productImageUpload = createImageUploader(PRODUCT_UPLOAD_DIR);
const bannerImageUpload = createImageUploader(BANNER_UPLOAD_DIR);

// Khởi tạo Express. Middleware JSON giới hạn kích thước payload để tránh request quá lớn.
const app = express();

function isLocalDevelopmentOrigin(origin) {
  let url;
  try {
    url = new URL(origin);
  } catch {
    return false;
  }
  if (url.protocol !== "http:") return false;
  if (url.hostname === "localhost" || url.hostname === "127.0.0.1") return true;

  const octets = url.hostname.split(".").map(Number);
  if (octets.length !== 4 || octets.some((octet) => !Number.isInteger(octet) || octet < 0 || octet > 255)) {
    return false;
  }
  return octets[0] === 10 ||
    (octets[0] === 192 && octets[1] === 168) ||
    (octets[0] === 172 && octets[1] >= 16 && octets[1] <= 31);
}

app.use(cors({
  origin: (origin, callback) => {
    if (!origin || CORS_ORIGINS.includes(origin) || isLocalDevelopmentOrigin(origin)) {
      return callback(null, true);
    }
    return callback(new Error("Origin không được phép truy cập API."));
  },
}));
app.use(express.json({ limit: "100kb" }));
app.use("/uploads/products", express.static(PRODUCT_UPLOAD_DIR, {
  dotfiles: "deny",
  index: false,
  maxAge: "7d",
  setHeaders: (response) => response.setHeader("X-Content-Type-Options", "nosniff"),
}));
app.use("/uploads/banners", express.static(BANNER_UPLOAD_DIR, {
  dotfiles: "deny",
  index: false,
  maxAge: "7d",
  setHeaders: (response) => response.setHeader("X-Content-Type-Options", "nosniff"),
}));

// Kiểm tra chữ ký nhị phân ở đầu tệp thay vì tin MIME type do client khai báo.
// Điều này ngăn việc đổi đuôi hoặc giả loại ảnh; file handle luôn được đóng dù có lỗi.
async function hasValidImageSignature(filePath, mimeType) {
  const file = await fs.promises.open(filePath, "r");
  const header = Buffer.alloc(12);
  try {
    const { bytesRead } = await file.read(header, 0, header.length, 0);
    if (mimeType === "image/jpeg") {
      return bytesRead >= 3 && header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff;
    }
    if (mimeType === "image/png") {
      return bytesRead >= 8 && header.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
    }
    return mimeType === "image/webp" &&
      bytesRead >= 12 &&
      header.toString("ascii", 0, 4) === "RIFF" &&
      header.toString("ascii", 8, 12) === "WEBP";
  } finally {
    await file.close();
  }
}

// Bọc middleware Multer để trả mã HTTP phù hợp: 413 khi quá dung lượng, 400 khi sai tệp.
function parseUploadedImage(uploader) {
  return (req, res, next) => uploader.single("image")(req, res, (error) => {
    if (!error) return next();
    if (error instanceof multer.MulterError && error.code === "LIMIT_FILE_SIZE") {
      return sendError(res, 413, "Ảnh vượt quá dung lượng tối đa 10 MB.");
    }
    return sendError(res, 400, error.message || "Tệp ảnh không hợp lệ.");
  });
}

// Schema tài khoản. Mật khẩu thô không được lưu: chỉ giữ salt và hash, đồng thời
// loại hai trường này khỏi truy vấn mặc định để tránh vô tình đưa chúng vào response.
const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 80 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  phone: { type: String, default: "", trim: true, maxlength: 30 },
  address: { type: String, default: "", trim: true, maxlength: 300 },
  isAdmin: { type: Boolean, default: false },
  passwordSalt: { type: String, required: true, select: false },
  passwordHash: { type: String, required: true, select: false },
}, { timestamps: true });

// Phiên chỉ lưu hash của token mà client giữ; ngày hết hạn vừa được kiểm tra khi xác thực,
// vừa là mốc để MongoDB tự dọn bản ghi cũ qua TTL index.
const sessionSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  tokenHash: { type: String, required: true, unique: true },
  expiresAt: { type: Date, required: true, expires: 0 },
}, { timestamps: true });

// Schema sản phẩm với danh sách category/productType cho phép, giới hạn độ dài
// và giá dương; các trường này giúp dữ liệu nhất quán dù ghi từ nhiều client.
const productSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 120 },
  category: { type: String, required: true, enum: ["Vàng", "Bạc", "Kim cương & đá quý", "Vàng miếng", "Nhẫn tròn", "Trang sức"] },
  productType: {
    type: String,
    enum: ["Vàng miếng", "Nhẫn tròn", "Dây chuyền", "Vòng", "Lắc tay", "Nhẫn", "Bông tai", "Mặt dây chuyền", "Khác"],
    default: "Khác",
  },
  price: { type: Number, required: true, min: 1 },
  description: { type: String, default: "", trim: true, maxlength: 2000 },
  weight: { type: String, default: "", trim: true, maxlength: 80 },
  material: { type: String, default: "", trim: true, maxlength: 120 },
  imageUrl: { type: String, required: true, trim: true, maxlength: 2048 },
  imageUrls: { type: [String], default: [] },
  featured: { type: Boolean, default: false },
  active: { type: Boolean, default: true },
}, { timestamps: true });

// Mỗi đánh giá tham chiếu một user và sản phẩm; rating phải là số nguyên 1–5,
// còn tên và bình luận bị giới hạn để dữ liệu hiển thị không quá dài.
const reviewSchema = new mongoose.Schema({
  productId: { type: mongoose.Schema.Types.ObjectId, ref: "JewelryProduct", required: true, index: true },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  authorName: { type: String, required: true, trim: true, maxlength: 80 },
  isAnonymous: { type: Boolean, default: false },
  rating: { type: Number, required: true, min: 1, max: 5, validate: Number.isInteger },
  comment: { type: String, required: true, trim: true, maxlength: 2000 },
}, { timestamps: true });

// Bài viết có cờ xuất bản để admin lưu bản nháp mà không hiển thị cho khách hàng.
const newsArticleSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true, maxlength: 160 },
  category: { type: String, required: true, trim: true, maxlength: 60 },
  summary: { type: String, required: true, trim: true, maxlength: 300 },
  content: { type: String, required: true, trim: true, maxlength: 10000 },
  isPublished: { type: Boolean, default: true },
}, { timestamps: true });

const voucherSchema = new mongoose.Schema({
  code: { type: String, required: true, unique: true, uppercase: true, trim: true, maxlength: 40 },
  name: { type: String, required: true, trim: true, maxlength: 100 },
  discountType: { type: String, required: true, enum: ["percent", "fixed"] },
  discountValue: { type: Number, required: true, min: 1 },
  minSubtotal: { type: Number, default: 0, min: 0 },
  maxDiscount: { type: Number, default: null, min: 1 },
  expiresAt: { type: Date, default: null },
  active: { type: Boolean, default: true },
}, { timestamps: true });

const bannerSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true, maxlength: 120 },
  message: { type: String, default: "", trim: true, maxlength: 500 },
  imageUrl: { type: String, required: true, trim: true, maxlength: 2048 },
  actionLabel: { type: String, default: "", trim: true, maxlength: 40 },
  actionPath: { type: String, default: "", enum: ["", "/", "/search", "/vouchers", "/cart", "/news"] },
  active: { type: Boolean, default: false },
}, { timestamps: true });

// Đơn lưu bản chụp tên và giá tại thời điểm đặt hàng để lịch sử không đổi
// khi sản phẩm được sửa hoặc xóa sau đó.
const orderSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  shippingAddress: { type: String, default: "", trim: true, maxlength: 300 },
  shippingPhone: { type: String, default: "", trim: true, maxlength: 30 },
  voucherCode: { type: String, default: "", trim: true, maxlength: 40 },
  discount: { type: Number, default: 0, min: 0 },
  items: [{
    productId: { type: mongoose.Schema.Types.ObjectId, ref: "JewelryProduct", default: null },
    productName: { type: String, required: true },
    unitPrice: { type: Number, required: true, min: 1 },
    quantity: { type: Number, required: true, min: 1, max: 100 },
  }],
  status: { type: String, enum: ["pending", "processing", "shipped", "completed", "cancelled"], default: "pending" },
  deliveryConfirmedByCustomer: { type: Boolean, default: false },
  total: { type: Number, required: true, min: 1 },
}, { timestamps: true });

// Token Expo được gắn với tài khoản để server chọn đúng thiết bị nhận push.
const deviceTokenSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  expoPushToken: { type: String, required: true, unique: true },
}, { timestamps: true });

// Tạo model Mongoose để các tuyến API đọc/ghi đúng collection tương ứng.
const User = mongoose.model("User", userSchema);
const Session = mongoose.model("Session", sessionSchema);
// Ghim collection products thay vì để Mongoose tự suy tên, bảo đảm khớp với seed-demo.js.
const JewelryProduct = mongoose.model("JewelryProduct", productSchema, "products");
// Các model dưới đây dùng tên collection số nhiều mặc định của Mongoose.
const JewelryReview = mongoose.model("JewelryReview", reviewSchema, "reviews");
const NewsArticle = mongoose.model("NewsArticle", newsArticleSchema, "newsArticles");
const JewelryOrder = mongoose.model("JewelryOrder", orderSchema, "orders");
const DeviceToken = mongoose.model("DeviceToken", deviceTokenSchema, "deviceTokens");
const Voucher = mongoose.model("Voucher", voucherSchema, "vouchers");
const CampaignBanner = mongoose.model("CampaignBanner", bannerSchema, "campaignBanners");

// Dùng chung định dạng lỗi JSON để client luôn đọc thông báo từ trường `error`.
function sendError(res, status, message) {
  return res.status(status).json({ error: message });
}

// So sánh hash có thời gian thực thi ổn định hơn so với so sánh chuỗi thông thường.
// Kiểm tra độ dài trước vì timingSafeEqual yêu cầu hai buffer cùng kích thước.
function safeEqual(left, right) {
  const a = Buffer.isBuffer(left) ? left : Buffer.from(String(left));
  const b = Buffer.isBuffer(right) ? right : Buffer.from(String(right));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

// Tạo hồ sơ an toàn cho API: chỉ xuất thông tin cần cho giao diện, không xuất
// salt/hash. Email trong cấu hình cũng có thể cấp quyền admin cho tài khoản.
function publicUser(user) {
  return {
    id: String(user._id),
    name: user.name,
    email: user.email,
    phone: user.phone || "",
    address: user.address || "",
    isAdmin: user.isAdmin === true || ADMIN_EMAILS.has(user.email),
  };
}

function validVietnamesePhone(phone) {
  const normalized = phone.replace(/[ ().-]/g, "");
  return /^(?:0\d{8,10}|\+84\d{8,10}|0084\d{8,10}|\+[1-9]\d{7,14})$/.test(normalized);
}

// Dùng scrypt để dẫn xuất hash mật khẩu; salt riêng giúp cùng mật khẩu vẫn có hash khác nhau.
function passwordDigest(password, salt) {
  return scrypt(password, salt, 64);
}

// Tạo token phiên ngẫu nhiên. Database chỉ giữ SHA-256 của token, nên bản ghi bị lộ
// không trực tiếp cung cấp token có thể dùng để đăng nhập; token gốc chỉ trả cho client.
async function issueSession(user) {
  const token = crypto.randomBytes(32).toString("base64url");
  const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  await Session.create({ userId: user._id, tokenHash, expiresAt });
  return token;
}

// Xác thực header `Authorization: Bearer ...`, kiểm tra phiên chưa hết hạn rồi
// gắn user vào request để các tuyến phía sau biết danh tính người gọi.
async function requireAuth(req, res, next) {
  try {
    const authorization = req.get("authorization") || "";
    const token = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
    if (!token) return sendError(res, 401, "Vui lòng đăng nhập để tiếp tục.");

    const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
    const session = await Session.findOne({ tokenHash, expiresAt: { $gt: new Date() } });
    if (!session) return sendError(res, 401, "Phiên đăng nhập đã hết hạn.");
    const user = await User.findById(session.userId);
    if (!user) return sendError(res, 401, "Tài khoản không còn tồn tại.");
    req.user = user;
    req.sessionTokenHash = tokenHash;
    next();
  } catch (error) {
    next(error);
  }
}

// Kiểm tra quyền admin tại server; ẩn nút trên giao diện không thay thế được bước bảo vệ này.
function requireAdmin(req, res, next) {
  if (req.user?.isAdmin === true || ADMIN_EMAILS.has(req.user?.email)) return next();
  return sendError(res, 403, "Chỉ quản trị viên mới được phép thực hiện thao tác này.");
}

// Đổi tên trường nội bộ camelCase/ObjectId thành hợp đồng JSON snake_case của app.
function productJson(product) {
  return {
    id: String(product._id),
    name: product.name,
    category: product.category,
    product_type: product.productType || legacyProductType(product),
    price: product.price,
    description: product.description,
    weight: product.weight,
    material: product.material,
    image_url: product.imageUrl,
    image_urls: Array.isArray(product.imageUrls) && product.imageUrls.length
      ? product.imageUrls
      : [product.imageUrl],
    featured: product.featured,
    active: product.active,
    created_at: product.createdAt,
  };
}

// Tạo product_type cho dữ liệu cũ chưa có trường này bằng cách suy ra từ category/tên.
function legacyProductType(product) {
  if (product.category === "Vàng miếng") return "Vàng miếng";
  if (product.category === "Nhẫn tròn") return "Nhẫn tròn";
  const name = String(product.name || "").toLocaleLowerCase("vi");
  if (name.includes("dây chuyền")) return "Dây chuyền";
  if (name.includes("lắc")) return "Lắc tay";
  if (name.includes("vòng")) return "Vòng";
  if (/bông tai|hoa tai|khuyên tai/.test(name)) return "Bông tai";
  if (name.includes("mặt dây")) return "Mặt dây chuyền";
  if (name.includes("nhẫn")) return "Nhẫn";
  return "Khác";
}

// Chuyển đánh giá MongoDB sang cấu trúc JSON ổn định mà ứng dụng mong đợi.
function reviewJson(review) {
  return {
    id: String(review._id),
    product_id: String(review.productId),
    user_id: String(review.userId),
    author_name: review.authorName,
    is_anonymous: review.isAnonymous,
    rating: review.rating,
    comment: review.comment,
    created_at: review.createdAt,
  };
}

// Chuyển bài viết sang tên trường API thống nhất và trả cả thời điểm tạo/cập nhật.
function newsArticleJson(article) {
  return {
    id: String(article._id),
    title: article.title,
    category: article.category,
    summary: article.summary,
    content: article.content,
    is_published: article.isPublished,
    created_at: article.createdAt,
    updated_at: article.updatedAt,
  };
}

function voucherJson(voucher) {
  return {
    id: String(voucher._id),
    code: voucher.code,
    name: voucher.name,
    discount_type: voucher.discountType,
    discount_value: voucher.discountValue,
    min_subtotal: voucher.minSubtotal || 0,
    max_discount: voucher.maxDiscount ?? null,
    expires_at: voucher.expiresAt || null,
    active: voucher.active === true,
    created_at: voucher.createdAt,
    updated_at: voucher.updatedAt,
  };
}

function bannerJson(banner) {
  return {
    id: String(banner._id),
    title: banner.title,
    message: banner.message || "",
    image_url: banner.imageUrl,
    action_label: banner.actionLabel || "",
    action_path: banner.actionPath || "",
    active: banner.active === true,
    created_at: banner.createdAt,
    updated_at: banner.updatedAt,
  };
}

function validVoucherInput(body) {
  const code = typeof body.code === "string" ? body.code.trim().toUpperCase() : "";
  const name = typeof body.name === "string" ? body.name.trim() : "";
  const discountType = body.discount_type;
  const discountValue = Number(body.discount_value);
  const minSubtotal = Number(body.min_subtotal);
  const maxDiscount = body.max_discount === null || body.max_discount === ""
    ? null
    : Number(body.max_discount);
  const expiresAt = body.expires_at === null || body.expires_at === ""
    ? null
    : new Date(body.expires_at);

  if (!/^[A-Z0-9][A-Z0-9_-]{1,39}$/.test(code) || name.length < 2 || name.length > 100) return null;
  if (!["percent", "fixed"].includes(discountType) || !Number.isFinite(discountValue) || discountValue <= 0) return null;
  if (discountType === "percent" && discountValue > 100) return null;
  if (!Number.isFinite(minSubtotal) || minSubtotal < 0) return null;
  if (maxDiscount !== null && (!Number.isFinite(maxDiscount) || maxDiscount <= 0)) return null;
  if (body.expires_at !== null && body.expires_at !== "" && (!expiresAt || Number.isNaN(expiresAt.getTime()))) return null;
  if (typeof body.active !== "boolean") return null;

  return {
    code,
    name,
    discountType,
    discountValue,
    minSubtotal,
    maxDiscount,
    expiresAt,
    active: body.active,
  };
}

function validBannerInput(body) {
  const title = typeof body.title === "string" ? body.title.trim() : "";
  const message = typeof body.message === "string" ? body.message.trim() : "";
  const imageUrl = typeof body.image_url === "string" ? body.image_url.trim() : "";
  const actionLabel = typeof body.action_label === "string" ? body.action_label.trim() : "";
  const actionPath = typeof body.action_path === "string" ? body.action_path : "";
  const actionPaths = ["", "/", "/search", "/vouchers", "/cart", "/news"];
  const validImageUrl = /^https?:\/\//i.test(imageUrl) ||
    /^\/uploads\/banners\/[a-f0-9]{32}\.(?:jpg|png|webp)$/i.test(imageUrl);

  if (
    title.length < 2 || title.length > 120 ||
    message.length > 500 ||
    !validImageUrl ||
    actionLabel.length > 40 ||
    !actionPaths.includes(actionPath) ||
    typeof body.active !== "boolean"
  ) return null;

  return { title, message, imageUrl, actionLabel, actionPath, active: body.active };
}

// Làm sạch và kiểm tra dữ liệu bài viết trước khi ghi; trả null nếu sai kiểu,
// thiếu nội dung bắt buộc hoặc vượt giới hạn, tránh lưu dữ liệu tùy ý từ request.
function validNewsArticleInput(body) {
  const title = typeof body.title === "string" ? body.title.trim() : "";
  const category = typeof body.category === "string" ? body.category.trim() : "";
  const summary = typeof body.summary === "string" ? body.summary.trim() : "";
  const content = typeof body.content === "string" ? body.content.trim() : "";
  if (
    title.length < 2 || title.length > 160 ||
    !category || category.length > 60 ||
    !summary || summary.length > 300 ||
    !content || content.length > 10000 ||
    (body.isPublished !== undefined && typeof body.isPublished !== "boolean")
  ) return null;
  return {
    title,
    category,
    summary,
    content,
    isPublished: body.isPublished !== false,
  };
}

// Lấy giá vàng giao ngay XAU/USD. Cache một phút để tránh gọi dịch vụ ở mỗi request;
// nếu nguồn lỗi thì giữ lại báo giá gần nhất nhưng đánh dấu là cũ.
async function getGoldPriceSnapshot() {
  const now = Date.now();
  if (now - goldPriceLastAttemptAt < GOLD_PRICE_CACHE_MS) {
    if (goldPriceQuote) return { ...goldPriceQuote, is_stale: goldPriceIsStale };
    if (goldPriceLastError) throw goldPriceLastError;
  }

  goldPriceLastAttemptAt = now;
  try {
    const response = await fetch(GOLD_PRICE_API_URL, { signal: AbortSignal.timeout(10000) });
    if (!response.ok) throw new Error(`Nguồn giá vàng trả HTTP ${response.status}.`);
    const payload = await response.json();
    const price = Number(payload.price);
    const providerUpdatedAt = new Date(payload.updatedAt);
    if (
      payload.symbol !== "XAU" ||
      payload.currency !== "USD" ||
      !Number.isFinite(price) ||
      price <= 0 ||
      !Number.isFinite(providerUpdatedAt.getTime())
    ) {
      throw new Error("Nguồn giá vàng trả dữ liệu không hợp lệ.");
    }

    // Lưu thời điểm nhận mẫu riêng với thời điểm cập nhật do nhà cung cấp công bố.
    const sample = { price, updated_at: new Date().toISOString() };
    goldPriceHistory.push(sample);
    if (goldPriceHistory.length > GOLD_PRICE_HISTORY_LIMIT) goldPriceHistory.shift();
    goldPriceQuote = {
      symbol: "XAU/USD",
      price,
      currency: "USD",
      unit: "ounce",
      updated_at: providerUpdatedAt.toISOString(),
      source_url: GOLD_PRICE_API_URL,
      history: goldPriceHistory.slice(),
      is_stale: now - providerUpdatedAt.getTime() > 5 * 60 * 1000,
    };
    goldPriceIsStale = goldPriceQuote.is_stale;
    goldPriceLastError = null;
    return goldPriceQuote;
  } catch (error) {
    goldPriceIsStale = true;
    goldPriceLastError = new Error(
      error.name === "TimeoutError"
        ? "Nguồn giá vàng phản hồi quá chậm. Vui lòng thử lại sau."
        : error.message || "Không thể lấy dữ liệu giá vàng.",
    );
    // Khi upstream tạm lỗi, vẫn trả báo giá cuối cùng để giao diện có dữ liệu,
    // nhưng bật is_stale để người dùng không nhầm đó là giá mới nhất.
    if (goldPriceQuote) return { ...goldPriceQuote, is_stale: true };
    throw goldPriceLastError;
  }
}

// Chuẩn hóa đơn. Nếu truy vấn đã populate userId (trang admin), thêm thông tin khách;
// nếu chưa populate (đơn của khách), vẫn xử lý userId dưới dạng ObjectId.
function orderJson(order) {
  const customer = order.userId && typeof order.userId === "object" && "name" in order.userId
    ? order.userId
    : null;
  return {
    id: String(order._id),
    user_id: String(customer ? customer._id : order.userId),
    status: order.status,
    delivery_confirmed_by_customer: order.deliveryConfirmedByCustomer === true,
    total: order.total,
    created_at: order.createdAt,
    shipping_address: order.shippingAddress || "",
    shipping_phone: order.shippingPhone || "",
    voucher_code: order.voucherCode || "",
    discount: order.discount || 0,
    customer_name: customer?.name || "",
    customer_email: customer?.email || "",
    customer_phone: customer?.phone || "",
    items: order.items.map((item) => ({
      product_id: item.productId ? String(item.productId) : null,
      product_name: item.productName,
      unit_price: item.unitPrice,
      quantity: item.quantity,
    })),
  };
}

// Chỉ nhận các trường sản phẩm nằm trong danh sách cho phép và đúng kiểu/giới hạn.
// partial=true dùng cho PUT cập nhật một phần; các trường không gửi sẽ được giữ nguyên.
function validProductInput(body, partial = false) {
  const allowedCategories = ["Vàng", "Bạc", "Kim cương & đá quý", "Vàng miếng", "Nhẫn tròn", "Trang sức"];
  const allowedProductTypes = ["Vàng miếng", "Nhẫn tròn", "Dây chuyền", "Vòng", "Lắc tay", "Nhẫn", "Bông tai", "Mặt dây chuyền", "Khác"];
  const value = {};
  const fields = ["name", "category", "product_type", "price", "description", "weight", "material", "image_url", "image_urls", "featured", "active"];

  for (const field of fields) {
    if (body[field] === undefined && (partial || field === "product_type" || field === "image_urls")) continue;
    if (field === "name" && typeof body[field] === "string" && body[field].trim().length >= 2 && body[field].trim().length <= 120) {
      value.name = body[field].trim();
    } else if (field === "category" && allowedCategories.includes(body[field])) {
      value.category = body[field];
    } else if (field === "product_type" && allowedProductTypes.includes(body[field])) {
      value.productType = body[field];
    } else if (field === "price" && Number.isFinite(Number(body[field])) && Number(body[field]) > 0) {
      value.price = Number(body[field]);
    } else if (["description", "weight", "material"].includes(field) && typeof body[field] === "string") {
      value[{ description: "description", weight: "weight", material: "material" }[field]] = body[field].trim();
    } else if (field === "image_url" && typeof body[field] === "string" &&
      (/^https?:\/\//i.test(body[field].trim()) || /^\/uploads\/products\/[a-f0-9]{32}\.(?:jpg|png|webp)$/i.test(body[field].trim()))) {
      value.imageUrl = body[field].trim();
    } else if (field === "image_urls" && Array.isArray(body[field]) && body[field].length <= 10 &&
      body[field].every((url) => typeof url === "string" && url.length <= 2048 &&
        (/^https?:\/\//i.test(url.trim()) || /^\/uploads\/products\/[a-f0-9]{32}\.(?:jpg|png|webp)$/i.test(url.trim())))) {
      value.imageUrls = body[field].map((url) => url.trim());
    } else if (["featured", "active"].includes(field) && typeof body[field] === "boolean") {
      value[field] = body[field];
    } else {
      return null;
    }
  }
  if (!partial && !value.productType) {
    value.productType = body.category === "Vàng miếng"
      ? "Vàng miếng"
      : body.category === "Nhẫn tròn"
        ? "Nhẫn tròn"
        : "Khác";
  }
  return value;
}

// Từ chối id sai định dạng trước khi đưa vào truy vấn MongoDB, tránh lỗi cast không cần thiết.
function validObjectId(value) {
  return mongoose.isValidObjectId(value);
}

// Dùng chung cổng HTTP cho REST và WebSocket; WebSocket được nâng cấp riêng ở /api/live.
const webSocketServer = new WebSocketServer({ noServer: true });
const httpServer = http.createServer(app);

// Chỉ cho phép nâng cấp kết nối tại /api/live để các đường dẫn khác không bị chiếm dụng.
httpServer.on("upgrade", (request, socket, head) => {
  const requestPath = new URL(request.url || "/", "http://localhost").pathname;
  if (requestPath !== "/api/live") {
    socket.destroy();
    return;
  }
  webSocketServer.handleUpgrade(request, socket, head, (client) => {
    webSocketServer.emit("connection", client, request);
  });
});

// Báo loại dữ liệu vừa thay đổi; client nhận tín hiệu rồi tải lại dữ liệu qua REST API.
function publishChange(type) {
  const message = JSON.stringify({ type });
  for (const client of webSocketServer.clients) {
    if (client.readyState === 1) client.send(message);
  }
}

// Gửi thông báo Expo theo lô 100 thiết bị (giới hạn của dịch vụ); truyền userIds
// để nhắm tới tài khoản cụ thể, hoặc null để gửi tới mọi token đã đăng ký.
async function sendPush(userIds, title, body) {
  const query = userIds
    ? DeviceToken.find({ userId: { $in: userIds } }).distinct("expoPushToken")
    : DeviceToken.distinct("expoPushToken");
  const tokens = await query;
  for (let offset = 0; offset < tokens.length; offset += 100) {
    const messages = tokens.slice(offset, offset + 100).map((token) => ({
      to: token,
      title,
      body,
      sound: "default",
    }));
    const response = await fetch("https://exp.host/--/api/v2/push/send", {
      method: "POST",
      headers: { Accept: "application/json", "Content-Type": "application/json" },
      body: JSON.stringify(messages),
    });
    if (!response.ok) throw new Error("Expo Push Service rejected a notification batch.");
  }
}

// Theo dõi thay đổi collection để báo client tải dữ liệu mới và gửi push cho
// sự kiện cần chú ý. Nếu Change Streams không khả dụng, app vẫn có polling dự phòng.
function startMongoChangeStreams() {
  const streams = [
    { model: JewelryProduct, event: "products" },
    { model: JewelryReview, event: "reviews" },
    { model: NewsArticle, event: "news" },
    { model: JewelryOrder, event: "orders" },
  ];

  for (const { model, event } of streams) {
    const stream = model.watch([], { fullDocument: "updateLookup" });
    stream.on("change", (change) => {
      publishChange(event);
      if (event === "products" && change.operationType === "insert") {
        void sendPush(null, "Sản phẩm mới", `Khám phá ${change.fullDocument?.name || "thiết kế mới"} tại Serena Jewelry.`)
          .catch((error) => console.error("Không gửi được push sản phẩm mới:", error.message));
      }
      if (event === "orders" && change.operationType === "update" && change.updateDescription?.updatedFields?.status) {
        void sendPush(
          [change.fullDocument?.userId].filter(Boolean),
          "Cập nhật đơn hàng",
          `Đơn hàng của bạn: ${change.fullDocument?.status || "đã cập nhật"}.`,
        ).catch((error) => console.error("Không gửi được push cập nhật đơn hàng:", error.message));
      }
    });
    stream.on("error", (error) => {
      console.warn("MongoDB Change Streams không khả dụng; app sẽ tự làm mới dữ liệu định kỳ:", error.message);
    });
  }
}

// GET /api/health: kiểm tra server đang phản hồi và xác nhận đúng dịch vụ.
app.get("/api/health", (_req, res) => res.json({ ok: true, service: "serena-jewelry-api" }));

// GET /api/market/gold: trả báo giá XAU/USD/cache; lỗi nguồn được chuyển thành HTTP 502.
app.get("/api/market/gold", async (_req, res, next) => {
  try {
    res.json(await getGoldPriceSnapshot());
  } catch (error) {
    sendError(res, 502, error.message);
  }
});

// POST /api/auth/register: nhận name/email/password và phone tùy chọn; kiểm tra
// đầu vào, lưu hash mật khẩu, rồi trả token cùng hồ sơ công khai. Email trùng trả 409.
app.post("/api/auth/register", async (req, res, next) => {
  try {
    const name = typeof req.body.name === "string" ? req.body.name.trim() : "";
    const email = typeof req.body.email === "string" ? req.body.email.trim().toLowerCase() : "";
    const password = typeof req.body.password === "string" ? req.body.password : "";
    const phone = typeof req.body.phone === "string" ? req.body.phone.trim() : "";

    if (name.length < 2 || name.length > 80) return sendError(res, 400, "Tên cần có từ 2 đến 80 ký tự.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return sendError(res, 400, "Email không hợp lệ.");
    if (password.length < 8 || Buffer.byteLength(password, "utf8") > 128) return sendError(res, 400, "Mật khẩu cần có ít nhất 8 ký tự và tối đa 128 byte.");
    if (phone && !/^\+[1-9]\d{7,14}$/.test(phone)) return sendError(res, 400, "Số điện thoại cần theo định dạng quốc tế, ví dụ +84901234567.");

    const salt = crypto.randomBytes(16);
    const passwordHash = await passwordDigest(password, salt);
    const user = await User.create({ name, email, phone, passwordSalt: salt.toString("hex"), passwordHash: passwordHash.toString("hex") });
    const token = await issueSession(user);
    res.status(201).json({ token, user: publicUser(user) });
  } catch (error) {
    if (error.code === 11000) return sendError(res, 409, "Email này đã được đăng ký.");
    next(error);
  }
});

// POST /api/auth/login: nhận email/password, nạp riêng các trường hash để xác minh,
// sau đó trả token phiên và hồ sơ; dùng cùng thông báo lỗi để không tiết lộ email tồn tại.
app.post("/api/auth/login", async (req, res, next) => {
  try {
    const email = typeof req.body.email === "string" ? req.body.email.trim().toLowerCase() : "";
    const password = typeof req.body.password === "string" ? req.body.password : "";
    const user = await User.findOne({ email }).select("+passwordSalt +passwordHash");
    if (!user) return sendError(res, 401, "Email hoặc mật khẩu không đúng.");

    const candidate = await passwordDigest(password, Buffer.from(user.passwordSalt, "hex"));
    if (!safeEqual(candidate, Buffer.from(user.passwordHash, "hex"))) return sendError(res, 401, "Email hoặc mật khẩu không đúng.");
    const token = await issueSession(user);
    res.json({ token, user: publicUser(user) });
  } catch (error) {
    next(error);
  }
});

// GET /api/auth/me: trả hồ sơ công khai của phiên hợp lệ để app khôi phục trạng thái đăng nhập.
app.get("/api/auth/me", requireAuth, (req, res) => res.json({ user: publicUser(req.user) }));

// PATCH /api/auth/profile: cập nhật thông tin liên hệ của tài khoản hiện tại.
app.patch("/api/auth/profile", requireAuth, async (req, res, next) => {
  try {
    const allowedFields = ["name", "phone", "address"];
    const body = req.body && typeof req.body === "object" && !Array.isArray(req.body) ? req.body : {};
    const suppliedFields = Object.keys(body);
    if (suppliedFields.length === 0 || suppliedFields.some((field) => !allowedFields.includes(field))) {
      return sendError(res, 400, "Thông tin hồ sơ không hợp lệ.");
    }

    const updates = {};
    if (Object.prototype.hasOwnProperty.call(body, "name")) {
      if (typeof body.name !== "string") return sendError(res, 400, "Tên không hợp lệ.");
      updates.name = body.name.trim();
      if (updates.name.length < 2 || updates.name.length > 80) {
        return sendError(res, 400, "Tên cần có từ 2 đến 80 ký tự.");
      }
    }
    if (Object.prototype.hasOwnProperty.call(body, "phone")) {
      if (typeof body.phone !== "string") return sendError(res, 400, "Số điện thoại không hợp lệ.");
      updates.phone = body.phone.trim();
      if (updates.phone && !validVietnamesePhone(updates.phone)) {
        return sendError(res, 400, "Số điện thoại Việt Nam không hợp lệ.");
      }
    }
    if (Object.prototype.hasOwnProperty.call(body, "address")) {
      if (typeof body.address !== "string") return sendError(res, 400, "Địa chỉ không hợp lệ.");
      updates.address = body.address.trim();
      if (updates.address && (updates.address.length < 8 || updates.address.length > 300)) {
        return sendError(res, 400, "Địa chỉ cần có từ 8 đến 300 ký tự.");
      }
    }

    const user = await User.findByIdAndUpdate(req.user._id, updates, { new: true, runValidators: true });
    if (!user) return sendError(res, 404, "Không tìm thấy tài khoản.");
    res.json({ user: publicUser(user) });
  } catch (error) {
    next(error);
  }
});

// POST /api/auth/logout: thu hồi phiên hiện tại ở server; client đồng thời xóa token cục bộ.
app.post("/api/auth/logout", requireAuth, async (req, res, next) => {
  try {
    await Session.deleteOne({ tokenHash: req.sessionTokenHash });
    res.sendStatus(204);
  } catch (error) {
    next(error);
  }
});

// GET /api/products: danh mục công khai chỉ gồm sản phẩm active, mới nhất trước.
app.get("/api/products", async (_req, res, next) => {
  try {
    const products = await JewelryProduct.find({ active: true }).sort({ createdAt: -1 }).lean();
    res.json({ products: products.map(productJson) });
  } catch (error) {
    next(error);
  }
});

// GET /api/news: khách chỉ nhận bài đã xuất bản, tối đa 100 bài mới nhất.
app.get("/api/news", async (_req, res, next) => {
  try {
    const articles = await NewsArticle.find({ isPublished: true }).sort({ createdAt: -1 }).limit(100).lean();
    res.json({ articles: articles.map(newsArticleJson) });
  } catch (error) {
    next(error);
  }
});

// GET /api/admin/news: admin nhận cả bài nháp và bài đã xuất bản để quản lý nội dung.
app.get("/api/admin/news", requireAuth, requireAdmin, async (_req, res, next) => {
  try {
    const articles = await NewsArticle.find().sort({ createdAt: -1 }).limit(200).lean();
    res.json({ articles: articles.map(newsArticleJson) });
  } catch (error) {
    next(error);
  }
});

// POST /api/admin/news: nhận trường bài viết đã qua kiểm tra, tạo bài mới
// và báo client làm mới danh sách; response trả về bài viết vừa tạo.
app.post("/api/admin/news", requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const values = validNewsArticleInput(req.body);
    if (!values) return sendError(res, 400, "Tiêu đề, chuyên mục, tóm tắt hoặc nội dung bài viết không hợp lệ.");
    const article = await NewsArticle.create(values);
    publishChange("news");
    res.status(201).json({ article: newsArticleJson(article) });
  } catch (error) {
    next(error);
  }
});

// PUT /api/admin/news/:articleId: ghép dữ liệu gửi lên với bài hiện có để giữ
// nguyên trường bị bỏ qua; trả 400/404 nếu dữ liệu sai hoặc không tìm thấy bài.
app.put("/api/admin/news/:articleId", requireAuth, requireAdmin, async (req, res, next) => {
  try {
    if (!validObjectId(req.params.articleId)) return sendError(res, 400, "Mã bài viết không hợp lệ.");
    const existing = await NewsArticle.findById(req.params.articleId);
    if (!existing) return sendError(res, 404, "Không tìm thấy bài viết.");
    const values = validNewsArticleInput({ ...existing.toObject(), ...req.body });
    if (!values) return sendError(res, 400, "Tiêu đề, chuyên mục, tóm tắt hoặc nội dung bài viết không hợp lệ.");
    const article = await NewsArticle.findByIdAndUpdate(req.params.articleId, values, {
      new: true,
      runValidators: true,
    });
    publishChange("news");
    res.json({ article: newsArticleJson(article) });
  } catch (error) {
    next(error);
  }
});

// DELETE /api/admin/news/:articleId: xóa bài theo id; 204 báo thành công không có body.
app.delete("/api/admin/news/:articleId", requireAuth, requireAdmin, async (req, res, next) => {
  try {
    if (!validObjectId(req.params.articleId)) return sendError(res, 400, "Mã bài viết không hợp lệ.");
    const article = await NewsArticle.findByIdAndDelete(req.params.articleId);
    if (!article) return sendError(res, 404, "Không tìm thấy bài viết.");
    publishChange("news");
    res.sendStatus(204);
  } catch (error) {
    next(error);
  }
});

// POST /api/admin/product-images: admin tải một ảnh lên; kiểm tra chữ ký nội dung
// trước khi giữ tệp và trả đường dẫn tương đối để gắn vào sản phẩm.
app.post("/api/admin/product-images", requireAuth, requireAdmin, parseUploadedImage(productImageUpload), async (req, res, next) => {
  if (!req.file) return sendError(res, 400, "Hãy chọn một ảnh sản phẩm để tải lên.");
  try {
    if (!await hasValidImageSignature(req.file.path, req.file.mimetype)) {
      await fs.promises.unlink(req.file.path);
      return sendError(res, 400, "Nội dung tệp không khớp định dạng JPEG, PNG hoặc WebP.");
    }
    return res.status(201).json({ image_url: `/uploads/products/${req.file.filename}` });
  } catch (error) {
    return next(error);
  }
});

app.post("/api/admin/banner-images", requireAuth, requireAdmin, parseUploadedImage(bannerImageUpload), async (req, res, next) => {
  if (!req.file) return sendError(res, 400, "Hãy chọn một ảnh banner để tải lên.");
  try {
    if (!await hasValidImageSignature(req.file.path, req.file.mimetype)) {
      await fs.promises.unlink(req.file.path);
      return sendError(res, 400, "Nội dung tệp không khớp định dạng JPEG, PNG hoặc WebP.");
    }
    return res.status(201).json({ image_url: `/uploads/banners/${req.file.filename}` });
  } catch (error) {
    return next(error);
  }
});

app.get("/api/vouchers", async (_req, res, next) => {
  try {
    const now = new Date();
    const vouchers = await Voucher.find({
      active: true,
      $or: [{ expiresAt: null }, { expiresAt: { $gt: now } }],
    }).sort({ createdAt: -1 }).lean();
    res.json({ vouchers: vouchers.map(voucherJson) });
  } catch (error) {
    next(error);
  }
});

app.get("/api/admin/vouchers", requireAuth, requireAdmin, async (_req, res, next) => {
  try {
    const vouchers = await Voucher.find().sort({ createdAt: -1 }).lean();
    res.json({ vouchers: vouchers.map(voucherJson) });
  } catch (error) {
    next(error);
  }
});

app.post("/api/admin/vouchers", requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const values = validVoucherInput(req.body);
    if (!values) return sendError(res, 400, "Thông tin voucher không hợp lệ.");
    const voucher = await Voucher.create(values);
    res.status(201).json({ voucher: voucherJson(voucher) });
  } catch (error) {
    if (error.code === 11000) return sendError(res, 409, "Mã voucher này đã tồn tại.");
    next(error);
  }
});

app.put("/api/admin/vouchers/:voucherId", requireAuth, requireAdmin, async (req, res, next) => {
  try {
    if (!validObjectId(req.params.voucherId)) return sendError(res, 400, "Mã voucher không hợp lệ.");
    const values = validVoucherInput(req.body);
    if (!values) return sendError(res, 400, "Thông tin voucher không hợp lệ.");
    const voucher = await Voucher.findByIdAndUpdate(req.params.voucherId, values, {
      new: true,
      runValidators: true,
    });
    if (!voucher) return sendError(res, 404, "Không tìm thấy voucher.");
    res.json({ voucher: voucherJson(voucher) });
  } catch (error) {
    if (error.code === 11000) return sendError(res, 409, "Mã voucher này đã tồn tại.");
    next(error);
  }
});

app.delete("/api/admin/vouchers/:voucherId", requireAuth, requireAdmin, async (req, res, next) => {
  try {
    if (!validObjectId(req.params.voucherId)) return sendError(res, 400, "Mã voucher không hợp lệ.");
    const voucher = await Voucher.findByIdAndDelete(req.params.voucherId);
    if (!voucher) return sendError(res, 404, "Không tìm thấy voucher.");
    res.sendStatus(204);
  } catch (error) {
    next(error);
  }
});

app.get("/api/banner", async (_req, res, next) => {
  try {
    const banner = await CampaignBanner.findOne({ active: true }).sort({ updatedAt: -1 }).lean();
    res.json({ banner: banner ? bannerJson(banner) : null });
  } catch (error) {
    next(error);
  }
});

app.get("/api/admin/banners", requireAuth, requireAdmin, async (_req, res, next) => {
  try {
    const banners = await CampaignBanner.find().sort({ createdAt: -1 }).lean();
    res.json({ banners: banners.map(bannerJson) });
  } catch (error) {
    next(error);
  }
});

app.post("/api/admin/banners", requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const values = validBannerInput(req.body);
    if (!values) return sendError(res, 400, "Thông tin banner không hợp lệ.");
    const banner = await CampaignBanner.create(values);
    if (banner.active) {
      await CampaignBanner.updateMany({ _id: { $ne: banner._id } }, { $set: { active: false } });
    }
    res.status(201).json({ banner: bannerJson(banner) });
  } catch (error) {
    next(error);
  }
});

app.put("/api/admin/banners/:bannerId", requireAuth, requireAdmin, async (req, res, next) => {
  try {
    if (!validObjectId(req.params.bannerId)) return sendError(res, 400, "Mã banner không hợp lệ.");
    const values = validBannerInput(req.body);
    if (!values) return sendError(res, 400, "Thông tin banner không hợp lệ.");
    const banner = await CampaignBanner.findByIdAndUpdate(req.params.bannerId, values, {
      new: true,
      runValidators: true,
    });
    if (!banner) return sendError(res, 404, "Không tìm thấy banner.");
    if (banner.active) {
      await CampaignBanner.updateMany({ _id: { $ne: banner._id } }, { $set: { active: false } });
    }
    res.json({ banner: bannerJson(banner) });
  } catch (error) {
    next(error);
  }
});

app.delete("/api/admin/banners/:bannerId", requireAuth, requireAdmin, async (req, res, next) => {
  try {
    if (!validObjectId(req.params.bannerId)) return sendError(res, 400, "Mã banner không hợp lệ.");
    const banner = await CampaignBanner.findByIdAndDelete(req.params.bannerId);
    if (!banner) return sendError(res, 404, "Không tìm thấy banner.");
    res.sendStatus(204);
  } catch (error) {
    next(error);
  }
});

// GET /api/admin/products: admin xem toàn bộ sản phẩm, kể cả sản phẩm đã ẩn.
app.get("/api/admin/products", requireAuth, requireAdmin, async (_req, res, next) => {
  try {
    const products = await JewelryProduct.find().sort({ createdAt: -1 }).lean();
    res.json({ products: products.map(productJson) });
  } catch (error) {
    next(error);
  }
});

// POST /api/admin/products: tạo sản phẩm từ các trường được phép; trả sản phẩm mới
// sau khi phát tín hiệu để danh mục phía client được làm mới.
app.post("/api/admin/products", requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const values = validProductInput(req.body);
    if (!values) return sendError(res, 400, "Thông tin sản phẩm không hợp lệ.");
    const product = await JewelryProduct.create(values);
    publishChange("products");
    res.status(201).json({ product: productJson(product) });
  } catch (error) {
    next(error);
  }
});

// PUT /api/admin/products/:productId: chỉ cập nhật trường được gửi lên;
// id sai trả 400, dữ liệu rỗng/sai trả 400 và sản phẩm không tồn tại trả 404.
app.put("/api/admin/products/:productId", requireAuth, requireAdmin, async (req, res, next) => {
  try {
    if (!validObjectId(req.params.productId)) return sendError(res, 400, "Mã sản phẩm không hợp lệ.");
    const values = validProductInput(req.body, true);
    if (!values || Object.keys(values).length === 0) return sendError(res, 400, "Thông tin sản phẩm không hợp lệ.");
    const product = await JewelryProduct.findByIdAndUpdate(req.params.productId, values, {
      new: true,
      runValidators: true,
    });
    if (!product) return sendError(res, 404, "Không tìm thấy sản phẩm.");
    publishChange("products");
    res.json({ product: productJson(product) });
  } catch (error) {
    next(error);
  }
});

// DELETE /api/admin/products/:productId: xóa sản phẩm; trả 204 khi xong và
// chỉ phát tín hiệu làm mới danh mục sau khi bản ghi đã được tìm thấy.
app.delete("/api/admin/products/:productId", requireAuth, requireAdmin, async (req, res, next) => {
  try {
    if (!validObjectId(req.params.productId)) return sendError(res, 400, "Mã sản phẩm không hợp lệ.");
    const product = await JewelryProduct.findByIdAndDelete(req.params.productId);
    if (!product) return sendError(res, 404, "Không tìm thấy sản phẩm.");
    publishChange("products");
    res.sendStatus(204);
  } catch (error) {
    next(error);
  }
});

// GET /api/products/:productId/reviews: kiểm tra id rồi trả đánh giá của riêng sản phẩm đó.
app.get("/api/products/:productId/reviews", async (req, res, next) => {
  try {
    if (!validObjectId(req.params.productId)) return sendError(res, 400, "Mã sản phẩm không hợp lệ.");
    const reviews = await JewelryReview.find({ productId: req.params.productId }).sort({ createdAt: -1 }).lean();
    res.json({ reviews: reviews.map(reviewJson) });
  } catch (error) {
    next(error);
  }
});

// GET /api/reviews: trả tối đa 500 đánh giá gần đây cho phần hiển thị công khai.
app.get("/api/reviews", async (_req, res, next) => {
  try {
    const reviews = await JewelryReview.find().sort({ createdAt: -1 }).limit(500).lean();
    res.json({ reviews: reviews.map(reviewJson) });
  } catch (error) {
    next(error);
  }
});

// GET /api/admin/reviews: admin xem toàn bộ đánh giá để kiểm duyệt.
app.get("/api/admin/reviews", requireAuth, requireAdmin, async (_req, res, next) => {
  try {
    const reviews = await JewelryReview.find().sort({ createdAt: -1 }).lean();
    res.json({ reviews: reviews.map(reviewJson) });
  } catch (error) {
    next(error);
  }
});

// POST /api/reviews: người dùng đã đăng nhập gửi productId, rating, comment và tùy chọn
// isAnonymous; server xác minh sản phẩm còn bán và tự lấy tên tác giả từ tài khoản.
app.post("/api/reviews", requireAuth, async (req, res, next) => {
  try {
    const productId = req.body.productId;
    const rating = Number(req.body.rating);
    const comment = typeof req.body.comment === "string" ? req.body.comment.trim() : "";
    const anonymous = req.body.isAnonymous === true;
    if (!validObjectId(productId)) return sendError(res, 400, "Mã sản phẩm không hợp lệ.");
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) return sendError(res, 400, "Số sao cần từ 1 đến 5.");
    if (!comment || comment.length > 2000) return sendError(res, 400, "Bình luận cần có từ 1 đến 2000 ký tự.");
    if (!(await JewelryProduct.exists({ _id: productId, active: true }))) return sendError(res, 404, "Không tìm thấy sản phẩm.");
    const review = await JewelryReview.create({
      productId,
      userId: req.user._id,
      authorName: anonymous ? "Người dùng ẩn danh" : req.user.name,
      isAnonymous: anonymous,
      rating,
      comment,
    });
    publishChange("reviews");
    res.status(201).json({ review: reviewJson(review) });
  } catch (error) {
    next(error);
  }
});

// PUT /api/reviews/:reviewId: chỉ chủ đánh giá đã đăng nhập được sửa số sao và bình luận.
app.put("/api/reviews/:reviewId", requireAuth, async (req, res, next) => {
  try {
    if (!validObjectId(req.params.reviewId)) return sendError(res, 400, "Mã đánh giá không hợp lệ.");
    const rating = Number(req.body.rating);
    const comment = typeof req.body.comment === "string" ? req.body.comment.trim() : "";
    if (!Number.isInteger(rating) || rating < 1 || rating > 5 || !comment || comment.length > 2000) {
      return sendError(res, 400, "Số sao hoặc bình luận không hợp lệ.");
    }
    const review = await JewelryReview.findOneAndUpdate(
      { _id: req.params.reviewId, userId: req.user._id },
      { rating, comment },
      { new: true, runValidators: true },
    );
    if (!review) return sendError(res, 404, "Không tìm thấy đánh giá của bạn.");
    publishChange("reviews");
    res.json({ review: reviewJson(review) });
  } catch (error) {
    next(error);
  }
});

// PUT /api/admin/reviews/:reviewId: admin sửa rating/comment; kiểm tra id và nội dung,
// sau đó trả đánh giá mới để giao diện đồng bộ.
app.put("/api/admin/reviews/:reviewId", requireAuth, requireAdmin, async (req, res, next) => {
  try {
    if (!validObjectId(req.params.reviewId)) return sendError(res, 400, "Mã đánh giá không hợp lệ.");
    const rating = Number(req.body.rating);
    const comment = typeof req.body.comment === "string" ? req.body.comment.trim() : "";
    if (!Number.isInteger(rating) || rating < 1 || rating > 5 || !comment || comment.length > 2000) {
      return sendError(res, 400, "Số sao hoặc bình luận không hợp lệ.");
    }
    const review = await JewelryReview.findByIdAndUpdate(
      req.params.reviewId,
      { rating, comment },
      { new: true, runValidators: true },
    );
    if (!review) return sendError(res, 404, "Không tìm thấy đánh giá.");
    publishChange("reviews");
    res.json({ review: reviewJson(review) });
  } catch (error) {
    next(error);
  }
});

// DELETE /api/admin/reviews/:reviewId: admin xóa đánh giá; trả 204 khi xóa thành công.
app.delete("/api/admin/reviews/:reviewId", requireAuth, requireAdmin, async (req, res, next) => {
  try {
    if (!validObjectId(req.params.reviewId)) return sendError(res, 400, "Mã đánh giá không hợp lệ.");
    const review = await JewelryReview.findByIdAndDelete(req.params.reviewId);
    if (!review) return sendError(res, 404, "Không tìm thấy đánh giá.");
    publishChange("reviews");
    res.sendStatus(204);
  } catch (error) {
    next(error);
  }
});

// POST /api/orders: nhận danh sách productId/quantity và địa chỉ giao hàng.
// Server tự tra giá hiện tại, áp dụng voucher hợp lệ và tính tổng phải trả.
app.post("/api/orders", requireAuth, async (req, res, next) => {
  try {
    const items = req.body.items;
    const shippingAddress = typeof req.body.shippingAddress === "string"
      ? req.body.shippingAddress.trim()
      : "";
    const shippingPhone = Object.prototype.hasOwnProperty.call(req.body, "shippingPhone")
      ? (typeof req.body.shippingPhone === "string" ? req.body.shippingPhone.trim() : null)
      : (req.user.phone || "");
    const rawVoucherCode = Object.prototype.hasOwnProperty.call(req.body, "voucherCode")
      ? (typeof req.body.voucherCode === "string" ? req.body.voucherCode.trim() : null)
      : "";
    if (!Array.isArray(items) || items.length === 0 || items.length > 30) {
      return sendError(res, 400, "Đơn hàng cần có từ 1 đến 30 sản phẩm.");
    }
    if (shippingAddress.length < 8 || shippingAddress.length > 300) {
      return sendError(res, 400, "Địa chỉ giao hàng cần có từ 8 đến 300 ký tự.");
    }
    if (shippingPhone === null || (shippingPhone && !validVietnamesePhone(shippingPhone))) {
      return sendError(res, 400, "Số điện thoại giao hàng không hợp lệ.");
    }
    if (rawVoucherCode === null) return sendError(res, 400, "Mã giảm giá không hợp lệ.");
    const voucherCode = rawVoucherCode.toUpperCase();
    const orderItems = [];
    for (const item of items) {
      const quantity = Number(item?.quantity);
      if (!validObjectId(item?.productId) || !Number.isInteger(quantity) || quantity < 1 || quantity > 100) {
        return sendError(res, 400, "Sản phẩm hoặc số lượng không hợp lệ.");
      }
      const product = await JewelryProduct.findOne({ _id: item.productId, active: true }).lean();
      if (!product) return sendError(res, 400, "Một sản phẩm trong giỏ hàng không còn bán.");
      orderItems.push({
        productId: product._id,
        productName: product.name,
        unitPrice: product.price,
        quantity,
      });
    }
    const subtotal = orderItems.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
    const voucher = voucherCode
      ? await Voucher.findOne({
          code: voucherCode,
          active: true,
          $or: [{ expiresAt: null }, { expiresAt: { $gt: new Date() } }],
        }).lean()
      : null;
    if (voucherCode && !voucher) {
      return sendError(res, 400, "Voucher không tồn tại, đã hết hạn hoặc đang tắt.");
    }
    if (voucher && subtotal < voucher.minSubtotal) {
      return sendError(res, 400, `Đơn hàng cần tối thiểu ${voucher.minSubtotal.toLocaleString("vi-VN")} VND để dùng voucher.`);
    }
    const rawDiscount = voucher
      ? voucher.discountType === "percent"
        ? Math.round(subtotal * voucher.discountValue / 100)
        : voucher.discountValue
      : 0;
    const discount = voucher
      ? Math.min(subtotal, rawDiscount, voucher.maxDiscount ?? Number.POSITIVE_INFINITY)
      : 0;
    const total = subtotal - discount;
    const order = await JewelryOrder.create({
      userId: req.user._id,
      shippingAddress,
      shippingPhone,
      voucherCode,
      discount,
      items: orderItems,
      total,
    });
    publishChange("orders");
    res.status(201).json({ order: orderJson(order) });
  } catch (error) {
    next(error);
  }
});

// GET /api/orders: người mua chỉ nhận các đơn gắn với tài khoản hiện tại.
app.get("/api/orders", requireAuth, async (req, res, next) => {
  try {
    const orders = await JewelryOrder.find({ userId: req.user._id }).sort({ createdAt: -1 }).limit(100).lean();
    res.json({ orders: orders.map(orderJson) });
  } catch (error) {
    next(error);
  }
});

// PATCH /api/orders/:orderId/confirm-delivery: chỉ chủ đơn được xác nhận đã nhận hàng.
app.patch("/api/orders/:orderId/confirm-delivery", requireAuth, async (req, res, next) => {
  try {
    if (!validObjectId(req.params.orderId)) return sendError(res, 400, "Mã đơn hàng không hợp lệ.");
    const filter = { _id: req.params.orderId, userId: req.user._id };
    const confirmableStatuses = ["processing", "shipped"];
    const existingOrder = await JewelryOrder.findOne(filter).select("status");
    if (!existingOrder) return sendError(res, 404, "Không tìm thấy đơn hàng.");
    if (!confirmableStatuses.includes(existingOrder.status)) {
      return sendError(res, 409, "Chỉ có thể xác nhận đơn hàng đang xử lý hoặc đang giao.");
    }

    const order = await JewelryOrder.findOneAndUpdate(
      { ...filter, status: { $in: confirmableStatuses } },
      { status: "completed", deliveryConfirmedByCustomer: true },
      { new: true, runValidators: true },
    );
    if (!order) return sendError(res, 409, "Trạng thái đơn hàng đã thay đổi. Vui lòng tải lại.");
    publishChange("orders");
    res.json({ order: orderJson(order) });
  } catch (error) {
    next(error);
  }
});

// GET /api/admin/orders: admin xem tối đa 100 đơn gần nhất, kèm thông tin người mua.
app.get("/api/admin/orders", requireAuth, requireAdmin, async (_req, res, next) => {
  try {
    const orders = await JewelryOrder.find()
      .sort({ createdAt: -1 })
      .limit(100)
      .populate("userId", "name email phone")
      .lean();
    res.json({ orders: orders.map(orderJson) });
  } catch (error) {
    next(error);
  }
});

// PATCH /api/admin/orders/:orderId: admin xử lý đơn theo luồng hợp lệ, không tự xác nhận hoàn tất.
app.patch("/api/admin/orders/:orderId", requireAuth, requireAdmin, async (req, res, next) => {
  try {
    if (!validObjectId(req.params.orderId)) return sendError(res, 400, "Mã đơn hàng không hợp lệ.");
    const statuses = ["pending", "processing", "shipped", "completed", "cancelled"];
    if (!statuses.includes(req.body.status)) return sendError(res, 400, "Trạng thái đơn hàng không hợp lệ.");
    if (req.body.status === "completed") {
      return sendError(res, 400, "Chỉ khách hàng mới có thể xác nhận hoàn tất đơn hàng.");
    }

    const transitions = {
      pending: ["processing", "cancelled"],
      processing: ["shipped", "cancelled"],
      shipped: ["cancelled"],
      completed: [],
      cancelled: [],
    };
    const existingOrder = await JewelryOrder.findById(req.params.orderId).select("status");
    if (!existingOrder) return sendError(res, 404, "Không tìm thấy đơn hàng.");
    if (!transitions[existingOrder.status]?.includes(req.body.status)) {
      return sendError(res, 409, "Không thể chuyển đơn hàng sang trạng thái này.");
    }
    const order = await JewelryOrder.findOneAndUpdate(
      { _id: req.params.orderId, status: existingOrder.status },
      { status: req.body.status },
      { new: true, runValidators: true },
    );
    if (!order) return sendError(res, 409, "Trạng thái đơn hàng đã thay đổi. Vui lòng tải lại.");
    publishChange("orders");
    res.json({ order: orderJson(order) });
  } catch (error) {
    next(error);
  }
});

// POST /api/device-tokens: gắn token Expo với user hiện tại (upsert để đăng ký mới
// hoặc chuyển token sang tài khoản vừa đăng nhập); response 204 không có nội dung.
app.post("/api/device-tokens", requireAuth, async (req, res, next) => {
  try {
    const token = typeof req.body.expoPushToken === "string" ? req.body.expoPushToken.trim() : "";
    if (!token || token.length > 512) return sendError(res, 400, "Push token không hợp lệ.");
    await DeviceToken.findOneAndUpdate(
      { expoPushToken: token },
      { userId: req.user._id, expoPushToken: token },
      { upsert: true, new: true, runValidators: true },
    );
    res.sendStatus(204);
  } catch (error) {
    next(error);
  }
});

// Bắt các đường dẫn chưa khai báo để client nhận lỗi 404 JSON kèm method và path.
app.use((req, res) => sendError(res, 404, "Không tìm thấy API: " + req.method + " " + req.path));

// Middleware lỗi cuối: ghi chi tiết vào log máy chủ nhưng không lộ nội dung lỗi nội bộ
// cho client; nếu response đã bắt đầu thì chỉ đóng kết nối.
app.use((error, _req, res, _next) => {
  console.error(error);
  if (res.headersSent) return res.end();
  res.status(500).json({ error: "Máy chủ gặp lỗi. Vui lòng thử lại." });
});

/**
 * Khởi động ứng dụng theo thứ tự: bỏ qua nếu đúng API Serena đã chạy ở cổng này,
 * kết nối MongoDB, seed sản phẩm khi collection rỗng, bật theo dõi thay đổi
 * rồi lắng nghe HTTP và WebSocket trên cùng cổng.
 */
async function start() {
  const alreadyRunning = await new Promise((resolve) => {
    const request = http.get({ hostname: "127.0.0.1", port: PORT, path: "/api/health", timeout: 1000 }, (response) => {
      let body = "";
      response.setEncoding("utf8");
      response.on("data", (chunk) => { body += chunk; });
      response.on("end", () => {
        try {
          resolve(response.statusCode === 200 && JSON.parse(body).service === "serena-jewelry-api");
        } catch {
          resolve(false);
        }
      });
    });
    request.on("timeout", () => request.destroy());
    request.on("error", () => resolve(false));
  });
  if (alreadyRunning) {
    console.log(`Serena Jewelry API đã chạy tại http://localhost:${PORT}; bỏ qua lần khởi động trùng.`);
    return;
  }

  if (!MONGODB_URI) throw new Error("Thiếu MONGODB_URI. Hãy cấu hình BACKEND/.env để kết nối MongoDB.");
  await mongoose.connect(MONGODB_URI, {
    dbName: MONGODB_DB_NAME,
    serverSelectionTimeoutMS: 10000,
    connectTimeoutMS: 8000,
  });
  const hasVoucherCollection = await mongoose.connection.db
    .listCollections({ name: "vouchers" }, { nameOnly: true })
    .hasNext();
  await JewelryProduct.init();
  await Voucher.init();
  await CampaignBanner.init();
  if (await JewelryProduct.estimatedDocumentCount() === 0) {
    const inserted = await seedDemoProducts(JewelryProduct);
    console.log(`MongoDB đã khởi tạo collection products với ${inserted} sản phẩm Serena mẫu.`);
  }
  if (!hasVoucherCollection) {
    await Voucher.create({
      code: "SERENA5",
      name: "Ưu đãi SERENA5",
      discountType: "percent",
      discountValue: 5,
      minSubtotal: 500000,
      maxDiscount: 200000,
      active: true,
    });
    console.log("MongoDB đã khởi tạo voucher SERENA5.");
  }
  startMongoChangeStreams();
  await new Promise((resolve, reject) => {
    httpServer.once("error", reject);
    httpServer.listen(PORT, "0.0.0.0", resolve);
  });
  console.log("Serena Jewelry API đang chạy tại http://localhost:" + PORT);
}

start().catch((error) => {
  if (error.code === "EADDRINUSE") {
    console.error(`Cổng ${PORT} đang được tiến trình khác sử dụng. Hãy dừng tiến trình đó hoặc đổi PORT trong BACKEND/.env.`);
  } else {
    console.error("Không thể khởi động máy chủ:", error.message);
  }
  process.exit(1);
});
