import { useEffect, type ReactNode } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { Spinner } from '@/components/ui/spinner'
import { Toaster } from '@/components/ui/sonner'
import { CourseDetailPage } from '@/pages/CourseDetailPage'
import { DashboardPage } from '@/pages/DashboardPage'
import { EssayTakePage } from '@/pages/EssayTakePage'
import { ForgotPasswordPage } from '@/pages/ForgotPasswordPage'
import { LibraryPage } from '@/pages/LibraryPage'
import { LoginPage } from '@/pages/LoginPage'
import { QuizTakePage } from '@/pages/QuizTakePage'
import { RegisterPage } from '@/pages/RegisterPage'
import { ResetPasswordPage } from '@/pages/ResetPasswordPage'
import { StageLessonPage } from '@/pages/StageLessonPage'
import { StudyWithMePage } from '@/pages/StudyWithMePage'
import { useAuthStore } from '@/stores/useAuthStore'

function RequireAuth({ children }: { children: ReactNode }) {
  const user = useAuthStore((s) => s.user)
  const isChecking = useAuthStore((s) => s.isChecking)
  const verifySession = useAuthStore((s) => s.verifySession)

  useEffect(() => {
    void verifySession()
  }, [verifySession])

  if (isChecking) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="flex items-center gap-2.5 text-sm text-muted-foreground">
          <Spinner className="size-4" />
          <span>Đang kiểm tra phiên đăng nhập…</span>
        </div>
      </div>
    )
  }

  return user ? children : <Navigate to="/login" replace />
}

export function App() {
  return (
    <BrowserRouter>
      <Toaster />
      <Routes>
        <Route path="/" element={<RequireAuth><DashboardPage /></RequireAuth>} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route path="/dashboard" element={<Navigate to="/" replace />} />
        <Route path="/library" element={<RequireAuth><LibraryPage /></RequireAuth>} />
        <Route path="/study-with-me" element={<RequireAuth><StudyWithMePage /></RequireAuth>} />
        <Route path="/courses/:courseId" element={<RequireAuth><CourseDetailPage /></RequireAuth>} />
        <Route path="/courses/:courseId/stage/:stageId" element={<RequireAuth><StageLessonPage /></RequireAuth>} />
        <Route path="/courses/:courseId/quiz" element={<RequireAuth><QuizTakePage /></RequireAuth>} />
        <Route path="/courses/:courseId/essay" element={<RequireAuth><EssayTakePage /></RequireAuth>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}

export default App
