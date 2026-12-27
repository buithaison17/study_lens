# Design System — StudyLens

## 1. Visual World & Surface Mode

- **Surface Mode**: `Operate` — ứng dụng học tập tập trung nhưng giàu năng lượng, có màu sắc rõ ràng giúp phân biệt nhanh các chế độ học mà vẫn dễ đọc khi ôn tập lâu.
- **Aesthetic Direction**: **Vibrant Academic Clarity** — thẻ đăng nhập/đăng ký đặt **chính giữa màn hình** trên nền ánh màu dịu tươi sáng (kết hợp sắc Teal, Indigo và Amber nhẹ), tạo cảm giác hứng khởi khi bước vào buổi học.
- **Anti-patterns**: Không dùng gradient text, không lồng card trong card, không đặt kicker/eyebrow phía trên tiêu đề, không dùng viền 1 cạnh (accent bar).

## 2. Color Tokens (Semantic — 3-Pillar Palette)

Màu sắc gắn trực tiếp với 3 trụ cột sản phẩm của StudyLens (tất cả đảm bảo tương phản ≥ 4.5:1):

| Token | Value | Vai trò |
| :--- | :--- | :--- |
| `--background` | `#F4F8FA` | Nền trang tổng thể tươi sáng |
| `--foreground` | `#0F172A` | Văn bản chính (deep slate ink) |
| `--card` | `#FFFFFF` | Thẻ biểu mẫu trung tâm sắc nét |
| `--primary` | `#0F766E` | **Study Teal** — CTA chính, nút hành động, liên kết chính |
| `--primary-foreground` | `#FFFFFF` | Chữ trên nền primary (tương phản 5.4:1) |
| `--secondary` | `#E0F2FE` | Nền tint xanh lam dịu cho trạng thái phụ |
| `--secondary-foreground` | `#075985` | Chữ trên nền secondary |
| `--accent` | `#FEF3C7` | **Milestone Amber** tint cho điểm nhấn tiến độ |
| `--accent-foreground` | `#92400E` | Chữ trên nền accent |
| `--pillar-roadmap-bg` / `-fg` | `#CCFBF1` / `#0F766E` | Sắc **Teal** đại diện cho **Lộ trình học** |
| `--pillar-quiz-bg` / `-fg` | `#E0E7FF` / `#3730A3` | Sắc **Indigo** đại diện cho **Ôn luyện Quiz** |
| `--pillar-essay-bg` / `-fg` | `#FEF3C7` / `#92400E` | Sắc **Amber** đại diện cho **Bài tập tự luận** |
| `--bento-hero-start` / `-end` | `#0F766E` / `#0D9488` | Khối Bento Hero **Hôm nay học gì** (Study Teal đậm) |
| `--bento-streak-bg` / `-border` | `#FFF7E6` / `#FCD34D` | Khối Bento **Chuỗi ngày học** (Warm Amber sinh động) |
| `--bento-library-bg` / `-fg` | `#EEF2FF` / `#312E81` | Khối Bento **Thư viện học liệu** (Soft Indigo) |
| `--bento-focus-bg` / `-fg` | `#ECFEFF` / `#115E59` | Khối Bento **Học cùng tôi** (Fresh Mint-Teal) |
| `--destructive` | `#DC2626` | Lỗi validation / xác thực |
| `--border` | `#DDE7EE` | Viền phân tách mềm mại |
| `--ring` | `#0D9488` | Focus ring truy cập bàn phím |

## 3. Auth Layout & Typography

- **Bố cục Auth**: Căn giữa tuyệt đối (`min-h-dvh`, card `max-w-[440px]`) trên nền `.auth-canvas` có các mảng sáng mềm từ 3 sắc trụ cột (Teal, Indigo, Amber). Logo StudyLens đặt gọn phía trên card, dải 3 trụ cột màu sắc đặt nhẹ phía dưới card.
- **Heading**: `'Crimson Pro', Georgia, serif` (`letter-spacing: -0.02em`, `text-wrap: balance`).
- **Body / Form**: `'Be Vietnam Pro', system-ui, sans-serif` (tối ưu dấu tiếng Việt, base `16px`, `line-height: 1.5`).

## 4. Motion Tokens (`animate` — Emil Kowalski)

- `--ease-out-ui: cubic-bezier(0.23, 1, 0.32, 1)`
- `--duration-press: 120ms`, `--duration-reveal: 180ms`
- Chỉ animate `transform` và `opacity`; luôn có `prefers-reduced-motion: reduce` và hover gating.
