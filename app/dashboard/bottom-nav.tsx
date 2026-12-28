'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

const items = [
  { href: '/dashboard', label: 'Home', icon: '⌂' },
  { href: '/dashboard/discover', label: 'Discover', icon: '▣' },
  { href: '/dashboard/for-you', label: 'For You', icon: '▶' },
  { href: '/dashboard/create', label: 'Create', icon: '＋' },
  { href: '/dashboard/settings', label: 'Settings', icon: '⚙' },
]

export default function BottomNav() {
  const pathname = usePathname()
  return <nav className="sf-bottom-nav" aria-label="Main navigation">
    {items.map(item => {
      const active = item.href === '/dashboard' ? pathname === '/dashboard' : pathname.startsWith(item.href)
      return <Link key={item.href} href={item.href} className={active ? 'sf-nav-item active' : 'sf-nav-item'}>
        <span className="sf-nav-icon" aria-hidden="true">{item.icon}</span><span>{item.label}</span>
      </Link>
    })}
  </nav>
}
