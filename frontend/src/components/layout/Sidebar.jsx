import { NavLink } from 'react-router-dom'
import {
  BookMarked,
  BookOpen,
  ChevronsLeft,
  ChevronsRight,
  LayoutDashboard,
  ListOrdered,
  LogOut,
  Search,
} from 'lucide-react'
import Logo from '../ui/Logo'
import { useAuth } from '../../context/AuthContext'

const MAIN_NAV = [
  { label: 'ড্যাশবোর্ড', icon: LayoutDashboard, to: '/', end: true },
  { label: 'সূরার তালিকা', icon: BookOpen, to: '/surahs' },
  { label: 'রুকুর তালিকা', icon: ListOrdered, to: '/rukus' },
  { label: 'শব্দ অভিধান', icon: BookMarked, to: '/dictionary' },
]

const TOOLS_NAV = [{ label: 'অনুসন্ধান', icon: Search, to: '/search' }]

function NavItem({ label, icon: Icon, to, end, collapsed }) {
  return (
    <NavLink
      to={to}
      end={end}
      title={collapsed ? label : undefined}
      aria-label={collapsed ? label : undefined}
      className={({ isActive }) =>
        `relative flex h-14 items-center rounded-[10.667px] text-[17.333px] transition-colors ${
          collapsed ? 'justify-center' : 'gap-3 px-[14.67px]'
        } ${
          isActive
            ? 'bg-sidebar-active font-semibold text-white'
            : 'font-medium text-sidebar-inactive hover:text-white'
        }`
      }
    >
      {({ isActive }) => (
        <>
          <Icon className="h-[21.333px] w-[21.333px] shrink-0" />
          {!collapsed && <span className="min-w-0 flex-1 truncate">{label}</span>}
          {isActive && (
            <span className="absolute right-0 top-1/2 h-full w-[2.667px] -translate-y-1/2 rounded-[2.667px] bg-gold" />
          )}
        </>
      )}
    </NavLink>
  )
}

function NavSection({ label, items, collapsed }) {
  return (
    <div className="flex flex-col gap-1">
      {collapsed ? (
        <span className="mx-auto mb-1 h-px w-8 bg-sidebar-line" aria-hidden="true" />
      ) : (
        <span className="px-[10.67px] text-[13.333px] font-semibold tracking-[1.0667px] text-sidebar-label uppercase">
          {label}
        </span>
      )}
      {items.map((item) => (
        <NavItem key={item.to} {...item} collapsed={collapsed} />
      ))}
    </div>
  )
}

/**
 * Collapsible sidebar: full width with labels, or a narrow icon-only rail
 * (`collapsed`). The toggle lives inside the sidebar itself, so it's always
 * reachable in both states.
 */
export default function Sidebar({ collapsed = false, onToggle }) {
  const { username, logout } = useAuth()
  const initial = username ? username[0].toUpperCase() : '?'
  const toggleLabel = collapsed ? 'সাইডবার বড় করুন' : 'সাইডবার ছোট করুন'

  const toggleButton = onToggle && (
    <button
      type="button"
      onClick={onToggle}
      title={toggleLabel}
      aria-label={toggleLabel}
      aria-expanded={!collapsed}
      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[9.333px] text-sidebar-inactive transition-colors hover:bg-sidebar-active hover:text-white"
    >
      {collapsed ? <ChevronsRight className="h-5 w-5" /> : <ChevronsLeft className="h-5 w-5" />}
    </button>
  )

  return (
    <aside
      className={`flex h-svh shrink-0 flex-col overflow-hidden bg-brand-dark transition-[width] duration-200 ease-out ${
        collapsed ? 'w-[76px]' : 'w-[clamp(220px,18vw,293.333px)]'
      }`}
    >
      {collapsed ? (
        <div className="flex flex-col items-center gap-3 border-b-[1.333px] border-sidebar-line py-5">
          <div className="flex h-[46px] w-[46px] shrink-0 items-center justify-center rounded-xl border-[1.333px] border-logo-badge-border bg-logo-badge">
            <Logo size={24} />
          </div>
          {toggleButton}
        </div>
      ) : (
        <div className="flex items-center gap-4 border-b-[1.333px] border-sidebar-line py-5 pl-6 pr-3">
          <div className="flex h-[50.667px] w-[50.667px] shrink-0 items-center justify-center rounded-xl border-[1.333px] border-logo-badge-border bg-logo-badge">
            <Logo size={26} />
          </div>
          <span className="min-w-0 flex-1 truncate text-[17.333px] font-semibold">
            <span className="text-gold">Quran</span>{' '}
            <span className="text-white">in</span>{' '}
            <span className="text-gold">Bangla</span>
          </span>
          {toggleButton}
        </div>
      )}

      <nav className={`flex flex-1 flex-col gap-6 overflow-y-auto overflow-x-hidden py-6 ${collapsed ? 'px-3' : 'px-4'}`}>
        <NavSection label="প্রধান মেনু" items={MAIN_NAV} collapsed={collapsed} />
        <NavSection label="টুলস" items={TOOLS_NAV} collapsed={collapsed} />
      </nav>

      <div
        className={`flex items-center border-t-[1.333px] border-sidebar-line py-5 ${
          collapsed ? 'flex-col gap-3' : 'gap-3 px-6'
        }`}
      >
        <span
          title={collapsed ? username : undefined}
          className="flex h-[45.333px] w-[45.333px] shrink-0 items-center justify-center rounded-full bg-gold text-[17.333px] font-bold text-brand-dark"
        >
          {initial}
        </span>
        {!collapsed && (
          <div className="min-w-0 flex-1 leading-tight">
            <p className="truncate text-[16.667px] font-medium text-white">{username}</p>
            <p className="text-[14px] text-gold">Admin</p>
          </div>
        )}
        <button
          type="button"
          onClick={logout}
          title="লগ-আউট"
          className="shrink-0 text-sidebar-inactive hover:text-white"
          aria-label="লগ-আউট"
        >
          <LogOut className="h-[21.333px] w-[21.333px]" />
        </button>
      </div>
    </aside>
  )
}
