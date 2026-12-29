'use client';
import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { getCollegeShortName } from '@/lib/colleges';
import ThemeToggle from '@/components/ThemeToggle';
import BrandLogo from '@/components/BrandLogo';

export default function Navbar() {
  const { user, logout, isAuthenticated } = useAuth();
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const collegeDisplay = getCollegeShortName(user?.collegeName);

  const navLinks = [
    { name: 'Dashboard', href: '/dashboard' },
    { name: 'Marketplace', href: '/marketplace' },
    { name: 'Messages', href: '/messages' },
    { name: 'Peer Skills', href: '/skills' },
    { name: 'Study Groups', href: '/study-groups' },
    { name: 'Handshake', href: '/handshake' },
    { name: 'Profile', href: '/profile' },
  ];

  return (
    <nav className="sticky top-0 z-50 bg-white/95 backdrop-blur-md border-b border-[#0A9396]/25 shadow-xs">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between gap-2 h-14 sm:h-16">
          {/* Logo & Institution Branding */}
          <Link href="/dashboard" className="flex items-center gap-2 sm:gap-2.5 min-w-0 shrink">
            <BrandLogo size="sm" />
            <div className="min-w-0 flex items-center">
              <span className="font-extrabold text-base sm:text-lg tracking-tight text-[#005F73] truncate">
                CampusConnect
              </span>
              {collegeDisplay && collegeDisplay !== 'CampusConnect' && (
                <span
                  className="hidden sm:inline-block lg:hidden xl:inline-block ml-2 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[#E9D8A6] text-[#001219] border border-[#0A9396]/20 max-w-[110px] xl:max-w-[160px] truncate align-middle"
                  title={user?.collegeName || ''}
                >
                  {collegeDisplay}
                </span>
              )}
            </div>
          </Link>

          {/* Desktop Navigation Links */}
          {isAuthenticated && (
            <div className="hidden lg:flex items-center gap-0.5 xl:gap-1 shrink-0">
              {navLinks.map((link) => {
                const isActive = pathname === link.href;
                return (
                  <Link
                    key={link.name}
                    href={link.href}
                    className={`px-2 xl:px-2.5 py-2 rounded-xl text-[13px] xl:text-sm font-semibold whitespace-nowrap transition ${
                      isActive
                        ? 'bg-[#005F73] text-white shadow-xs'
                        : 'text-[#001219] hover:bg-[#E9D8A6]/40 hover:text-[#005F73]'
                    }`}
                  >
                    {link.name}
                  </Link>
                );
              })}
            </div>
          )}

          {/* Right Side: Theme Toggle, User Info, Hamburger */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <ThemeToggle />
            {isAuthenticated ? (
              <>
                {/* Verified Badge - hidden on small screens */}
                <span className="hidden 2xl:inline-flex items-center text-xs font-bold px-2.5 py-1 rounded-full bg-[#94D2BD]/30 text-[#005F73] border border-[#0A9396]/30 whitespace-nowrap">
                  Verified
                </span>

                {/* User Avatar + Logout - hidden on small screens, shown in hamburger */}
                <div className="hidden sm:flex items-center gap-2 pl-2 border-l border-gray-200">
                  <Link
                    href="/profile"
                    title="View Profile"
                    className="w-8 h-8 rounded-full bg-[#005F73] hover:bg-[#0A9396] text-white flex items-center justify-center font-bold text-xs transition cursor-pointer shrink-0"
                  >
                    {user?.fullName?.[0]?.toUpperCase() || 'P'}
                  </Link>
                  <button
                    onClick={logout}
                    className="hidden md:block text-xs font-medium text-gray-500 hover:text-[#BB3E03] transition cursor-pointer whitespace-nowrap"
                  >
                    Logout
                  </button>
                </div>

                {/* Hamburger for mobile/tablet */}
                <button
                  onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                  className="lg:hidden flex flex-col gap-1 p-2 rounded-lg hover:bg-gray-100 transition cursor-pointer"
                  aria-label="Toggle menu"
                  aria-expanded={mobileMenuOpen}
                >
                  <span className={`block w-5 h-0.5 bg-[#005F73] transition-transform ${mobileMenuOpen ? 'rotate-45 translate-y-1.5' : ''}`} />
                  <span className={`block w-5 h-0.5 bg-[#005F73] transition-opacity ${mobileMenuOpen ? 'opacity-0' : ''}`} />
                  <span className={`block w-5 h-0.5 bg-[#005F73] transition-transform ${mobileMenuOpen ? '-rotate-45 -translate-y-1.5' : ''}`} />
                </button>
              </>
            ) : (
              <div className="flex items-center gap-1.5 sm:gap-2">
                <Link
                  href="/"
                  className="px-2.5 sm:px-4 py-1.5 sm:py-2 text-xs sm:text-sm font-bold text-[#005F73] hover:bg-[#E9D8A6]/40 rounded-xl transition whitespace-nowrap"
                >
                  Log In
                </Link>
                <Link
                  href="/"
                  className="px-2.5 sm:px-4 py-1.5 sm:py-2 text-xs sm:text-sm font-bold text-white bg-[#005F73] hover:bg-[#0A9396] rounded-xl transition shadow-xs whitespace-nowrap"
                >
                  Get Started
                </Link>
              </div>
            )}
          </div>
        </div>

        {/* Mobile/Tablet Dropdown Menu */}
        {isAuthenticated && mobileMenuOpen && (
          <div className="lg:hidden border-t border-gray-100 py-3 space-y-1">
            {navLinks.map((link) => {
              const isActive = pathname === link.href;
              return (
                <Link
                  key={link.name}
                  href={link.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`flex items-center px-4 py-2.5 rounded-xl text-sm font-semibold transition ${
                    isActive
                      ? 'bg-[#005F73] text-white'
                      : 'text-[#001219] hover:bg-[#E9D8A6]/40'
                  }`}
                >
                  {link.name}
                </Link>
              );
            })}
            <div className="pt-2 mt-2 border-t border-gray-100 flex items-center justify-between gap-2 px-4">
              <span className="text-xs text-gray-500 font-medium truncate">
                {user?.fullName || 'Student'}
              </span>
              <button
                onClick={() => { logout(); setMobileMenuOpen(false); }}
                className="text-xs font-bold text-[#BB3E03] hover:underline cursor-pointer shrink-0"
              >
                Logout
              </button>
            </div>
          </div>
        )}

        {/* Compact Tab Bar for small screens when menu is closed */}
        {isAuthenticated && !mobileMenuOpen && (
          <div className="flex lg:hidden overflow-x-auto py-2 gap-1.5 border-t border-gray-100 scrollbar-hide">
            {navLinks.map((link) => (
              <Link
                key={link.name}
                href={link.href}
                className={`px-3 py-1.5 text-xs font-semibold whitespace-nowrap rounded-lg flex-shrink-0 transition ${
                  pathname === link.href
                    ? 'bg-[#005F73] text-white'
                    : 'text-[#001219] bg-gray-100 hover:bg-[#E9D8A6]/40'
                }`}
              >
                {link.name}
              </Link>
            ))}
          </div>
        )}
      </div>
    </nav>
  );
}
