import type { CourseDocument, StudyStage } from '@/services/studyService'

export type QuizDifficulty = 'basic' | 'medium' | 'advanced'
export type EssayPromptStyle = 'analysis' | 'compare' | 'case'

export interface GeneratedQuizQuestion {
  id: string
  prompt: string
  options: string[]
  correctIndex: number
  explanation: string
}

export interface GeneratedEssayExercise {
  id: string
  topicTitle: string
  prompt: string
  structureHint: string
  rubricPoints: string[]
}

export interface AiChatMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  createdAt: string
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function extractLinesFromSyllabus(syllabusText: string): string[] {
  return syllabusText
    .split(/\r?\n/)
    .map((line) => line.replace(/^[-*•\d.)\s]+/, '').trim())
    .filter((line) => line.length >= 6)
    .slice(0, 6)
}

export interface GeneratedStageDraft {
  title: string
  summary: string
  estimatedMinutes: number
  keyPoints: string[]
}

export const courseAiService = {
  async generateRoadmapFromMaterials(input: {
    courseName: string
    documents: CourseDocument[]
    syllabusText: string
  }): Promise<{ stages: GeneratedStageDraft[]; summary: string }> {
    await delay(900)

    const extractedFromText = extractLinesFromSyllabus(input.syllabusText)
    if (extractedFromText.length >= 2) {
      return {
        stages: extractedFromText.map((title, idx) => ({
          title,
          summary: `Tập trung nắm vững khái niệm, ví dụ và dạng câu hỏi thi của chặng “${title}”.`,
          estimatedMinutes: 35 + (idx % 3) * 10,
          keyPoints: [
            `Hệ thống lý thuyết cốt lõi phần ${title}`,
            'Nhận diện các câu hỏi bẫy và lỗi hay nhầm',
            'Luyện 1 phiên Quiz ngắn và phác dàn ý Tự luận',
          ],
        })),
        summary: `AI đã trích xuất ${extractedFromText.length} chặng học chi tiết từ đề cương bạn cung cấp cho môn ${input.courseName}.`,
      }
    }

    const docBasis = input.documents
      .map((d) => d.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim())
      .filter(Boolean)

    const generated: GeneratedStageDraft[] = [
      {
        title: docBasis[0]
          ? `Tổng quan khái niệm cốt lõi từ tài liệu “${docBasis[0]}”`
          : `Hệ thống khái niệm nền tảng môn ${input.courseName}`,
        summary:
          'Xây nền tảng khái niệm, thuật ngữ và mối liên hệ giữa các chương trước khi làm bài tập.',
        estimatedMinutes: 40,
        keyPoints: [
          'Tóm tắt toàn bộ định nghĩa trọng tâm và điều kiện áp dụng',
          'Vẽ sơ đồ liên kết giữa các khái niệm chính',
          'Làm 3–5 câu Quiz cơ bản kiểm tra ghi nhớ',
        ],
      },
      {
        title: docBasis[1]
          ? `Phân tích chuyên sâu nội dung “${docBasis[1]}”`
          : 'Các nguyên lý, công thức và mối liên hệ trọng tâm',
        summary:
          'Đi sâu vào cơ chế vận hành, công thức và cách phân tích tác động nguyên nhân – kết quả.',
        estimatedMinutes: 45,
        keyPoints: [
          'Ghi chú rõ giả định đi kèm của từng công thức/nguyên lý',
          'Luyện 2–3 ví dụ tình huống điển hình',
          'Phân biệt các trường hợp dễ nhầm lẫn trong đề thi',
        ],
      },
      {
        title: `Tổng hợp dạng câu hỏi trắc nghiệm dễ nhầm của ${input.courseName}`,
        summary:
          'Quét nhanh các điểm yếu thường bị mất điểm ở phần trắc nghiệm lý thuyết và bài tập ngắn.',
        estimatedMinutes: 35,
        keyPoints: [
          'Làm bộ Quiz mức Trung bình và Nâng cao',
          'Ghi lại lý do sai cho từng câu làm nhầm',
          'Ôn lặp lại các câu sai sau 24 giờ',
        ],
      },
      {
        title: 'Luyện giải tình huống và lập dàn ý bài tập tự luận cuối kỳ',
        summary:
          'Rèn kỹ năng trình bày mạch lạc 3 phần và đối chiếu đủ ý chấm điểm trước ngày thi.',
        estimatedMinutes: 50,
        keyPoints: [
          'Lập dàn ý 3 phần (Mở bài, Thân bài, Kết luận) cho 2 đề mẫu',
          'Đối chiếu đầy đủ các tiêu chí chấm điểm từ AI',
          'Rà soát độ súc tích và bổ sung ví dụ thực tế',
        ],
      },
    ]

    return {
      stages: generated,
      summary: `AI đã phân tích ${input.documents.length} tài liệu tải lên và đề xuất ${generated.length} chặng ôn tập chi tiết theo trình tự từ nền tảng đến vận dụng.`,
    }
  },

  async generateQuiz(input: {
    courseName: string
    stageTitle: string
    count: number
    difficulty: QuizDifficulty
  }): Promise<GeneratedQuizQuestion[]> {
    await delay(800)

    const diffLabel =
      input.difficulty === 'basic'
        ? 'cơ bản'
        : input.difficulty === 'medium'
          ? 'trung bình'
          : 'nâng cao'

    const bank: Omit<GeneratedQuizQuestion, 'id'>[] = [
      {
        prompt: `Trong chặng “${input.stageTitle}” (${diffLabel}), bước đầu tiên nên làm để nắm chắc bản chất kiến thức là gì?`,
        options: [
          'Đọc thuộc lòng từng câu chữ trong tài liệu mà không cần ví dụ',
          'Xác định định nghĩa cốt lõi, điều kiện áp dụng và mối quan hệ giữa các yếu tố',
          'Bỏ qua phần lý thuyết và chỉ chép lại đáp án đề năm trước',
          'Tô highlight toàn bộ trang giấy để đọc lại vào sát giờ thi',
        ],
        correctIndex: 1,
        explanation:
          'Hiểu rõ định nghĩa cùng điều kiện áp dụng giúp xử lý chính xác cả câu hỏi lý thuyết lẫn biến thể tình huống.',
      },
      {
        prompt: `Khi gặp câu hỏi trắc nghiệm bẫy ở mức ${diffLabel} thuộc chủ đề “${input.stageTitle}”, dấu hiệu nào cần kiểm tra kỹ nhất?`,
        options: [
          'Các từ khóa giới hạn điều kiện (luôn luôn, chỉ khi, ngoại trừ, tăng/giảm cùng chiều)',
          'Độ dài câu hỏi càng dài thì đáp án A càng dễ đúng',
          'Chọn đáp án có nhiều chữ nhất mà không cần đọc hết đề',
          'Bỏ qua các đơn vị đo và giả định ban đầu của bài toán',
        ],
        correctIndex: 0,
        explanation:
          'Đề thi đại học thường đổi một từ khóa điều kiện để kiểm tra mức độ hiểu sâu thay vì nhớ máy móc.',
      },
      {
        prompt: `Với môn ${input.courseName}, cách kiểm tra xem bạn đã thật sự làm chủ chặng “${input.stageTitle}” hay chưa là gì?`,
        options: [
          'Gấp tài liệu lại và tự diễn đạt được luận điểm chính kèm 1 ví dụ minh họa',
          'Xem lại slide bài giảng thêm một lượt trước khi đi ngủ',
          'Mượn vở ghi chép của bạn học để đối chiếu nét chữ',
          'Làm đi làm lại đúng 1 câu hỏi đã thuộc đáp án',
        ],
        correctIndex: 0,
        explanation:
          'Khả năng tự truy xuất kiến thức (active recall) và lấy ví dụ chứng minh bạn đã hiểu bản chất chứ không chỉ quen mặt chữ.',
      },
      {
        prompt: `Nếu một nhận định trong chặng “${input.stageTitle}” bị sai do thiếu giả định đi kèm, bạn nên xử lý thế nào khi ôn?`,
        options: [
          'Ghi chú riêng cặp “nhận định đúng – điều kiện cần” vào mục hay nhầm',
          'Bỏ qua vì cho rằng câu đó hiếm khi xuất hiện',
          'Chỉ nhớ đáp án đúng là Sai mà không cần sửa lại cho đúng',
          'Xóa câu đó khỏi danh sách ôn tập',
        ],
        correctIndex: 0,
        explanation:
          'Ghi rõ điều kiện đi kèm giúp bạn không mắc lại cùng một lỗi khi đề thi thay đổi cách diễn đạt.',
      },
      {
        prompt: `Trong quá trình kết nối chặng “${input.stageTitle}” với các phần khác của ${input.courseName}, yếu tố nào quan trọng nhất?`,
        options: [
          'Học tách rời từng chương như các môn độc lập',
          'Lập sơ đồ liên kết nguyên nhân – kết quả giữa các chặng kiến thức',
          'Chỉ tập trung vào chương đầu tiên của giáo trình',
          'Tránh làm bài tập tổng hợp nhiều chương',
        ],
        correctIndex: 1,
        explanation:
          'Câu hỏi phân loại cao thường yêu cầu nối kiến thức giữa 2–3 chặng để giải thích nguyên nhân và hệ quả.',
      },
      {
        prompt: `Khi phân bổ thời gian làm bài Quiz cho chủ đề “${input.stageTitle}”, chiến thuật nào giúp tối ưu điểm số?`,
        options: [
          'Dành nửa thời gian cho câu khó nhất ngay từ đầu',
          'Xử lý nhanh câu chắc chắn trước, đánh dấu câu phân vân để quay lại loại trừ',
          'Đọc lướt thật nhanh không cần kiểm tra lại đáp án',
          'Để trống toàn bộ câu chưa chắc chắn',
        ],
        correctIndex: 1,
        explanation:
          'Giải quyết câu chắc điểm trước giúp giữ tâm lý ổn định và còn đủ thời gian phân tích kỹ câu vận dụng.',
      },
      {
        prompt: `Mục tiêu chính của việc kết hợp Quiz sau khi học chặng “${input.stageTitle}” là gì?`,
        options: [
          'Lấp đầy thời gian trống khi chưa muốn học bài mới',
          'Phát hiện nhanh lỗ hổng kiến thức trước khi chuyển sang luyện tự luận',
          'Thay thế hoàn toàn việc hiểu cấu trúc lập luận',
          'Tăng số lượng ghi chú mà không cần xem lại',
        ],
        correctIndex: 1,
        explanation:
          'Quiz giúp quét nhanh khái niệm còn mơ hồ để bạn củng cố ngay trước khi bước vào bài viết tự luận chuyên sâu.',
      },
      {
        prompt: `Sau khi hoàn thành bộ câu hỏi mức ${diffLabel} của chặng “${input.stageTitle}”, bước củng cố nào mang lại hiệu quả nhớ lâu nhất?`,
        options: [
          'Xem lại giải thích các câu làm sai và ôn lặp lại sau 1–2 ngày',
          'Đóng bài ngay khi thấy điểm và không xem lại câu sai',
          'Chuyển sang môn khác và không quay lại chặng này',
          'Chỉ xem lại những câu mình đã làm đúng',
        ],
        correctIndex: 0,
        explanation:
          'Ôn tập ngắt quãng tập trung vào các câu sai là cách nhanh nhất để chuyển kiến thức vào trí nhớ dài hạn.',
      },
    ]

    return bank.slice(0, input.count).map((item, idx) => ({
      ...item,
      id: `q_${Date.now()}_${idx}`,
    }))
  },

  async generateEssay(input: {
    courseName: string
    stageTitle: string
    style: EssayPromptStyle
  }): Promise<GeneratedEssayExercise> {
    await delay(800)

    if (input.style === 'compare') {
      return {
        id: `essay_${Date.now()}`,
        topicTitle: input.stageTitle,
        prompt: `Trong phạm vi môn ${input.courseName}, hãy so sánh các khái niệm hoặc cơ chế cốt lõi thuộc chặng “${input.stageTitle}” và chỉ ra bối cảnh áp dụng của từng trường hợp.`,
        structureHint:
          'Gợi ý 3 phần: (1) Khái quát đối tượng so sánh → (2) Điểm giống và khác nhau theo tiêu chí rõ ràng → (3) Ví dụ thực tế minh họa.',
        rubricPoints: [
          'Nêu chính xác định nghĩa và phạm vi của các khái niệm cần so sánh',
          'Chỉ ra được ít nhất 2 tiêu chí khác biệt bản chất (không chỉ kể rời rạc)',
          'Đưa ra ví dụ thực tế hoặc tình huống ứng dụng phù hợp với môn học',
          'Chốt kết luận ngắn gọn về ý nghĩa của việc phân biệt đúng',
        ],
      }
    }

    if (input.style === 'case') {
      return {
        id: `essay_${Date.now()}`,
        topicTitle: input.stageTitle,
        prompt: `Vận dụng kiến thức chặng “${input.stageTitle}” (${input.courseName}), hãy phân tích một tình huống thực tế có biến động và đề xuất hướng xử lý hợp lý.`,
        structureHint:
          'Gợi ý 3 phần: (1) Nhận diện vấn đề & cơ sở lý thuyết áp dụng → (2) Phân tích tác động trực tiếp và hệ quả phụ → (3) Kết luận & kiến nghị.',
        rubricPoints: [
          'Xác định đúng cơ sở lý thuyết từ chặng học gắn với tình huống',
          'Phân tích mạch lạc mối quan hệ nguyên nhân – kết quả',
          'Đề cập đến tác động phụ hoặc giới hạn của giải pháp',
          'Đề xuất kết luận khả thi, bám sát yêu cầu đề bài',
        ],
      }
    }

    return {
      id: `essay_${Date.now()}`,
      topicTitle: input.stageTitle,
      prompt: `Hãy trình bày và phân tích vai trò, bản chất cùng các yếu tố ảnh hưởng chính trong chặng “${input.stageTitle}” thuộc môn ${input.courseName}.`,
      structureHint:
        'Gợi ý 3 phần: (1) Mở bài nêu định nghĩa trọng tâm → (2) Thân bài phân tích 2–3 luận điểm kèm ví dụ → (3) Kết luận khái quát.',
      rubricPoints: [
        'Trình bày đúng và đủ định nghĩa cốt lõi ngay phần mở đầu',
        'Phân tích rõ tối thiểu 2 luận điểm/yếu tố ảnh hưởng chính',
        'Có ví dụ minh họa cụ thể giúp làm sáng tỏ lý thuyết',
        'Trình bày mạch lạc, có câu chuyển ý và kết luận rõ ràng',
      ],
    }
  },

  async generateEssaySet(input: {
    courseName: string
    stageTitle: string
    count: number
    style: EssayPromptStyle
  }): Promise<GeneratedEssayExercise[]> {
    await delay(750)
    const now = Date.now()

    const bank: Omit<GeneratedEssayExercise, 'id'>[] = [
      {
        topicTitle: input.stageTitle,
        prompt:
          input.style === 'compare'
            ? `Trong phạm vi môn ${input.courseName}, hãy so sánh hai khái niệm hoặc cơ chế cốt lõi thuộc chặng “${input.stageTitle}” và chỉ ra bối cảnh áp dụng của từng trường hợp.`
            : input.style === 'case'
              ? `Vận dụng kiến thức chặng “${input.stageTitle}” (${input.courseName}), hãy phân tích một tình huống thực tế có biến động và đề xuất hướng xử lý hợp lý.`
              : `Trình bày bản chất, vai trò và các yếu tố ảnh hưởng chính trong chặng “${input.stageTitle}” thuộc môn ${input.courseName}.`,
        structureHint:
          'Gợi ý 3 phần: (1) Nêu định nghĩa trọng tâm → (2) Phân tích 2–3 luận điểm kèm ví dụ → (3) Kết luận ngắn gọn.',
        rubricPoints: [
          'Trình bày đúng và đủ khái niệm cốt lõi ngay phần mở đầu',
          'Phân tích rõ tối thiểu 2 luận điểm hoặc cơ chế tác động chính',
          'Đưa ra ví dụ thực tế minh họa sát với môn học',
          'Có câu kết luận rõ ràng, bám sát yêu cầu đề bài',
        ],
      },
      {
        topicTitle: input.stageTitle,
        prompt: `Khi một điều kiện giả định trong chặng “${input.stageTitle}” thay đổi đột ngột, hãy phân tích chuỗi nguyên nhân – hệ quả trực tiếp và tác động phụ có thể xảy ra.`,
        structureHint:
          'Gợi ý: Xác định biến đầu vào thay đổi → Tác động tức thời → Phản ứng điều chỉnh và hệ quả phụ.',
        rubricPoints: [
          'Chỉ rõ điều kiện giả định ban đầu đang bị thay đổi',
          'Lập luận mạch lạc theo chuỗi nguyên nhân dẫn đến kết quả',
          'Đề cập ít nhất 1 tác động phụ hoặc giới hạn của mô hình',
          'Diễn giải rõ ý nghĩa thực tiễn của kết quả phân tích',
        ],
      },
      {
        topicTitle: input.stageTitle,
        prompt: `Phân biệt các trường hợp dễ gây nhầm lẫn nhất trong chặng “${input.stageTitle}” (${input.courseName}) và nêu ví dụ giúp nhận diện chính xác khi làm bài thi.`,
        structureHint:
          'Gợi ý: Đặt 2 trường hợp cạnh nhau theo tiêu chí phân biệt → Nêu bẫy thường gặp → Ví dụ đối chiếu.',
        rubricPoints: [
          'Nêu đúng cặp khái niệm/trường hợp thường bị nhầm lẫn',
          'Đưa ra ít nhất 2 tiêu chí phân biệt rõ bản chất',
          'Chỉ ra dấu hiệu nhận biết nhanh trong đề bài',
          'Có ví dụ đối chiếu cụ thể cho cả hai trường hợp',
        ],
      },
      {
        topicTitle: input.stageTitle,
        prompt: `Liên hệ kiến thức chặng “${input.stageTitle}” với các phần khác của môn ${input.courseName}: kiến thức này là nền tảng cho vấn đề nào và cần lưu ý gì khi vận dụng tổng hợp?`,
        structureHint:
          'Gợi ý: Nêu vị trí của chặng trong tổng thể môn học → Mối liên kết với 1–2 chặng khác → Lưu ý khi giải bài tổng hợp.',
        rubricPoints: [
          'Khái quát đúng vai trò của chặng trong toàn bộ môn học',
          'Chỉ ra mối liên hệ logic với ít nhất 1 chủ đề liên quan',
          'Nêu rõ các lưu ý điều kiện khi kết hợp nhiều kiến thức',
          'Trình bày mạch lạc, chia đoạn rõ ràng',
        ],
      },
    ]

    return bank.slice(0, input.count).map((item, idx) => ({
      ...item,
      id: `essay_${now}_${idx}`,
    }))
  },

  evaluateEssayAnswer(input: {
    draft: string
    rubricPoints: string[]
    checkedCount: number
  }): { passed: boolean; feedback: string } {
    const wordCount = input.draft.trim().split(/\s+/).filter(Boolean).length
    const missing = input.rubricPoints.length - input.checkedCount

    if (wordCount === 0) {
      return {
        passed: false,
        feedback:
          'Bạn chưa viết nội dung cho câu này. Hãy ôn lại lý thuyết nền tảng và phác ít nhất dàn ý 3 phần (Mở bài – Thân bài – Kết luận).',
      }
    }
    if (wordCount < 20) {
      return {
        passed: false,
        feedback: `Bài viết còn ngắn (${wordCount} từ). Cần bổ sung giải thích nguyên nhân – kết quả và ít nhất 1 ví dụ minh họa cụ thể.`,
      }
    }
    if (missing > 1) {
      return {
        passed: false,
        feedback: `Bài viết (${wordCount} từ) mới đạt ${input.checkedCount}/${input.rubricPoints.length} ý trọng tâm. Cần bổ sung thêm ${missing} ý còn thiếu trong khung chấm điểm để không mất điểm khi đi thi.`,
      }
    }
    return {
      passed: true,
      feedback: `Đạt yêu cầu! Bài viết (${wordCount} từ) bao phủ ${input.checkedCount}/${input.rubricPoints.length} ý trọng tâm, lập luận rõ ràng.`,
    }
  },

  async reviewEssayDraft(input: {
    draft: string
    rubricPoints: string[]
    checkedCount: number
  }): Promise<string> {
    await delay(650)
    const wordCount = input.draft.trim().split(/\s+/).filter(Boolean).length
    if (wordCount < 25) {
      return `Bài viết hiện mới khoảng ${wordCount} từ — khá ngắn so với yêu cầu tự luận. Bạn nên triển khai thêm phần giải thích nguyên nhân và bổ sung ít nhất 1 ví dụ minh họa cụ thể cho các ý chưa đánh dấu.`
    }
    if (input.checkedCount < input.rubricPoints.length) {
      const missing = input.rubricPoints.length - input.checkedCount
      return `Bài làm có độ dài tốt (${wordCount} từ) và bố cục khá rõ. Hiện còn ${missing} ý trong khung chấm điểm chưa được tick — hãy rà lại đoạn thân bài và bổ sung thêm ví dụ hoặc câu kết luận để không bị trừ điểm ý.`
    }
    return `Rất tốt! Bài viết (${wordCount} từ) đã bao phủ đủ ${input.rubricPoints.length}/${input.rubricPoints.length} ý trọng tâm trong khung chấm điểm. Trước khi vào phòng thi, bạn chỉ cần rà lại độ súc tích ở câu mở bài và kết luận.`
  },

  async askTutor(input: {
    courseName: string
    documents: CourseDocument[]
    stages: StudyStage[]
    question: string
  }): Promise<string> {
    await delay(750)
    const docNote =
      input.documents.length > 0
        ? `Dựa trên ${input.documents.length} tài liệu đã tải lên của môn ${input.courseName}`
        : `Dựa trên cấu trúc lộ trình môn ${input.courseName}`

    const nextStage = input.stages.find((s) => !s.completed)
    const stageRef = nextStage
      ? ` (đặc biệt liên quan tới chặng “${nextStage.title}”)`
      : ''

    return `${docNote}${stageRef}, với câu hỏi “${input.question.trim()}”, bạn nên nắm chắc 3 điểm sau:\n\n1. Khái niệm cốt lõi: Xác định rõ định nghĩa và điều kiện áp dụng để tránh nhầm với các khái niệm lân cận.\n2. Cơ chế vận hành: Nối nguyên nhân dẫn đến kết quả theo từng bước ngắn thay vì học thuộc nguyên đoạn dài.\n3. Cách ghi điểm khi thi: Luôn kèm 1 ví dụ thực tế ngắn sau phần lý thuyết, sau đó chuyển sang tab Tạo Quiz để tự kiểm tra lại ngay.`
  },
}
