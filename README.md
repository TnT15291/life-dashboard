# Dashboard cá nhân trên Firebase

Giao diện chạy trên Firebase Hosting, dữ liệu ở Firestore, đăng nhập bằng Google. Apps Script chép dữ liệu ra Sheet "Dashboard cá nhân" mỗi 15 phút, và mỗi tối ghi số liệu từng kỳ vào Drive `Bo nho/AppsScript` để Claude đọc. Dùng được gói miễn phí (Spark).

## Chạy thử trên máy

Cần Node và Java 21 trở lên.

```
npm install
npm run dev
```

Mở http://localhost:5050. App chạy với bộ giả lập và dữ liệu giả, tự đăng nhập, không đụng dữ liệu thật. Tắt đi là dữ liệu thử mất.

- `npm test`: kiểm tra phần tính toán và phần đồng bộ Sheet.
- `npm run test:quytac`: kiểm tra quy tắc bảo mật (tắt `npm run dev` trước).

## Đưa lên mạng (làm một lần)

1. `npx firebase login`
2. Tạo dự án ở https://console.firebase.google.com, rồi:
   - Firestore Database > Create database, bản Standard, vùng `asia-southeast1` (Singapore). Vùng không đổi lại được.
   - Authentication > Sign-in method > bật Google.
   - Project settings > Your apps > thêm ứng dụng Web.
3. Chép cấu hình ứng dụng Web vào `public/js/config.js`.
4. Trong `firestore.rules`, dòng `email.lower() ==` phải là Gmail của bạn, viết thường. Sai thì không ai đọc ghi được, kể cả bạn.
5. `npx firebase use --add`, chọn dự án vừa tạo.
6. `npm run deploy`

Người dùng khác: gửi link, họ tự đăng nhập bằng Google là có kho riêng, không thấy dữ liệu của nhau. Hạn mức Firestore tính chung mọi người. Người có quyền vào Firebase Console vẫn xem được mọi kho. Muốn chỉ mở cho vài người thì thêm điều kiện Gmail vào `laKhach()` trong `firestore.rules`, rồi `npm run deploy`.

Quản lý người dùng khác: Cài đặt > Quản lý người dùng (chỉ chủ app thấy). Xem ai đang dùng, số lượt hôm nay, đổi số lượt tối đa mỗi ngày (mặc định 200), khóa, mở khóa, xóa. Xóa chỉ xóa dữ liệu trong Firestore; tài khoản đăng nhập vẫn nằm trong Firebase Console > Authentication, muốn xóa hẳn thì xóa ở đó.

Trên điện thoại: mở địa chỉ app bằng Chrome, đăng nhập, rồi chọn Thêm vào màn hình chính.

## File riêng, không có trong repo

Repo này công khai. Sau khi tải code về, chép ba bản mẫu rồi điền giá trị của bạn:

- `firestore.rules.mau` thành `firestore.rules` (Gmail của bạn)
- `apps-script/CauHinh.mau.txt` thành `apps-script/CauHinh.gs`
- `apps-script/clasp.mau.json` thành `apps-script/.clasp.json`

## Chuyển dữ liệu từ Sheet (làm một lần)

1. Dự án Apps Script "Dashboard - đồng bộ Firebase" là dự án **riêng**, không dán vào dự án cũ. Code ở `apps-script/`, cấu hình ở `CauHinh.gs`, đẩy lên bằng `npx @google/clasp push` trong thư mục đó.
2. Mở dự án, cho phép quyền khi được hỏi.
3. Chạy `demThu`, xem nhật ký để biết số dòng sẽ chuyển.
4. (Đã xong ngày 21/12/2026, bỏ qua bước này.) Chạy `chuyenSheetSangFirestore`. Hàm này tự tạo bản sao dự phòng của Sheet trước.
5. Mở app, so với dashboard cũ.
6. Đúng rồi thì chạy `saoLuuRaSheet`, xem lại Sheet, rồi chạy `batSaoLuu`.

Sau bước 6, **không nhập ở dashboard cũ hay sửa tay trong Sheet nữa**: lần sao lưu kế tiếp sẽ ghi đè.

## Xuất ra Drive cho Claude

`apps-script/XuatBoNho.gs` ghi file `.md` của tuần, tháng, quý, năm hiện tại vào `Bo nho/AppsScript`. Ba ngày đầu kỳ mới thì ghi lại cả kỳ vừa hết. Làm sau khi đã chuyển dữ liệu:

1. Trong `apps-script/`: `npx @google/clasp push`, rồi `npx @google/clasp deploy`. Lần sau cập nhật thì thêm `-i AKfycbwwxPklkrBfsAUNblnexHIs7KRhGIGJ6OexnMgTNqYGX7MqcRd0fTw4m_2tqnEYFJ-M` để giữ nguyên địa chỉ.
2. Điền địa chỉ `https://script.google.com/macros/s/<mã>/exec` vào `XUAT_DRIVE` trong `public/js/config.js`, rồi `npm run deploy`.
3. Mở dự án Apps Script, chạy `batXuat`, cho phép quyền Drive. Hàm này xuất ngay một lần rồi tự xuất mỗi tối khoảng 21:05. Tắt bằng `tatXuat`.
4. Trong dự án Apps Script của dashboard **cũ**: xóa lịch xuất bộ nhớ, vì hai nơi ghi cùng một file.

