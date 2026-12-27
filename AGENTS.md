# AGENTS.md — Hướng dẫn Phối hợp 8 Skills Full-Stack (Backend & Frontend) — StudyLens

Tài liệu này định nghĩa quy trình làm việc chuẩn cho AI Agent khi phát triển cả **Backend** lẫn **Frontend** của dự án **StudyLens**, phối hợp tối ưu **8 skill** đã cài trong `.agents/skills/`.

---

## 1. Phạm vi Hệ thống StudyLens

- **Frontend (`frontend/`)**: Vite + React 19 + TypeScript + Tailwind CSS v4 + `shadcn/ui` (Base UI `base-nova`) + React Router. Các lớp service chờ nối API thật nằm trong `frontend/src/services/` (`authService.ts`, `studyService.ts`, `libraryService.ts`, `courseAiService.ts`, `studyRoomService.ts`).
- **Backend (`backend/`)**: Spring Boot 3 + Gradle + Java 17 + MongoDB — REST/HTTP API, xác thực (Email/Password + Google OAuth + JWT/Refresh Token), lưu trữ khóa học/lộ trình/tài liệu/lịch sử Quiz & Tự luận, lớp proxy gọi OpenAI API an toàn, và signaling WebSocket/WebRTC cho phòng **Học cùng tôi**.

---

## 2. Phân tầng Vai trò của 8 Skill (Full-Stack — Không chồng chéo)

