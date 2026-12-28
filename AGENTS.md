# AGENTS.md — Hướng dẫn Phối hợp Skills Full-Stack (Backend & Frontend) — StudyLens

Tài liệu này định nghĩa quy trình làm việc chuẩn cho AI Agent khi phát triển cả **Backend** lẫn **Frontend** của dự án **StudyLens**, phối hợp tối ưu **9 nhóm skill** trong `.agents/skills/` (bộ **Superpowers**, **Ponytail**, và 7 skill chuyên môn BE/FE).

---

## 1. Phạm vi Hệ thống StudyLens

- **Frontend (`frontend/`)**: Vite + React 19 + TypeScript + Tailwind CSS v4 + `shadcn/ui` (Base UI `base-nova`) + React Router. Các lớp service chờ nối API thật nằm trong `frontend/src/services/` (`authService.ts`, `studyService.ts`, `libraryService.ts`, `courseAiService.ts`, `studyRoomService.ts`).
- **Backend (`backend/`)**: Spring Boot 3 + Gradle + Java 17 + MongoDB — REST/HTTP API, xác thực (Email/Password + Google OAuth + JWT/Refresh Token), lưu trữ khóa học/lộ trình/tài liệu/lịch sử Quiz & Tự luận, lớp proxy gọi OpenAI API an toàn, và signaling WebSocket/WebRTC cho phòng **Học cùng tôi**.

---

## 2. Phân tầng Vai trò của 9 Nhóm Skill (Full-Stack — Không chồng chéo)