## Nhắc việc qua Google Calendar

`apps-script-lich/` là một dự án Apps Script riêng: mỗi 10 phút chép việc đang mở, có hạn từ hôm nay, sang lịch "Việc (Dashboard)" để Calendar báo trên điện thoại. Việc có giờ báo trước 30 phút và đúng giờ; không ghi giờ thì báo 7:30 sáng ngày đến hạn (đổi ở đầu `NhacViec.gs`). Xong, hủy, xóa thì tự gỡ; hoãn thì tự dời. Chỉ một chiều từ app sang lịch. Script chỉ đụng được vào lịch do nó tạo.

1. Trong `apps-script-lich/`: `npx @google/clasp create-script --title "Dashboard - nhắc việc" --type standalone`, rồi `git checkout appsscript.json` (lệnh tạo có thể ghi đè file này), rồi `npx @google/clasp push -f`.
2. Mở dự án, chạy `batNhacViec`, cho phép quyền.
3. Trên điện thoại: ứng dụng Google Calendar > Cài đặt, kiểm tra lịch "Việc (Dashboard)" đang bật và ứng dụng được phép gửi thông báo.

Tắt bằng `tatNhacViec`.

## Cho Claude đọc và ghi (máy chủ MCP trên Cloudflare Workers, làm một lần)

`mcp-worker/` là một Cloudflare Worker (gói miễn phí, 100.000 lượt gọi mỗi ngày) làm máy chủ MCP. Claude thêm nó làm connector tùy chỉnh, rồi đọc ghi thẳng Firestore của chủ app: xem tổng quan, đọc từng trang, thêm dòng, sửa dòng, xong, hoãn, hủy, mở lại việc, chốt ý tưởng, xóa và khôi phục. Xóa là chuyển dòng vào collection `ThungRac` (app không thấy), khôi phục được. Sửa và xóa luôn kèm mã dòng và tên hiện tại, lệch thì không ghi. Firebase vẫn ở gói Spark.

1. **Tài khoản dịch vụ:** Google Cloud Console, chọn dự án Firebase của bạn > IAM & Admin > Service Accounts > Create service account, tên `dashboard-mcp`, vai trò **Cloud Datastore User**. Vào tài khoản đó > Keys > Add key > JSON, file tải về là thông tin đăng nhập: không dán vào chat, không commit.
2. **Cloudflare:** tạo tài khoản miễn phí.
3. Trong `mcp-worker/`: `npm install`, điền `FIREBASE_PROJECT_ID` trong `wrangler.toml`, rồi `npx wrangler login`.
4. Tạo khóa connector: `node -e "console.log(require('crypto').randomBytes(24).toString('hex'))"`, rồi `npx wrangler secret put MCP_KHOA` và dán chuỗi đó.
5. Đưa file JSON vào Worker (PowerShell): `Get-Content <đường dẫn file>.json -Raw | npx wrangler secret put GOOGLE_SA_KEY`. Xong thì xóa file JSON khỏi máy.
6. `npm run deploy`. Wrangler in ra địa chỉ dạng `https://dashboard-mcp.<tên>.workers.dev`.
7. Trên Claude: Cài đặt > Connectors > Add custom connector, địa chỉ `https://dashboard-mcp.<tên>.workers.dev/<khóa ở bước 4>`.

Địa chỉ connector chứa khóa: ai có nó là đọc ghi được dữ liệu của bạn. Lộ thì làm lại bước 4 và 6 rồi sửa địa chỉ connector. Worker gói kèm `public/js/lenh.js` khi deploy, nên app và Claude đổi dữ liệu theo cùng một cách; sửa lenh.js thì deploy lại Worker.

## Cấu trúc

- `public/js/api.js`: chỗ duy nhất đọc ghi dữ liệu và đăng nhập.
- `public/js/lenh.js`: tên cột và cách mỗi lệnh đổi một dòng.
- `public/js/xuly.js`: tính toán (hạn, điểm, dàn trải, tiền, sức khỏe).
- `public/js/tab.js`, `ui.js`, `icon.js`, `app.js`: các màn hình, đồ dùng chung, icon Phosphor, khung app.
- `public/sw.js`: mở app khi mất mạng.
- `firestore.rules`: chủ app dùng kho gốc, người khác chỉ vào được kho của mình.
- `public/js/caidat.js`: hộp Cài đặt, chỉ tải khi mở.
- `public/js/baocao.js`: báo cáo năm (Bản thân > Báo cáo), so với năm trước, chỉ tải khi mở.
- `public/js/nguoidung.js`: bảng quản lý người dùng của chủ app, chỉ tải khi mở.
- `apps-script/`: chuyển dữ liệu, sao lưu ra Sheet, xuất ra Drive cho Claude.
- `apps-script-lich/`: nhắc việc qua Google Calendar.
- `mcp-worker/`: máy chủ MCP cho Claude trên Cloudflare Workers (`src/mcp.js` công cụ, `src/firestore.js` Firestore REST, `src/index.js` khóa và HTTP).
- `tools/nap-mau.mjs`: dữ liệu giả.
