import React, { useState, useEffect } from 'react';
import Landing from './pages/Landing';
import Dashboard from './pages/Dashboard';
import CollabPersonal from './pages/CollabPersonal';
import CollabContracts from './pages/CollabContracts';
import CollabPositions from './pages/CollabPositions';
import CollabCostCenters from './pages/CollabCostCenters';
import ShiftsList from './pages/ShiftsList';
import ShiftsZones from './pages/ShiftsZones';
import Scheduling from './pages/Scheduling';
import Marking from './pages/Marking';
import Reports from './pages/Reports';
import Settings from './pages/Settings';
import NoveltyRequests from './pages/NoveltyRequests';
import NoveltyTypes from './pages/NoveltyTypes';
import SecurityUsers from './pages/SecurityUsers';
import SecurityRoles from './pages/SecurityRoles';
import Sidebar from './components/Sidebar';
import Header from './components/Header';
import { getAuthToken, api } from './services/api';
import { Tenant } from './types';

const App: React.FC = () => {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [currentPage, setCurrentPage] = useState('dashboard');
  const [currentTenant, setCurrentTenant] = useState<Tenant | null>(null);
  const [availableProjects, setAvailableProjects] = useState<any[]>([]);
  const [isBackendOnline, setIsBackendOnline] = useState<boolean>(false);
  const [isTenantLoading, setIsTenantLoading] = useState(false);
  const [userPermissions, setUserPermissions] = useState<string[]>([]);

  useEffect(() => {
    const token = getAuthToken();
    if (token) {
      setIsAuthenticated(true);
      const projects = localStorage.getItem('available_projects');
      if (projects) {
        try { setAvailableProjects(JSON.parse(projects)); } catch (e) {}
      }
    }
  }, []);

  const fetchCompanyData = async () => {
    if (!isAuthenticated) return;
    setIsTenantLoading(true);
    try {
      const companyData = await api.companies.getMe();
      if (companyData && companyData.id) {
        setCurrentTenant(companyData);
        
        const userDataStr = localStorage.getItem('user_data');
        if (userDataStr) {
          const user = JSON.parse(userDataStr);
          const activePerms = await api.users.getEffectivePermissions(user.id);
          setUserPermissions(activePerms);
        }
      }
    } catch (error: any) {
      console.error("Error cargando datos de la empresa:", error);
      if (error.message.toLowerCase().includes('autorizado')) handleLogout();
    } finally {
      setIsTenantLoading(false);
    }
  };

  useEffect(() => {
    if (isAuthenticated) fetchCompanyData();
  }, [isAuthenticated]);

  const checkHealth = async () => {
    const status = await api.health.check();
    setIsBackendOnline(status);
  };

  useEffect(() => {
    checkHealth();
    const interval = setInterval(checkHealth, 30000); 
    return () => clearInterval(interval);
  }, []);

  const handleLogout = () => {
    localStorage.clear();
    setIsAuthenticated(false);
    setCurrentTenant(null);
    setUserPermissions([]);
    setCurrentPage('dashboard');
  };

  const hasPermission = (permission: string) => {
    if (userPermissions.length === 0 && !isTenantLoading) return false;
    return userPermissions.includes(permission);
  };

  const renderPage = () => {
    if (isTenantLoading || !currentTenant) return (
      <div className="h-full flex flex-col items-center justify-center space-y-4 min-h-[400px]">
        <div className="w-10 h-10 border-4 border-brand-cyan border-t-transparent rounded-full animate-spin"></div>
        <p className="text-slate-400 font-bold text-[10px] uppercase tracking-widest">Sincronizando Entorno Seguro...</p>
      </div>
    );

    const pagePermissions: Record<string, string> = {
      dashboard: 'dashboard.view',
      collab_personal: 'collaborators.read',
      collab_contracts: 'collaborators.read',
      collab_positions: 'collaborators.read',
      collab_cost_centers: 'collaborators.read',
      shifts_list: 'shifts.manage',
      shifts_zones: 'shifts.manage',
      scheduling: 'scheduling.manage',
      novelty_requests: 'novelties.manage',
      novelty_types: 'novelties.manage',
      marking: 'attendance.create',
      reports: 'reports.view',
      sec_users: 'users.read',
      sec_roles: 'roles.read',
      settings: 'settings.manage'
    };

    const requiredPermission = pagePermissions[currentPage];
    
    if (requiredPermission && !hasPermission(requiredPermission)) {
      return (
        <div className="h-full flex flex-col items-center justify-center space-y-6 min-h-[400px] text-center p-8 bg-white rounded-[40px] border border-slate-100">
          <div className="w-20 h-20 bg-red-50 text-brand-red rounded-full flex items-center justify-center mb-2">
            <i className="fas fa-lock text-3xl"></i>
          </div>
          <div>
            <h3 className="text-xl font-bold text-brand-navy">Acceso Restringido</h3>
            <p className="text-slate-500 mt-2 max-w-sm">No cuenta con los privilegios suficientes para visualizar este módulo. Por favor, contacte a su administrador.</p>
          </div>
          <button onClick={() => setCurrentPage('dashboard')} className="bg-brand-navy text-white px-8 py-2.5 rounded-2xl font-bold hover:bg-brand-cyan transition-all shadow-lg">Volver al Inicio</button>
        </div>
      );
    }

    switch (currentPage) {
      case 'dashboard': return <Dashboard tenant={currentTenant} />;
      case 'collab_personal': return <CollabPersonal tenantId={currentTenant.id} userPermissions={userPermissions} />;
      case 'collab_contracts': return <CollabContracts tenantId={currentTenant.id} userPermissions={userPermissions} />;
      case 'collab_positions': return <CollabPositions tenantId={currentTenant.id} userPermissions={userPermissions} />;
      case 'collab_cost_centers': return <CollabCostCenters tenantId={currentTenant.id} userPermissions={userPermissions} />;
      case 'shifts_list': return <ShiftsList tenantId={currentTenant.id} />;
      case 'shifts_zones': return <ShiftsZones tenantId={currentTenant.id} />;
      case 'scheduling': return <Scheduling tenantId={currentTenant.id} />;
      case 'novelty_requests': return <NoveltyRequests tenantId={currentTenant.id} userPermissions={userPermissions} />;
      case 'novelty_types': return <NoveltyTypes tenantId={currentTenant.id} userPermissions={userPermissions} />;
      case 'marking': return <Marking tenantId={currentTenant.id} />;
      case 'reports': return <Reports tenantId={currentTenant.id} />;
      case 'sec_users': return <SecurityUsers tenantId={currentTenant.id} />;
      case 'sec_roles': return <SecurityRoles tenantId={currentTenant.id} />;
      case 'settings': return <Settings tenantId={currentTenant.id} />;
      default: return <Dashboard tenant={currentTenant} />;
    }
  };

  return (
    <>
      {!isAuthenticated ? (
        <Landing onLogin={(projects) => {
          if (projects) { setAvailableProjects(projects); localStorage.setItem('available_projects', JSON.stringify(projects)); }
          setIsAuthenticated(true);
        }} />
      ) : (
        <div className="flex min-h-screen bg-slate-50">
          <Sidebar activePage={currentPage} onNavigate={setCurrentPage} tenantPlan={currentTenant?.plan} userPermissions={userPermissions} />
          <div className="flex-1 flex flex-col min-w-0">
            <Header 
              onLogout={handleLogout} 
              currentPage={currentPage} 
              activeTenant={currentTenant}
              availableProjects={availableProjects}
              isOnline={isBackendOnline}
              onRefreshHealth={checkHealth}
              userPermissions={userPermissions}
              onSwitchProject={(p) => { 
                localStorage.setItem('auth_token', p.token); 
                setCurrentTenant(null); 
                setUserPermissions([]);
                fetchCompanyData(); 
              }}
            />
            <main className="p-4 md:p-8 flex-1 overflow-y-auto custom-scrollbar">
              {renderPage()}
            </main>
          </div>
        </div>
      )}
    </>
  );
};

export default App;