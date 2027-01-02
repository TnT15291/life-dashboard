# Dashboard cá nhân (Firebase Hosting + Firestore, sao lưu ra Google Sheet)

Người dùng: Tân, viết tiếng Việt, gọi "bạn", xưng "mình". Trả lời ngắn, góp ý thẳng. Gặp lỗi: giải thích nguyên nhân trước, rồi sửa.

## Quy tắc code
- HTML, CSS, JavaScript thuần (ES module). Không framework, không bước build.
- Mọi đọc ghi dữ liệu chỉ nằm trong `public/js/api.js`. Giao diện không gọi fetch trực tiếp.
- Ghi lạc quan: đổi màn hình ngay qua `CACH_AP_DUNG[loai]`, lệnh xếp hàng, gửi ngầm, mất mạng thì chờ, lỗi thì thử lại và báo.
- Firestore là dữ liệu chính, mỗi trang Sheet cũ là một collection. Sheet chỉ là bản sao do `apps-script/DongBo.gs` ghi; app không đọc Sheet.
- Mỗi lệnh ghi đúng MỘT dòng (kèm dòng NhatKy nếu có) trong một giao dịch. Trước khi ghi, đọc lại dòng đó và so khớp cột đầu (Ten); lệch thì báo lỗi, không ghi. Gửi lại cùng một lệnh không được ghi hai lần.
- Tên cột theo tiêu đề dòng 1 của Sheet, khai báo ở `COT` trong `public/js/lenh.js`. Không đổi tên cột. Cột công thức (Diem, DiemUuTien, NhomUuTien, PhutTietKiemMoiTuan) không lưu, app tự tính.
- Cột DiaBan: Tân đã bỏ khỏi giao diện (21/12/2026). Vẫn giữ trong `COT` và Sheet để không mất dữ liệu cũ; không hiện lại.
- Tab Ưu tiên (trang `Viec`): Tân đã bỏ khỏi giao diện (29/12/2026) vì không dùng. Vẫn giữ trong `COT`, quy tắc, sao lưu và MCP; app không tải trang này, không hiện lại.
- Ý tưởng "Chọn làm" (29/12/2026): mở biểu mẫu việc, hạn điền sẵn 7 ngày nữa, lưu thì gửi hai lệnh riêng (`them` CongViec, `chotYTuong`). Đã có việc đang mở trùng tên thì chỉ chốt. Hoàn tác xóa việc vừa tạo và bỏ chốt.
- Việc lặp lại (29/12/2026): cột `LapLai` của CongViec: trống (một lần, mặc định), `Tuần`, `Tháng`, `Năm`; lặp thì phải có hạn. Mỗi lần là một dòng riêng: Xong hoặc hủy "Chỉ lần này" thì gửi thêm lệnh `them` tạo lần sau (`lanSau` trong `lenh.js`), mã dòng `<mã gốc>_2`, `_3` để không tạo trùng. Để trễ nhiều kỳ thì nhảy tới kỳ đầu tiên từ hôm nay. Hoãn chỉ dời lần này (hạn gốc nhớ ở `NgayGoc`), sửa hạn là dời cả chuỗi. Sao lưu tự thêm hai cột vào Sheet (`COT_THEM` trong `DongBo.gs`).
- Nhóm của việc (29/12/2026): chỉ bốn nhóm `NHOM_VIEC` trong `xuly.js` (Công việc, Đời sống hằng ngày, Dự án, Khác), chọn bằng nút, không gõ tự do. Giữ đúng tên "Dự án" vì `XuatBoNho.gs` đếm theo tên này. Việc cũ mang nhóm khác thì biểu mẫu hiện thêm nút nhóm đó để không mất. Nhóm thu chi không đổi.
- Ngày yyyy-MM-dd, giờ HH:mm, tháng yyyy-MM, tiền là số đồng. Dòng của chủ app: UserId trống.
- Nhiều người dùng (25/12/2026): Tân (chủ app) dùng các collection gốc; ai đăng nhập bằng Google cũng có kho riêng ở `NguoiDung/{uid}/<trang>`, không cần mời (Tân chọn mở tự do). Muốn siết lại thì sửa `laKhach()` trong `firestore.rules`. App hỏi quy tắc để biết ai là chủ, không ghi Gmail vào mã. Dữ liệu tạm trong máy gắn với tài khoản (`dashChu`), đổi người thì xóa. Sao lưu Sheet và xuất Drive chỉ của chủ app. Thử vai khách trên máy: `?khach=1`.
- Quản lý người dùng (27/12/2026): hồ sơ `NguoiDung/{uid}` có Email, Ten, TaoLuc, LanCuoi, SoLuot (trong ngày), TongLuot, HanMuc, Chan. Khách tải dữ liệu hoặc ghi một lệnh là một lượt, mặc định 200 lượt mỗi ngày (giờ Việt Nam); `firestore.rules` bắt buộc đếm, mức 200 nằm cả ở đó và `HAN_MUC_DAU` trong `api.js`. Chủ app không bị đếm. Bảng quản lý ở Cài đặt (`nguoidung.js`, tải khi dùng), chỉ hiện hồ sơ, không hiện dữ liệu của khách. Các lệnh quản lý làm thẳng, không ghi lạc quan. Chủ app chỉ đọc và xóa được kho đã khóa. Thêm trang mới thì thêm vào `trangHopLe` và `COT`, không thì xóa người dùng sẽ sót.
- Dữ liệu được chặn bằng `firestore.rules`. Cấu hình web trong `config.js` không phải bí mật. Không tạo hay commit khóa tài khoản dịch vụ.
- `apps-script/XuatBoNho.gs` ghi số liệu từng kỳ vào Drive `Bo nho/AppsScript` cho skill better-version-skill đọc: không đổi tên khóa yaml, tên file, tên thư mục, cách đếm (`node --test test/xuat.rieng.test.js` đối chiếu với tuần 2026-W51 thật, chỉ có trên máy).
- Ngày của việc (31/12/2026, Tân chốt): `NgayBatDau` và `Gio` là lúc việc bắt đầu hiện và nhắc; `HanChot` chỉ để tính trễ. Để trống Hạn trong form là việc làm nhanh: hạn trùng ngày bắt đầu, hôm sau chưa tick là trễ. `NgayBatDau` trống nghĩa là trùng hạn, chỉ ghi khi khác (`chuanViec` trong `lenh.js`). Từ ngày bắt đầu tới hạn, việc nằm ở Hôm nay. Xếp nhóm theo `toi`, báo trễ theo `conLai` (`xuly.js`). Hoãn dời ngày bắt đầu, hạn chỉ đổi khi bị vượt. `TruocHan` giữ khoảng cách cho việc lặp đã hoãn.
- Nhắc việc (31/12/2026): `apps-script-lich/NhacViec.gs`, dự án Apps Script riêng, mỗi 10 phút chép việc bắt đầu từ hôm nay sang lịch "Việc (Dashboard)". Một chiều, chỉ đọc Firestore; quyền `calendar.app.created`, không xin quyền rộng hơn. Mã sự kiện suy từ mã dòng nên không trùng. Đọc Firestore lỗi thì dừng, không gỡ lịch.
- Repo GitHub (TnT15291/life-dashboard) công khai. Không commit Gmail, mã Sheet/Drive/Apps Script, số tiền hay tên việc thật. Các file riêng (`firestore.rules`, `apps-script/CauHinh.gs`, `apps-script/.clasp.json`, `*.rieng.*`) nằm trong .gitignore; đổi cấu trúc thì sửa cả bản mẫu.
- Tiền còn lại (02/01/2027): mỗi tháng tính riêng từ 0, không mang tiền tháng trước sang (Tân chốt, sau khi thử nối tiếp rồi bỏ). Chi vượt thu thì hiện màu đỏ kèm dấu trừ. Cộng dồn chỉ nằm ở Báo cáo năm (`congDonTien`): từng tháng trong năm, và tất cả đã ghi theo từng năm. Vì vậy app tải đủ thu chi, không cắt 1 năm; `docHaiNam` không tải lại TaiChinh.
- ThanhQua: VanDeDaGiaiQuyet là số vấn đề, lời kể nằm ở GhiChu.
- Nhật ký (21/12/2026) là collection `NhatKyNgay`, phần con của Bản thân. Khác `NhatKy` (lịch sử Xong, Hoãn, Hủy). MucCamXuc là số 1 đến 5, tên mức ở `MUC_CAM_XUC` trong `xuly.js`; ViTri không bắt buộc. Sao lưu tự tạo trang Sheet khi đã có dòng (`TRANG_TU_TAO` trong `DongBo.gs`).
- Báo cáo năm (27/12/2026): `baocao.js`, tải khi dùng, phần con của Bản thân. Dữ liệu chính phần lớn chỉ giữ 90 ngày nên báo cáo tải riêng hai năm bằng `docHaiNam` (khách tốn một lượt), giữ trong bộ nhớ 30 phút, không lưu vào máy. Năm đang chạy so với cùng kỳ năm trước; năm trước ghi thiếu hơn một phần tư đầu kỳ thì không khen chê số đếm. Cách đếm giống `taoBoNho_` trong `XuatBoNho.gs`, đổi thì đổi cả hai.
- Khóa API của AI (Claude, Gemini, DeepSeek, ChatGPT) chỉ nằm trong localStorage của máy, khóa `dashAI`. Không ghi vào Firestore hay trang CaiDat, vì sẽ bị sao lưu ra Sheet. Trình duyệt gọi thẳng dịch vụ, mọi lệnh gọi ở `api.js`.
- Dùng Firestore Lite, không dùng bản đầy đủ (vượt ngân sách dung lượng).
- Trên localhost app luôn dùng bộ giả lập và dữ liệu giả.

