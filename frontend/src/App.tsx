import type { ReactNode } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { CourseDetailPage } from '@/pages/CourseDetailPage'
import { DashboardPage } from '@/pages/DashboardPage'
import { EssayTakePage } from '@/pages/EssayTakePage'
import { ForgotPasswordPage } from '@/pages/ForgotPasswordPage'
import { LibraryPage } from '@/pages/LibraryPage'
import { LoginPage } from '@/pages/LoginPage'
import { QuizTakePage } from '@/pages/QuizTakePage'
import { RegisterPage } from '@/pages/RegisterPage'
import { StageLessonPage } from '@/pages/StageLessonPage'
import { StudyWithMePage } from '@/pages/StudyWithMePage'
import { authService } from '@/services/authService'

function RequireAuth({ children }: { children: ReactNode }) {
  const user = authService.getCurrentUser()
  if (!user) {
    return <Navigate to="/login" replace />
  }
  return children
}

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route
          path="/"
          element={
            <RequireAuth>
              <DashboardPage />
            </RequireAuth>
          }
        />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/dashboard" element={<Navigate to="/" replace />} />
        <Route
          path="/library"
          element={
            <RequireAuth>
              <LibraryPage />
            </RequireAuth>
          }
        />
        <Route
          path="/study-with-me"
          element={
            <RequireAuth>
              <StudyWithMePage />
            </RequireAuth>
          }
        />
        <Route
          path="/courses/:courseId"
          element={
            <RequireAuth>
              <CourseDetailPage />
            </RequireAuth>
          }
        />
        <Route
          path="/courses/:courseId/stage/:stageId"
          element={
            <RequireAuth>
              <StageLessonPage />
            </RequireAuth>
          }
        />
        <Route
          path="/courses/:courseId/quiz"
          element={
            <RequireAuth>
              <QuizTakePage />
            </RequireAuth>
          }
        />
        <Route
          path="/courses/:courseId/essay"
          element={
            <RequireAuth>
              <EssayTakePage />
            </RequireAuth>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}

export default App
