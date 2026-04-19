import { useEffect, useState } from "react";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { onAuthStateChanged } from "firebase/auth";
import { auth } from "./firebase/firebaseConfig";

import RouteProgressBar from "./components/RouteProgressBar";
import Dashboard from "./pages/Dashboard";
import DeliveriesV2 from "./pages/DeliveriesV2";
import DeliveriesV3 from "./pages/DeliveriesV3";
import DeliveryDashboardGate from "./pages/DeliveryDashboardGate";
import Login from "./pages/Login";

function App() {
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  if (loading) return <div>Loading...</div>;

  if (!user) return <Login />;

  return (
    <BrowserRouter>
      <RouteProgressBar />
      <Routes>
        <Route path="/dashboard" element={<DeliveryDashboardGate />} />
        <Route path="/deliveries-v2" element={<DeliveriesV2 />} />
        <Route path="/deliveries-v3" element={<DeliveriesV3 />} />
        <Route path="/*" element={<Dashboard />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
