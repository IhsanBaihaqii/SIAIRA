import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './hooks/useAuth';
import { MainLayout } from './layouts/MainLayout';
import { DashboardPage } from './pages/dashboard/DashboardPage';
import { SmartRosterPage } from './pages/roster/SmartRosterPage';
import { AttendancePage } from './pages/attendance/AttendancePage';
import { ReplacementPage } from './pages/replacement/ReplacementPage';
import { TeachingProgressPage } from './pages/progress/TeachingProgressPage';
import { AiAnalyticsPage } from './pages/analytics/AiAnalyticsPage';
import { AiAssistantPage } from './pages/assistant/AiAssistantPage';
import { MasterDataPage } from './pages/master/MasterDataPage';

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <MainLayout>
          <Routes>
            <Route path="/" element={<DashboardPage />} />
            <Route path="/roster" element={<SmartRosterPage />} />
            <Route path="/attendance" element={<AttendancePage />} />
            <Route path="/replacement" element={<ReplacementPage />} />
            <Route path="/progress" element={<TeachingProgressPage />} />
            <Route path="/analytics" element={<AiAnalyticsPage />} />
            <Route path="/assistant" element={<AiAssistantPage />} />
            <Route path="/master" element={<MasterDataPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </MainLayout>
      </BrowserRouter>
    </AuthProvider>
  );
}
