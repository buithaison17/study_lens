import { useEffect, useRef, useState, type FormEvent } from 'react'
import { cn } from 'cn'
import {
  BanIcon,
  CheckIcon,
  CopyIcon,
  CrownIcon,
  MessageSquareIcon,
  MicIcon,
  MicOffIcon,
  MonitorOffIcon,
  MonitorUpIcon,
  PauseIcon,
  PhoneOffIcon,
  PlayIcon,
  SendIcon,
  Undo2Icon,
  UserXIcon,
  UsersIcon,
  VideoIcon,
  VideoOffIcon,
} from 'lucide-react'
import { Alert, AlertDescription } from '@/components/ui/alert'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from '@/components/ui/input-group'
import { Separator } from '@/components/ui/separator'
import {
  formatCurrentTimeLabel,
  type RoomChatMessage,
  type RoomParticipant,
  type StudyRoom,
} from '@/services/studyRoomService'

interface LiveMeetingRoomProps {
  room: StudyRoom
  userName: string
  userSubject: string
  onLeave: () => void
  onRecordFocusSession: () => void
  onKickParticipant: (
    roomId: string,
    participant: RoomParticipant,
    blockRejoin: boolean,
  ) => void
  onUnbanParticipant: (roomId: string, bannedId: string) => void
  onSendMessage: (roomId: string, message: RoomChatMessage) => void
}

const ACCENT_TILE_CLASS: Record<RoomParticipant['accentVariant'], string> = {
  roadmap: 'bg-pillar-roadmap-bg text-pillar-roadmap-fg',
  quiz: 'bg-pillar-quiz-bg text-pillar-quiz-fg',
  essay: 'bg-pillar-essay-bg text-pillar-essay-fg',
  focus: 'bg-bento-focus-bg text-bento-focus-fg',
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/)
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}

function formatClock(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60)
  const secs = totalSeconds % 60
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
}

