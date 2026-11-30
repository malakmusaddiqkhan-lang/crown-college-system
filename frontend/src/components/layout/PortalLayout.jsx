import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { LogOut, Menu, X, PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { COLLEGE_INFO } from '../../constants/collegeInfo';

const PortalLayout = ({ title, navItems = [], sidebarItems = [], children }) => {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  const renderLinkList = (items, isMobile = false) =>
    items.map((item, idx) => {
      const Icon = item.icon;
      const isActive =
        typeof item.active === 'boolean'
          ? item.active
          : item.to
          ? location.pathname === item.to ||
            (item.to !== '/admin' && location.pathname.startsWith(`${item.to}/`))
          : false;

      const baseClass = `w-full text-left flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs sm:text-sm font-medium transition-colors ${
        isActive
          ? 'bg-sky-600 text-white shadow-sm'
          : 'text-slate-200 hover:bg-blue-900 hover:text-white'
      } ${collapsed && !isMobile ? 'justify-center px-2' : ''}`;

      if (typeof item.onClick === 'function') {
        return (
          <button
            key={item.key || item.label || idx}
            type="button"
            onClick={() => {
              item.onClick();
              if (isMobile) setMobileOpen(false);
            }}
            title={collapsed && !isMobile ? item.label : undefined}
            className={baseClass}
          >
            {Icon && <Icon size={17} className="shrink-0" />}
            {(!collapsed || isMobile) && <span className="truncate">{item.label}</span>}
          </button>
        );
      }

      return (
        <Link
          key={item.to || item.label || idx}
          to={item.to || '#'}
          onClick={() => {
            if (isMobile) setMobileOpen(false);
          }}
          title={collapsed && !isMobile ? item.label : undefined}
          className={baseClass}
        >
          {Icon && <Icon size={17} className="shrink-0" />}
          {(!collapsed || isMobile) && <span className="truncate">{item.label}</span>}
        </Link>
      );
    });

  return (
    <div className="min-h-screen bg-slate-100 flex">
      {/* Desktop Left Sidebar — New Features Only */}
      <aside
        className={`no-print hidden lg:flex lg:flex-col bg-blue-950 text-white border-r border-blue-900 transition-all duration-200 shrink-0 ${
          collapsed ? 'w-20' : 'w-64'
        }`}
      >
        <div className="h-16 px-3.5 border-b border-blue-900 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src={COLLEGE_INFO.logoPath}
              alt="Crown College Logo"
              className="w-9 h-9 rounded-full bg-white p-0.5 object-contain shrink-0"
              onError={(e) => {
                e.currentTarget.style.display = 'none';
              }}
            />
            {!collapsed && (
              <div className="min-w-0">
                <p className="text-xs font-extrabold tracking-wide uppercase truncate">
                  New Features
                </p>
                <p className="text-[11px] text-sky-300 truncate">
                  {COLLEGE_INFO.shortName || 'CCS Portal'}
                </p>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => setCollapsed((prev) => !prev)}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="p-1.5 rounded-lg text-slate-300 hover:bg-blue-900 hover:text-white shrink-0"
          >
            {collapsed ? <PanelLeftOpen size={17} /> : <PanelLeftClose size={17} />}
          </button>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {sidebarItems.length === 0 ? (
            !collapsed && (
              <p className="px-2 text-xs text-slate-400">No extra tools in sidebar yet.</p>
            )
          ) : (
            renderLinkList(sidebarItems, false)
          )}
        </nav>

        <div className="p-3 border-t border-blue-900">
          <button
            type="button"
            onClick={handleLogout}
            className={`w-full flex items-center gap-2 rounded-lg bg-blue-900 hover:bg-rose-700 text-white px-3 py-2 text-xs font-semibold transition-colors ${
              collapsed ? 'justify-center px-2' : 'justify-center'
            }`}
          >
            <LogOut size={15} />
            {!collapsed && <span>Logout</span>}
          </button>
        </div>
      </aside>

      {/* Mobile Drawer — Navbar Links + New Feature Sidebar Links */}
      {mobileOpen && (
        <div className="no-print fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/60"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 w-72 max-w-[82vw] bg-blue-950 text-white flex flex-col">
            <div className="h-16 px-4 border-b border-blue-900 flex items-center justify-between">
              <div className="flex items-center gap-2.5 min-w-0">
                <img
                  src={COLLEGE_INFO.logoPath}
                  alt="Crown College Logo"
                  className="w-9 h-9 rounded-full bg-white p-0.5 object-contain shrink-0"
                  onError={(e) => {
                    e.currentTarget.style.display = 'none';
                  }}
                />
                <div className="min-w-0">
                  <p className="text-xs font-extrabold uppercase truncate">
                    {COLLEGE_INFO.name}
                  </p>
                  <p className="text-[11px] text-sky-300 capitalize">{user?.role || 'Portal'}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close navigation menu"
                className="p-1.5 rounded-lg text-slate-300 hover:bg-blue-900"
              >
                <X size={18} />
              </button>
            </div>

            <div className="flex-1 px-3 py-4 space-y-5 overflow-y-auto">
              {sidebarItems.length > 0 && (
                <div className="space-y-1">
                  <p className="px-3 text-[11px] font-bold uppercase tracking-wider text-sky-300">
                    New Features
                  </p>
                  {renderLinkList(sidebarItems, true)}
                </div>
              )}

              {navItems.length > 0 && (
                <div className="space-y-1">
                  <p className="px-3 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Portal Navigation
                  </p>
                  {renderLinkList(navItems, true)}
                </div>
              )}
            </div>

            <div className="p-3 border-t border-blue-900">
              <button
                type="button"
                onClick={handleLogout}
                className="w-full flex items-center justify-center gap-2 rounded-lg bg-rose-700 hover:bg-rose-800 text-white px-3 py-2 text-xs font-semibold"
              >
                <LogOut size={15} />
                <span>Logout</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Column: Top Navbar (Existing Features) + Page Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="no-print bg-blue-950 text-white border-b border-blue-900 sticky top-0 z-30">
          <div className="px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                aria-label="Open navigation menu"
                className="lg:hidden p-2 rounded-lg border border-blue-800 text-slate-200 hover:bg-blue-900"
              >
                <Menu size={18} />
              </button>
              <div className="min-w-0">
                <p className="text-[11px] font-bold uppercase tracking-wider text-sky-300 truncate">
                  {COLLEGE_INFO.name}
                </p>
                <h1 className="text-xs sm:text-sm font-bold text-white truncate">{title}</h1>
              </div>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              {user && (
                <div className="hidden sm:block text-right">
                  <p className="text-xs font-bold text-white">{user.fullName}</p>
                  <p className="text-[11px] text-sky-300 uppercase">{user.role}</p>
                </div>
              )}
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-900 hover:bg-rose-700 px-3 py-1.5 text-xs font-semibold text-white"
              >
                <LogOut size={14} />
                <span>Logout</span>
              </button>
            </div>
          </div>

          {/* Existing Portal Features in Top Navbar */}
          {navItems.length > 0 && (
            <nav className="hidden lg:flex items-center gap-1 px-4 sm:px-6 py-2 bg-blue-900/70 border-t border-blue-900 overflow-x-auto">
              {navItems.map((item) => {
                const Icon = item.icon;
                const isActive =
                  location.pathname === item.to ||
                  (item.to !== '/admin' && location.pathname.startsWith(`${item.to}/`));

                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                      isActive
                        ? 'bg-sky-600 text-white font-semibold'
                        : 'text-slate-200 hover:bg-blue-950 hover:text-white'
                    }`}
                  >
                    {Icon && <Icon size={14} className="shrink-0" />}
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>
          )}
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto">{children}</main>
      </div>
    </div>
  );
};

export default PortalLayout;