| Tầng | Phạm vi | Skill | Vai trò chính | Dùng khi nào | Không dùng khi nào |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Meta A** | **Cả BE & FE** | **Bộ `superpowers`** (`using-superpowers`, `brainstorming`, `writing-plans`, `executing-plans`, `test-driven-development`, `systematic-debugging`, `verification-before-completion`) | **Kỷ luật quy trình kỹ thuật bắt buộc** — nạp skill trước mọi hành động, khảo sát & làm rõ yêu cầu, lập & thực thi kế hoạch từng bước, TDD nghiêm ngặt, debug 4 pha theo bằng chứng, và kiểm chứng thật trước khi báo xong. | Mọi cuộc hội thoại & mọi tác vụ mới (đọc thêm `references/antigravity-tools.md` khi chạy trên Antigravity). | Bỏ qua khi đang chạy với vai trò subagent được giao việc cụ thể. |
| **Meta B** | **Cả BE & FE** | **`ponytail`** (+ `ponytail-review`, `ponytail-audit`, `ponytail-debt`, `ponytail-task-to-pr`) | **Tối giản giải pháp & Review/Audit Code** — chọn diff nhỏ nhất giải quyết trọn vẹn yêu cầu (YAGNI, không tạo abstraction/wrapper thừa, ghi `shortcut:` khi có giới hạn), review PR/commit (`ponytail-review`), audit toàn repo (`ponytail-audit`), liệt kê nợ kỹ thuật (`ponytail-debt`). | Mọi tác vụ viết/sửa/refactor/chọn dependency, khi user gọi `/ponytail`, review code/PR, hoặc audit codebase. | Không dùng để cắt bỏ validation, bảo mật, xử lý lỗi hay accessibility; `ponytail-task-to-pr` **chỉ chạy khi user gọi đích danh**. |
| **0A. Kiến trúc** | **Cả BE & FE** | **`graphify`** | **Codebase & Knowledge Graph** — truy vấn `graphify-out/graph.json` về kiến trúc, callers/importers, luồng dữ liệu xuyên BE–FE. | Khi `graphify-out/` đã tồn tại và thay đổi ảnh hưởng nhiều module/file; hoặc khi user gọi `/graphify` để lập bản đồ dự án lớn. | Không tự build graph mới chỉ để đọc 1–2 file rõ đường dẫn khi chưa có `graphify-out/`. |
| **0B. AI / OpenAI** | **Backend AI** | **`openai-docs`** | **Authoritative OpenAI API & Model Guide** — tra cứu docs chính thức OpenAI (Responses API, Structured Outputs, File/PDF input, Agents/Realtime API, chọn model mới nhất, prompt migration). | Khi xây endpoint AI ở backend cho StudyLens (sinh lộ trình từ tài liệu, sinh Quiz, chấm Tự luận, trợ giảng AI), chọn model OpenAI hoặc hỏi về OpenAI API/Codex. | Không dùng cho CSS/UI thuần hoặc API không thuộc OpenAI. |
| **1A. Thiết kế** | **Frontend** | **`impeccable`** | **Design Director & Orchestrator** — quản trị [PRODUCT.md](file:///c:/Users/ADMIN/Desktop/New%20folder/PRODUCT.md), [DESIGN.md](file:///c:/Users/ADMIN/Desktop/New%20folder/DESIGN.md), Surface Mode (`Operate`/`Read`/`Persuade`/`Experience`), `shape`, redesign, `critique`/`polish`/`detect`. | Lên kế hoạch trang/tính năng UI mới, redesign, nâng tầm thẩm mỹ (`bolder`/`quieter`/`distill`/`polish`), kiểm định `detect`. | Tác vụ backend thuần (DB, auth server, API logic). |
| **1B. Nghiên cứu UX** | **Frontend** | **`ui-ux-pro-max`** | **Design Intelligence Database** — tra cứu cục bộ palette, font pairing, 141 luật UX/a11y, chart, icon, RTL qua `scripts/search.py`. | Cần tra cứu chuẩn UX/a11y/form/search/chart cụ thể hoặc gợi ý thiết kế ban đầu. | Không tự áp đặt kết quả search đè lên `DESIGN.md` hay quyết định user đã chốt. |
| **2. Component UI** | **Frontend** | **`shadcn`** | **Component & Tailwind Standard** — quản lý `shadcn/ui` Base UI (`base-nova`) và chuẩn viết JSX/Tailwind sạch. | Mọi lúc tạo/sửa UI, form, dialog, sheet, alert-dialog, card, tabs, layout trong `frontend/`. | Tác vụ backend thuần. |
| **3. Chuyển động** | **Frontend** | **`animate`** | **Motion Engineer** (Emil Kowalski) — cổng tần suất & mục đích, viết chuyển động GPU-only nhẹ nhất. | Thêm transition, hover/press feedback, reveal, modal/drawer motion. | Thao tác lặp 100+ lần/ngày hoặc tác vụ backend. |
| **4. Kiểm định UI** | **Frontend** | **`web-design-guidelines`** | **Code-Level UI Auditor** (Vercel Web Interface Guidelines) — rà soát code UI từng dòng (`file:line`). | Sau khi code xong UI hoặc khi user yêu cầu review UI/accessibility. | Tác vụ backend thuần hoặc lúc chưa có code. |

---

## 3. Quy trình Phối hợp Chuẩn (3 Luồng Chính)

### Cổng Bắt buộc Trước Mọi Code — Chuỗi 7 Skill Superpowers (Áp dụng 100% — Không ngoại lệ)

1. **`using-superpowers`** *(Bắt buộc đầu phiên)*:
   - Trước **bất kỳ hành động nào** (kể cả hỏi làm rõ, đọc file, chạy lệnh hay viết code), kiểm tra toàn bộ skill ở bảng trên; có dù chỉ 1% khả năng áp dụng → đọc `SKILL.md` liên quan và thông báo ngắn `"Using [skill] to [purpose]"`.
   - **Process skill trước, Implementation skill sau** (`superpowers` → `impeccable`/`openai-docs` → tư duy tối giản `ponytail` → viết code).
2. **`brainstorming`** *(Làm rõ vấn đề trước khi lập kế hoạch hay viết code)*:
   - **Không bao giờ tự suy diễn và nhảy thẳng vào viết code** khi còn điểm chưa rõ về phạm vi, kiến trúc, API contract/DTO, dữ liệu, bảo mật hay UI/UX & edge cases.
   - Nhóm câu hỏi gọn gàng kèm **phương án khuyến nghị** (dùng `ask_question` hoặc danh sách ngắn), **chờ người dùng xác nhận/chốt** rồi mới đi tiếp. *(Ngoại lệ duy nhất: lỗi nhỏ hoàn toàn tường minh hoặc kế hoạch đã được duyệt.)*
3. **`writing-plans` → `executing-plans`** *(Lập & thực thi kế hoạch từng bước)*:
   - Với tác vụ nhiều bước/nhiều file, dùng **`writing-plans`** biến yêu cầu đã chốt thành kế hoạch chi tiết từng bước nhỏ, dễ kiểm chứng để người dùng duyệt.
   - Sau khi duyệt, dùng **`executing-plans`** thực thi tuần tự từng bước theo đúng kế hoạch đã chốt.
4. **`test-driven-development`** *(Chỉ áp dụng TDD cho **task lớn**; **task nhỏ không cần TDD**)*:
   - **Khi nào dùng TDD (Task lớn)**: xây tính năng/module/API mới nhiều bước hoặc nhiều file, thay đổi nghiệp vụ cốt lõi/phân quyền/bảo mật, refactor kiến trúc, hoặc fix bug phức tạp cần test hồi quy.
   - **Red (Viết test trước)**: Viết test case bao phủ hành vi mong muốn (happy path, edge cases, validation, lỗi/phân quyền) **trước khi viết code triển khai** và chạy xác nhận test mới **đỏ (fail)**.
   - **Green (Code tối thiểu — KHÔNG sửa file test)**: Viết code vừa đủ để qua toàn bộ test (kết hợp `ponytail`). **Tuyệt đối không sửa file test** để ép test xanh; chỉ cập nhật test khi người dùng đổi yêu cầu/contract.
   - **Refactor (Dọn dẹp không đổi hành vi — KHÔNG sửa file test)**: Khi test đã xanh, tái cấu trúc phần code vừa thêm cho gọn sạch nhưng giữ nguyên hành vi, không sửa file test, và chạy lại toàn bộ suite đều xanh.
   - **Khi nào KHÔNG cần TDD (Task nhỏ)**: sửa nhỏ 1–2 file tường minh, thêm field/UI/copy/CSS đơn giản, chỉnh config/tài liệu, hoặc fix bug nhỏ rõ ràng — triển khai thẳng gọn theo `ponytail` rồi chạy `verification-before-completion` để đảm bảo build & test hiện có vẫn xanh.
5. **`systematic-debugging`** *(Debug 4 pha theo bằng chứng)*:
   - Khi gặp bug hoặc test fail, bắt buộc truy tìm nguyên nhân gốc qua 4 pha theo bằng chứng (tái hiện → khoanh vùng callers/dữ liệu → giả thuyết có kiểm chứng → sửa tận gốc kèm test hồi quy), tuyệt đối không đoán mò hay vá chắp.
6. **`verification-before-completion`** *(Kiểm chứng thật trước khi báo "đã xong")*:
   - Trước khi tuyên bố hoàn thành hoặc bàn giao, **bắt buộc chạy lệnh kiểm chứng thật** (`.\gradlew.bat test`, `npm run lint`, `npm run build`, `impeccable detect`, `docker compose config`...) và **đọc trực tiếp output** xác nhận 0 lỗi — không bao giờ khẳng định dựa trên suy đoán.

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

## 4. Quy tắc Giải quyết Xung đột giữa các Skill

1. **Yêu cầu trực tiếp của User & `AGENTS.md` > Skill > Hành vi mặc định.**
2. **Kỷ luật bộ `superpowers`**: Luôn tuân thủ chuỗi `using-superpowers` → `brainstorming` → `writing-plans` → `executing-plans` → `test-driven-development` (chỉ áp dụng cho task lớn; không sửa file test ở pha Green & Refactor; task nhỏ bỏ qua TDD) → `systematic-debugging` (khi có lỗi) → `verification-before-completion` (chạy lệnh kiểm chứng thật và đọc output trước khi báo xong).
3. **Tối giản (`ponytail`) vs Chất lượng/Bảo mật/UI**: `ponytail` ưu tiên diff nhỏ nhất và cấm over-engineering, nhưng **tuyệt đối không được cắt bỏ** validation ở biên, bảo mật, xử lý lỗi chống mất dữ liệu, test cho logic quan trọng, accessibility (`web-design-guidelines`), hay tiêu chuẩn `DESIGN.md` / `shadcn` / `animate`. `ponytail-task-to-pr` chỉ chạy khi user gọi đích danh `/ponytail-task-to-pr`.
4. **Codebase (`graphify` vs đọc trực tiếp)**: Có `graphify-out/graph.json` thì ưu tiên truy vấn graph cho câu hỏi kiến trúc/nhiều file; không có và phạm vi 1–2 file rõ ràng thì đọc trực tiếp.
5. **OpenAI API & Model (`openai-docs` vs trí nhớ)**: **`openai-docs` thắng tuyệt đối** cho mọi quyết định về model OpenAI, endpoint, Responses/Agents SDK, Structured Outputs và Codex.
6. **Design System (`DESIGN.md` vs `ui-ux-pro-max`)**: `ui-ux-pro-max` là nguồn tra cứu; `DESIGN.md` (`impeccable`) là nguồn sự thật cuối cùng.
7. **Component & Tailwind (`shadcn` vs `impeccable` / `ui-ux-pro-max`)**: **`shadcn` thắng tuyệt đối ở cú pháp component & class Tailwind**.
8. **Animation (`animate` vs `impeccable animate`)**: **`animate` thắng ở mọi quyết định kỹ thuật motion**.
9. **Audit UI & Code (`web-design-guidelines` + `impeccable` + `ponytail-review`)**: Dùng `ponytail-review` / `ponytail-audit` cho logic, bảo mật, hiệu năng & độ gọn code (cả BE & FE); dùng `web-design-guidelines` trước rồi `impeccable detect` / `critique` / `polish` cho chất lượng UI/UX frontend.

---

## 5. Bảng Chọn nhanh theo Loại Yêu cầu (Quick Routing)

| Yêu cầu của người dùng | Tổ hợp Skill & thứ tự thực hiện |
| :--- | :--- |
| **"Thiết kế / xây Backend API, Auth, Database, WebSocket phòng học"** | `using-superpowers` → `brainstorming` → `writing-plans` → `executing-plans` + `test-driven-development` + `ponytail` → `verification-before-completion` |
| **"Tích hợp OpenAI API thật (sinh lộ trình PDF, Quiz, chấm Tự luận, AI Tutor)"** | `using-superpowers` → `brainstorming` → **`openai-docs`** → `writing-plans` → `test-driven-development` → Nối `courseAiService.ts` → `verification-before-completion` |
| **"Tính năng Full-Stack mới (từ DB → API → UI)"** | `using-superpowers` → `brainstorming` → `writing-plans` → `executing-plans` + `test-driven-development` (Luồng 1 BE + Luồng 2 FE) → `verification-before-completion` |
| **"Thêm / redesign trang hoặc component UI"** | `using-superpowers` → `brainstorming` + `impeccable` (`shape`/`DESIGN.md`) + `ui-ux-pro-max` → `shadcn` → `animate` → `web-design-guidelines` → `verification-before-completion` (`impeccable detect`, lint, build) |
| **"Fix bug (Backend hoặc Frontend)"** | `using-superpowers` → **`systematic-debugging`** (4 pha theo bằng chứng) → nếu bug phức tạp/task lớn thì áp dụng `test-driven-development`, nếu lỗi nhỏ thì sửa thẳng gọn theo `ponytail` → `verification-before-completion` |
| **"Review code / PR / commit"** | `using-superpowers` → **`ponytail-review`** (logic, bảo mật, tải, test, độ gọn) (+ `web-design-guidelines` nếu có UI) |
| **"Audit toàn bộ repo / tìm code thừa / nợ kỹ thuật"** | `using-superpowers` → **`ponytail-audit`** hoặc **`ponytail-debt`** (chỉ báo cáo, không tự sửa) |
| **"Review / audit giao diện hiện tại"** | `using-superpowers` → **`web-design-guidelines`** (`file:line`) + **`impeccable`** (`critique`/`audit`/`detect`) |

---

## 6. Checklist Tối thiểu trước khi Bàn giao

### Quy trình Mở đầu & Bàn giao (Mọi tác vụ — Bộ Superpowers + Ponytail)
- [ ] **`using-superpowers`**: đã kiểm tra và đọc `SKILL.md` của mọi skill liên quan trước khi hành động.
- [ ] **`brainstorming`**: đã khảo sát & làm rõ mọi điểm còn mở (phạm vi, kiến trúc/contract, edge cases) và được người dùng chốt trước khi lập kế hoạch/viết code.
- [ ] **`writing-plans` & `executing-plans`**: đã lập kế hoạch từng bước rõ ràng (với tác vụ lớn) và thực thi tuần tự theo kế hoạch đã duyệt.
- [ ] **`test-driven-development` + `ponytail`**: áp dụng TDD (Red → Green → Refactor, không sửa file test ở Green/Refactor) cho **task lớn**; **task nhỏ** bỏ qua TDD, làm gọn theo `ponytail`.
- [ ] **`systematic-debugging`** *(khi fix bug)*: đã truy tìm nguyên nhân gốc theo bằng chứng 4 pha thay vì đoán mò.
- [ ] **`verification-before-completion`**: đã chạy lệnh kiểm chứng thật và đọc trực tiếp output xác nhận 0 lỗi trước khi báo hoàn thành.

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
