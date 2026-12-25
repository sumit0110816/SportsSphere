import React from 'react';
import {
  UsersRound,
  CalendarRange,
  Trophy,
  CreditCard,
  MapPin,
  FileCheck,
  BarChart3,
  Settings,
  ChevronDown,
  Shield,
  LifeBuoy,
  MessageSquare,
  X,
  LogOut,
  ChevronLeft,
  ChevronRight,
  PanelLeftClose,
  PanelLeft,
  BadgeCheck,
} from 'lucide-react';
import { ViewId } from '../../types';
import { getLoggedInOrganizer } from '../../utils/userSession';

interface SidebarProps {
  currentView: ViewId;
  onNavigate: (view: ViewId) => void;
  onOpenSupportModal: () => void;
  pendingApprovalsCount: number;
  isOpenOnMobile?: boolean;
  onCloseMobile?: () => void;
  isCollapsed?: boolean;
  onToggleCollapse?: () => void;
}

interface NavItemConfig {
  id: ViewId;
  label: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  badge?: number | string;
}

export const Sidebar: React.FC<SidebarProps> = ({
  currentView,
  onNavigate,
  onOpenSupportModal,
  pendingApprovalsCount,
  isOpenOnMobile = false,
  onCloseMobile,
  isCollapsed = false,
  onToggleCollapse,
}) => {
  const [organizer, setOrganizer] = React.useState(() => getLoggedInOrganizer());
  React.useEffect(() => {
    const handleUpdate = () => setOrganizer(getLoggedInOrganizer());
    window.addEventListener('organizer-profile-updated', handleUpdate);
    return () => window.removeEventListener('organizer-profile-updated', handleUpdate);
  }, []);

  const navItems: NavItemConfig[] = [
    { id: 'teams', label: 'Teams & Athletes', icon: UsersRound },
    { id: 'fixtures', label: 'Fixtures & Schedule', icon: CalendarRange },
    { id: 'scores', label: 'Scores & Results', icon: Trophy },
    { id: 'payments', label: 'Payments', icon: CreditCard },
    { id: 'venues', label: 'Venues & Resources', icon: MapPin },
    { id: 'certificates', label: 'Certificates', icon: FileCheck },
    { id: 'analytics', label: 'Analytics', icon: BarChart3 },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  const handleItemClick = (id: ViewId) => {
    onNavigate(id);
    if (onCloseMobile) {
      onCloseMobile();
    }
  };

  const sidebarContent = (isMobile = false) => (
    <div className="h-full flex flex-col justify-between overflow-y-auto overflow-x-hidden">
      <div className={`p-3 ${isCollapsed && !isMobile ? 'px-2' : ''}`}>
        {/* Mobile Header in Drawer */}
        <div className="md:hidden flex items-center justify-between pb-3 mb-3 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center text-white font-bold text-xs">
              SS
            </div>
            <span className="font-bold text-slate-900 text-sm">Navigation Menu</span>
          </div>
          {onCloseMobile && (
            <button
              onClick={onCloseMobile}
              className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg bg-slate-100 active:scale-90"
              aria-label="Close navigation drawer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Verified Organizer Profile Card (matches Athlete & Coach sidebars) */}
        {!isCollapsed || isMobile ? (
          <button
            onClick={() => handleItemClick('settings')}
            className="btn-press w-full mb-4 p-3 rounded-2xl border border-slate-200 bg-slate-50/90 hover:bg-blue-50/60 transition-all flex items-center gap-3 text-left cursor-pointer group shadow-xs"
          >
            <div className="relative shrink-0">
              <div className="w-11 h-11 rounded-full bg-gradient-to-br from-amber-500 to-orange-600 text-white font-bold text-sm flex items-center justify-center shadow-sm">
                {(organizer.name || 'OR')
                  .split(' ')
                  .filter(Boolean)
                  .map((n) => n[0])
                  .slice(0, 2)
                  .join('')
                  .toUpperCase()}
              </div>
              <span className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-emerald-500 ring-2 ring-white" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <span className="text-sm font-bold text-slate-900 truncate">
                  {organizer.name || 'Tournament Organizer'}
                </span>
                <BadgeCheck className="w-4 h-4 text-amber-600 shrink-0" />
              </div>
              <div className="text-[11px] font-bold text-amber-700 tracking-wide uppercase">
                VIEW PROFILE →
              </div>
              <div className="text-xs text-slate-500 truncate font-medium">
                {organizer.org || 'Sports Association'}
              </div>
            </div>
          </button>
        ) : (
          <button
            onClick={() => handleItemClick('settings')}
            title={organizer.org || 'Settings'}
            className="btn-press w-full mb-4 p-2 rounded-xl border border-slate-200 bg-slate-50/70 hover:bg-slate-100/80 transition-all flex items-center justify-center cursor-pointer group shadow-2xs"
          >
            <div className="w-8 h-8 rounded-lg bg-amber-500/15 border border-amber-500/30 flex items-center justify-center group-hover:scale-110 group-hover:bg-amber-500/25 transition-all duration-200">
              <Shield className="w-4 h-4 text-amber-700" strokeWidth={2.2} />
            </div>
          </button>
        )}

        {/* Section label */}
        {(!isCollapsed || isMobile) && (
          <p className="px-3 pt-1 pb-1.5 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
            Management Tools
          </p>
        )}

        {/* Navigation Menu Links */}
        <nav className="space-y-0.5 text-xs font-medium text-slate-600">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = currentView === item.id;

            return (
              <button
                key={item.id}
                onClick={() => handleItemClick(item.id)}
                title={isCollapsed && !isMobile ? item.label : undefined}
                className={`w-full flex items-center ${isCollapsed && !isMobile ? 'justify-center px-2 py-2.5' : 'justify-between px-3 py-2.5 sm:py-2'} rounded-lg transition-all duration-150 cursor-pointer text-left group active:scale-[0.98] ${
                  isActive
                    ? 'bg-blue-50 text-blue-700 font-semibold shadow-2xs'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 hover:translate-x-0.5'
                }`}
              >
                <div className={`flex items-center ${isCollapsed && !isMobile ? '' : 'gap-3'}`}>
                  <Icon
                    className={`w-4 h-4 transition-transform duration-200 group-hover:scale-110 ${
                      isActive ? 'text-blue-600' : 'text-slate-400 group-hover:text-slate-600'
                    }`}
                    strokeWidth={isActive ? 2.2 : 2}
                  />
                  {(!isCollapsed || isMobile) && (
                    <span className="transition-colors">{item.label}</span>
                  )}
                </div>
                {item.badge !== undefined && (!isCollapsed || isMobile) && (
                  <span className="inline-flex items-center justify-center px-1.5 py-0.5 text-[11px] font-bold rounded-full bg-rose-600 text-white leading-none shadow-2xs group-hover:scale-105 transition-transform">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Support Box */}
      <div className={`p-3 border-t border-slate-200 ${isCollapsed && !isMobile ? 'px-2' : ''}`}>
        {(!isCollapsed || isMobile) ? (
          <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200/80">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-blue-100 text-blue-600 flex items-center justify-center shrink-0">
                <LifeBuoy className="w-5 h-5 transition-transform duration-300 hover:rotate-45" strokeWidth={2} />
              </div>
              <div>
                <div className="text-xs font-bold text-slate-800">Need Help?</div>
                <div className="text-[11px] text-slate-500">Contact our support team</div>
              </div>
            </div>
            <button
              onClick={() => {
                onOpenSupportModal();
                if (onCloseMobile) onCloseMobile();
              }}
              className="btn-interactive mt-3 w-full py-1.5 px-3 bg-white hover:bg-slate-50 active:bg-slate-100 border border-slate-200 text-slate-700 text-xs font-semibold rounded-lg flex items-center justify-center gap-1.5 shadow-2xs cursor-pointer group"
            >
              <MessageSquare className="w-3.5 h-3.5 text-slate-500 group-hover:text-blue-600 transition-colors" />
              <span className="group-hover:text-slate-900 transition-colors">Contact Support</span>
            </button>

            <button
              onClick={() => {
                try {
                  localStorage.removeItem('sportsphere_organizer_user');
                  localStorage.removeItem('sportsphere_auth_user');
                  sessionStorage.clear();
                } catch {}
                if (onCloseMobile) onCloseMobile();
                setTimeout(() => {
                  window.location.href = 'http://localhost:3004';
                }, 300);
              }}
              className="btn-interactive mt-2 w-full py-1.5 px-3 bg-rose-50 hover:bg-rose-100 active:bg-rose-200 border border-rose-200 text-rose-700 text-xs font-semibold rounded-lg flex items-center justify-center gap-1.5 shadow-2xs cursor-pointer group"
            >
              <LogOut className="w-3.5 h-3.5 text-rose-600" />
              <span>Log Out</span>
            </button>
          </div>
        ) : (
          <div className="space-y-1.5">
            <button
              onClick={() => { onOpenSupportModal(); }}
              title="Contact Support"
              className="w-full flex items-center justify-center p-2 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-blue-50 transition-colors cursor-pointer"
            >
              <LifeBuoy className="w-4 h-4" strokeWidth={2} />
            </button>
            <button
              onClick={() => {
                try {
                  localStorage.removeItem('sportsphere_organizer_user');
                  localStorage.removeItem('sportsphere_auth_user');
                  sessionStorage.clear();
                } catch {}
                setTimeout(() => { window.location.href = 'http://localhost:3004'; }, 300);
              }}
              title="Log Out"
              className="w-full flex items-center justify-center p-2 rounded-lg text-rose-400 hover:text-rose-700 hover:bg-rose-50 transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Slide-over Navigation Drawer (triggered by top-left 3-lines menu button) */}
      {isOpenOnMobile && (
        <div className="fixed inset-0 z-50 animate-fade-in">
          {/* Backdrop */}
          <div
            className="fixed inset-0 bg-slate-950/65 backdrop-blur-xs transition-opacity"
            onClick={onCloseMobile}
          />
          {/* Drawer Pane */}
          <aside className="fixed inset-y-0 left-0 w-72 max-w-[85vw] bg-white border-r border-slate-200 shadow-2xl z-10 flex flex-col transform transition-transform duration-300 ease-out">
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200">
              <span className="text-xs font-extrabold uppercase tracking-wider text-sky-400">Organizer Menu</span>
              <button
                type="button"
                onClick={onCloseMobile}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800/60 cursor-pointer"
                aria-label="Close navigation drawer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {sidebarContent(true)}
          </aside>
        </div>
      )}
    </>
  );
};
