export interface RoomParticipant {
  id: string
  name: string
  subject: string
  isMuted: boolean
  isCameraOn: boolean
  isSelf?: boolean
  accentVariant: 'roadmap' | 'quiz' | 'essay' | 'focus'
}

export interface BannedParticipant {
  id: string
  name: string
  bannedAt: string
}

export interface RoomChatMessage {
  id: string
  senderName: string
  content: string
  timeLabel: string
  isSelf?: boolean
  isSystem?: boolean
}

export interface StudyRoom {
  id: string
  code: string
  name: string
  topic: string
  pomodoroLabel: string
  isCurrentUserHost: boolean
  participants: RoomParticipant[]
  bannedParticipants: BannedParticipant[]
  messages: RoomChatMessage[]
}

const INITIAL_ROOMS: StudyRoom[] = [
  {
    id: 'room-microecon',
    code: 'SL-2401',
    name: 'Phòng ôn Kinh tế & Tài chính (Im lặng)',
    topic: 'Kinh tế',
    pomodoroLabel: 'Đang tập trung 25/5',
    isCurrentUserHost: false,
    participants: [
      {
        id: 'p-1',
        name: 'Minh Thư',
        subject: 'Kinh tế vi mô',
        isMuted: true,
        isCameraOn: false,
        accentVariant: 'roadmap',
      },
      {
        id: 'p-2',
        name: 'Quốc Bảo',
        subject: 'Kinh tế vĩ mô',
        isMuted: true,
        isCameraOn: false,
        accentVariant: 'quiz',
      },
      {
        id: 'p-3',
        name: 'Ngọc Hân',
        subject: 'Tài chính doanh nghiệp',
        isMuted: true,
        isCameraOn: false,
        accentVariant: 'essay',
      },
    ],
    bannedParticipants: [],
    messages: [
      {
        id: 'm-1',
        senderName: 'Minh Thư',
        content: 'Chào mọi người, mình bắt đầu phiên 25 phút ôn Chương 3 nhé!',
        timeLabel: '19:00',
      },
      {
        id: 'm-2',
        senderName: 'Quốc Bảo',
        content: 'Okela, xong phiên nghỉ 5 phút trao đổi nhanh câu đồ thị AD-AS.',
        timeLabel: '19:02',
      },
    ],
  },
  {
    id: 'room-it-dsa',
    code: 'SL-3108',
    name: 'Phòng CNTT — Thuật toán & Cơ sở dữ liệu',
    topic: 'CNTT',
    pomodoroLabel: 'Đang tập trung 25/5',
    isCurrentUserHost: false,
    participants: [
      {
        id: 'p-4',
        name: 'Gia Huy',
        subject: 'Cấu trúc dữ liệu',
        isMuted: true,
        isCameraOn: false,
        accentVariant: 'quiz',
      },
      {
        id: 'p-5',
        name: 'Đức Anh',
        subject: 'SQL & Chuẩn hóa',
        isMuted: true,
        isCameraOn: false,
        accentVariant: 'focus',
      },
    ],
    bannedParticipants: [],
    messages: [
      {
        id: 'm-3',
        senderName: 'Gia Huy',
        content: 'Phòng giữ im lặng khi đồng hồ đang chạy nha mọi người.',
        timeLabel: '19:10',
      },
    ],
  },
  {
    id: 'room-general-exam',
    code: 'SL-5590',
    name: 'Ôn thi cuối kỳ chung — Mọi môn học',
    topic: 'Tổng hợp',
    pomodoroLabel: 'Đang tập trung 25/5',
    isCurrentUserHost: false,
    participants: [
      {
        id: 'p-6',
        name: 'Khánh Linh',
        subject: 'IELTS Writing Task 2',
        isMuted: true,
        isCameraOn: false,
        accentVariant: 'essay',
      },
      {
        id: 'p-7',
        name: 'Hoàng Nam',
        subject: 'Giải tích 1',
        isMuted: true,
        isCameraOn: false,
        accentVariant: 'roadmap',
      },
      {
        id: 'p-8',
        name: 'Thanh Mai',
        subject: 'Pháp luật đại cương',
        isMuted: true,
        isCameraOn: false,
        accentVariant: 'focus',
      },
      {
        id: 'p-9',
        name: 'Thảo Vy',
        subject: 'TOEIC Part 5 & 6',
        isMuted: true,
        isCameraOn: false,
        accentVariant: 'quiz',
      },
    ],
    bannedParticipants: [],
    messages: [
      {
        id: 'm-4',
        senderName: 'Hoàng Nam',
        content: 'Cố lên cả nhà, mục tiêu tối nay xong 2 chặng lộ trình!',
        timeLabel: '19:15',
      },
    ],
  },
]

function generateRoomCode(): string {
  const num = Math.floor(1000 + Math.random() * 9000)
  return `SL-${num}`
}

export function formatCurrentTimeLabel(): string {
  return new Intl.DateTimeFormat('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date())
}

export const studyRoomService = {
  getInitialRooms(): StudyRoom[] {
    return INITIAL_ROOMS
  },

  createCustomRoom(input: {
    name: string
    topic: string
    hostName: string
  }): StudyRoom {
    const code = generateRoomCode()
    const now = formatCurrentTimeLabel()
    return {
      id: `room_${Date.now()}`,
      code,
      name: input.name.trim(),
      topic: input.topic.trim() || 'Tổng hợp',
      pomodoroLabel: 'Đang tập trung 25/5',
      isCurrentUserHost: true,
      participants: [
        {
          id: `guest_1_${Date.now()}`,
          name: 'Tuấn Kiệt',
          subject: input.topic.trim() || 'Ôn thi học kỳ',
          isMuted: true,
          isCameraOn: false,
          accentVariant: 'quiz',
        },
        {
          id: `guest_2_${Date.now()}`,
          name: 'Lan Anh',
          subject: input.topic.trim() || 'Bài tập tự luận',
          isMuted: true,
          isCameraOn: false,
          accentVariant: 'essay',
        },
      ],
      bannedParticipants: [],
      messages: [
        {
          id: `m_welcome_${Date.now()}`,
          senderName: 'Hệ thống',
          content: `${input.hostName} đã tạo phòng với quyền Chủ phòng. Chia sẻ mã ${code} để mời thêm bạn học.`,
          timeLabel: now,
          isSystem: true,
        },
      ],
    }
  },
}