| Tầng | Phạm vi | Skill | Vai trò chính | Dùng khi nào | Không dùng khi nào |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Meta** | **Cả BE & FE** | **`using-superpowers`** | **Kỷ luật gọi Skill đầu phiên** — bắt buộc kiểm tra & nạp skill phù hợp *trước* khi hỏi, đọc file hay viết code; chạy process skill trước implementation skill. | Mọi cuộc hội thoại & mọi tác vụ mới (đọc thêm `references/antigravity-tools.md` khi chạy trên Antigravity). | Bỏ qua khi đang chạy với vai trò subagent được giao việc cụ thể. |
| **0A. Kiến trúc** | **Cả BE & FE** | **`graphify`** | **Codebase & Knowledge Graph** — truy vấn `graphify-out/graph.json` về kiến trúc, callers/importers, luồng dữ liệu xuyên BE–FE. | Khi `graphify-out/` đã tồn tại và thay đổi ảnh hưởng nhiều module/file; hoặc khi user gọi `/graphify` để lập bản đồ dự án lớn. | Không tự build graph mới chỉ để đọc 1–2 file rõ đường dẫn khi chưa có `graphify-out/`. |
| **0B. AI / OpenAI** | **Backend AI** | **`openai-docs`** | **Authoritative OpenAI API & Model Guide** — tra cứu docs chính thức OpenAI (Responses API, Structured Outputs, File/PDF input, Agents/Realtime API, chọn model mới nhất, prompt migration). | Khi xây endpoint AI ở backend cho StudyLens (sinh lộ trình từ tài liệu, sinh Quiz, chấm Tự luận, trợ giảng AI), chọn model OpenAI hoặc hỏi về OpenAI API/Codex. | Không dùng cho CSS/UI thuần hoặc API không thuộc OpenAI. |
| **1A. Thiết kế** | **Frontend** | **`impeccable`** | **Design Director & Orchestrator** — quản trị [PRODUCT.md](file:///c:/Users/ADMIN/Desktop/New%20folder/PRODUCT.md), [DESIGN.md](file:///c:/Users/ADMIN/Desktop/New%20folder/DESIGN.md), Surface Mode (`Operate`/`Read`/`Persuade`/`Experience`), `shape`, redesign, `critique`/`polish`/`detect`. | Lên kế hoạch trang/tính năng UI mới, redesign, nâng tầm thẩm mỹ (`bolder`/`quieter`/`distill`/`polish`), kiểm định `detect`. | Tác vụ backend thuần (DB, auth server, API logic). |
| **1B. Nghiên cứu UX** | **Frontend** | **`ui-ux-pro-max`** | **Design Intelligence Database** — tra cứu cục bộ palette, font pairing, 141 luật UX/a11y, chart, icon, RTL qua `scripts/search.py`. | Cần tra cứu chuẩn UX/a11y/form/search/chart cụ thể hoặc gợi ý thiết kế ban đầu. | Không tự áp đặt kết quả search đè lên `DESIGN.md` hay quyết định user đã chốt. |
| **2. Component UI** | **Frontend** | **`shadcn`** | **Component & Tailwind Standard** — quản lý `shadcn/ui` Base UI (`base-nova`) và chuẩn viết JSX/Tailwind sạch. | Mọi lúc tạo/sửa UI, form, dialog, sheet, alert-dialog, card, tabs, layout trong `frontend/`. | Tác vụ backend thuần. |
| **3. Chuyển động** | **Frontend** | **`animate`** | **Motion Engineer** (Emil Kowalski) — cổng tần suất & mục đích, viết chuyển động GPU-only nhẹ nhất. | Thêm transition, hover/press feedback, reveal, modal/drawer motion. | Thao tác lặp 100+ lần/ngày hoặc tác vụ backend. |
| **4. Kiểm định UI** | **Frontend** | **`web-design-guidelines`** | **Code-Level UI Auditor** (Vercel Web Interface Guidelines) — rà soát code UI từng dòng (`file:line`). | Sau khi code xong UI hoặc khi user yêu cầu review UI/accessibility. | Tác vụ backend thuần hoặc lúc chưa có code. |

---

## 3. Quy trình Phối hợp Chuẩn (3 Luồng Chính)

### Cổng Bắt buộc Trước Mọi Code (Áp dụng 100% — Không ngoại lệ)

1. **Luôn luôn sử dụng `using-superpowers`**:
   - Trước khi thực hiện **bất kỳ hành động nào** (kể cả đặt câu hỏi làm rõ, đọc file, chạy lệnh hay viết code), bắt buộc kiểm tra 8 skill ở bảng trên; nếu có dù chỉ 1% khả năng một skill áp dụng → đọc `SKILL.md` liên quan và thông báo ngắn `"Using [skill] to [purpose]"`.
   - **Process skill trước, Implementation skill sau** (ví dụ: `using-superpowers` → làm rõ/lên kế hoạch/`impeccable shape`/tra `openai-docs` trước khi viết code).
2. **Luôn luôn làm rõ các vấn đề trước khi bắt đầu viết hoặc hoàn thiện code**:
   - **Không bao giờ tự suy diễn và nhảy thẳng vào viết code** khi còn bất kỳ điểm nào chưa rõ về yêu cầu, kiến trúc, dữ liệu hay trải nghiệm.
   - Trước khi triển khai tính năng mới, thiết kế API/DB, redesign hoặc hoàn thiện module, bắt buộc đặt câu hỏi ngắn gọn để chốt với người dùng các điểm còn mở:
     - **Phạm vi & Luồng chính**: tính năng gồm những gì, ngoài phạm vi những gì, hành vi mong muốn ở các trạng thái chính.
     - **Hợp đồng & Kiến trúc (Backend/Full-Stack)**: cấu trúc dữ liệu, endpoint/DTO, cơ chế xác thực & phân quyền, tích hợp bên thứ ba (OAuth, OpenAI, email/SMTP, WebSocket...).
     - **UI/UX & Edge Cases (Frontend)**: bố cục, tương tác, validation, trạng thái rỗng/đang tải/lỗi.
   - Khi hỏi, nhóm câu hỏi gọn gàng và **đề xuất sẵn phương án khuyến nghị** (dùng `ask_question` cho lựa chọn nhiều phương án hoặc danh sách ngắn dễ chọn), **chờ người dùng xác nhận/chốt** rồi mới bắt đầu code.
   - *Ngoại lệ duy nhất*: yêu cầu sửa lỗi nhỏ hoàn toàn tường minh, hoặc người dùng đã duyệt kế hoạch chi tiết và yêu cầu triển khai ngay.

---

### Luồng 1 — Phát triển Backend (API, Database, Auth, AI, Realtime)
1. **Khảo sát (`graphify`)**: Nếu `graphify-out/` tồn tại, truy vấn để nắm hợp đồng dữ liệu và các điểm gọi từ `frontend/src/services/`; nếu chưa có, đọc trực tiếp file service/schema liên quan.
2. **Thiết kế API & Bảo mật**:
   - Khớp hợp đồng dữ liệu với lớp service ở frontend (`authService`, `studyService`, `libraryService`, `courseAiService`, `studyRoomService`).
   - Validate chặt input ở biên (schema validation), phân quyền rõ (đặc biệt quyền sở hữu khóa học và quyền **Chủ phòng** kick/ban ở phòng Học cùng tôi), không trả lộ stack trace hay thông tin nhạy cảm.
   - Tuyệt đối giữ toàn bộ secret (`OPENAI_API_KEY`, DB URL, JWT secret, OAuth client secret) ở biến môi trường phía backend (`.env` không commit).
3. **Tích hợp AI OpenAI (`openai-docs`)**:
   - Luôn tra cứu model mới nhất (`latest-model.md`) và schema chính thức (Responses API, Structured Outputs JSON Schema cho sinh lộ trình/Quiz/Tự luận, file upload/parsing cho PDF/DOCX) qua **`openai-docs`** — không đoán tham số API từ trí nhớ.
   - Bổ sung timeout, giới hạn kích thước file/token, và xử lý lỗi rate-limit/network rõ ràng.
4. **Kiểm chứng Backend**:
   - Chạy typecheck, lint và test (unit/integration test cho các endpoint, auth guard, validation lỗi, và quyền kick/ban) đảm bảo 0 lỗi trước khi bàn giao.

---

### Luồng 2 — Phát triển Frontend UI/UX (`frontend/`)
1. **Định hướng (`impeccable` + `ui-ux-pro-max`)**:
   - Đọc [PRODUCT.md](file:///c:/Users/ADMIN/Desktop/New%20folder/PRODUCT.md) và [DESIGN.md](file:///c:/Users/ADMIN/Desktop/New%20folder/DESIGN.md); chọn Surface Mode (`Operate` cho Dashboard/Quiz/Tự luận/Phòng học, `Read` cho màn hình Bài học chi tiết).
   - Chạy `.agents/skills/impeccable/scripts/impeccable.cmd context` đầu phiên; dùng `impeccable shape` cho trang/tính năng mới; tra cứu luật UX/a11y mục tiêu bằng `ui-ux-pro-max --domain ux` khi cần.
2. **Triển khai (`shadcn` + `impeccable` craft floor)**:
   - Đọc `craft-floor.md` trước khi sửa UI.
   - Ưu tiên cài component có sẵn (`npx shadcn@latest add ...`). Dự án dùng **Base UI (`base-nova`)**: dùng prop `render` thay cho `asChild`.
   - Chỉ dùng semantic tokens (`bg-background`, `bg-card`, `bg-primary`, `bg-pillar-*`, `bg-bento-*`), `flex`/`grid` + `gap-*` (không `space-x-*`/`space-y-*`), `size-*`, `cn()`, `FieldGroup`/`Field`, `InputGroup`, `data-icon`, `*Title` cho mọi overlay, `AlertDialog` cho hành động xóa/nộp bài/kick.
3. **Chuyển động (`animate`)**:
   - Đủ 7 bước: cổng tần suất → cổng mục đích → công cụ nhẹ nhất → GPU-only (`transform`/`opacity`, không `scale(0)`, không `transition: all`) → custom `ease-out` (`< 300ms`) → ngắt & thoát đúng hướng → bắt buộc `prefers-reduced-motion: reduce` và `@media (hover: hover) and (pointer: fine)`.
4. **Kiểm định Frontend (`web-design-guidelines` + `impeccable`)**:
   - Rà soát code từng dòng bằng `web-design-guidelines`.
   - Chạy `impeccable detect --json <changed-files>` (mục tiêu `[]`).
   - Chạy `npm run lint` và `npm run build` trong `frontend/` đảm bảo 0 lỗi.

---

### Luồng 3 — Tính năng Full-Stack End-to-End (Nối Frontend ↔ Backend)
1. **Chốt Contract trước khi code**: Định nghĩa rõ request/response DTO, mã lỗi HTTP và kiểu TypeScript dùng chung giữa backend và `frontend/src/services/`.
2. **Thực hiện Backend theo Luồng 1** (kèm test endpoint hoạt động thật).
3. **Nối vào `frontend/src/services/` theo Luồng 2** (thay mock `localStorage` bằng `fetch`/client gọi API, giữ UI loading `Skeleton`/`Spinner` và xử lý lỗi mạng rõ ràng mà không xóa dữ liệu người dùng đã nhập).
4. **Kiểm chứng cả 2 đầu**: Chạy test/build backend + `npm run lint` & `npm run build` frontend (+ cập nhật `/graphify --update` nếu dự án duy trì `graphify-out/`).

---

## 4. Quy tắc Giải quyết Xung đột giữa 8 Skill

1. **Yêu cầu trực tiếp của User & `AGENTS.md` > Skill > Hành vi mặc định.**
2. **Kỷ luật `using-superpowers` & Làm rõ trước khi code**: Luôn kích hoạt `using-superpowers` đầu mỗi tác vụ, chạy process skill trước implementation skill, và **luôn hỏi làm rõ mọi vấn đề còn mở để người dùng chốt trước khi viết/hoàn thiện code**.
3. **Codebase (`graphify` vs đọc trực tiếp)**: Có `graphify-out/graph.json` thì ưu tiên truy vấn graph cho câu hỏi kiến trúc/nhiều file; không có và phạm vi 1–2 file rõ ràng thì đọc trực tiếp.
4. **OpenAI API & Model (`openai-docs` vs trí nhớ)**: **`openai-docs` thắng tuyệt đối** cho mọi quyết định về model OpenAI, endpoint, Responses/Agents SDK, Structured Outputs và Codex.
5. **Design System (`DESIGN.md` vs `ui-ux-pro-max`)**: `ui-ux-pro-max` là nguồn tra cứu; `DESIGN.md` (`impeccable`) là nguồn sự thật cuối cùng.
6. **Component & Tailwind (`shadcn` vs `impeccable` / `ui-ux-pro-max`)**: **`shadcn` thắng tuyệt đối ở cú pháp component & class Tailwind**.
7. **Animation (`animate` vs `impeccable animate`)**: **`animate` thắng ở mọi quyết định kỹ thuật motion**.
8. **Audit UI (`web-design-guidelines` vs `impeccable`)**: Chạy `web-design-guidelines` trước để dọn lỗi code từng dòng, rồi chạy `impeccable detect` / `critique` / `polish` sau cùng.

---

## 5. Bảng Chọn nhanh theo Loại Yêu cầu (Quick Routing)

| Yêu cầu của người dùng | Tổ hợp Skill & thứ tự thực hiện |
| :--- | :--- |
| **"Thiết kế / xây Backend API, Auth, Database, WebSocket phòng học"** | `using-superpowers` → `graphify` (nếu có graph) → Thiết kế schema/contract khớp `frontend/src/services/` → Code + Validation + Security → Test & Build backend |
| **"Tích hợp OpenAI API thật (sinh lộ trình PDF, Quiz, chấm Tự luận, AI Tutor)"** | `using-superpowers` → **`openai-docs`** (tra model & schema chuẩn) → Code endpoint backend an toàn → Nối `courseAiService.ts` → Verify cả 2 đầu |
| **"Tính năng Full-Stack mới (từ DB → API → UI)"** | `using-superpowers` → `graphify` → Chốt API contract → Luồng 1 (BE + `openai-docs` nếu có AI) → Luồng 2 (FE: `impeccable` + `ui-ux-pro-max` → `shadcn` → `animate` → `web-design-guidelines` + `impeccable detect`) |
| **"Thêm / redesign trang hoặc component UI"** | `using-superpowers` → `impeccable` (`shape`/`DESIGN.md`) + `ui-ux-pro-max` → `shadcn` → `animate` → `web-design-guidelines` → `impeccable detect` |
| **"Fix bug (Backend hoặc Frontend)"** | `using-superpowers` → `graphify` (lần callers nếu nhiều file) → Tái hiện & sửa tận gốc → Verify test/lint/build |
| **"Review / audit giao diện hiện tại"** | `using-superpowers` → **`web-design-guidelines`** (`file:line`) + **`impeccable`** (`critique`/`audit`/`detect`) |

---

## 6. Checklist Tối thiểu trước khi Bàn giao

### Quy trình Mở đầu (Mọi tác vụ)
- [ ] Đã kích hoạt **`using-superpowers`** và đọc `SKILL.md` của mọi skill liên quan trước khi hành động.
- [ ] Đã đặt câu hỏi làm rõ mọi điểm còn mở (phạm vi, kiến trúc/contract, edge cases) và được người dùng xác nhận trước khi viết/hoàn thiện code.

### Backend (khi có thay đổi phía server/API/AI)
- [ ] Hợp đồng dữ liệu khớp với `frontend/src/services/`, có validate input và xử lý lỗi rõ ràng.
- [ ] Không lộ API key / secret sang frontend; có kiểm tra xác thực & phân quyền (kể cả quyền chủ phòng).
- [ ] Mọi tích hợp OpenAI API/model đã được xác minh đúng model và schema mới nhất qua **`openai-docs`**.
- [ ] Đã chạy typecheck, lint và test backend không lỗi.

### Frontend (khi có thay đổi trong `frontend/`)
- [ ] Tuân thủ token trong [DESIGN.md](file:///c:/Users/ADMIN/Desktop/New%20folder/DESIGN.md) và `craft-floor.md` (không eyebrow/kicker, không card lồng card, không số liệu bịa, không `transition: all`).
- [ ] Component đúng chuẩn **`shadcn`** Base UI (`render` thay `asChild`, semantic tokens, `gap-*`, `FieldGroup`/`Field`, `InputGroup`, `*Title` cho overlay, `AlertDialog` cho hành động xóa/nộp bài/kick).
- [ ] Mọi animation đạt chuẩn **`animate`** (`transform`/`opacity`, `< 300ms`, `prefers-reduced-motion`, hover gating).
- [ ] Đã kiểm định bằng **`web-design-guidelines`**, **`impeccable detect`** (`[]`), và chạy `npm run lint` + `npm run build` trong `frontend/` không lỗi.