- Máy chủ MCP cho Claude (27/12/2026): `mcp-worker/`, Cloudflare Workers gói miễn phí (Tân không muốn gói Blaze). Đọc ghi Firestore qua REST bằng tài khoản dịch vụ vai trò Cloud Datastore User (secret `GOOGLE_SA_KEY`); khóa connector ở secret `MCP_KHOA`, nằm trong đường dẫn, sai khóa trả 404. Chỉ kho chủ app (collection gốc). Xóa là xóa mềm: chép dòng vào collection `ThungRac` (kèm `_trang`, `_xoaLuc`) rồi xóa, trong một giao dịch; `khoi_phuc_dong` đưa về. `ThungRac` không có trong firestore.rules nên app không đọc được. Mọi lệnh ghi khác đi qua `CACH_AP_DUNG`, `dongNhatKy`, `khopDong` của `public/js/lenh.js` (wrangler gói kèm). Tài khoản dịch vụ bỏ qua firestore.rules, nên giới hạn cột và trang nằm ở `src/mcp.js`. Giữ mỗi lượt gọi dưới 10 ms CPU (gói miễn phí). Thêm công cụ thì thêm bài trong `test/mcp.test.js`.

## Ngân sách tốc độ (đo trên Android, 4G)
- Hiện dữ liệu lần trước: dưới 1 giây. Dữ liệu mới: dưới 2 giây.
- Bấm Xong, Hoãn: màn hình đổi ngay; lưu xong dưới 2 giây.
- Tổng JS và CSS dưới 150 KB sau nén.

