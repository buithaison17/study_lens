import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { cn } from 'cn'
import { DashboardShell } from '@/components/dashboard/DashboardShell'
import { LiveMeetingRoom } from '@/components/study-with-me/LiveMeetingRoom'
import { RoomLobbyView } from '@/components/study-with-me/RoomLobbyView'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { buttonVariants } from '@/components/ui/button'
import {
  formatCurrentTimeLabel,
  studyRoomService,
  type RoomChatMessage,
  type RoomParticipant,
  type StudyRoom,
} from '@/services/studyRoomService'
import { studyService, type StudyWorkspaceData } from '@/services/studyService'
import { useAuthStore } from '@/stores/useAuthStore'

export function StudyWithMePage() {
  const user = useAuthStore((s) => s.user)
  const userName = user?.fullName ?? 'Bạn học'

  const [workspace, setWorkspace] = useState<StudyWorkspaceData>({
    subjects: [],
    activeDates: [],
  })

  useEffect(() => {
    let active = true
    studyService
      .getWorkspace()
      .then((data) => {
        if (active) setWorkspace(data)
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [])
  const [rooms, setRooms] = useState<StudyRoom[]>(() =>
    studyRoomService.getInitialRooms(),
  )
  const [activeRoomId, setActiveRoomId] = useState<string | null>(null)
  const [joinBlockedMessage, setJoinBlockedMessage] = useState<string | null>(
    null,
  )

  const activeRoom = rooms.find((r) => r.id === activeRoomId) ?? null

  function handleJoinRoom(room: StudyRoom) {
    const isBanned = room.bannedParticipants.some(
      (b) => b.name.toLowerCase() === userName.toLowerCase(),
    )
    if (isBanned) {
      setJoinBlockedMessage(
        `Bạn đã bị chủ phòng chặn tham gia lại phòng “${room.name}” (${room.code}).`,
      )
      return
    }
    setJoinBlockedMessage(null)
    setActiveRoomId(room.id)
  }

  function handleCreateRoom(input: { name: string; topic: string }) {
    const created = studyRoomService.createCustomRoom({
      name: input.name,
      topic: input.topic,
      hostName: userName,
    })
    setRooms((prev) => [created, ...prev])
    setJoinBlockedMessage(null)
    setActiveRoomId(created.id)
  }

  function handleKickParticipant(
    roomId: string,
    participant: RoomParticipant,
    blockRejoin: boolean,
  ) {
    const now = formatCurrentTimeLabel()
    setRooms((prev) =>
      prev.map((room) => {
        if (room.id !== roomId) return room
        const nextBanned = blockRejoin
          ? [
            ...room.bannedParticipants,
            {
              id: participant.id,
              name: participant.name,
              bannedAt: now,
            },
          ]
          : room.bannedParticipants

        const systemMsg: RoomChatMessage = {
          id: `sys_kick_${Date.now()}`,
          senderName: 'Hệ thống',
          content: blockRejoin
            ? `Chủ phòng đã mời ${participant.name} ra khỏi phòng và chặn không cho tham gia lại.`
            : `Chủ phòng đã mời ${participant.name} ra khỏi phòng.`,
          timeLabel: now,
          isSystem: true,
        }

        return {
          ...room,
          participants: room.participants.filter((p) => p.id !== participant.id),
          bannedParticipants: nextBanned,
          messages: [...room.messages, systemMsg],
        }
      }),
    )
  }

  function handleUnbanParticipant(roomId: string, bannedId: string) {
    const now = formatCurrentTimeLabel()
    setRooms((prev) =>
      prev.map((room) => {
        if (room.id !== roomId) return room
        const target = room.bannedParticipants.find((b) => b.id === bannedId)
        const systemMsg: RoomChatMessage | null = target
          ? {
            id: `sys_unban_${Date.now()}`,
            senderName: 'Hệ thống',
            content: `Chủ phòng đã gỡ chặn cho ${target.name}.`,
            timeLabel: now,
            isSystem: true,
          }
          : null

        return {
          ...room,
          bannedParticipants: room.bannedParticipants.filter(
            (b) => b.id !== bannedId,
          ),
          messages: systemMsg ? [...room.messages, systemMsg] : room.messages,
        }
      }),
    )
  }

  function handleSendMessage(roomId: string, message: RoomChatMessage) {
    setRooms((prev) =>
      prev.map((room) =>
        room.id === roomId
          ? { ...room, messages: [...room.messages, message] }
          : room,
      ),
    )
  }

  const primarySubjectName =
    workspace.subjects[0]?.name ?? 'Tự học theo mục tiêu'

  return (
    <DashboardShell>
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-3xl font-semibold text-foreground sm:text-4xl">
            Học cùng tôi
          </h1>
          <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
            Tạo phòng riêng có mã mời (với quyền Chủ phòng quản lý thành viên) hoặc
            tham gia phòng học nhóm nhiều người.
          </p>
        </div>

        <Link
          to="/"
          className={cn(
            buttonVariants({ variant: 'outline', size: 'sm' }),
            'auth-pressable rounded-full bg-card px-4 font-medium',
          )}
        >
          Về Dashboard
        </Link>
      </header>

      {joinBlockedMessage ? (
        <div className="auth-alert-enter">
          <Alert variant="destructive" className="border-destructive/40 bg-destructive/5">
            <AlertTitle>Không thể tham gia phòng</AlertTitle>
            <AlertDescription>{joinBlockedMessage}</AlertDescription>
          </Alert>
        </div>
      ) : null}

      {activeRoom ? (
        <LiveMeetingRoom
          key={activeRoom.id}
          room={activeRoom}
          userName={userName}
          userSubject={primarySubjectName}
          onLeave={() => setActiveRoomId(null)}
          onRecordFocusSession={() => {
            void studyService.recordFocusSession().then((activeDates) =>
              setWorkspace((prev) => ({ ...prev, activeDates })),
            )
          }}
          onKickParticipant={handleKickParticipant}
          onUnbanParticipant={handleUnbanParticipant}
          onSendMessage={handleSendMessage}
        />
      ) : (
        <RoomLobbyView
          rooms={rooms}
          onJoinRoom={handleJoinRoom}
          onCreateRoom={handleCreateRoom}
        />
      )}
    </DashboardShell>
  )
}
