import React from 'react'
import { NavLink } from 'react-router-dom'
import { Home, Settings, Music, Bug } from 'lucide-react'
import { DEV_TOOLS_ENABLED } from '@app/config/dev-tools'

interface MainLayoutProps {
  children: React.ReactNode
}

const navItemsAll: { path: string; label: string; icon: React.ReactNode }[] = [
  { path: '/', label: 'Início', icon: <Home size={18} /> },
  { path: '/configuracao', label: 'Configuração', icon: <Settings size={18} /> },
  { path: '/conversao', label: 'Conversão vídeo to mp3', icon: <Music size={18} /> },
  { path: '/console', label: 'Console', icon: <Bug size={18} /> },
]

const navItems = DEV_TOOLS_ENABLED ? navItemsAll : navItemsAll.filter((i) => i.path !== '/console')

export function MainLayout({ children }: MainLayoutProps) {
  return (
    <div className="min-h-screen flex flex-col bg-[#0d0d12] text-[#e4e4e7] font-['Outfit',system-ui,sans-serif] antialiased">
      <header className="flex items-center justify-between px-6 py-4 bg-[#0d0d12] border-b border-white/5 sticky top-0 z-50">
        <h1 className="flex items-center gap-3 text-2xl font-semibold tracking-tight">
          <img src="./icon.png" alt="VidWave" className="h-9 w-9 object-contain" />
          <span className="text-[#2563EB]">VidWave</span>
        </h1>
        <nav className="flex items-center gap-1 rounded-xl bg-[#16161d] p-1.5 border border-white/5">
          {navItems.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              end={item.path === '/'}
              className={({ isActive }) =>
                `flex items-center gap-2.5 px-4 py-2.5 rounded-lg text-sm font-medium transition-all duration-200 ${
                  isActive
                    ? 'bg-indigo-500/30 text-indigo-300 shadow-lg shadow-indigo-500/20'
                    : 'text-[#a1a1aa] hover:text-white hover:bg-white/5'
                }`
              }
            >
              {item.icon}
              {item.label}
            </NavLink>
          ))}
        </nav>
      </header>
      <main className="flex-1 overflow-auto">{children}</main>
    </div>
  )
}
