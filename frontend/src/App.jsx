import React, { useState, useEffect } from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { Header } from './components/Header';
import { Sidebar } from './components/Sidebar';
import { LoginPage } from './views/LoginPage';
import { RegisterPage } from './views/RegisterPage';
import { Dashboard } from './views/Dashboard';
import { CreateSkill } from './views/CreateSkill';
import { ApprovalQueue } from './views/ApprovalQueue';
import { ExecutionHistory } from './views/ExecutionHistory';
import { Profile } from './views/Profile';
import { SkillDetails } from './views/SkillDetails';
import { ToolLibrary } from './views/ToolLibrary';
import { RuntimeApprovalQueue } from './views/RuntimeApprovalQueue';
import { AccessDenied } from './components/AccessDenied';

const MainLayout = () => {
  const { user } = useApp();
  const [activeView, setActiveView] = useState(() => {
    const path = window.location.pathname.replace(/^\//, '');
    return path || 'dashboard';
  });
  const [selectedSkill, setSelectedSkill] = useState(null);
  const [authMode, setAuthMode] = useState('login');
  const [prevRole, setPrevRole] = useState(user?.role);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Sync activeView with the browser URL when the Back/Forward buttons are pressed.
  // Without this, pushState adds history entries but popstate is never handled,
  // causing the UI to stay on the old view and eventually exiting on mobile.
  useEffect(() => {
    const handlePopState = () => {
      const path = window.location.pathname.replace(/^\//, '');
      setActiveView(path || 'dashboard');
      setSelectedSkill(null);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Synchronous role-switch handler: when user role changes, clear stale admin state and redirect to dashboard
  if (user && user.role !== prevRole) {
    setPrevRole(user.role);
    setSelectedSkill(null);
    setActiveView('dashboard');
    if (window.location.pathname !== '/dashboard') {
      window.history.replaceState(null, '', '/dashboard');
    }
  }

  const handleSetActiveView = (view) => {
    setSelectedSkill(null);
    setActiveView(view);
    setMobileMenuOpen(false);
    const targetPath = '/' + (view === 'dashboard' ? 'dashboard' : view);
    if (window.location.pathname !== targetPath) {
      window.history.pushState(null, '', targetPath);
    }
  };

  // When user successfully logs in, the React state changes (user becomes truthy)
  // but no browser history entry is pushed. This means pressing Back from the first
  // page the user visits after login immediately exits the app. Fix: push /dashboard
  // into browser history when the user transitions from unauthenticated → authenticated,
  // so the Back button can return to Dashboard before exhausting browser history.
  const [wasAuthenticated, setWasAuthenticated] = useState(!!user);
  useEffect(() => {
    if (user && !wasAuthenticated) {
      // Just logged in — ensure /dashboard is in the browser history stack
      setWasAuthenticated(true);
      if (window.location.pathname === '/' || window.location.pathname === '') {
        window.history.replaceState(null, '', '/dashboard');
      }
    } else if (!user && wasAuthenticated) {
      // Just logged out — reset flag
      setWasAuthenticated(false);
    }
  }, [user, wasAuthenticated]);

  if (!user) {
    if (authMode === 'login') {
      return <LoginPage onNavigateToRegister={() => setAuthMode('register')} />;
    } else {
      return <RegisterPage onNavigateToLogin={() => setAuthMode('login')} />;
    }
  }

  const renderContent = () => {
    const isAdminView = ['approvals', 'write-approvals'].includes(activeView);
    if (isAdminView && user?.role !== 'admin') {
      return <AccessDenied onBackToDashboard={() => handleSetActiveView('dashboard')} />;
    }

    if (selectedSkill) {
      return (
        <SkillDetails 
          skill={selectedSkill} 
          onBack={() => {
            setSelectedSkill(null);
            handleSetActiveView('dashboard');
          }} 
        />
      );
    }

    switch (activeView) {
      case 'dashboard':
      case 'skills':
        return <Dashboard onSelectSkill={skill => setSelectedSkill(skill)} onNavigateToCreate={() => handleSetActiveView('create')} />;
      case 'create':
        return <CreateSkill />;
      case 'approvals':
        return <ApprovalQueue onSelectSkill={skill => setSelectedSkill(skill)} />;
      case 'write-approvals':
        return <RuntimeApprovalQueue />;
      case 'history':
        return <ExecutionHistory />;
      case 'profile':
        return <Profile />;
      case 'tools':
        return <ToolLibrary />;
      default:
        return <Dashboard onSelectSkill={skill => setSelectedSkill(skill)} onNavigateToCreate={() => handleSetActiveView('create')} />;
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 flex flex-col selection:bg-indigo-500/30 overflow-x-hidden">
      <Header mobileMenuOpen={mobileMenuOpen} setMobileMenuOpen={setMobileMenuOpen} />
      <div className="flex-1 flex overflow-hidden relative">
        <Sidebar 
          activeView={selectedSkill ? 'dashboard' : activeView} 
          setActiveView={handleSetActiveView}
          mobileMenuOpen={mobileMenuOpen}
          setMobileMenuOpen={setMobileMenuOpen}
        />
        <main className="flex-1 overflow-y-auto p-3 sm:p-4 md:p-6 bg-slate-950/40 relative min-w-0">
          <div className="absolute top-0 right-0 w-80 h-80 bg-indigo-600/5 rounded-full blur-3xl -z-10" />
          {renderContent()}
        </main>
      </div>
    </div>
  );
};

function App() {
  return (
    <AppProvider>
      <MainLayout />
    </AppProvider>
  );
}

export default App;
