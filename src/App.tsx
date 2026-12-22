import { CustomerCard } from "./components/CustomerCard";
import { AdminPanel } from "./components/AdminPanel";
import { RegisterCustomer } from "./components/RegisterCustomer";

export default function App() {
  const path = window.location.pathname;
  if (path.startsWith("/admin")) return <AdminPanel />;
  if (path.startsWith("/register")) return <RegisterCustomer />;
  return <CustomerCard />;
}
