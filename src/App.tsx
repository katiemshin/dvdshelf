import { Routes, Route } from "react-router-dom";
import Home from "@/pages/Home";
import Timeline from "@/pages/Timeline";
import Log from "@/pages/Log";

// One <Route> per page in src/pages; BrowserRouter already wraps this in main.tsx.
export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/timeline" element={<Timeline />} />
      <Route path="/log" element={<Log />} />
    </Routes>
  );
}
