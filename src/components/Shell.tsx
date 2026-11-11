import { ReactNode, useState } from "react";
import { NavLink, Outlet } from "react-router-dom";
import { Handshake, LogOut, Menu, X } from "lucide-react";
import { cx } from "./ui";

export interface NavItem {
  to: string;
  label: string;
  icon: ReactNode;
  end?: boolean;
  // A count shown next to the label (e.g. unread chats); hidden when 0.
  badge?: number;
}

// Sidebar on desktop, collapsible top bar on phones.
export default function Shell({ nav, badge, who, onSignOut }: { nav: NavItem[]; badge: string; who: string; onSignOut: () => void }) {
  const [open, setOpen] = useState(false);
  const links = (
    <nav className="flex flex-col gap-1">
      {nav.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          end={item.end}
          onClick={() => setOpen(false)}
          className={({ isActive }) =>
            cx(
              "flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium transition-colors",
              isActive ? "bg-indigo-50 text-indigo-700" : "text-gray-600 hover:bg-gray-50 hover:text-gray-900"
            )
          }
        >
          {item.icon}
          {item.label}
          {!!item.badge && (
            <span className="ml-auto flex h-5 min-w-5 items-center justify-center rounded-full bg-indigo-600 px-1.5 text-[10px] font-bold text-white">
              <span className="sr-only">Unread: </span>
              {item.badge > 99 ? "99+" : item.badge}
            </span>
          )}
        </NavLink>
      ))}
    </nav>
  );
  const footer = (
    <div className="border-t border-gray-100 pt-4">
      <div className="truncate px-3 text-xs text-gray-500">{who}</div>
      <button
        type="button"
        onClick={onSignOut}
        className="mt-2 flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-gray-600 hover:bg-gray-50"
      >
        <LogOut size={15} /> Sign out
      </button>
    </div>
  );
  const brand = (
    <div className="flex items-center gap-2">
      <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white">
        <Handshake size={16} />
      </div>
      <div className="leading-tight">
        <div className="text-sm font-semibold">aoudit Partners</div>
        <div className="text-xs text-gray-500">{badge}</div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen md:flex">
      <aside className="sticky top-0 hidden h-screen w-60 flex-none flex-col justify-between border-r border-gray-100 bg-white p-4 md:flex">
        <div className="space-y-6">
          {brand}
          {links}
        </div>
        {footer}
      </aside>
      <header className="sticky top-0 z-20 border-b border-gray-100 bg-white px-4 py-3 md:hidden">
        <div className="flex items-center justify-between">
          {brand}
          <button type="button" aria-label={open ? "Close menu" : "Open menu"} onClick={() => setOpen((o) => !o)} className="rounded-lg p-2 text-gray-600">
            {open ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>
        {open && (
          <div className="mt-3 space-y-3">
            {links}
            {footer}
          </div>
        )}
      </header>
      <main className="min-w-0 flex-1 px-4 py-6 md:px-8">
        <div className="mx-auto max-w-6xl">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
