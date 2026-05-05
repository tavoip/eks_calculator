import { NavLink, Route, Routes, Navigate } from "react-router-dom";
import Dashboard from "./pages/Dashboard";
import ComponentTypes from "./pages/ComponentTypes";
import InstanceTypes from "./pages/InstanceTypes";
import NewQuote from "./pages/NewQuote";
import QuoteDetails from "./pages/QuoteDetails";

export default function App() {
  return (
    <div className="app-shell">
      <aside className="sidebar">
        <h1>EKS Sizing</h1>
        <nav>
          <NavLink to="/" end>
            Dashboard
          </NavLink>
          <NavLink to="/quotes/new">New Quote</NavLink>
          <NavLink to="/component-types">Component Types</NavLink>
          <NavLink to="/instance-types">Instance Types</NavLink>
        </nav>
      </aside>
      <main className="main">
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/quotes/new" element={<NewQuote />} />
          <Route path="/quotes/:id" element={<QuoteDetails />} />
          <Route path="/component-types" element={<ComponentTypes />} />
          <Route path="/instance-types" element={<InstanceTypes />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </div>
  );
}
