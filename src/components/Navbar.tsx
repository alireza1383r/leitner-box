import { NavLink } from 'react-router-dom';

interface NavbarProps {
  hasActiveSession: boolean;
  testMode: boolean;
}

export function Navbar({ hasActiveSession, testMode }: NavbarProps) {
  return (
    <header className="navbar">
      <div className="navbar-inner">
        <div className="row">
          <NavLink to="/" className="brand">
            جعبه لایتنر
          </NavLink>
          {testMode && <span className="badge badge-warn">حالت آزمایشی (دقیقه‌ای)</span>}
        </div>

        <nav className="nav-links" aria-label="منوی اصلی">
          <NavLink to="/" end className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
            مجموعه‌ها
          </NavLink>
          <NavLink to="/study" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
            جلسه مطالعه {hasActiveSession ? '•' : ''}
          </NavLink>
          <NavLink to="/written-test" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
            آزمون نوشتاری
          </NavLink>
          <NavLink to="/cards" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
            همه کارت‌ها
          </NavLink>
          <NavLink to="/settings" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
            تنظیمات
          </NavLink>
        </nav>
      </div>
    </header>
  );
}