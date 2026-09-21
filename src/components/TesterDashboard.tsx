import React from 'react';
import { useAuth } from '../context/AuthContext';
import { LogOut } from 'lucide-react';

export default function TesterDashboard() {
  const { logout } = useAuth();

  return (
    <div className="fixed inset-0 bg-surface flex flex-col h-screen w-screen overflow-hidden z-[9999]">
      {/* Global Header */}
      <div className="h-12 bg-surface2 border-b border-border flex items-center justify-between px-4">
        <div className="font-black text-ink uppercase tracking-widest text-sm flex items-center gap-2">
          <span className="text-orange text-lg">🧪</span> Tester Sandbox
        </div>
        <div className="text-xs text-ink3 font-bold hidden sm:block">
          Changes here are isolated and won't affect real users.
        </div>
        <button 
          onClick={logout}
          className="flex items-center gap-2 px-3 py-1.5 bg-red-50 text-red-600 hover:bg-red-100 rounded-lg text-xs font-bold uppercase tracking-widest transition-colors"
        >
          <LogOut className="w-4 h-4" />
          Exit Sandbox
        </button>
      </div>

      <div className="flex-1 flex flex-col md:flex-row h-full">
        <div className="flex-1 border-r border-border h-full relative">
          <div className="absolute top-0 inset-x-0 h-8 bg-indigo-600 text-white font-bold text-xs flex items-center justify-center uppercase tracking-widest z-10">
            Teacher View
          </div>
          <iframe src="/?mockRole=teacher&mockId=test_teacher_1" className="w-full h-full pt-8" />
        </div>
        <div className="flex-1 h-full relative border-t md:border-t-0 border-border">
          <div className="absolute top-0 inset-x-0 h-8 bg-emerald-600 text-white font-bold text-xs flex items-center justify-center uppercase tracking-widest z-10">
            Student View
          </div>
          <iframe src="/?mockRole=student&mockId=test_student_1" className="w-full h-full pt-8" />
        </div>
      </div>
    </div>
  );
}
