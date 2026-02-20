import React, { useState } from 'react';

interface SidebarProps {
  activePage: string;
  onNavigate: (page: string) => void;
  tenantPlan?: string;
  userPermissions: string[];
}

const Sidebar: React.FC<SidebarProps> = ({ activePage, onNavigate, tenantPlan = 'Pro', userPermissions }) => {
  const [isCollabOpen, setIsCollabOpen] = useState(activePage.startsWith('collab_'));
  const [isShiftsOpen, setIsShiftsOpen] = useState(activePage.startsWith('shifts_'));
  const [isNoveltiesOpen, setIsNoveltiesOpen] = useState(activePage.startsWith('novelty_'));
  const [isSecurityOpen, setIsSecurityOpen] = useState(activePage.startsWith('sec_'));

  const menuItems = [
    { id: 'dashboard', icon: 'fa-chart-line', label: 'Panel Principal', perm: 'dashboard.view' },
    { 
      id: 'collaborators', 
      icon: 'fa-users', 
      label: 'Gestión de Talento', 
      perm: 'collaborators.read',
      isSubmenu: true,
      subItems: [
        { id: 'collab_personal', label: 'Personal' },
        { id: 'collab_contracts', label: 'Nómina / Contratos' },
        { id: 'collab_positions', label: 'Cargos' },
        { id: 'collab_cost_centers', label: 'Centros de Costo' },
      ]
    },
    { 
      id: 'shifts_group', 
      icon: 'fa-clock', 
      label: 'Turnos y Zonas', 
      perm: 'shifts.manage',
      isSubmenu: true,
      subItems: [
        { id: 'shifts_list', label: 'Gestión de Turnos' },
        { id: 'shifts_zones', label: 'Zonas de Marcaje' },
      ]
    },
    { id: 'scheduling', icon: 'fa-calendar-alt', label: 'Programación', perm: 'scheduling.manage' },
    { 
      id: 'novelties_group', 
      icon: 'fa-file-medical', 
      label: 'Novedades', 
      perm: 'novelties.manage',
      isSubmenu: true,
      subItems: [
        { id: 'novelty_requests', label: 'Solicitudes' },
        { id: 'novelty_types', label: 'Tipos de Novedad' },
      ]
    },
    { id: 'marking', icon: 'fa-fingerprint', label: 'Marcaje', perm: 'attendance.create' },
    { id: 'reports', icon: 'fa-file-invoice', label: 'Reportes', perm: 'reports.view' },
    { 
      id: 'security_group', 
      icon: 'fa-shield-halved', 
      label: 'Seguridad', 
      perm: 'users.read',
      isSubmenu: true,
      subItems: [
        { id: 'sec_users', label: 'Gestión de Usuarios' },
        { id: 'sec_roles', label: 'Roles y Perfiles' },
      ]
    },
    { id: 'settings', icon: 'fa-cog', label: 'Parámetros', perm: 'settings.manage' },
  ];

  const filteredItems = menuItems.filter(item => userPermissions.includes(item.perm));

  return (
    <aside className="w-64 bg-white border-r border-slate-200 hidden md:flex flex-col h-screen sticky top-0">
      <div className="p-6">
        <div className="flex items-center gap-3 text-brand-navy font-bold text-xl">
          <div className="w-10 h-10 bg-brand-navy text-white rounded-lg flex items-center justify-center">
            <i className="fas fa-fingerprint text-xl"></i>
          </div>
          <span>Asistenza<span className="text-brand-cyan">Pro</span></span>
        </div>
      </div>

      <nav className="flex-1 px-4 py-4 space-y-1 overflow-y-auto custom-scrollbar">
        {filteredItems.length > 0 ? (
          filteredItems.map((item) => (
            <div key={item.id} className="space-y-1">
              {!item.isSubmenu ? (
                <button
                  onClick={() => onNavigate(item.id)}
                  className={`w-full flex items-center gap-3 px-4 py-2 rounded-xl transition-all duration-200 ${
                    activePage === item.id
                      ? 'bg-slate-50 text-brand-cyan font-bold shadow-sm'
                      : 'text-slate-500 hover:bg-slate-50 hover:text-brand-navy'
                  }`}
                >
                  <i className={`fas ${item.icon} w-5 text-center`}></i>
                  <span className="text-sm">{item.label}</span>
                </button>
              ) : (
                <div className="space-y-1">
                  <button
                    onClick={() => {
                      if (item.id === 'collaborators') setIsCollabOpen(!isCollabOpen);
                      if (item.id === 'shifts_group') setIsShiftsOpen(!isShiftsOpen);
                      if (item.id === 'novelties_group') setIsNoveltiesOpen(!isNoveltiesOpen);
                      if (item.id === 'security_group') setIsSecurityOpen(!isSecurityOpen);
                    }}
                    className={`w-full flex items-center justify-between px-4 py-2 rounded-xl transition-all duration-200 ${
                      (item.id === 'collaborators' ? activePage.startsWith('collab_') : 
                       item.id === 'shifts_group' ? activePage.startsWith('shifts_') : 
                       item.id === 'novelties_group' ? activePage.startsWith('novelty_') :
                       activePage.startsWith('sec_'))
                        ? 'text-brand-navy font-bold' 
                        : 'text-slate-500 hover:bg-slate-50 hover:text-brand-navy'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <i className={`fas ${item.icon} w-5 text-center`}></i>
                      <span className="text-sm">{item.label}</span>
                    </div>
                    <i className={`fas fa-chevron-down text-[10px] transition-transform ${(item.id === 'collaborators' ? isCollabOpen : item.id === 'shifts_group' ? isShiftsOpen : item.id === 'novelties_group' ? isNoveltiesOpen : isSecurityOpen) ? 'rotate-180' : ''}`}></i>
                  </button>
                  {(item.id === 'collaborators' ? isCollabOpen : item.id === 'shifts_group' ? isShiftsOpen : item.id === 'novelties_group' ? isNoveltiesOpen : isSecurityOpen) && (
                    <div className="ml-8 space-y-1 border-l-2 border-slate-100 pl-2">
                      {item.subItems?.map(sub => (
                        <button
                          key={sub.id}
                          onClick={() => onNavigate(sub.id)}
                          className={`w-full text-left px-4 py-1.5 rounded-lg text-xs transition-all ${
                            activePage === sub.id 
                              ? 'text-brand-cyan font-bold bg-brand-cyan/5' 
                              : 'text-slate-400 hover:text-brand-navy hover:bg-slate-50'
                          }`}
                        >
                          {sub.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          ))
        ) : (
          <div className="p-4 text-center">
            <p className="text-[10px] font-bold text-slate-400 uppercase leading-relaxed">Esperando autorización de perfil...</p>
          </div>
        )}
      </nav>

      <div className="p-4 border-t border-slate-100">
        <div className="bg-gradient-to-br from-brand-navy to-brand-cyan rounded-2xl p-4 text-white shadow-lg">
          <p className="text-[10px] font-bold opacity-80 uppercase tracking-widest">Estado SaaS</p>
          <p className="text-sm font-bold mt-1">Plan {tenantPlan} Activo</p>
        </div>
      </div>
    </aside>
  );
};

export default Sidebar;