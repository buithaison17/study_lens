import { useState, type FormEvent } from 'react'
import { KeyRoundIcon, PlusIcon, UsersIcon, VideoIcon } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Field, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from '@/components/ui/input-group'
import type { StudyRoom } from '@/services/studyRoomService'

interface RoomLobbyViewProps {
  rooms: StudyRoom[]
  onJoinRoom: (room: StudyRoom) => void
  onCreateRoom: (input: { name: string; topic: string }) => void
}

export function RoomLobbyView({
  rooms,
  onJoinRoom,
  onCreateRoom,
}: RoomLobbyViewProps) {
  const [roomName, setRoomName] = useState('')
  const [roomTopic, setRoomTopic] = useState('')
  const [createError, setCreateError] = useState<string | undefined>(undefined)

  const [joinCode, setJoinCode] = useState('')
  const [joinError, setJoinError] = useState<string | undefined>(undefined)

  function handleCreateSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!roomName.trim()) {
      setCreateError('Vui lòng nhập tên phòng học (ví dụ: Ôn thi Giải tích 1).')
      return
    }
    onCreateRoom({ name: roomName.trim(), topic: roomTopic.trim() || 'Tổng hợp' })
    setRoomName('')
    setRoomTopic('')
    setCreateError(undefined)
  }

  function handleJoinByCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const normalized = joinCode.trim().toUpperCase()
    if (!normalized) {
      setJoinError('Nhập mã phòng (ví dụ: SL-2401).')
      return
    }
    const matched = rooms.find((r) => r.code.toUpperCase() === normalized)
    if (!matched) {
      setJoinError(`Không tìm thấy phòng có mã “${normalized}”. Hãy kiểm tra lại mã.`)
      return
    }
    setJoinError(undefined)
    onJoinRoom(matched)
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Top Action Bento: Create Room + Join by Code */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <section
          aria-label="Tạo phòng học nhóm mới"
          className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-5 sm:p-6 lg:col-span-7"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex flex-col gap-1">
              <h2 className="text-xl font-semibold text-foreground">
                Tạo phòng học mới
              </h2>
              <p className="text-xs text-muted-foreground">
                Tạo phòng riêng có mã mời để bạn bè cùng vào bật cam/mic học chung
                theo đồng hồ Pomodoro.
              </p>
            </div>
            <span
              className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-pillar-quiz-bg text-pillar-quiz-fg"
              aria-hidden="true"
            >
              <VideoIcon className="size-5" />
            </span>
          </div>

          <form onSubmit={handleCreateSubmit} noValidate className="flex flex-col gap-4">
            <FieldGroup className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field data-invalid={Boolean(createError) || undefined}>
                <FieldLabel htmlFor="new-room-name">Tên phòng học</FieldLabel>
                <Input
                  id="new-room-name"
                  value={roomName}
                  placeholder="Ôn thi cuối kỳ Kinh tế vi mô…"
                  aria-invalid={Boolean(createError) || undefined}
                  className="h-10 bg-background px-3"
                  onChange={(e) => {
                    setRoomName(e.target.value)
                    if (createError) setCreateError(undefined)
                  }}
                />
                {createError ? <FieldError>{createError}</FieldError> : null}
              </Field>

              <Field>
                <FieldLabel htmlFor="new-room-topic">Chủ đề / Ngành học</FieldLabel>
                <Input
                  id="new-room-topic"
                  value={roomTopic}
                  placeholder="Kinh tế, CNTT, Toán…"
                  className="h-10 bg-background px-3"
                  onChange={(e) => setRoomTopic(e.target.value)}
                />
              </Field>
            </FieldGroup>

            <Button
              type="submit"
              className="auth-pressable w-fit bg-pillar-quiz-fg font-medium text-primary-foreground hover:bg-pillar-quiz-fg/90"
            >
              <PlusIcon data-icon="inline-start" aria-hidden="true" />
              Tạo &amp; vào phòng ngay
            </Button>
          </form>
        </section>

        <section
          aria-label="Tham gia bằng mã phòng"
          className="flex flex-col justify-between gap-4 rounded-2xl border border-bento-focus-fg/15 bg-bento-focus-bg/65 p-5 sm:p-6 lg:col-span-5"
        >
          <div className="flex flex-col gap-1">
            <h2 className="text-xl font-semibold text-bento-focus-fg">
              Tham gia bằng mã phòng
            </h2>
            <p className="text-xs leading-relaxed text-bento-focus-fg/85">
              Nhập mã phòng bạn nhận được (ví dụ: <span className="font-semibold">SL-2401</span>)
              để vào học ngay cùng nhóm.
            </p>
          </div>

          <form onSubmit={handleJoinByCode} noValidate className="flex flex-col gap-2">
            <Field data-invalid={Boolean(joinError) || undefined}>
              <InputGroup className="h-11 bg-card">
                <InputGroupAddon align="inline-start">
                  <KeyRoundIcon
                    className="size-4 text-muted-foreground"
                    aria-hidden="true"
                  />
                </InputGroupAddon>
                <InputGroupInput
                  aria-label="Nhập mã phòng học"
                  value={joinCode}
                  placeholder="SL-2401…"
                  aria-invalid={Boolean(joinError) || undefined}
                  className="h-full uppercase"
                  onChange={(e) => {
                    setJoinCode(e.target.value)
                    if (joinError) setJoinError(undefined)
                  }}
                />
                <InputGroupAddon align="inline-end">
                  <InputGroupButton type="submit" variant="default" size="sm">
                    Vào phòng
                  </InputGroupButton>
                </InputGroupAddon>
              </InputGroup>
              {joinError ? <FieldError>{joinError}</FieldError> : null}
            </Field>
          </form>
        </section>
      </div>

      {/* Open Community Study Rooms */}
      <section aria-label="Các phòng học đang mở" className="flex flex-col gap-3.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-2xl font-semibold text-foreground">
            Phòng học đang mở
          </h2>
          <span className="text-xs text-muted-foreground tabular-nums">
            {rooms.length} phòng đang hoạt động
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {rooms.map((room) => (
            <article
              key={room.id}
              className="bento-tile-hover flex flex-col justify-between gap-4 rounded-2xl border border-border bg-card p-5"
            >
              <div className="flex flex-col gap-2.5">
                <div className="flex items-center justify-between gap-2">
                  <Badge className="bg-pillar-quiz-bg text-pillar-quiz-fg hover:bg-pillar-quiz-bg">
                    {room.topic}
                  </Badge>
                  <span className="rounded-md bg-muted px-2 py-0.5 font-mono text-xs font-medium text-foreground">
                    {room.code}
                  </span>
                </div>

                <h3 className="text-base font-semibold leading-snug text-foreground">
                  {room.name}
                </h3>

                <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground tabular-nums">
                  <span className="inline-flex items-center gap-1 font-medium text-foreground">
                    <UsersIcon className="size-3.5 text-primary" aria-hidden="true" />
                    {room.participants.length} người đang học
                  </span>
                  <span>{room.pomodoroLabel}</span>
                </div>
              </div>

              <Button
                type="button"
                size="sm"
                className="auth-pressable w-full font-medium"
                onClick={() => onJoinRoom(room)}
              >
                <VideoIcon data-icon="inline-start" aria-hidden="true" />
                Tham gia phòng
              </Button>
            </article>
          ))}
        </div>
      </section>
    </div>
  )
}