export function LiveMeetingRoom({
  room,
  userName,
  userSubject,
  onLeave,
  onRecordFocusSession,
  onKickParticipant,
  onUnbanParticipant,
  onSendMessage,
}: LiveMeetingRoomProps) {
  const localVideoRef = useRef<HTMLVideoElement>(null)
  const cameraStreamRef = useRef<MediaStream | null>(null)
  const screenStreamRef = useRef<MediaStream | null>(null)

  const [isMicOn, setIsMicOn] = useState(false)
  const [isCameraOn, setIsCameraOn] = useState(false)
  const [isScreenSharing, setIsScreenSharing] = useState(false)
  const [mediaNotice, setMediaNotice] = useState<string | null>(null)

  const [sidePanel, setSidePanel] = useState<'none' | 'chat' | 'people'>('people')
  const [chatInput, setChatInput] = useState('')
  const [copiedCode, setCopiedCode] = useState(false)

  // Host kick + block confirmation state
  const [kickTarget, setKickTarget] = useState<RoomParticipant | null>(null)
  const [blockRejoin, setBlockRejoin] = useState(true)

  // Shared room Pomodoro timer
  const [secondsLeft, setSecondsLeft] = useState(25 * 60)
  const [timerRunning, setTimerRunning] = useState(true)

  const allParticipants: RoomParticipant[] = [
    {
      id: 'self',
      name: `${userName} (Bạn)`,
      subject: userSubject,
      isMuted: !isMicOn,
      isCameraOn,
      isSelf: true,
      accentVariant: 'roadmap',
    },
    ...room.participants,
  ]

  function stopStream(stream: MediaStream | null) {
    if (!stream) return
    for (const track of stream.getTracks()) {
      track.stop()
    }
  }

  useEffect(() => {
    return () => {
      stopStream(cameraStreamRef.current)
      stopStream(screenStreamRef.current)
    }
  }, [])

  useEffect(() => {
    if (!timerRunning) return
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setTimerRunning(false)
          onRecordFocusSession()
          return 0
        }
        return prev - 1
      })
    }, 1000)
    return () => window.clearInterval(timer)
  }, [timerRunning, onRecordFocusSession])

  async function toggleCamera() {
    setMediaNotice(null)
    if (isCameraOn) {
      stopStream(cameraStreamRef.current)
      cameraStreamRef.current = null
      if (localVideoRef.current && !isScreenSharing) {
        localVideoRef.current.srcObject = null
      }
      setIsCameraOn(false)
      return
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      setMediaNotice('Trình duyệt hiện tại chưa hỗ trợ bật Camera.')
      return
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true })
      cameraStreamRef.current = stream
      setIsCameraOn(true)
      if (localVideoRef.current && !isScreenSharing) {
        localVideoRef.current.srcObject = stream
      }
    } catch {
      setMediaNotice(
        'Không thể truy cập Camera (chưa cấp quyền hoặc máy không có camera). Hệ thống giữ hiển thị Avatar.',
      )
    }
  }

  async function toggleScreenShare() {
    setMediaNotice(null)
    if (isScreenSharing) {
      stopStream(screenStreamRef.current)
      screenStreamRef.current = null
      setIsScreenSharing(false)
      if (localVideoRef.current) {
        localVideoRef.current.srcObject = cameraStreamRef.current
      }
      return
    }

    if (!navigator.mediaDevices?.getDisplayMedia) {
      setMediaNotice('Trình duyệt hiện tại chưa hỗ trợ chia sẻ màn hình.')
      return
    }

    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: true,
      })
      screenStreamRef.current = stream
      setIsScreenSharing(true)
      if (localVideoRef.current) {
        localVideoRef.current.srcObject = stream
      }
      const [videoTrack] = stream.getVideoTracks()
      if (videoTrack) {
        videoTrack.onended = () => {
          screenStreamRef.current = null
          setIsScreenSharing(false)
          if (localVideoRef.current) {
            localVideoRef.current.srcObject = cameraStreamRef.current
          }
        }
      }
    } catch {
      setMediaNotice('Bạn đã hủy chia sẻ màn hình.')
    }
  }

  useEffect(() => {
    if (!localVideoRef.current) return
    if (isScreenSharing && screenStreamRef.current) {
      localVideoRef.current.srcObject = screenStreamRef.current
    } else if (isCameraOn && cameraStreamRef.current) {
      localVideoRef.current.srcObject = cameraStreamRef.current
    } else {
      localVideoRef.current.srcObject = null
    }
  }, [isCameraOn, isScreenSharing])

  function handleLeaveRoom() {
    stopStream(cameraStreamRef.current)
    stopStream(screenStreamRef.current)
    cameraStreamRef.current = null
    screenStreamRef.current = null
    onLeave()
  }

  async function handleCopyCode() {
    try {
      await navigator.clipboard.writeText(room.code)
      setCopiedCode(true)
      window.setTimeout(() => setCopiedCode(false), 2000)
    } catch {
      // Fallback ignored
    }
  }

  function handleSendChat(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const trimmed = chatInput.trim()
    if (!trimmed) return
    onSendMessage(room.id, {
      id: `msg_${Date.now()}`,
      senderName: userName,
      content: trimmed,
      timeLabel: formatCurrentTimeLabel(),
      isSelf: true,
    })
    setChatInput('')
  }

  function handleConfirmKick() {
    if (!kickTarget) return
    onKickParticipant(room.id, kickTarget, blockRejoin)
    setKickTarget(null)
    setBlockRejoin(true)
  }

  return (
    <>
      <div className="flex flex-col gap-4">
        {/* Room Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card px-5 py-3.5">
          <div className="flex min-w-0 flex-wrap items-center gap-2.5">
            <h2 className="truncate text-lg font-semibold text-foreground">
              {room.name}
            </h2>
            {room.isCurrentUserHost ? (
              <Badge className="bg-bento-streak-bg text-pillar-essay-fg hover:bg-bento-streak-bg">
                <CrownIcon className="mr-1 size-3" aria-hidden="true" />
                Chủ phòng
              </Badge>
            ) : null}
            <Button
              type="button"
              variant="outline"
              size="xs"
              className="bg-background font-mono text-xs"
              onClick={() => void handleCopyCode()}
            >
              {copiedCode ? (
                <CheckIcon data-icon="inline-start" aria-hidden="true" />
              ) : (
                <CopyIcon data-icon="inline-start" aria-hidden="true" />
              )}
              {copiedCode ? 'Đã sao chép' : room.code}
            </Button>
            <Badge className="bg-pillar-quiz-bg text-pillar-quiz-fg hover:bg-pillar-quiz-bg tabular-nums">
              <UsersIcon className="mr-1 size-3" aria-hidden="true" />
              {allParticipants.length} người
            </Badge>
          </div>

          {/* Shared Pomodoro bar */}
          <div className="flex items-center gap-2 rounded-full bg-bento-focus-bg px-3.5 py-1.5 text-xs text-bento-focus-fg">
            <span className="font-medium">Pomodoro chung</span>
            <span
              role="timer"
              aria-live="off"
              className="font-mono text-sm font-bold text-foreground tabular-nums"
            >
              {formatClock(secondsLeft)}
            </span>
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              aria-label={
                timerRunning ? 'Tạm dừng đồng hồ phòng' : 'Chạy đồng hồ phòng'
              }
              onClick={() => setTimerRunning((prev) => !prev)}
            >
              {timerRunning ? (
                <PauseIcon aria-hidden="true" />
              ) : (
                <PlayIcon aria-hidden="true" />
              )}
            </Button>
          </div>
        </div>

        {mediaNotice ? (
          <div className="auth-alert-enter">
            <Alert className="border-bento-streak-border bg-bento-streak-bg text-pillar-essay-fg">
              <AlertDescription className="text-pillar-essay-fg">
                {mediaNotice}
              </AlertDescription>
            </Alert>
          </div>
        ) : null}

        {/* Main Meeting Stage + Collapsible Side Panel */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Video / Avatar Grid */}
          <section
            aria-label="Lưới thành viên trong phòng học"
            className={cn(
              'grid grid-cols-1 gap-3.5 sm:grid-cols-2',
              sidePanel === 'none'
                ? 'lg:col-span-12 lg:grid-cols-3'
                : 'lg:col-span-8',
            )}
          >
            {allParticipants.map((participant) => {
              const showVideo =
                participant.isSelf && (isCameraOn || isScreenSharing)
              const canKick = room.isCurrentUserHost && !participant.isSelf

              return (
                <div
                  key={participant.id}
                  className={cn(
                    'relative flex aspect-video flex-col items-center justify-center overflow-hidden rounded-2xl border bg-card p-4',
                    participant.isSelf ? 'border-primary/40' : 'border-border',
                  )}
                >
                  {canKick ? (
                    <Button
                      type="button"
                      size="xs"
                      variant="ghost"
                      aria-label={`Đuổi ${participant.name} khỏi phòng`}
                      className="absolute top-3 right-3 z-10 rounded-full bg-card/90 text-xs text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                      onClick={() => {
                        setKickTarget(participant)
                        setBlockRejoin(true)
                      }}
                    >
                      <UserXIcon data-icon="inline-start" aria-hidden="true" />
                      Kick
                    </Button>
                  ) : null}

                  {showVideo ? (
                    <video
                      ref={localVideoRef}
                      autoPlay
                      muted
                      playsInline
                      className="h-full w-full rounded-xl object-cover"
                    />
                  ) : (
                    <div className="flex flex-col items-center gap-2.5 text-center">
                      <span
                        className={cn(
                          'flex size-16 items-center justify-center rounded-full text-lg font-bold',
                          ACCENT_TILE_CLASS[participant.accentVariant],
                        )}
                      >
                        {getInitials(participant.name)}
                      </span>
                      <div className="flex flex-col gap-0.5">
                        <span className="text-sm font-semibold text-foreground">
                          {participant.name}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          Đang ôn: {participant.subject}
                        </span>
                      </div>
                    </div>
                  )}

                  {/* Bottom Overlay Bar */}
                  <div className="absolute right-3 bottom-3 left-3 flex items-center justify-between gap-2">
                    <span className="truncate rounded-lg bg-foreground/80 px-2.5 py-1 text-xs font-medium text-background backdrop-blur-xs">
                      {participant.name}
                      {participant.isSelf && isScreenSharing
                        ? ' — Đang chia sẻ màn hình'
                        : ''}
                    </span>
                    <span
                      className={cn(
                        'flex size-7 shrink-0 items-center justify-center rounded-full',
                        participant.isMuted
                          ? 'bg-destructive/90 text-primary-foreground'
                          : 'bg-primary text-primary-foreground',
                      )}
                      aria-label={
                        participant.isMuted ? 'Đang tắt mic' : 'Đang bật mic'
                      }
                    >
                      {participant.isMuted ? (
                        <MicOffIcon className="size-3.5" aria-hidden="true" />
                      ) : (
                        <MicIcon className="size-3.5" aria-hidden="true" />
                      )}
                    </span>
                  </div>
                </div>
              )
            })}
          </section>

          {/* Right Side Panel: Chat or Participants (+ Banned list for Host) */}
          {sidePanel !== 'none' ? (
            <aside
              aria-label="Chat phòng và danh sách thành viên"
              className="flex h-[460px] flex-col rounded-2xl border border-border bg-card lg:col-span-4 lg:h-auto lg:min-h-[460px]"
            >
              <div className="flex items-center gap-1 border-b border-border p-2.5">
                <Button
                  type="button"
                  size="xs"
                  variant={sidePanel === 'chat' ? 'secondary' : 'ghost'}
                  className="flex-1 font-medium"
                  onClick={() => setSidePanel('chat')}
                >
                  <MessageSquareIcon data-icon="inline-start" aria-hidden="true" />
                  Chat phòng
                </Button>
                <Button
                  type="button"
                  size="xs"
                  variant={sidePanel === 'people' ? 'secondary' : 'ghost'}
                  className="flex-1 font-medium tabular-nums"
                  onClick={() => setSidePanel('people')}
                >
                  <UsersIcon data-icon="inline-start" aria-hidden="true" />
                  Thành viên ({allParticipants.length})
                </Button>
              </div>

              {sidePanel === 'chat' ? (
                <>
                  <div
                    className="flex flex-1 flex-col gap-2.5 overflow-y-auto p-4"
                    aria-live="polite"
                  >
                    {room.messages.map((msg) => (
                      <div
                        key={msg.id}
                        className={cn(
                          'flex max-w-[92%] flex-col gap-0.5 rounded-xl px-3 py-2 text-xs',
                          msg.isSystem
                            ? 'self-center bg-bento-streak-bg/70 text-center text-pillar-essay-fg'
                            : msg.isSelf
                              ? 'self-end bg-primary text-primary-foreground'
                              : 'self-start bg-muted text-foreground',
                        )}
                      >
                        {!msg.isSystem ? (
                          <div className="flex items-center justify-between gap-3 text-[10px] opacity-80">
                            <span className="font-semibold">
                              {msg.senderName}
                            </span>
                            <span className="tabular-nums">{msg.timeLabel}</span>
                          </div>
                        ) : null}
                        <p className="leading-relaxed">{msg.content}</p>
                      </div>
                    ))}
                  </div>

                  <form
                    onSubmit={handleSendChat}
                    className="border-t border-border p-3"
                  >
                    <InputGroup className="h-10 bg-background">
                      <InputGroupInput
                        aria-label="Nhắn tin trong phòng học"
                        value={chatInput}
                        placeholder="Gửi lời nhắn cho cả phòng…"
                        className="h-full px-3 text-xs"
                        onChange={(e) => setChatInput(e.target.value)}
                      />
                      <InputGroupAddon align="inline-end">
                        <InputGroupButton
                          type="submit"
                          size="icon-xs"
                          variant="default"
                          disabled={!chatInput.trim()}
                          aria-label="Gửi tin nhắn"
                        >
                          <SendIcon aria-hidden="true" />
                        </InputGroupButton>
                      </InputGroupAddon>
                    </InputGroup>
                  </form>
                </>
              ) : (
                <div className="flex flex-1 flex-col justify-between overflow-y-auto p-3">
                  <ul className="flex flex-col divide-y divide-border">
                    {allParticipants.map((p) => {
                      const canKick = room.isCurrentUserHost && !p.isSelf
                      return (
                        <li
                          key={p.id}
                          className="flex items-center justify-between gap-2 py-2.5"
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            <span
                              className={cn(
                                'flex size-8 shrink-0 items-center justify-center rounded-full text-xs font-bold',
                                ACCENT_TILE_CLASS[p.accentVariant],
                              )}
                            >
                              {getInitials(p.name)}
                            </span>
                            <div className="flex min-w-0 flex-col">
                              <span className="truncate text-xs font-semibold text-foreground">
                                {p.name}
                              </span>
                              <span className="truncate text-[11px] text-muted-foreground">
                                {p.subject}
                              </span>
                            </div>
                          </div>

                          <div className="flex shrink-0 items-center gap-1.5">
                            {canKick ? (
                              <Button
                                type="button"
                                variant="ghost"
                                size="xs"
                                aria-label={`Kick ${p.name}`}
                                className="text-xs text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                                onClick={() => {
                                  setKickTarget(p)
                                  setBlockRejoin(true)
                                }}
                              >
                                <UserXIcon
                                  data-icon="inline-start"
                                  aria-hidden="true"
                                />
                                Kick
                              </Button>
                            ) : p.isMuted ? (
                              <MicOffIcon
                                className="size-3.5 text-muted-foreground"
                                aria-hidden="true"
                              />
                            ) : (
                              <MicIcon
                                className="size-3.5 text-primary"
                                aria-hidden="true"
                              />
                            )}
                          </div>
                        </li>
                      )
                    })}
                  </ul>

                  {/* Banned list visible to host */}
                  {room.isCurrentUserHost &&
                  room.bannedParticipants.length > 0 ? (
                    <div className="mt-4 flex flex-col gap-2 border-t border-border pt-3">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-destructive">
                        <BanIcon className="size-3.5" aria-hidden="true" />
                        Đã chặn tham gia lại ({room.bannedParticipants.length})
                      </span>
                      <ul className="flex flex-col gap-1.5">
                        {room.bannedParticipants.map((b) => (
                          <li
                            key={b.id}
                            className="flex items-center justify-between gap-2 rounded-lg bg-destructive/5 px-2.5 py-1.5 text-xs"
                          >
                            <span className="truncate font-medium text-foreground">
                              {b.name}
                            </span>
                            <Button
                              type="button"
                              variant="ghost"
                              size="xs"
                              className="h-6 px-2 text-[11px] text-primary"
                              onClick={() => onUnbanParticipant(room.id, b.id)}
                            >
                              <Undo2Icon
                                data-icon="inline-start"
                                aria-hidden="true"
                              />
                              Gỡ chặn
                            </Button>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}
                </div>
              )}
            </aside>
          ) : null}
        </div>

        {/* Google Meet-style Bottom Control Dock */}
        <div
          role="toolbar"
          aria-label="Thanh điều khiển phòng học"
          className="flex flex-wrap items-center justify-center gap-2.5 rounded-2xl border border-border bg-card px-4 py-3"
        >
          <Button
            type="button"
            size="lg"
            variant={isMicOn ? 'secondary' : 'outline'}
            aria-pressed={isMicOn}
            aria-label={isMicOn ? 'Tắt micro' : 'Bật micro'}
            className={cn(
              'auth-pressable h-11 rounded-full px-4',
              !isMicOn && 'bg-background',
            )}
            onClick={() => setIsMicOn((prev) => !prev)}
          >
            {isMicOn ? (
              <MicIcon data-icon="inline-start" aria-hidden="true" />
            ) : (
              <MicOffIcon data-icon="inline-start" aria-hidden="true" />
            )}
            {isMicOn ? 'Đang bật Mic' : 'Tắt Mic'}
          </Button>

          <Button
            type="button"
            size="lg"
            variant={isCameraOn ? 'secondary' : 'outline'}
            aria-pressed={isCameraOn}
            aria-label={isCameraOn ? 'Tắt camera' : 'Bật camera'}
            className={cn(
              'auth-pressable h-11 rounded-full px-4',
              !isCameraOn && 'bg-background',
            )}
            onClick={() => void toggleCamera()}
          >
            {isCameraOn ? (
              <VideoIcon data-icon="inline-start" aria-hidden="true" />
            ) : (
              <VideoOffIcon data-icon="inline-start" aria-hidden="true" />
            )}
            {isCameraOn ? 'Đang bật Cam' : 'Bật Cam'}
          </Button>

          <Button
            type="button"
            size="lg"
            variant={isScreenSharing ? 'secondary' : 'outline'}
            aria-pressed={isScreenSharing}
            aria-label={
              isScreenSharing ? 'Dừng chia sẻ màn hình' : 'Chia sẻ màn hình'
            }
            className={cn(
              'auth-pressable h-11 rounded-full px-4',
              !isScreenSharing && 'bg-background',
            )}
            onClick={() => void toggleScreenShare()}
          >
            {isScreenSharing ? (
              <MonitorOffIcon data-icon="inline-start" aria-hidden="true" />
            ) : (
              <MonitorUpIcon data-icon="inline-start" aria-hidden="true" />
            )}
            {isScreenSharing ? 'Dừng chia sẻ' : 'Chia sẻ màn hình'}
          </Button>

          <Separator orientation="vertical" className="hidden h-6 sm:block" />

          <Button
            type="button"
            size="lg"
            variant={sidePanel !== 'none' ? 'secondary' : 'outline'}
            aria-pressed={sidePanel !== 'none'}
            className={cn(
              'auth-pressable h-11 rounded-full px-4',
              sidePanel === 'none' && 'bg-background',
            )}
            onClick={() =>
              setSidePanel((prev) => (prev === 'none' ? 'people' : 'none'))
            }
          >
            <UsersIcon data-icon="inline-start" aria-hidden="true" />
            Thành viên &amp; Chat
          </Button>

          <Button
            type="button"
            size="lg"
            variant="destructive"
            className="auth-pressable h-11 rounded-full bg-destructive px-5 font-medium text-primary-foreground hover:bg-destructive/90"
            onClick={handleLeaveRoom}
          >
            <PhoneOffIcon data-icon="inline-start" aria-hidden="true" />
            Rời phòng
          </Button>
        </div>
      </div>

      {/* Host Kick & Block Confirmation Dialog */}
      <AlertDialog
        open={Boolean(kickTarget)}
        onOpenChange={(open) => {
          if (!open) setKickTarget(null)
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Đuổi &ldquo;{kickTarget?.name}&rdquo; khỏi phòng học?
            </AlertDialogTitle>
            <AlertDialogDescription>
              Thành viên này sẽ lập tức bị mời ra khỏi phòng học hiện tại.
            </AlertDialogDescription>
          </AlertDialogHeader>

          <div className="flex items-start gap-2.5 rounded-xl border border-border bg-muted/40 p-3">
            <Checkbox
              id="kick-block-rejoin"
              checked={blockRejoin}
              className="mt-0.5"
              onCheckedChange={(val) => setBlockRejoin(Boolean(val))}
            />
            <label
              htmlFor="kick-block-rejoin"
              className="cursor-pointer text-xs leading-relaxed text-foreground"
            >
              <span className="font-semibold">
                Chặn không cho tham gia lại phòng này
              </span>
              <span className="block text-muted-foreground">
                Người bị chặn sẽ không thể dùng mã phòng để vào lại cho đến khi chủ
                phòng gỡ chặn.
              </span>
            </label>
          </div>

          <AlertDialogFooter>
            <AlertDialogCancel>Hủy</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={handleConfirmKick}>
              {blockRejoin ? 'Kick & Chặn vào lại' : 'Kick khỏi phòng'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
