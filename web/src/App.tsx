import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import Shell from "./components/Shell";
import Home from "./routes/Home";
import TripPage from "./routes/TripPage";
import ScenarioPage from "./routes/ScenarioPage";

export default function App() {
  return (
    <BrowserRouter>
      <Shell>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/trips" element={<Home />} />
          <Route path="/trips/:id" element={<TripPage />} />
          <Route path="/trips/:tripId/scenarios/:scenarioId" element={<ScenarioPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Shell>
    </BrowserRouter>
  );
}
