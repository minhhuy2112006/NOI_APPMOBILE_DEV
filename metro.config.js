const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// Máy chủ, tài liệu và thư mục build không thuộc về app: bỏ qua để Metro khởi động nhanh
// và không tải lại app mỗi khi máy chủ biên dịch hoặc nhận ảnh mới.
config.resolver.blockList = [
  ...[config.resolver.blockList].flat(),
  /^(?:backend|docs|tests|android|ios)$/,
  new RegExp(`^${__dirname.replace(/[\\^$.*+?()[\]{}|]/g, '\\$&')}[\\\\/](?:backend|docs|tests|android|ios)[\\\\/].*`),
];

module.exports = config;
