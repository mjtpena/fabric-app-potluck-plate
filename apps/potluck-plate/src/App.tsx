import { Route, Routes } from 'react-router-dom';

import { AboutPage } from './pages/AboutPage';
import { HomePage } from './pages/HomePage';
import { RosterPage } from './pages/RosterPage';
import { SignupPage } from './pages/SignupPage';
import { TablePage } from './pages/TablePage';
import { WarmerPage } from './pages/WarmerPage';

export function App() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/signup" element={<SignupPage />} />
      <Route path="/roster" element={<RosterPage />} />
      <Route path="/warmer" element={<WarmerPage />} />
      <Route path="/table" element={<TablePage />} />
      <Route path="/about" element={<AboutPage />} />
    </Routes>
  );
}
