import { api } from '../services/api';
import React, { useState, useEffect } from 'react';
import { Tenant } from '../types';

interface Notification {
  id: string;
  title: string;
  message: string;
  time: string;
  type: 'danger' | 'warning' | 'info';
  read: boolean;
}

interface HeaderProps {
  onLogout: () => void;
  currentPage: string;
  activeTenant: Tenant | null;
  availableProjects?: any[];
  onSwitchProject?: (project: any) => void;
  isOnline: boolean;
  onRefreshHealth: () => void;
  userPermissions: string[];
}

const Header: React.FC<HeaderProps> = ({ 
  onLogout, 
  currentPage, 
  activeTenant, 
  availableProjects = [], 
  onSwitchProject,
  isOnline,
  onRefreshHealth,
  userPermissions
}) => {
  const [userName, setUserName] = useState('Administrador');
  const [showProjectSwitcher, setShowProjectSwitcher] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [notifications, setNotifications] = useState<Notification[]>([]);

  useEffect(() => {
    const userDataStr = localStorage.getItem('user_data');
    if (userDataStr) {
      try {
        const user = JSON.parse(userDataStr);
        setUserName(`${user.firstName} ${user.lastName}`);
      } catch (e) {
        console.error("Error parsing user data");
      }
    }
  }, []);

  const syncAlerts = async () => {
    if (!activeTenant || !userPermissions.includes('settings.manage')) return;
    try {
      const logs = await api.reports.getAuditLogs();
      if (!Array.isArray(logs)) return;

      // Fix: Cast the type property to match the Notification interface definition to avoid TS string mismatch
      const alerts: Notification[] = logs
        .filter((l: any) => l.action === 'MARK_FAILED' || l.action === 'LOGIN_FAILED' || l.action === 'DELETE')
        .slice(0, 5)
        .map((l: any) => ({
          id: l.id,
          title: l.action === 'MARK_FAILED' ? 'Alerta de Geovalla' : l.action === 'LOGIN_FAILED' ? 'Intento Fallido' : 'Registro Eliminado',
          message: l.details?.error || l.details?.deleted_record?.first_name || 'Evento de seguridad detectado',
          time: new Date(l.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          type: (l.action.includes('FAILED') ? 'danger' : 'warning') as 'danger' | 'warning' | 'info',
          read: false
        }));
      setNotifications(alerts);
    } catch (e) {
      // Silencio para errores de permisos en segundo plano
    }
  };

  useEffect(() => {
    syncAlerts();
    const interval = setInterval(syncAlerts, 60000);
    return () => clearInterval(interval);
  }, [activeTenant, userPermissions]);

  const handleLogoutAction = async () => {
    try {
      await api.auth.logout();
    } catch (e) {
    } finally {
      onLogout();
    }
  };

  const getTitle = () => {
    switch (currentPage) {
      case 'dashboard': return 'Dashboard';
      case 'collaborators': return 'Gestión de Personal';
      case 'shifts': return 'Configuración de Turnos';
      case 'scheduling': return 'Calendario de Turnos';
      case 'marking': return 'Estación de Marcaje';
      case 'reports': return 'Reportes y Analítica';
      case 'settings': return 'Configuración del Sistema';
      case 'novelties': return 'Gestión de Novedades';
      case 'sec_users': return 'Gestión de Usuarios';
      case 'sec_roles': return 'Seguridad y Perfiles';
      default: return 'Inicio';
    }
  };

  return (
    <header className="h-16 bg-white border-b border-slate-200 flex items-center justify-between px-4 md:px-8 sticky top-0 z-20">
      <div className="flex items-center gap-4">
        <button className="md:hidden text-slate-500">
          <i className="fas fa-bars text-xl"></i>
        </button>
        <div className="flex items-center gap-3">
          <div>
            <h1 className="text-lg font-bold text-brand-navy">{getTitle()}</h1>
            <div className="flex items-center gap-2">
              <p className="text-[10px] text-brand-cyan font-bold uppercase tracking-widest leading-none mt-0.5">Asistenza Pro</p>
              <button 
                onClick={onRefreshHealth}
                title={isOnline ? "Servidor Conectado" : "Servidor Desconectado - Click para reintentar"}
                className="flex items-center"
              >
                <div className={`w-2 h-2 rounded-full shadow-sm transition-colors duration-500 ${isOnline ? 'bg-brand-lime shadow-brand-lime/50' : 'bg-brand-red shadow-brand-red/50 animate-pulse'}`}></div>
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-4 md:gap-6">
        <div className="relative">
          <button 
            onClick={() => { setShowNotifications(!showNotifications); setShowProjectSwitcher(false); }}
            className="w-10 h-10 rounded-xl bg-slate-50 text-slate-500 hover:text-brand-navy hover:bg-slate-100 transition-all flex items-center justify-center relative"
          >
            <i className="fas fa-bell"></i>
            {notifications.filter(n => !n.read).length > 0 && (
              <span className="absolute -top-1 -right-1 w-5 h-5 bg-brand-red text-white text-[10px] font-bold rounded-full border-2 border-white flex items-center justify-center animate-bounce">
                {notifications.filter(n => !n.read).length}
              </span>
            )}
          </button>

          {showNotifications && (
            <div className="absolute top-full mt-2 right-0 w-80 bg-white rounded-2xl shadow-2xl border border-slate-100 overflow-hidden animate-in fade-in slide-in-from-top-2 z-50">
              <div className="p-4 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
                <span className="text-xs font-bold text-brand-navy">Alertas en Tiempo Real</span>
                <button onClick={() => setNotifications(n => n.map(x => ({...x, read: true})))} className="text-[10px] font-bold text-brand-cyan hover:underline">Limpiar</button>
              </div>
              <div className="max-h-96 overflow-y-auto custom-scrollbar">
                {notifications.length > 0 ? notifications.map(n => (
                  <div key={n.id} className={`p-4 border-b border-slate-50 hover:bg-slate-50 transition-colors flex gap-3 ${!n.read ? 'bg-blue-50/30' : ''}`}>
                    <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${n.type === 'danger' ? 'bg-red-100 text-red-500' : 'bg-amber-100 text-amber-500'}`}>
                      <i className={`fas ${n.type === 'danger' ? 'fa-exclamation-triangle' : 'fa-info-circle'} text-xs`}></i>
                    </div>
                    <div>
                      <p className="text-xs font-bold text-brand-navy">{n.title}</p>
                      <p className="text-[11px] text-slate-500 mt-0.5 leading-relaxed truncate w-48">{n.message}</p>
                      <p className="text-[9px] font-bold text-slate-400 mt-1 uppercase">{n.time}</p>
                    </div>
                  </div>
                )) : (
                  <div className="p-8 text-center">
                    <p className="text-xs text-slate-400 italic">No hay alertas críticas recientes</p>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {activeTenant && (
          <div className="relative">
            <button 
              onClick={() => { setShowProjectSwitcher(!showProjectSwitcher); setShowNotifications(false); }}
              className="flex items-center bg-slate-50 border border-slate-200 rounded-xl px-4 py-1.5 gap-3 hover:border-brand-cyan transition-all group"
            >
              <div className="w-6 h-6 bg-brand-navy text-white rounded-md flex items-center justify-center text-[10px] group-hover:bg-brand-cyan">
                <i className="fas fa-building"></i>
              </div>
              <div className="text-left">
                <span className="block text-xs font-bold text-brand-dark leading-none">
                  {activeTenant.name}
                </span>
                <span className="text-[9px] font-bold text-slate-400 uppercase tracking-tighter">
                  SaaS Project <i className={`fas fa-chevron-down ml-1 text-[7px] transition-transform ${showProjectSwitcher ? 'rotate-180' : ''}`}></i>
                </span>
              </div>
            </button>

            {showProjectSwitcher && (
              <div className="absolute top-full mt-2 right-0 w-64 bg-white rounded-2xl shadow-2xl border border-slate-100 overflow-hidden animate-in fade-in slide-in-from-top-2 z-50">
                <div className="p-4 border-b border-slate-100 bg-slate-50/50">
                  <span className="text-xs font-bold text-brand-navy">Cambiar de Organización</span>
                </div>
                <div className="max-h-60 overflow-y-auto custom-scrollbar">
                  {availableProjects.length > 0 ? availableProjects.map((p, idx) => (
                    <button 
                      key={idx}
                      onClick={() => {
                        onSwitchProject?.(p);
                        setShowProjectSwitcher(false);
                      }}
                      className={`w-full p-4 text-left hover:bg-slate-50 flex items-center justify-between group transition-all ${activeTenant.id === p.companyId ? 'bg-brand-cyan/5 border-l-4 border-brand-cyan' : ''}`}
                    >
                      <div>
                        <p className={`text-sm font-bold ${activeTenant.id === p.companyId ? 'text-brand-cyan' : 'text-brand-navy'}`}>{p.companyName}</p>
                        <p className="text-[10px] text-slate-400 font-medium">ID: {p.companyId?.slice(0, 8)}</p>
                      </div>
                      {activeTenant.id === p.companyId && <i className="fas fa-check-circle text-brand-cyan"></i>}
                    </button>
                  )) : (
                    <div className="p-4 text-center text-xs text-slate-400 italic">No hay otros proyectos disponibles</div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        <div className="h-8 w-px bg-slate-200 mx-1"></div>

        <div className="flex items-center gap-3">
          <div className="text-right hidden sm:block">
            <p className="text-sm font-bold text-brand-navy leading-none">{userName}</p>
            <p className="text-[10px] text-slate-400 font-bold uppercase mt-1 tracking-tighter">Admin Autenticado</p>
          </div>
          <button 
            onClick={handleLogoutAction}
            className="w-10 h-10 rounded-full bg-slate-100 flex items-center justify-center hover:bg-brand-red hover:text-white transition-all group"
          >
            <i className="fas fa-sign-out-alt text-slate-600 group-hover:text-white"></i>
          </button>
        </div>
      </div>

      {(showProjectSwitcher || showNotifications) && (
        <div className="fixed inset-0 z-40" onClick={() => { setShowProjectSwitcher(false); setShowNotifications(false); }}></div>
      )}
    </header>
  );
};

export default Header;