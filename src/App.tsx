import { CustomerCard } from "./components/CustomerCard";
import { AdminPanel } from "./components/AdminPanel";

export default function App() {
  const isAdmin = window.location.pathname.startsWith("/admin");
  return isAdmin ? <AdminPanel /> : <CustomerCard />;
}
