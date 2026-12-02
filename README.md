# Pixel Survivor Online

## Tệp cần có (tất cả nằm cùng một thư mục gốc của kho GitHub)
index.html, server.js, package.json, atlas.png, manifest.json, sfx.ogg, sfx-map.json, 7 tệp nhạc m_*.ogg,
site.webmanifest, icon-192.png, icon-512.png, apple-touch-icon.png, LICENSE-NinjaAdventure.txt

## Biến môi trường trên Render (Environment)
- UPSTASH_REDIS_REST_URL    : địa chỉ REST của cơ sở dữ liệu Upstash Redis
- UPSTASH_REDIS_REST_TOKEN  : khóa (token) REST của Upstash
- AUTH_SECRET (tùy chọn)    : chuỗi bí mật ngẫu nhiên dài để ký phiên đăng nhập
Không đặt hai biến Upstash thì tài khoản lưu vào file accounts.json (sẽ mất khi Render Free khởi động lại).

## Lệnh chạy: npm start
Âm thanh/hình ảnh: bộ Ninja Adventure (CC0) của Pixel-Boy.
