import React from 'react';
import { RefreshCw, LogOut } from 'lucide-react';
import makariosLogo from '../../makarioslogo.png';
import { GoogleUserProfile } from '../types/classroom';

interface NavbarProps {
  user: GoogleUserProfile;
  isSyncing: boolean;
  onSync: () => void;
  onLogout: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  user,
  isSyncing,
  onSync,
  onLogout,
}) => {
  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-xs border-b border-slate-200 no-print">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        {/* Brand Logo + Title matching LoginScreen */}
        <div className="flex items-center gap-3 shrink-0 min-w-0">
          <img
            src={makariosLogo}
            alt="Makarios Junior High School Logo"
            className="w-10 h-10 object-contain select-none shrink-0"
          />
          <div className="leading-tight min-w-0">
            <span className="block text-sm sm:text-base font-extrabold tracking-tight text-slate-900 uppercase whitespace-nowrap truncate">
              MAKARIOS JUNIOR HIGH SCHOOL
            </span>
            <span className="hidden sm:block text-[11px] font-medium text-slate-500 whitespace-nowrap truncate">
              Academic Clearance and Progress Tracker
            </span>
          </div>
        </div>

        {/* Right Controls: Sync Button, User Profile Badge, Logout */}
        <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
          <button
            type="button"
            onClick={onSync}
            disabled={isSyncing}
            className="inline-flex items-center gap-2 px-3.5 py-2 bg-[#FFC800] hover:bg-[#eab800] active:bg-[#dca900] text-slate-950 text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
          >
            <RefreshCw className={`w-4 h-4 ${isSyncing ? 'animate-spin' : ''}`} />
            <span>{isSyncing ? 'Menyinkronkan...' : 'Sinkronkan Data'}</span>
          </button>

          {/* User Profile Badge */}
          <div className="hidden md:flex items-center gap-2.5 pl-2.5 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg max-w-[240px]">
            {user.photoURL ? (
              <img
                src={user.photoURL}
                alt={user.displayName}
                referrerPolicy="no-referrer"
                className="w-7 h-7 rounded-full object-cover shrink-0 border border-slate-200"
              />
            ) : (
              <div className="w-7 h-7 rounded-full bg-amber-100 text-amber-800 font-bold text-xs flex items-center justify-center shrink-0">
                {user.displayName.charAt(0).toUpperCase()}
              </div>
            )}
            <div className="min-w-0 leading-tight">
              <p className="text-xs font-semibold text-slate-900 truncate">
                {user.displayName}
              </p>
              <p className="text-[11px] text-slate-500 truncate">{user.email}</p>
            </div>
          </div>

          {/* Logout Button */}
          <button
            type="button"
            onClick={onLogout}
            title="Keluar"
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs sm:text-sm font-medium text-slate-600 hover:text-red-700 hover:bg-red-50 border border-slate-200 hover:border-red-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span className="hidden sm:inline">Keluar</span>
          </button>
        </div>
      </div>
    </header>
  );
};
