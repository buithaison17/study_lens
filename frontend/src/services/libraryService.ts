import type { LibraryTemplate } from '@/services/studyService'

export type CourseCategory =
  | 'Kinh tế'
  | 'CNTT'
  | 'Toán đại cương'
  | 'Pháp luật'
  | 'Ngoại ngữ'

export const COURSE_CATEGORIES: CourseCategory[] = [
  'Kinh tế',
  'CNTT',
  'Toán đại cương',
  'Pháp luật',
  'Ngoại ngữ',
]

export interface CommunityCourse {
  id: string
  name: string
  category: CourseCategory
  summary: string
  authorName: string
  stages: string[]
  quizCount: number
  essayCount: number
  learnersCount: number
  isHot: boolean
  createdAt: string
}

export const COMMUNITY_COURSES: CommunityCourse[] = [
  {
    id: 'course-microecon',
    name: 'Kinh tế vi mô — Ôn thi cuối kỳ trọng tâm',
    category: 'Kinh tế',
    summary:
      'Tổng hợp đồ thị cung cầu, độ co giãn, hành vi người tiêu dùng và cấu trúc thị trường dễ gặp trong đề thi.',
    authorName: 'Nguyễn Minh Thư',
    stages: [
      'Quy luật cung, cầu và cân bằng thị trường',
      'Độ co giãn của cầu theo giá và tổng doanh thu',
      'Giá trần, giá sàn và phúc lợi xã hội',
      'Cạnh tranh hoàn hảo và độc quyền bán',
    ],
    quizCount: 36,
    essayCount: 8,
    learnersCount: 1240,
    isHot: true,
    createdAt: '2026-12-10',
  },
  {
    id: 'course-dsa',
    name: 'Cấu trúc dữ liệu & Giải thuật cơ bản',
    category: 'CNTT',
    summary:
      'Hệ thống danh sách liên kết, ngăn xếp, hàng đợi, cây nhị phân và độ phức tạp Big-O kèm bài tập phân tích.',
    authorName: 'Trần Quốc Bảo',
    stages: [
      'Đánh giá độ phức tạp thuật toán và đệ quy',
      'Danh sách liên kết, Stack và Queue',
      'Cây nhị phân tìm kiếm và duyệt đồ thị BFS/DFS',
      'Các thuật toán sắp xếp và tìm kiếm cốt lõi',
    ],
    quizCount: 42,
    essayCount: 10,
    learnersCount: 1180,
    isHot: true,
    createdAt: '2026-12-16',
  },
  {
    id: 'course-calculus-1',
    name: 'Giải tích 1 — Giới hạn, Đạo hàm & Tích phân',
    category: 'Toán đại cương',
    summary:
      'Chia dạng bài theo từng chặng từ giới hạn vô định đến ứng dụng tích phân, phù hợp ôn nước rút 2 tuần.',
    authorName: 'Lê Hoàng Nam',
    stages: [
      'Giới hạn hàm số và tính liên tục',
      'Đạo hàm, vi phân và quy tắc L’Hôpital',
      'Khảo sát hàm số và bài toán cực trị',
      'Nguyên hàm và tích phân xác định',
    ],
    quizCount: 30,
    essayCount: 12,
    learnersCount: 980,
    isHot: true,
    createdAt: '2026-12-14',
  },
  {
    id: 'course-ielts-writing',
    name: 'IELTS Writing Task 2 — Tư duy dàn ý & lập luận',
    category: 'Ngoại ngữ',
    summary:
      'Luyện phân tích 4 dạng đề phổ biến, xây khung mở bài và kiểm tra tính mạch lạc từng đoạn thân bài.',
    authorName: 'Phạm Khánh Linh',
    stages: [
      'Phân tích đề và viết mở bài đúng trọng tâm',
      'Dạng Opinion và Discussion essay',
      'Dạng Problem – Solution và Two-part question',
      'Tự rà soát liên kết câu và từ vựng học thuật',
    ],
    quizCount: 20,
    essayCount: 14,
    learnersCount: 890,
    isHot: true,
    createdAt: '2026-12-18',
  },
  {
    id: 'course-macroecon',
    name: 'Kinh tế vĩ mô — GDP, Lạm phát & Chính sách tiền tệ',
    category: 'Kinh tế',
    summary:
      'Ôn chắc mô hình AD–AS, số nhân chi tiêu, chính sách tài khóa và tiền tệ qua câu hỏi tình huống.',
    authorName: 'Vũ Ngọc Hân',
    stages: [
      'Đo lường sản lượng quốc gia (GDP, CPI)',
      'Tổng cầu, tổng cung và cân bằng vĩ mô',
      'Chính sách tài khóa và ngân sách nhà nước',
      'Tiền tệ, ngân hàng trung ương và lạm phát',
    ],
    quizCount: 28,
    essayCount: 7,
    learnersCount: 640,
    isHot: false,
    createdAt: '2026-12-17',
  },
  {
    id: 'course-dbms',
    name: 'Cơ sở dữ liệu & SQL — Chuẩn hóa và Truy vấn',
    category: 'CNTT',
    summary:
      'Tập trung vẽ lược đồ ER, chuẩn hóa 1NF–BCNF và luyện viết câu truy vấn SQL có nhóm, nối bảng.',
    authorName: 'Đỗ Gia Huy',
    stages: [
      'Mô hình thực thể kết hợp (ERD) và ánh xạ bảng',
      'Phụ thuộc hàm và chuẩn hóa 1NF, 2NF, 3NF, BCNF',
      'Truy vấn SQL với JOIN, GROUP BY và Subquery',
    ],
    quizCount: 34,
    essayCount: 6,
    learnersCount: 760,
    isHot: true,
    createdAt: '2026-12-19',
  },
  {
    id: 'course-linear-algebra',
    name: 'Đại số tuyến tính — Ma trận & Không gian vector',
    category: 'Toán đại cương',
    summary:
      'Hệ thống phép biến đổi sơ cấp, định thức, hệ phương trình tuyến tính và trị riêng, vector riêng.',
    authorName: 'Bùi Đức Anh',
    stages: [
      'Ma trận, định thức và ma trận nghịch đảo',
      'Giải và biện luận hệ phương trình tuyến tính',
      'Không gian vector, cơ sở và số chiều',
      'Trị riêng, vector riêng và chéo hóa ma trận',
    ],
    quizCount: 26,
    essayCount: 9,
    learnersCount: 520,
    isHot: false,
    createdAt: '2026-12-12',
  },
  {
    id: 'course-general-law',
    name: 'Pháp luật đại cương — Khái niệm & Tình huống thi',
    category: 'Pháp luật',
    summary:
      'Tóm lược bản chất Nhà nước, quy phạm pháp luật và luyện phân tích bài tập tình huống vi phạm pháp lý.',
    authorName: 'Hoàng Thanh Mai',
    stages: [
      'Nguồn gốc, bản chất và chức năng của Nhà nước',
      'Quy phạm pháp luật và quan hệ pháp luật',
      'Vi phạm pháp luật và trách nhiệm pháp lý',
      'Phân tích tình huống pháp luật dân sự & hành chính',
    ],
    quizCount: 32,
    essayCount: 8,
    learnersCount: 710,
    isHot: false,
    createdAt: '2026-12-18',
  },
  {
    id: 'course-business-law',
    name: 'Luật kinh doanh — Doanh nghiệp & Hợp đồng thương mại',
    category: 'Pháp luật',
    summary:
      'So sánh các loại hình doanh nghiệp, điều kiện có hiệu lực của hợp đồng và chế tài thương mại.',
    authorName: 'Ngô Minh Quân',
    stages: [
      'So sánh Công ty TNHH, Cổ phần và Doanh nghiệp tư nhân',
      'Giao kết và thực hiện hợp đồng thương mại',
      'Chế tài thương mại và giải quyết tranh chấp',
    ],
    quizCount: 24,
    essayCount: 6,
    learnersCount: 410,
    isHot: false,
    createdAt: '2026-12-15',
  },
  {
    id: 'course-toeic-grammar',
    name: 'Ngữ pháp TOEIC Part 5 & 6 — Chiến thuật xử lý nhanh',
    category: 'Ngoại ngữ',
    summary:
      'Tổng hợp từ loại, mệnh đề quan hệ, liên từ và câu điều kiện thường xuất hiện với tần suất cao.',
    authorName: 'Trương Thảo Vy',
    stages: [
      'Nhận diện nhanh từ loại và vị trí trong câu',
      'Thì động từ, thể bị động và hòa hợp chủ vị',
      'Liên từ, giới từ và mệnh đề quan hệ rút gọn',
    ],
    quizCount: 45,
    essayCount: 4,
    learnersCount: 670,
    isHot: false,
    createdAt: '2026-12-17',
  },
]

export function toLibraryTemplate(course: CommunityCourse): LibraryTemplate {
  return {
    id: course.id,
    name: course.name,
    category: course.category,
    summary: course.summary,
    stages: course.stages,
  }
}

export function formatLearnersCount(count: number): string {
  return new Intl.NumberFormat('vi-VN').format(count)
}

export const libraryService = {
  getAllCourses(): CommunityCourse[] {
    return COMMUNITY_COURSES
  },

  getHotCourses(): CommunityCourse[] {
    return [...COMMUNITY_COURSES]
      .filter((c) => c.isHot)
      .sort((a, b) => b.learnersCount - a.learnersCount)
  },

  getNewestCourses(): CommunityCourse[] {
    return [...COMMUNITY_COURSES]
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, 6)
  },

  getCoursesByCategory(category: CourseCategory): CommunityCourse[] {
    return COMMUNITY_COURSES.filter((c) => c.category === category).sort(
      (a, b) => b.learnersCount - a.learnersCount,
    )
  },
}
