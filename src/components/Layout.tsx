import React, { useState } from 'react';
import { ShoppingCart, Package, BarChart3, Settings, LogOut, Globe, Menu, X, Clock } from 'lucide-react';
import { cn } from '../lib/utils';
import { useLanguage } from '../contexts/LanguageContext';
import { Language } from '../lib/translations';
import { Logo } from './Logo';
import { UserProfile, UserRole } from '../types';

interface LayoutProps {
  children: React.ReactNode;
  user: UserProfile;
  onLogout: () => void;
  activeTab: string;
  setActiveTab: (tab: string) => void;
}

export const Layout: React.FC<LayoutProps> = ({ children, user, onLogout, activeTab, setActiveTab }) => {
  const { t, language, setLanguage } = useLanguage();
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  
  const roleAccess: Record<UserRole, string[]> = {
    cashier: ['cashier', 'attendance'],
    logistic: ['inventory', 'attendance'],
    manager: ['reports', 'inventory', 'attendance'],
    owner: ['cashier', 'inventory', 'reports', 'attendance', 'admin']
  };

  const allowedTabs = user?.role ? (roleAccess[user.role] || []) : [];

  const AllMenuItems = [
    { id: 'cashier', label: t('cashier'), icon: ShoppingCart },
    { id: 'inventory', label: t('inventory'), icon: Package },
    { id: 'reports', label: t('reports'), icon: BarChart3 },
    { id: 'attendance', label: 'Attendance', icon: Clock },
    { id: 'admin', label: 'Owner Panel', icon: Settings },
  ];

  const menuItems = AllMenuItems.filter(item => allowedTabs.includes(item.id));

  const langs: { id: Language; label: string }[] = [
    { id: 'en', label: 'EN' },
    { id: 'id', label: 'ID' },
    { id: 'ja', label: '日本語' },
    { id: 'zh', label: '中文' },
    { id: 'ar', label: 'العربية' },
  ];

  const handleTabClick = (id: string) => {
    setActiveTab(id);
    setIsSidebarOpen(false);
  };

  return (
    <div className="flex flex-col h-screen bg-[#3a0202] font-sans text-slate-300 overflow-hidden relative">
      {/* Liquid Glass Background Orbs */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none z-0">
        <div className="absolute top-[-20%] left-[-10%] w-[50%] h-[50%] rounded-full bg-red-500/30 blur-[120px]" />
        <div className="absolute top-[20%] right-[-10%] w-[40%] h-[40%] rounded-full bg-orange-500/20 blur-[120px]" />
        <div className="absolute bottom-[-20%] left-[20%] w-[60%] h-[60%] rounded-full bg-pink-600/20 blur-[120px]" />
      </div>

      {/* Top Header */}
      <header className={cn(
        "flex items-center justify-between z-40 shrink-0 transition-all duration-500 bg-white/5 backdrop-blur-2xl border-b border-white/10 px-4 md:px-8 h-16 md:h-20 sticky top-0 shadow-[0_8px_32px_0_rgba(0,0,0,0.3)]"
      )}>
        <button 
          onClick={() => setIsSidebarOpen(true)}
          className="flex items-center gap-3 hover:opacity-80 transition-all group"
        >
          <div className="relative">
            <Logo className="w-8 h-8 md:w-10 md:h-10 shadow-lg shadow-brand-accent/10 group-hover:scale-105 transition-transform" />
            <div className="absolute -bottom-1 -right-1 w-4 h-4 bg-brand-accent rounded-full flex items-center justify-center shadow-lg">
              <Menu className="w-2.5 h-2.5 text-black" />
            </div>
          </div>
          <span className="font-display font-bold text-lg md:text-xl tracking-tight text-white uppercase">{t('appTitle')}</span>
        </button>
      </header>

      {/* Sidebar Popup / Drawer */}
      <aside className={cn(
        "fixed inset-y-0 left-0 w-[280px] bg-black/40 backdrop-blur-3xl border-r border-white/20 shadow-[32px_0_80px_rgba(0,0,0,0.8)] flex flex-col p-6 gap-8 shrink-0 z-50 transition-transform duration-500 cubic-bezier(0.16,1,0.3,1) transform",
        isSidebarOpen ? "translate-x-0" : "-translate-x-full"
      )}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Logo className="w-10 h-10 shadow-lg shadow-brand-accent/10" />
            <span className="font-display font-bold text-xl tracking-tight text-white uppercase">{t('appTitle')}</span>
          </div>
          <button 
            onClick={() => setIsSidebarOpen(false)}
            className="p-2 bg-white/5 hover:bg-white/10 text-white/70 hover:text-white rounded-full border border-white/10 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Language Switcher */}
        <div className="flex items-center gap-2 p-1 bg-white/5 rounded-xl border border-white/10 overflow-x-auto custom-scrollbar overscroll-contain shrink-0">
          <Globe className="w-3 h-3 text-white/50 ml-2 shrink-0" />
          <div className="flex gap-1">
            {langs.map(l => (
              <button
                key={l.id}
                onClick={() => setLanguage(l.id)}
                className={cn(
                   "px-2 py-1.5 rounded-lg text-[10px] font-bold transition-all whitespace-nowrap",
                   language === l.id ? "bg-white text-black shadow-md" : "text-white/60 hover:text-white hover:bg-white/10"
                )}
              >
                {l.label}
              </button>
            ))}
          </div>
        </div>

        <nav className="flex flex-col gap-2 flex-grow">
          {menuItems.map((item, index) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            const buttonStyle = index === 0 ? { fontSize: '20px' } : index === 1 ? { fontSize: '18px' } : index === 2 ? { fontSize: '17px' } : {};
            return (
              <button
                key={item.id}
                onClick={() => handleTabClick(item.id)}
                style={buttonStyle}
                className={cn(
                  "flex items-center gap-4 px-4 py-3.5 rounded-2xl transition-all font-bold text-sm uppercase tracking-wider group",
                  isActive 
                    ? "bg-white text-black shadow-[0_4px_20px_rgba(255,255,255,0.2)]" 
                    : "text-white/60 hover:text-white hover:bg-white/10"
                )}
              >
                <Icon className={cn("w-5 h-5", isActive ? "text-black" : "text-white/40 group-hover:text-white/80 transition-colors")} />
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="border border-white/20 pt-4 pb-4 px-4 rounded-3xl bg-black/20 backdrop-blur-xl shadow-lg mt-auto">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-12 h-12 bg-white/10 rounded-full border border-white/20 flex items-center justify-center overflow-hidden shrink-0">
              <img src={user?.photoURL || ''} alt={user?.displayName || 'User'} className="w-full h-full object-cover" />
            </div>
            <div className="flex flex-col overflow-hidden">
              <span className="font-bold text-white text-sm truncate">{user?.displayName || 'Unknown'}</span>
              <span className="text-[10px] text-white/50 font-mono truncate lowercase">{user?.email || 'no-email'}</span>
              <span className="text-[9px] font-black text-brand-accent uppercase tracking-widest mt-1 bg-brand-accent/10 inline-block px-1.5 py-0.5 rounded w-max">{user?.role || 'Guest'}</span>
            </div>
          </div>
          <button
            onClick={onLogout}
            className="w-full flex items-center justify-center gap-3 px-4 py-3 rounded-2xl bg-white/5 text-white/70 hover:text-white hover:bg-white/10 transition-all font-bold text-[10px] uppercase tracking-widest border border-white/10 active:scale-95"
          >
            <LogOut className="w-4 h-4" />
            Disconnect
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-grow overflow-y-auto scroll-smooth [-webkit-overflow-scrolling:touch] custom-scrollbar overscroll-contain p-4 md:p-8 relative z-10 bg-[#5f0505]/20 backdrop-blur-md">
        <div className="max-w-7xl mx-auto min-h-full">
          {children}
        </div>
      </main>

      {/* Overlay */}
      {isSidebarOpen && (
        <div 
          className="fixed inset-0 bg-black/60 z-40 backdrop-blur-sm transition-opacity duration-500"
          onClick={() => setIsSidebarOpen(false)}
        />
      )}
    </div>
  );
};
