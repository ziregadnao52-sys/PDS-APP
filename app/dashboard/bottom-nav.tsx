'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

const items = [
  { href: '/dashboard', label: 'Home', icon: 'home' },
  { href: '/dashboard/discover', label: 'Discover', icon: 'discover' },
  { href: '/dashboard/for-you', label: 'For You', icon: 'play' },
  { href: '/dashboard/create', label: 'Create', icon: 'create' },
  { href: '/dashboard/settings', label: 'Settings', icon: 'settings' },
]
function NavIcon({name}:{name:string}) {
  const common={fill:'none',stroke:'currentColor',strokeWidth:1.8,strokeLinecap:'round' as const,strokeLinejoin:'round' as const}
  return <svg viewBox="0 0 24 24" aria-hidden="true" {...common}>
    {name==='home'&&<><path d="m3 10 9-7 9 7"/><path d="M5.5 9v11h13V9M9 20v-6h6v6"/></>}
    {name==='discover'&&<><circle cx="10.8" cy="10.8" r="7.3"/><path d="m16.2 16.2 4.3 4.3M8 13.5l2.2-5 3.4 3.4-5.6 1.6Z"/></>}
    {name==='play'&&<><rect x="3" y="3" width="18" height="18" rx="5"/><path d="m10 8 6 4-6 4V8Z"/></>}
    {name==='create'&&<><rect x="3" y="3" width="18" height="18" rx="5"/><path d="M12 7v10M7 12h10"/></>}
    {name==='settings'&&<><circle cx="12" cy="12" r="3"/><path d="m19.4 15 .1.1 1.1 1.9-1.8 3.1-2.2-.5a8 8 0 0 1-1.8 1l-.8 2.1h-3.6l-.8-2.1a8 8 0 0 1-1.8-1l-2.2.5-1.8-3.1L5 15a8 8 0 0 1 0-2l-1.2-1.8 1.8-3.1 2.2.5a8 8 0 0 1 1.8-1l.8-2.1H14l.8 2.1a8 8 0 0 1 1.8 1l2.2-.5 1.8 3.1-1.2 1.8a8 8 0 0 1 0 2Z" transform="translate(-1 -1) scale(1.08)"/></>}
  </svg>
}
export default function BottomNav() {
  const pathname = usePathname()
  return <nav className="sf-bottom-nav" aria-label="Main navigation">
    {items.map(item => {
      const active = item.href === '/dashboard' ? pathname === '/dashboard' : pathname.startsWith(item.href)
      return <Link key={item.href} href={item.href} className={active ? 'sf-nav-item active' : 'sf-nav-item'} aria-current={active?'page':undefined}>
        <span className="sf-nav-icon"><NavIcon name={item.icon}/></span><span>{item.label}</span>
      </Link>
    })}
  </nav>
}
