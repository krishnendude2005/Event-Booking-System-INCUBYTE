import { NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

const linkBase =
  "rounded-lg px-3 py-2 text-sm font-medium transition-colors hover:text-white";
const linkClass = ({ isActive }: { isActive: boolean }) =>
  `${linkBase} ${isActive ? "bg-white/10 text-white" : "text-slate-300"}`;

function Brand() {
  return (
    <NavLink to="/" className="flex items-center gap-2.5">
      <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-500 shadow-lg shadow-indigo-950/50">
        <svg viewBox="0 0 24 24" fill="none" className="h-5 w-5">
          <path
            d="M3 8.5a2.5 2.5 0 0 0 0 7V17a1 1 0 0 0 1 1h16a1 1 0 0 0 1-1v-1.5a2.5 2.5 0 0 1 0-7V7a1 1 0 0 0-1-1H4a1 1 0 0 0-1 1v1.5Z"
            fill="white"
            fillOpacity="0.95"
          />
          <path d="M14.5 6v12" stroke="#4338ca" strokeWidth="1.5" strokeDasharray="2 2" />
        </svg>
      </span>
      <span className="text-lg font-extrabold tracking-tight text-white">
        Eventide
      </span>
    </NavLink>
  );
}

export function Navbar() {
  const { isAuthenticated, isAdmin, user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate("/");
  };

  const links = (
    <>
      <NavLink to="/" end className={linkClass}>
        Events
      </NavLink>
      {isAuthenticated && (
        <NavLink to="/bookings" className={linkClass}>
          My Bookings
        </NavLink>
      )}
      {isAdmin && (
        <NavLink to="/admin" className={linkClass}>
          Admin
        </NavLink>
      )}
    </>
  );

  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-slate-950/70 backdrop-blur-md">
      <div className="mx-auto max-w-6xl px-4">
        <div className="flex items-center justify-between gap-3 py-3">
          <Brand />

          <nav className="hidden items-center gap-1 md:flex">{links}</nav>

          <div className="flex items-center gap-2">
            {isAuthenticated ? (
              <>
                <div className="hidden items-center gap-2 sm:flex">
                  <span className="max-w-[10rem] truncate text-sm font-medium text-slate-200">
                    {user?.name}
                  </span>
                  {isAdmin && (
                    <span className="rounded-full bg-indigo-500/20 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-indigo-300">
                      Admin
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="btn btn-secondary !px-3 !py-2"
                >
                  Logout
                </button>
              </>
            ) : (
              <>
                <NavLink to="/login" className="btn btn-ghost !px-3 !py-2">
                  Login
                </NavLink>
                <NavLink to="/register" className="btn btn-primary !px-3 !py-2">
                  Sign up
                </NavLink>
              </>
            )}
          </div>
        </div>

        <nav className="flex items-center gap-1 overflow-x-auto pb-2 md:hidden">
          {links}
        </nav>
      </div>
    </header>
  );
}
