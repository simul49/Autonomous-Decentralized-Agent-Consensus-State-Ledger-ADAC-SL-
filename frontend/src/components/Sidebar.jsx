import { useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import {
  LayoutDashboard, Workflow, Boxes, Shield, Menu, X, Hexagon
} from 'lucide-react';

const navItems = [
  { to: '/', icon: LayoutDashboard, label: 'Dashboard', end: true },
  { to: '/blocks', icon: Boxes, label: 'Merkle DAG' },
  { to: '/audits', icon: Shield, label: 'Audit Reports' },
];

export default function Sidebar() {
  const [open, setOpen] = useState(false);
  const location = useLocation();

  const closeMenu = () => setOpen(false);

  return (
    <>
      {/* Mobile hamburger */}
      <button className="hamburger" onClick={() => setOpen(!open)} aria-label="Toggle navigation">
        {open ? <X size={24} /> : <Menu size={24} />}
      </button>

      {/* Mobile overlay */}
      {open && <div className="sidebar-overlay" onClick={closeMenu} />}

      <aside className={`sidebar ${open ? 'open' : ''}`}>
        <div className="sidebar-brand">
          <Hexagon size={32} className="brand-icon" />
          <div className="brand-text">
            <span className="brand-name">ADAC-SL</span>
            <span className="brand-sub">Consensus Ledger</span>
          </div>
        </div>

        <nav className="sidebar-nav">
          {navItems.map(({ to, icon: Icon, label, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
              onClick={closeMenu}
            >
              <Icon size={20} />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div className="sidebar-status">
            <span className="status-dot live" />
            <span>Node Active</span>
          </div>
          <span className="sidebar-version">v1.0.0</span>
        </div>
      </aside>

      {/* Offset spacer for desktop sidebar */}
      <div className="sidebar-spacer" />
    </>
  );
}
