import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { House, Phone, LayoutDashboard, Store, LogOut } from "lucide-react";
import { useSocket } from "../context/SocketContext";

export default function Navbar() {
  const { user, logout } = useAuth();
  const { connected }    = useSocket();
  const navigate         = useNavigate();
  const location         = useLocation();

  const handleLogout = () => { logout(); navigate("/"); };

  const handleSectionNav = (event, sectionId) => {
    event.preventDefault();

    const goToSection = () => {
      const node = document.getElementById(sectionId);
      if (!node) return;
      node.scrollIntoView({ behavior: "smooth", block: "start" });
    };

    if (location.pathname === "/") {
      // Keep hash in URL and force smooth scroll even on repeated clicks.
      window.history.replaceState(null, "", `/#${sectionId}`);
      goToSection();
      return;
    }

    navigate(`/#${sectionId}`);
  };

  const links = [
    { to: "/#home", label: "Home", icon: House },
    { to: "/#contact", label: "Contact Us", icon: Phone },
    ...(user?.role === "staff" ? [{ to: "/staff", label: "POS",    icon: Store }] : []),
    ...(user?.role === "admin" ? [{ to: "/admin", label: "Admin",  icon: LayoutDashboard }] : []),
  ];

  return (
    <header className="sticky top-0 z-40 w-full border-b border-rista-cedar/20 bg-rista-cream/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-2.5">
        {/* Logo */}
        <NavLink to="/" className="flex items-center gap-2.5 group">
          <img
            src="/images/logo-main.jpg"
            alt="Rista"
            className="h-9 w-9 rounded-full border border-rista-cedar/30 object-cover"
            onError={(e) => (e.currentTarget.style.display = "none")}
          />
          <div>
            <p className="font-display text-xl tracking-wide text-rista-bark group-hover:text-rista-espresso transition-colors">
              RISTA COFFEE
            </p>
            <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-rista-sage">
              Café &amp; Roastery
            </p>
          </div>
        </NavLink>

        {/* Nav links */}
        <nav className="flex items-center gap-1">
          {links.map(({ to, label, icon: Icon, end }) => (
            to.startsWith("/#") ? (
              <a
                key={to}
                href={to}
                onClick={(e) => handleSectionNav(e, to.replace("/#", ""))}
                className="flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-semibold text-rista-bark transition-all hover:bg-rista-oat"
              >
                <Icon size={14} /> {label}
              </a>
            ) : (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={({ isActive }) =>
                  `flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-semibold transition-all ${
                    isActive
                      ? "bg-rista-bark text-white shadow-soft"
                      : "text-rista-bark hover:bg-rista-oat"
                  }`
                }
              >
                <Icon size={14} /> {label}
              </NavLink>
            )
          ))}
        </nav>

        {/* Right: user + socket badge + logout */}
        <div className="flex items-center gap-3">
          {/* Socket indicator */}
          <span
            title={connected ? "Live feed connected" : "Reconnecting…"}
            className={`h-2 w-2 rounded-full ${connected ? "bg-rista-moss" : "bg-amber-400"}`}
          />

          {user ? (
            <div className="flex items-center gap-2">
              <span className="hidden text-sm font-medium text-rista-espresso sm:block">
                {user.username}
              </span>
              <span className="rounded-full bg-rista-cedar/20 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-rista-cedar">
                {user.role}
              </span>
              <button
                onClick={handleLogout}
                title="Sign out"
                className="ml-1 rounded-full p-1.5 text-rista-cedar hover:bg-rista-oat hover:text-rista-bark transition-colors"
              >
                <LogOut size={15} />
              </button>
            </div>
          ) : (
            <Link
              to="/login"
              className="rounded-full bg-rista-bark px-4 py-1.5 text-sm font-semibold text-white shadow-soft hover:bg-rista-espresso transition-colors"
            >
              Sign in
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
