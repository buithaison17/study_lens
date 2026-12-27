# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Sinh viên đại học và học sinh đang ôn thi (học kỳ, kỳ thi lớn). Họ thường ôn tập trong trạng thái cần tập trung cao, khối lượng kiến thức lớn, dễ bị quá tải nếu không có thứ tự học rõ ràng, và cần quay lại đúng tiến độ ôn luyện nhanh nhất có thể.

## Product Purpose

**StudyLens** giúp người học ôn tập kiến thức hiệu quả thông qua lộ trình học cụ thể, kết hợp ôn luyện chủ động bằng câu hỏi trắc nghiệm (quiz) và bài tập tự luận. Thành công là người học biết rõ hôm nay cần học gì, luyện tập đều đặn và cải thiện mức độ nắm vững kiến thức theo từng chặng của lộ trình.

## Positioning

Khác với các ứng dụng flashcard hoặc ngân hàng đề rời rạc, StudyLens gắn kết chặt chẽ **lộ trình học có cấu trúc** với **hai chế độ luyện tập bổ trợ nhau**: quiz để củng cố ghi nhớ nhanh và bài tập tự luận để kiểm tra hiểu sâu, trình bày mạch lạc.

## Operating Context

- Ứng dụng web chạy trên desktop/laptop (môi trường học tập chính) và mobile web (ôn nhanh, kiểm tra tiến độ).
- Frontend hiện tại trong `frontend/`: Vite + React 19 + TypeScript (chưa cài Tailwind/shadcn và chưa kết nối backend API xác thực).
- Ngôn ngữ giao diện chính: Tiếng Việt.

## Capabilities and Constraints

- Xác thực hỗ trợ **Email + Mật khẩu** và **Đăng nhập nhanh bằng Google (OAuth)**.
- Sau khi đăng ký hoặc đăng nhập thành công, người dùng **vào thẳng Dashboard học tập chính** (không chặn bởi bước onboarding bắt buộc hay xác thực email trung gian).
- Cần có luồng phụ trợ cơ bản cho xác thực mật khẩu (hiện/ẩn mật khẩu, liên kết quên mật khẩu).
- Chưa xác định backend/auth provider cụ thể (cần tách lớp service/mock dễ nối API thật sau này).

## Brand Commitments

- Tên sản phẩm: **StudyLens**.
- Giọng điệu: Rõ ràng, tập trung, đáng tin cậy, hỗ trợ học tập nghiêm túc — không trẻ con hóa, không phô trương.

## Evidence on Hand

- Chưa có dữ liệu người dùng thật, testimonial, số liệu thống kê người học hay hình ảnh thương hiệu có sẵn — **không bịa số liệu hoặc lời chứng thực giả** trên giao diện.

## Product Principles

1. **Rõ ràng trước tiên**: Mọi màn hình giảm nhiễu để người học tập trung vào hành động chính.
2. **Ít ma sát khi bắt đầu**: Đăng nhập/đăng ký nhanh, hỗ trợ trình quản lý mật khẩu và vào thẳng Dashboard.
3. **Lộ trình & luyện tập là trung tâm**: Mọi yếu tố ngữ cảnh phải phản ánh đúng giá trị cốt lõi (lộ trình học, quiz, bài tập tự luận) thay vì khẩu hiệu chung chung.

## Accessibility & Inclusion

- Đáp ứng WCAG 2.2 AA cho xác thực: cho phép dán mật khẩu (`paste`) và trình quản lý mật khẩu (`autocomplete`), nhãn rõ ràng, báo lỗi dễ truy cập bằng bàn phím/screen reader, tương phản đạt chuẩn (≥ 4.5:1), tôn trọng `prefers-reduced-motion`.
