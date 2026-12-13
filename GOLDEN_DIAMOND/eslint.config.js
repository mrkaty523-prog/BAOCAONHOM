// Tải hàm dựng cấu hình chuẩn của ESLint để ghép các quy tắc theo từng khối.
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

// Dùng bộ quy tắc Expo và không quét thư mục dist chứa sản phẩm build.
module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*'],
  },
]);
