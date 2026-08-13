import { NavLink, Route, Routes } from "react-router-dom";
import { BookOpen, LayoutDashboard } from "lucide-react";
import Dashboard from "./pages/Dashboard";
import ProjectPage from "./pages/ProjectPage";
import TakeoffPage from "./pages/TakeoffPage";
import EstimatePage from "./pages/EstimatePage";
import CatalogPage from "./pages/CatalogPage";

export default function App() {
  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="no-print flex h-12 shrink-0 items-center gap-6 border-b border-white/10 bg-ink px-4">
        <NavLink to="/" className="flex items-center gap-2.5 text-gold">
          <span className="grid h-7 w-10 place-items-center rounded bg-gold text-[11px] font-bold tracking-wide text-ink">
            MEC
          </span>
          <span className="text-sm font-semibold tracking-wide text-paper">
            Takeoff
          </span>
        </NavLink>
        <nav className="flex items-center gap-1 text-sm">
          <NavLink
            to="/"
            className={({ isActive }) =>
              `flex items-center gap-1.5 rounded px-2.5 py-1 ${
                isActive ? "bg-white/10 text-white" : "text-white/70 hover:text-white"
              }`
            }
          >
            <LayoutDashboard size={14} />
            Projects
          </NavLink>
          <NavLink
            to="/catalog"
            className={({ isActive }) =>
              `flex items-center gap-1.5 rounded px-2.5 py-1 ${
                isActive ? "bg-white/10 text-white" : "text-white/70 hover:text-white"
              }`
            }
          >
            <BookOpen size={14} />
            Catalog
          </NavLink>
        </nav>
        <div className="ml-auto text-[11px] uppercase tracking-[0.18em] text-white/40">
          Mechanical · Electrical · Controls
        </div>
      </header>
      <main className="min-h-0 flex-1">
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/catalog" element={<CatalogPage />} />
          <Route path="/projects/:projectId" element={<ProjectPage />} />
          <Route path="/projects/:projectId/drawings/:drawingId" element={<TakeoffPage />} />
          <Route path="/projects/:projectId/estimate" element={<EstimatePage />} />
        </Routes>
      </main>
    </div>
  );
}
