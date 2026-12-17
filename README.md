# Bảng công việc TMĐT – Team Luna (App PWA chuẩn iOS)

Ứng dụng quản lý công việc Kanban nhóm TMĐT nâng cấp thành **App PWA chuẩn iOS**, cài trực tiếp lên **Màn hình chính iPhone** (full-screen như app gốc, miễn phí 0đ, không cần máy Mac hay Apple Developer), đồng bộ trực tiếp với **Google Sheets** hiện tại và hỗ trợ **Thông báo khi trạng thái công việc thay đổi**.

## Tính năng mới trên bản iOS App
- **Chuẩn App iOS (PWA)**: Icon riêng (`icons/`), `manifest.webmanifest`, chạy full-screen (`standalone`), Service Worker (`sw.js`) lưu cache mở tức thì, nhớ đăng nhập PIN trên máy.
- **Giao diện iPhone chuyên biệt**: Thanh **Bottom Tab Bar** kính mờ kiểu iOS (`Bảng việc / Tổng quan / + Thêm việc / Thông báo / Cài đặt`), bộ lọc cột dạng Segmented Control, **vuốt ngang thẻ việc (Swipe)** để chuyển nhanh *Cần làm ↔ Đang làm ↔ Hoàn thành*.
- **Thông báo khi trạng thái công việc thay đổi**:
  - **Chọn danh tính ("Tôi là ai")** & chế độ *Chỉ việc của tôi* hoặc *Cả nhóm (Quản lý)*.
  - **Trung tâm Thông báo + Chấm đỏ trên icon App iPhone (`App Badge`) + Toast trượt từ trên xuống** tự động phát hiện thay đổi ngay khi đồng bộ.
  - **Thông báo đẩy màn hình khóa iPhone (iOS 16.4+)** kể cả khi đóng hẳn app thông qua Web Push Worker miễn phí đi kèm (`push-worker/`).

---

## 1. Cập nhật lên GitHub Pages (1 phút)
Tải toàn bộ các file/thư mục sau lên nhánh `main` của repository `tmdt-board`:
- `index.html`
- `manifest.webmanifest`
- `sw.js`
- Thư mục `icons/` (`apple-touch-icon-180.png`, `icon-192.png`, `icon-512.png`, `badge-72.png`)

## 2. Cài trực tiếp lên iPhone (Cả team làm trong 15 giây)
1. Mở **Safari** trên iPhone (lưu ý dùng Safari, không dùng trình duyệt trong Zalo/Messenger) và vào:
   `https://hieu93130-creator.github.io/tmdt-board/`
2. Bấm nút **Chia sẻ (⬆)** ở thanh dưới → chọn **"Thêm vào Màn hình chính"** → bấm **Thêm**.
3. Mở biểu tượng **Team Luna** vừa xuất hiện trên Màn hình chính iPhone → chọn **tên của bạn** → bật thông báo!

## 3. Bật Thông báo đẩy ngoài màn hình khóa khi đã đóng hẳn App (Tùy chọn, Miễn phí 0đ)
Để iPhone vẫn rung và hiện thông báo ngay cả khi bạn **đã tắt hẳn app**, hãy deploy `push-worker/` lên **Cloudflare Workers (gói miễn phí 100.000 lượt/ngày)**:

1. Tạo cặp khóa VAPID: mở trực tiếp file `push-worker/tao-khoa-vapid.html` bằng trình duyệt → bấm **"Tạo cặp khóa VAPID mới"** (không cần cài Node.js; hoặc chạy `node generate-vapid.mjs` nếu có Node).
2. Vào [Cloudflare Dashboard](https://dash.cloudflare.com/) (tài khoản miễn phí) → **Workers & Pages → KV → Create a namespace** tên `PUSH_KV`.
3. Tạo Worker mới → dán toàn bộ code từ `push-worker/worker.js` → vào **Settings → Bindings** gắn KV `PUSH_KV` → vào **Settings → Variables and Secrets** thêm 3 biến:
   - `VAPID_PUBLIC_KEY` (khóa vừa tạo)
   - `VAPID_PRIVATE_KEY` (Secret — khóa bí mật vừa tạo)
   - `VAPID_SUBJECT` (vd: `mailto:admin@teamluna.vn`)
   *(Nếu có Node.js, bạn cũng có thể deploy nhanh bằng `npx wrangler deploy` với `wrangler.toml` có sẵn.)*
4. Copy link Worker (dạng `https://tmdt-board-push.<ten-ban>.workers.dev`) → mở App trên iPhone → vào **Cài đặt → Mục 1** → dán link vào ô **Push Worker** → bấm **🔔 Bật thông báo đẩy iPhone** → bấm **Gửi thử thông báo**!
