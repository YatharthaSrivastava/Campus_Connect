'use client';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import Navbar from '@/components/Navbar';
import ProfileSetupPromptModal from '@/components/ProfileSetupPromptModal';

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isLoading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      router.push('/login');
    }
  }, [isAuthenticated, isLoading, router]);

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#faf8f5]">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-[#005F73]" />
      </div>
    );
  }

  if (!isAuthenticated) return null;

  return (
    <div className="min-h-dvh flex flex-col bg-[#faf8f5]">
      <Navbar />
      <main className="flex-1 max-w-7xl mx-auto w-full px-3 sm:px-6 lg:px-8 py-4 sm:py-6 lg:py-8 min-w-0">
        {children}
      </main>
      <ProfileSetupPromptModal />
    </div>
  );
}
