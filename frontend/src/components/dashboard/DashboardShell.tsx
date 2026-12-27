import { useState, type ReactNode } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { cn } from 'cn'
import {
  BookOpenIcon,
  LayoutDashboardIcon,
  LogOutIcon,
  MenuIcon,
  PlusIcon,
  RouteIcon,
  UsersIcon,
} from 'lucide-react'
import { StudyLensLogo } from '@/components/auth/StudyLensLogo'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { authService } from '@/services/authService'

interface DashboardShellProps {
  children: ReactNode
  onCreateSubject?: () => void
}

const STUDY_NAV_ITEMS = [
  {
    label: 'Tổng quan',
    to: '/',
    matchPath: '/',
    matchView: null,
    icon: LayoutDashboardIcon,
    activeClass: 'bg-pillar-roadmap-bg text-pillar-roadmap-fg',
  },
  {
    label: 'Môn học & Lộ trình',
    to: '/?view=subjects',
    matchPath: '/',
    matchView: 'subjects',
    icon: RouteIcon,
    activeClass: 'bg-pillar-roadmap-bg text-pillar-roadmap-fg',
  },
] as const

const EXPLORE_NAV_ITEMS = [
  {
    label: 'Thư viện',
    to: '/library',
    matchPath: '/library',
    icon: BookOpenIcon,
    activeClass: 'bg-bento-library-bg text-bento-library-fg',
  },
  {
    label: 'Học cùng tôi',
    to: '/study-with-me',
    matchPath: '/study-with-me',
    icon: UsersIcon,
    activeClass: 'bg-bento-focus-bg text-bento-focus-fg',
  },
] as const

function getInitials(name?: string): string {
  if (!name) return 'SL'
  const parts = name.trim().split(/\s+/)
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}