## Giao diện (từ bộ UI/UX Pro Max, 21/12/2026)
- Bento Grid + Flat: ô to nhỏ theo độ quan trọng, không bóng, không chuyển màu. Phông Plus Jakarta Sans, icon Phosphor (không dùng emoji).
- Màu lấy từ biến ở đầu `app.css`, có cặp sáng và tối, chọn bằng `data-nen` trên thẻ html (Cài đặt: theo máy, sáng, tối). Xanh mòng két là màu chính; cam chỉ cho trễ hạn, làm gấp; đỏ chỉ cho xóa và số tiền âm.
- Điện thoại: thanh dưới 5 mục (tối đa), Tổng quan ở giữa; nút Thêm nổi góc phải, lánh đi khi cuộn xuống; nội dung mới thì thêm phần con trong một mục, không thêm mục. Máy tính (từ 900px): thanh bên hiện thẳng mọi phần.
- Tổng quan (21/12/2026): tiêu đề nhỏ (20px, tên việc 17px), hai dải thẻ vuốt ngang kiểu web phim: hôm nay, trễ hạn và sắp tới (`daiVuot` trong `tab.js`). Tiền chỉ hiện còn lại, tổng thu, tổng chi trong một thẻ. Thẻ sau luôn hé ra; máy tính có nút mũi tên; vẽ lại không mất chỗ đang vuốt. Dưới hai dải là danh sách "Chưa đến hạn" (31/12/2026): việc bắt đầu sau hơn 7 ngày nữa, tối đa 5 việc gần nhất, kèm hạn và số ngày còn lại.
- Chữ đạt tương phản 4.5:1 ở cả hai chế độ, nút cao từ 44px, không truyền ý chỉ bằng màu.

## Tình trạng
Đã có: màn hình Tổng quan và các phần nội dung, ghi lạc quan, PWA, quy tắc bảo mật, script chuyển và sao lưu Sheet.
Đã lên https://life-dashboard-b53e1.web.app (20/12/2026). Đưa bản mới: tăng số `KHO` trong `sw.js` (không tăng thì app đang mở không báo "Có bản mới"), rồi `npm run deploy`; script Sheet: `clasp push` trong `apps-script/`.
Xuất Drive: đã đẩy script và mở địa chỉ web app (21/12/2026), chờ Tân chạy `batXuat` để cấp quyền; trước đó địa chỉ trả 403.
Đã chuyển 40 dòng từ Sheet lên Firestore (21/12/2026), không chạy lại `chuyenSheetSangFirestore`. Từ lúc này app mới là nơi nhập chính.
Còn lại: Tân bật sao lưu ra Sheet (`batSaoLuu`), đo tốc độ trên Android; lịch hôm nay (LichHomNay); in báo cáo; quy tắc ghi cho Claude.
Cần so với Code.gs cũ khi có: nhãn chốt ý tưởng (đang dùng "Chọn làm", "Gạt bỏ"), tên nhóm ưu tiên, cách tính dàn trải.

Trợ lý AI: ghi bằng một câu trong hộp Thêm (21/12/2026, `public/js/ghinhanh.js`, tải khi dùng). AI chỉ đề xuất, Tân xem rồi mới lưu. Hiểu việc lặp hằng tuần, tháng, năm (29/12/2026); `raDong` tự dời hạn đã qua tới kỳ kế tiếp, thiếu hạn thì bắt điền. Chỉ gửi đi câu vừa gõ, ngày hôm nay và tên các nhóm; không gửi việc hay số tiền đã ghi. Mới thử bằng câu trả lời giả lập, chưa thử với khóa thật. Claude chọn sẵn Haiku 5.5 cho khóa mới.

Phần gợi ý bỏ, Tân chưa duyệt: lưu báo cáo thành Google Doc, công tắc xuất tự động trong Cài đặt. Hỏi Tân trước khi bỏ hẳn.