export function DashboardShell({
  children,
  onCreateSubject,
}: DashboardShellProps) {
  const location = useLocation()
  const navigate = useNavigate()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const user = authService.getCurrentUser()

  const searchParams = new URLSearchParams(location.search)
  const currentView = searchParams.get('view')

  function handleLogout() {
    authService.logout()
    navigate('/login', { replace: true })
  }

  function handleCreateClick(closeDrawer?: () => void) {
    closeDrawer?.()
    if (onCreateSubject) {
      onCreateSubject()
    } else {
      navigate('/?create=1')
    }
  }

  function isStudyItemActive(matchPath: string, matchView: string | null) {
    if (location.pathname !== matchPath) return false
    if (matchView === null) {
      return !currentView || currentView === 'overview'
    }
    return currentView === matchView
  }

  return (
    <div className="auth-canvas flex min-h-dvh text-foreground">
      <a
        href="#dashboard-main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50 focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-primary-foreground"
      >
        Chuyển tới nội dung chính
      </a>

      {/* Desktop Spacer + Hover-Expandable Sidebar (Zero layout shift on hover) */}
      <div className="relative hidden w-[72px] shrink-0 lg:block">
        <aside
          aria-label="Thanh điều hướng StudyLens"
          className="group/sidebar fixed inset-y-0 left-0 z-30 flex w-[72px] flex-col justify-between overflow-x-hidden overflow-y-auto border-r border-border bg-card/95 py-4 backdrop-blur-sm transition-[width,box-shadow] duration-200 ease-out hover:w-64 hover:shadow-lg has-[:focus-visible]:w-64 has-[:focus-visible]:shadow-lg motion-reduce:transition-none"
        >
          <div className="flex flex-col gap-3 px-4">
            <Link
              to="/"
              aria-label="StudyLens Dashboard"
              onClick={(e) => e.currentTarget.blur()}
              className="flex h-10 items-center gap-2.5 overflow-hidden rounded-xl focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <StudyLensLogo showWordmark={false} className="shrink-0" />
              <span
                translate="no"
                className="whitespace-nowrap text-lg font-bold tracking-tight text-foreground opacity-0 transition-opacity duration-150 group-hover/sidebar:opacity-100 group-has-[:focus-visible]/sidebar:opacity-100"
              >
                StudyLens
              </span>
            </Link>

            <Button
              type="button"
              aria-label="Tạo môn học mới"
              className="auth-pressable flex h-10 w-full items-center justify-start gap-2.5 overflow-hidden rounded-xl px-2.5 font-medium"
              onClick={(e) => {
                e.currentTarget.blur()
                handleCreateClick()
              }}
            >
              <PlusIcon className="size-5 shrink-0" aria-hidden="true" />
              <span className="whitespace-nowrap text-sm opacity-0 transition-opacity duration-150 group-hover/sidebar:opacity-100 group-has-[:focus-visible]/sidebar:opacity-100">
                Tạo môn học mới
              </span>
            </Button>

            <Separator className="my-1" />

            <nav
              aria-label="Điều hướng học tập"
              className="flex flex-col gap-1.5"
            >
              <span className="h-4 overflow-hidden px-2.5 text-[11px] font-medium whitespace-nowrap text-muted-foreground opacity-0 transition-opacity duration-150 group-hover/sidebar:opacity-100 group-has-[:focus-visible]/sidebar:opacity-100">
                Học tập của tôi
              </span>

              {STUDY_NAV_ITEMS.map((item) => {
                const Icon = item.icon
                const active = isStudyItemActive(item.matchPath, item.matchView)
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    aria-label={item.label}
                    aria-current={active ? 'page' : undefined}
                    onClick={(e) => e.currentTarget.blur()}
                    className={cn(
                      'flex h-10 items-center gap-3 overflow-hidden rounded-xl px-2.5 text-sm font-medium focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
                      active
                        ? item.activeClass
                        : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                    )}
                  >
                    <Icon className="size-5 shrink-0" aria-hidden="true" />
                    <span className="whitespace-nowrap opacity-0 transition-opacity duration-150 group-hover/sidebar:opacity-100 group-has-[:focus-visible]/sidebar:opacity-100">
                      {item.label}
                    </span>
                  </Link>
                )
              })}

              <Separator className="my-1.5" />

              <span className="h-4 overflow-hidden px-2.5 text-[11px] font-medium whitespace-nowrap text-muted-foreground opacity-0 transition-opacity duration-150 group-hover/sidebar:opacity-100 group-has-[:focus-visible]/sidebar:opacity-100">
                Khám phá &amp; đồng hành
              </span>

              {EXPLORE_NAV_ITEMS.map((item) => {
                const Icon = item.icon
                const active = location.pathname === item.matchPath
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    aria-label={item.label}
                    aria-current={active ? 'page' : undefined}
                    onClick={(e) => e.currentTarget.blur()}
                    className={cn(
                      'flex h-10 items-center gap-3 overflow-hidden rounded-xl px-2.5 text-sm font-medium focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
                      active
                        ? item.activeClass
                        : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                    )}
                  >
                    <Icon className="size-5 shrink-0" aria-hidden="true" />
                    <span className="whitespace-nowrap opacity-0 transition-opacity duration-150 group-hover/sidebar:opacity-100 group-has-[:focus-visible]/sidebar:opacity-100">
                      {item.label}
                    </span>
                  </Link>
                )
              })}
            </nav>
          </div>

          <div className="flex flex-col gap-2.5 px-4 pt-4">
            <Separator />
            {user ? (
              <div className="flex items-center gap-2.5 overflow-hidden px-0.5 py-1">
                <span
                  aria-hidden="true"
                  className="flex size-9 shrink-0 items-center justify-center rounded-full bg-pillar-roadmap-bg text-xs font-bold text-pillar-roadmap-fg"
                >
                  {getInitials(user.fullName)}
                </span>
                <div className="flex min-w-0 flex-col opacity-0 transition-opacity duration-150 group-hover/sidebar:opacity-100 group-has-[:focus-visible]/sidebar:opacity-100">
                  <span className="truncate text-xs font-semibold text-foreground">
                    {user.fullName}
                  </span>
                  <span className="truncate text-[11px] text-muted-foreground">
                    {user.email}
                  </span>
                </div>
              </div>
            ) : null}

            <Button
              type="button"
              variant="ghost"
              aria-label="Đăng xuất"
              className="flex h-10 w-full items-center justify-start gap-3 overflow-hidden rounded-xl px-2.5 text-muted-foreground hover:text-destructive"
              onClick={handleLogout}
            >
              <LogOutIcon className="size-5 shrink-0" aria-hidden="true" />
              <span className="whitespace-nowrap text-sm font-medium opacity-0 transition-opacity duration-150 group-hover/sidebar:opacity-100 group-has-[:focus-visible]/sidebar:opacity-100">
                Đăng xuất
              </span>
            </Button>
          </div>
        </aside>
      </div>

      {/* Main area + Mobile top bar */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-3 border-b border-border bg-card/90 px-4 backdrop-blur-sm lg:hidden">
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Mở menu điều hướng"
              onClick={() => setMobileMenuOpen(true)}
            >
              <MenuIcon aria-hidden="true" />
            </Button>
            <Link to="/" aria-label="StudyLens Dashboard">
              <StudyLensLogo />
            </Link>
          </div>

          <Button
            type="button"
            size="sm"
            className="auth-pressable"
            onClick={() => handleCreateClick()}
          >
            <PlusIcon data-icon="inline-start" aria-hidden="true" />
            Tạo môn
          </Button>
        </header>

        <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
          <SheetContent
            side="left"
            className="w-72 overscroll-contain bg-card p-0"
          >
            <SheetHeader className="sr-only">
              <SheetTitle>Menu điều hướng StudyLens</SheetTitle>
            </SheetHeader>
            <div className="flex h-full flex-col justify-between gap-6 p-4">
              <div className="flex flex-col gap-5">
                <Link
                  to="/"
                  onClick={() => setMobileMenuOpen(false)}
                  className="w-fit rounded-xl px-1 pt-1"
                >
                  <StudyLensLogo />
                </Link>

                <Button
                  type="button"
                  size="lg"
                  className="auth-pressable h-10 w-full justify-start font-medium"
                  onClick={() =>
                    handleCreateClick(() => setMobileMenuOpen(false))
                  }
                >
                  <PlusIcon data-icon="inline-start" aria-hidden="true" />
                  Tạo môn học mới
                </Button>

                <nav
                  aria-label="Điều hướng học tập di động"
                  className="flex flex-col gap-4"
                >
                  <div className="flex flex-col gap-1">
                    <span className="px-2.5 pb-1 text-xs font-medium text-muted-foreground">
                      Học tập của tôi
                    </span>
                    {STUDY_NAV_ITEMS.map((item) => {
                      const Icon = item.icon
                      const active = isStudyItemActive(
                        item.matchPath,
                        item.matchView,
                      )
                      return (
                        <Link
                          key={item.to}
                          to={item.to}
                          onClick={() => setMobileMenuOpen(false)}
                          aria-current={active ? 'page' : undefined}
                          className={cn(
                            'flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium',
                            active
                              ? item.activeClass
                              : 'text-foreground hover:bg-muted',
                          )}
                        >
                          <Icon className="size-4 shrink-0" aria-hidden="true" />
                          <span>{item.label}</span>
                        </Link>
                      )
                    })}
                  </div>

                  <Separator />

                  <div className="flex flex-col gap-1">
                    <span className="px-2.5 pb-1 text-xs font-medium text-muted-foreground">
                      Khám phá &amp; đồng hành
                    </span>
                    {EXPLORE_NAV_ITEMS.map((item) => {
                      const Icon = item.icon
                      const active = location.pathname === item.matchPath
                      return (
                        <Link
                          key={item.to}
                          to={item.to}
                          onClick={() => setMobileMenuOpen(false)}
                          aria-current={active ? 'page' : undefined}
                          className={cn(
                            'flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium',
                            active
                              ? item.activeClass
                              : 'text-foreground hover:bg-muted',
                          )}
                        >
                          <Icon className="size-4 shrink-0" aria-hidden="true" />
                          <span>{item.label}</span>
                        </Link>
                      )
                    })}
                  </div>
                </nav>
              </div>

              <div className="flex flex-col gap-3">
                <Separator />
                {user ? (
                  <div className="flex min-w-0 flex-col gap-0.5 px-2">
                    <span className="truncate text-sm font-medium text-foreground">
                      {user.fullName}
                    </span>
                    <span className="truncate text-xs text-muted-foreground">
                      {user.email}
                    </span>
                  </div>
                ) : null}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="auth-pressable w-full justify-start bg-card"
                  onClick={handleLogout}
                >
                  <LogOutIcon data-icon="inline-start" aria-hidden="true" />
                  Đăng xuất
                </Button>
              </div>
            </div>
          </SheetContent>
        </Sheet>

        <main
          id="dashboard-main"
          className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-5 py-7 sm:px-8 sm:py-8"
        >
          {children}
        </main>
      </div>
    </div>
  )
}
