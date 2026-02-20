import React, { useState, useEffect, useMemo } from 'react';
import { api } from '../services/api';

const SecurityUsers: React.FC<{ tenantId: string }> = ({ tenantId }) => {
  const [users, setUsers] = useState<any[]>([]);
  const [roles, setRoles] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [viewMode, setViewMode] = useState<'table' | 'cards'>('table');
  const [summary, setSummary] = useState({ total: 0, active: 0, inactive: 0, blocked: 0 });
  
  // Filtros
  const [userFilter, setUserFilter] = useState('');
  const [roleFilter, setRoleFilter] = useState('All');
  const [statusTab, setStatusTab] = useState<'All' | 'Active' | 'Blocked'>('All');
  const [periodFilter, setPeriodFilter] = useState('All');
  const [classificationFilter, setClassificationFilter] = useState('All');

  // Modales
  const [showUserModal, setShowUserModal] = useState(false);
  const [showPermsModal, setShowPermsModal] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [showStatusConfirm, setShowStatusConfirm] = useState(false);
  const [showRestrictionModal, setShowRestrictionModal] = useState(false);
  const [showLogsModal, setShowLogsModal] = useState(false);
  const [restrictionMessage, setRestrictionMessage] = useState('');
  
  // Gestión de Permisos
  const [editingEntity, setEditingEntity] = useState<{ id: string, name: string } | null>(null);
  const [availablePerms, setAvailablePerms] = useState<any[]>([]);
  const [selectedPerms, setSelectedPerms] = useState<string[]>([]);
  const [permSearchTerm, setPermSearchTerm] = useState('');

  // Estados de confirmación y auditoría
  const [userToDelete, setUserToDelete] = useState<any>(null);
  const [userToToggle, setUserToToggle] = useState<any>(null);
  const [userLogs, setUserLogs] = useState<any[]>([]);
  const [selectedUserForLogs, setSelectedUserForLogs] = useState<any>(null);
  const [expandedLogId, setExpandedLogId] = useState<string | null>(null);
  const [logSearchTerm, setLogSearchTerm] = useState('');

  // Formularios
  const [userForm, setUserForm] = useState({
    id: '', email: '', password: '', first_name: '', last_name: '', collaborator_id: '', is_locked: false, role_ids: [] as string[]
  });

  const fetchData = async (isRefresh = false) => {
    if (!isRefresh) setLoading(true);
    try {
      const [u, r, s] = await Promise.all([
        api.users.list(userFilter), 
        api.roles.list(''),
        api.users.getSummary()
      ]);
      setUsers(u); 
      setRoles(r);
      setSummary(s);
    } catch (e: any) { 
      handleApiError(e);
    } finally { 
      setLoading(false); 
    }
  };

  useEffect(() => { fetchData(); }, [tenantId]);

  useEffect(() => {
    const timer = setTimeout(() => {
        if (!loading) {
            setLoading(true);
            api.users.list(userFilter).then(u => { setUsers(u); setLoading(false); }).catch(() => setLoading(false));
        }
    }, 1000);
    return () => clearTimeout(timer);
  }, [userFilter]);

  const handleApiError = (err: any) => {
    const msg = err.message || 'Error en la operación';
    if (msg.toLowerCase().includes('insuficientes') || msg.includes('403')) {
      setRestrictionMessage(`Acceso Denegado: Su perfil no cuenta con los permisos necesarios para ejecutar esta acción administrativa.`);
      setShowRestrictionModal(true);
    } else if (
      msg.includes('Restricción') || 
      msg.includes('dependencias') || 
      msg.includes('No es posible eliminar') ||
      msg.includes('registros')
    ) {
      setRestrictionMessage(msg);
      setShowRestrictionModal(true);
    } else {
      alert(msg);
    }
  };

  const exportUsersCSV = () => {
    if (users.length === 0) return;
    const headers = "Nombre,Email,Estado\n";
    const rows = filteredUsers.map(u => `${u.first_name} ${u.last_name},${u.email},${u.is_locked ? 'Bloqueado' : 'Activo'}`).join("\n");
    const blob = new Blob([headers + rows], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `Usuarios_Seguridad_${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
  };

  const openUserLogs = async (user: any) => {
    setSelectedUserForLogs(user);
    setExpandedLogId(null);
    setLogSearchTerm('');
    setLoading(true);
    try {
      const logs = await api.users.getLogs(user.id);
      setUserLogs(logs);
      setShowLogsModal(true);
    } catch (err: any) {
      handleApiError(err);
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteUser = async () => {
    if (!userToDelete) return;
    setIsSubmitting(true);
    try {
      await api.users.delete(userToDelete.id);
      setShowDeleteConfirm(false);
      setUserToDelete(null);
      await fetchData();
    } catch (err: any) {
      handleApiError(err);
      setShowDeleteConfirm(false);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleStatus = async () => {
    if (!userToToggle) return;
    setIsSubmitting(true);
    try {
      await api.users.update(userToToggle.id, {
        ...userToToggle,
        is_locked: !userToToggle.is_locked
      });
      setShowStatusConfirm(false);
      setUserToToggle(null);
      await fetchData();
    } catch (err: any) {
      handleApiError(err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const openPermsMatrix = async (entityId: string, name: string) => {
    setEditingEntity({ id: entityId, name });
    setPermSearchTerm('');
    setIsSubmitting(true);
    try {
      const perms = await api.users.getPermissions(entityId);
      setAvailablePerms(perms);
      setSelectedPerms(perms.filter((p: any) => p.assigned == 1 || p.assigned == true).map((p: any) => p.id));
      setShowPermsModal(true);
    } catch (e: any) { 
      handleApiError(e);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSavePerms = async () => {
    if (!editingEntity) return;
    setIsSubmitting(true);
    try {
      await api.users.updatePermissions(editingEntity.id, selectedPerms);
      setShowPermsModal(false);
      await fetchData();
    } catch (e: any) { 
      handleApiError(e);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      if (userForm.id) await api.users.update(userForm.id, userForm);
      else await api.users.create({ ...userForm, is_locked: false });
      setShowUserModal(false);
      await fetchData();
    } catch (e: any) { 
      handleApiError(e);
    } finally { 
      setIsSubmitting(false); 
    }
  };

  const filteredPerms = availablePerms.filter(p => 
    p.name?.toLowerCase().includes(permSearchTerm.toLowerCase()) || 
    p.code?.toLowerCase().includes(permSearchTerm.toLowerCase()) ||
    p.module?.toLowerCase().includes(permSearchTerm.toLowerCase())
  );

  const groupedPerms = filteredPerms.reduce((acc: any, p: any) => {
    if (!acc[p.module]) acc[p.module] = [];
    acc[p.module].push(p);
    return acc;
  }, {});

  const handleToggleModulePerms = (module: string, checked: boolean) => {
    const modulePermIds = groupedPerms[module].map((p: any) => p.id);
    if (checked) {
        setSelectedPerms(prev => Array.from(new Set([...prev, ...modulePermIds])));
    } else {
        setSelectedPerms(prev => prev.filter(id => !modulePermIds.includes(id)));
    }
  };

  const filteredLogs = userLogs.filter(log => 
    log.action?.toLowerCase().includes(logSearchTerm.toLowerCase()) ||
    log.entity?.toLowerCase().includes(logSearchTerm.toLowerCase())
  );

  const handleSelectAllPerms = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.checked) {
      setSelectedPerms(filteredPerms.map(p => p.id));
    } else {
      setSelectedPerms([]);
    }
  };

  const renderDetailJson = (details: any) => {
    if (!details) return null;
    return (
      <div className="bg-slate-900 text-brand-cyan p-4 rounded-2xl font-mono text-[10px] overflow-x-auto mt-2 animate-in slide-in-from-top-2">
        {details.changes ? (
          <div>
            <p className="text-white font-bold mb-2 uppercase tracking-widest text-[9px] border-b border-brand-cyan/20 pb-1">Diferencias Detectadas</p>
            {Object.keys(details.changes).map(key => (
              <div key={key} className="mb-1">
                <span className="text-slate-400">{key}:</span> {JSON.stringify(details.changes[key].from)} <i className="fas fa-long-arrow-alt-right mx-1 opacity-50"></i> <span className="text-white font-bold">{JSON.stringify(details.changes[key].to)}</span>
              </div>
            ))}
          </div>
        ) : (
          <pre className="custom-scrollbar">{JSON.stringify(details, null, 2)}</pre>
        )}
      </div>
    );
  };

  const filteredUsers = useMemo(() => {
    return users.filter(u => {
      const matchesSearch = `${u.first_name} ${u.last_name}`.toLowerCase().includes(userFilter.toLowerCase()) ||
                           u.email.toLowerCase().includes(userFilter.toLowerCase());
      const matchesStatus = statusTab === 'All' || (statusTab === 'Active' ? !u.is_locked : u.is_locked);
      const matchesRole = roleFilter === 'All' || u.role_ids.includes(roleFilter);
      return matchesSearch && matchesStatus && matchesRole;
    }).sort((a, b) => {
        const nameA = `${a.first_name} ${a.last_name}`.toLowerCase();
        const nameB = `${b.first_name} ${b.last_name}`.toLowerCase();
        return nameA.localeCompare(nameB, 'es');
    });
  }, [users, userFilter, statusTab, roleFilter]);

  return (
    <div className="space-y-6 animate-in fade-in duration-500 relative pb-24">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-brand-navy">Gestión de Usuarios</h2>
          <p className="text-slate-500 text-sm">Control centralizado de acceso al sistema y niveles de privilegio.</p>
        </div>
      </div>

      <div className="bg-white rounded-[32px] border border-slate-200 shadow-sm overflow-hidden min-h-[400px]">
        <div className="p-6 border-b border-slate-100 flex flex-col md:flex-row justify-between items-center bg-slate-50/30 gap-6">
           <div className="flex flex-wrap items-center gap-4 w-full md:flex-1">
              {/* Buscador Estilo Cargos */}
              <div className="relative w-full sm:w-64">
                  <i className="fas fa-search absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 text-xs"></i>
                  <input type="text" placeholder="Buscar usuario o email..." value={userFilter} onChange={e => setUserFilter(e.target.value)} className="w-full pl-10 pr-4 py-2 bg-white rounded-xl border border-slate-200 outline-none text-xs shadow-sm focus:border-brand-cyan transition-all" />
              </div>

              {/* Filtro por Rol (Box) */}
              <select value={roleFilter} onChange={e => setRoleFilter(e.target.value)} className="bg-white border border-slate-200 rounded-xl px-4 py-2 text-xs font-bold text-brand-navy outline-none h-9 shadow-sm">
                  <option value="All">Todos los Roles</option>
                  {roles.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}
              </select>

              {/* Filtro por Estado (Tab) */}
              <div className="flex bg-slate-100 p-1 rounded-xl shadow-inner border border-slate-200 h-fit">
                  {[{id:'All',label:'Todos'},{id:'Active',label:'Activos'},{id:'Blocked',label:'Bloqueados'}].map(s => (
                      <button key={s.id} onClick={() => setStatusTab(s.id as any)} className={`px-4 py-1.5 rounded-lg text-[10px] font-black uppercase transition-all ${statusTab === s.id ? 'bg-white text-brand-navy shadow-sm' : 'text-slate-400 hover:text-slate-600'}`}>{s.label}</button>
                  ))}
              </div>

              {/* Filtros Auxiliares (Alineados izquierda) */}
              <select value={periodFilter} onChange={e => setPeriodFilter(e.target.value)} className="bg-white border border-slate-200 rounded-xl px-4 py-2 text-xs font-bold text-brand-navy outline-none h-9 shadow-sm">
                  <option value="All">Periodo: Todos</option>
                  <option value="Today">Registrados Hoy</option>
                  <option value="Month">Este Mes</option>
              </select>

              <select value={classificationFilter} onChange={e => setClassificationFilter(e.target.value)} className="bg-white border border-slate-200 rounded-xl px-4 py-2 text-xs font-bold text-brand-navy outline-none h-9 shadow-sm">
                  <option value="All">Clasificación: Todas</option>
                  <option value="Admin">Administrativos</option>
                  <option value="User">Estándar</option>
              </select>
           </div>

           <div className="flex items-center gap-3">
              <div className="flex gap-1.5 mr-2 border-r border-slate-200 pr-4">
                  <button onClick={exportUsersCSV} className="w-9 h-9 rounded-xl bg-white border border-slate-200 text-brand-navy flex items-center justify-center hover:bg-slate-50 transition-all shadow-sm" title="Exportar CSV">
                      <i className="fas fa-file-export"></i>
                  </button>
                  <button onClick={() => fetchData(true)} className="w-9 h-9 rounded-xl bg-white border border-slate-200 text-brand-navy flex items-center justify-center hover:bg-slate-50 transition-all shadow-sm" title="Refrescar">
                      <i className="fas fa-sync-alt"></i>
                  </button>
                  <button onClick={() => { setUserForm({id: '', email: '', password: '', first_name: '', last_name: '', collaborator_id: '', is_locked: false, role_ids: []}); setShowUserModal(true); }} className="w-9 h-9 rounded-xl bg-brand-navy text-white flex items-center justify-center hover:bg-brand-cyan transition-all shadow-md" title="Nuevo Usuario">
                      <i className="fas fa-user-plus"></i>
                  </button>
              </div>

              <div className="flex bg-slate-100 p-1 rounded-xl shadow-inner border border-slate-200 h-fit">
                  <button onClick={() => setViewMode('table')} className={`w-9 h-9 rounded-lg flex items-center justify-center transition-all ${viewMode === 'table' ? 'bg-white text-brand-navy shadow-sm' : 'text-slate-400 hover:text-brand-navy'}`} title="Vista Tabla">
                      <i className="fas fa-list text-[10px]"></i>
                  </button>
                  <button onClick={() => setViewMode('cards')} className={`w-9 h-9 rounded-lg flex items-center justify-center transition-all ${viewMode === 'cards' ? 'bg-white text-brand-navy shadow-sm' : 'text-slate-400 hover:text-brand-navy'}`} title="Vista Tarjetas">
                      <i className="fas fa-th-large text-[10px]"></i>
                  </button>
              </div>
           </div>
        </div>

        {viewMode === 'table' ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left">
                <thead className="bg-slate-50 text-[10px] font-bold uppercase text-slate-400">
                <tr>
                    <th className="px-6 py-5">Fecha Alta</th>
                    <th className="px-6 py-5">Identidad</th>
                    <th className="px-6 py-5">Roles Asignados</th>
                    <th className="px-6 py-5 text-center">Estado de Cuenta</th>
                    <th className="px-6 py-5 text-right">Gestión</th>
                </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                {loading && filteredUsers.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="p-20 text-center text-slate-400">
                      <div className="flex flex-col items-center gap-3">
                        <i className="fas fa-spinner animate-spin text-brand-cyan text-2xl"></i>
                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Consultando registros...</p>
                      </div>
                    </td>
                  </tr>
                ) : filteredUsers.map(u => (
                    <tr key={u.id} className="hover:bg-slate-50/50 transition-colors group">
                    <td className="px-6 py-4 text-[11px] font-bold text-slate-400">
                        {u.createdAt ? new Date(u.createdAt).toLocaleDateString() : 'N/A'}
                    </td>
                    <td className="px-6 py-4">
                        <p className="text-sm font-bold text-brand-navy">{u.first_name} {u.last_name}</p>
                        <p className="text-[11px] text-slate-400">{u.email}</p>
                    </td>
                    <td className="px-6 py-4">
                        <div className="flex flex-wrap gap-1">
                        {roles.filter(r => u.role_ids.includes(r.id)).map(r => (
                            <span key={r.id} className="px-2 py-0.5 bg-brand-navy/5 text-brand-navy text-[9px] font-bold rounded-md border border-brand-navy/10">{r.name}</span>
                        ))}
                        </div>
                    </td>
                    <td className="px-6 py-4 text-center">
                        <button 
                          onClick={() => { setUserToToggle(u); setShowStatusConfirm(true); }}
                          title={u.is_locked ? "Desbloquear usuario" : "Bloquear usuario"}
                          className={`px-3 py-1 rounded-full text-[9px] font-black uppercase transition-all ${u.is_locked ? 'bg-red-50 text-brand-red border border-brand-red/20 hover:bg-brand-red hover:text-white' : 'bg-brand-lime/10 text-brand-lime border-brand-lime/20 hover:bg-brand-lime hover:text-white'}`}
                        >
                          {u.is_locked ? 'Bloqueado' : 'Activo'}
                        </button>
                    </td>
                    <td className="px-6 py-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                            <button title="Auditoría Forense" onClick={() => openUserLogs(u)} className="w-8 h-8 bg-slate-50 text-slate-500 rounded-xl hover:bg-brand-navy hover:text-white flex items-center justify-center transition-all"><i className="fas fa-history text-xs"></i></button>
                            <button title="Privilegios Directos" onClick={() => openPermsMatrix(u.id, u.first_name)} className="w-8 h-8 bg-slate-50 text-brand-cyan rounded-xl hover:bg-brand-cyan hover:text-white flex items-center justify-center transition-all"><i className="fas fa-user-shield text-xs"></i></button>
                            <button onClick={() => { setUserForm({ ...u, password: '', is_locked: u.is_locked == 1 || u.is_locked === true, role_ids: u.role_ids || [] }); setShowUserModal(true); }} className="w-8 h-8 bg-slate-50 text-slate-400 rounded-xl hover:bg-brand-navy hover:text-white flex items-center justify-center transition-all"><i className="fas fa-edit text-xs"></i></button>
                            <button onClick={() => { setUserToDelete(u); setShowDeleteConfirm(true); }} className="w-8 h-8 bg-slate-50 text-brand-red rounded-xl hover:bg-brand-red hover:text-white flex items-center justify-center transition-all"><i className="fas fa-trash text-xs"></i></button>
                        </div>
                    </td>
                    </tr>
                ))}
                {filteredUsers.length === 0 && !loading && (
                   <tr><td colSpan={5} className="p-12 text-center text-slate-400 italic text-sm">No hay usuarios que coincidan con los filtros aplicados</td></tr>
                )}
                </tbody>
            </table>
          </div>
        ) : (
          <div className="p-8 grid grid-cols-1 md:grid-cols-3 lg:grid-cols-4 gap-8">
              {filteredUsers.map(u => (
                  <div key={u.id} className="bg-slate-50 border border-slate-100 rounded-[32px] p-6 hover:shadow-xl transition-all relative group flex flex-col h-full animate-in zoom-in">
                      <div className="flex justify-between items-start mb-6">
                          <div className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${u.is_locked ? 'bg-red-100 text-red-500' : 'bg-brand-navy/10 text-brand-navy'}`}>
                              <i className={`fas ${u.is_locked ? 'fa-user-lock' : 'fa-user-check'} text-lg`}></i>
                          </div>
                          <span onClick={() => { setUserToToggle(u); setShowStatusConfirm(true); }} className={`px-2.5 py-1 rounded-full text-[8px] font-black uppercase border cursor-pointer transition-all ${u.is_locked ? 'bg-red-50 text-brand-red border-brand-red/20' : 'bg-brand-lime/10 text-brand-lime border-brand-lime/20'}`}>
                              {u.is_locked ? 'Bloqueado' : 'Activo'}
                          </span>
                      </div>
                      
                      <div className="mb-4">
                          <h3 className="text-base font-bold text-brand-navy leading-tight line-clamp-1">{u.first_name} {u.last_name}</h3>
                          <p className="text-[11px] text-slate-400 mt-1 truncate">{u.email}</p>
                      </div>

                      <div className="space-y-2 mb-6 flex-1">
                          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Roles Asignados</p>
                          <div className="flex flex-wrap gap-1.5">
                              {roles.filter(r => u.role_ids.includes(r.id)).length > 0 ? (
                                  roles.filter(r => u.role_ids.includes(r.id)).map(r => (
                                      <span key={r.id} className="px-2 py-0.5 bg-white border border-slate-100 text-[9px] font-bold text-brand-navy rounded shadow-sm">{r.name}</span>
                                  ))
                              ) : <span className="text-[10px] text-slate-300 italic">Sin roles asignados</span>}
                          </div>
                      </div>

                      <div className="pt-6 border-t border-slate-200 flex gap-2">
                          <button title="Auditoría" onClick={() => openUserLogs(u)} className="w-9 h-9 rounded-xl bg-white border border-slate-200 text-slate-400 hover:bg-brand-navy hover:text-white transition-all flex items-center justify-center shadow-sm"><i className="fas fa-history text-xs"></i></button>
                          <button onClick={() => { setUserForm({ ...u, password: '', is_locked: u.is_locked == 1 || u.is_locked === true, role_ids: u.role_ids || [] }); setShowUserModal(true); }} className="flex-1 py-2 rounded-xl bg-brand-navy text-white text-[10px] font-bold uppercase hover:bg-brand-cyan transition-all flex items-center justify-center gap-2 shadow-md">
                              <i className="fas fa-edit"></i> Editar
                          </button>
                          <button onClick={() => { setUserToDelete(u); setShowDeleteConfirm(true); }} className="w-9 h-9 rounded-xl bg-red-50 text-brand-red border border-red-100 hover:bg-brand-red hover:text-white transition-all flex items-center justify-center shadow-sm">
                              <i className="fas fa-trash-alt text-xs"></i>
                          </button>
                      </div>
                  </div>
              ))}
          </div>
        )}
      </div>

      {/* TARJETA DE TOTALES ANCLADA */}
      <div className="fixed bottom-6 right-8 z-40 animate-in slide-in-from-bottom-4">
        <div className="bg-brand-navy text-white rounded-3xl shadow-2xl p-5 border border-white/10 flex items-center gap-6 glass-morphism">
            <div className="flex flex-col items-center">
                <span className="text-[10px] font-black opacity-60 uppercase tracking-widest leading-none">Power-By</span>
                <div className="flex items-center gap-1 mt-0.5">
                  <i className="fas fa-fingerprint text-brand-cyan text-sm"></i>
                  <span className="text-sm font-black tracking-tighter">Asistenza<span className="text-brand-cyan">Pro</span></span>
                </div>
            </div>
            <div className="h-10 w-px bg-white/10"></div>
            <div className="flex gap-5">
                <div className="text-center">
                    <p className="text-[10px] font-black opacity-60 uppercase tracking-widest text-center leading-none mb-1">Total</p>
                    <p className="text-lg font-black mt-1">{summary.total}</p>
                </div>
                <div className="text-center">
                    <p className="text-[10px] font-black text-brand-lime uppercase tracking-widest text-center leading-none mb-1">Activos</p>
                    <p className="text-lg font-black mt-1 text-brand-lime">{summary.active}</p>
                </div>
                <div className="text-center">
                    <p className="text-[10px] font-black text-brand-red uppercase tracking-widest text-center leading-none mb-1">Inactivos</p>
                    <p className="text-lg font-black mt-1 text-brand-red">{summary.inactive}</p>
                </div>
                <div className="text-center">
                    <p className="text-[10px] font-black text-amber-500 uppercase tracking-widest text-center leading-none mb-1">Bloqueados</p>
                    <p className="text-lg font-black mt-1 text-amber-500">{summary.blocked}</p>
                </div>
            </div>
        </div>
      </div>

      {/* MODAL ELIMINACIÓN USUARIO */}
      {showDeleteConfirm && userToDelete && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center px-4">
          <div className="absolute inset-0 bg-brand-navy/90 backdrop-blur-sm" onClick={() => setShowDeleteConfirm(false)}></div>
          <div className="relative bg-white w-full max-w-sm p-8 rounded-[40px] shadow-2xl animate-in zoom-in text-center">
            <div className="w-16 h-16 bg-red-50 text-brand-red rounded-full flex items-center justify-center mx-auto mb-6">
              <i className="fas fa-user-slash text-2xl"></i>
            </div>
            <h3 className="text-xl font-bold text-brand-navy">¿Eliminar Usuario?</h3>
            <p className="text-slate-500 text-sm mt-2">Está a punto de borrar permanentemente la cuenta. Esta acción no se puede deshacer.</p>
            <div className="mt-8 flex gap-4">
              <button onClick={() => setShowDeleteConfirm(false)} className="flex-1 bg-slate-100 text-slate-600 py-2.5 rounded-2xl font-bold transition-all text-sm">Cancelar</button>
              <button onClick={handleDeleteUser} disabled={isSubmitting} className="flex-1 bg-brand-red text-white py-2.5 rounded-2xl font-bold shadow-lg flex items-center justify-center gap-2 hover:bg-red-700 transition-all text-sm">
                {isSubmitting ? <i className="fas fa-spinner animate-spin"></i> : 'Confirmar'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL CONFIRMACIÓN ESTADO */}
      {showStatusConfirm && userToToggle && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center px-4">
          <div className="absolute inset-0 bg-brand-navy/90 backdrop-blur-sm" onClick={() => setShowStatusConfirm(false)}></div>
          <div className="relative bg-white w-full max-w-sm p-8 rounded-[40px] shadow-2xl animate-in zoom-in text-center">
            <div className={`w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-6 ${userToToggle.is_locked ? 'bg-brand-lime/10 text-brand-lime' : 'bg-red-50 text-brand-red'}`}>
              <i className={`fas ${userToToggle.is_locked ? 'fa-user-check' : 'fa-user-lock'} text-2xl`}></i>
            </div>
            <h3 className="text-xl font-bold text-brand-navy">{userToToggle.is_locked ? '¿Activar?' : '¿Bloquear?'}</h3>
            <div className="mt-8 flex gap-4">
              <button onClick={() => setShowStatusConfirm(false)} className="flex-1 bg-slate-100 text-slate-600 py-2.5 rounded-2xl font-bold transition-all text-sm">No</button>
              <button onClick={handleToggleStatus} disabled={isSubmitting} className={`flex-1 text-white py-2.5 rounded-2xl font-bold shadow-lg flex items-center justify-center gap-2 transition-all text-sm ${userToToggle.is_locked ? 'bg-brand-navy hover:bg-brand-cyan' : 'bg-brand-red hover:bg-red-700'}`}>
                {isSubmitting ? <i className="fas fa-spinner animate-spin"></i> : 'Sí'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL MATRIZ DE PERMISOS */}
      {showPermsModal && editingEntity && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center px-4">
          <div className="absolute inset-0 bg-brand-navy/80 backdrop-blur-sm" onClick={() => setShowPermsModal(false)}></div>
          <div className="relative bg-white w-full max-w-4xl max-h-[85vh] rounded-[40px] shadow-2xl flex flex-col overflow-hidden animate-in zoom-in">
             <div className="p-8 border-b border-slate-100 bg-slate-50/50 flex justify-between items-center shrink-0">
                <div>
                   <h3 className="text-xl font-bold text-brand-navy">Matriz de Privilegios Directos</h3>
                   <p className="text-xs text-slate-500 mt-1">Configurando accesos para: <span className="font-bold text-brand-cyan">{editingEntity.name}</span></p>
                </div>
                <button onClick={() => setShowPermsModal(false)} className="text-slate-400 hover:text-brand-navy"><i className="fas fa-times"></i></button>
             </div>
             <div className="p-6 bg-white border-b border-slate-100 space-y-4 shrink-0">
                <div className="relative">
                   <i className="fas fa-search absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"></i>
                   <input 
                      type="text" 
                      placeholder="Filtrar por nombre, código o módulo..." 
                      className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl outline-none focus:border-brand-cyan text-sm"
                      value={permSearchTerm}
                      onChange={(e) => setPermSearchTerm(e.target.value)}
                   />
                </div>
                <div className="flex items-center justify-between px-2">
                   <label className="flex items-center gap-3 cursor-pointer group">
                      <input 
                        type="checkbox" 
                        className="w-5 h-5 accent-brand-navy cursor-pointer"
                        onChange={handleSelectAllPerms}
                        checked={filteredPerms.length > 0 && filteredPerms.every(p => selectedPerms.includes(p.id))}
                      />
                      <span className="text-xs font-bold text-slate-600 group-hover:text-brand-navy transition-colors uppercase tracking-widest">Seleccionar Todos los Resultados</span>
                   </label>
                   <span className="text-[10px] font-black text-brand-cyan bg-brand-cyan/5 px-3 py-1 rounded-full uppercase">{selectedPerms.length} asignados</span>
                </div>
             </div>
             <div className="flex-1 overflow-y-auto p-6 custom-scrollbar bg-slate-50/30">
                {Object.keys(groupedPerms).map(module => (
                    <div key={module} className="mb-8 last:mb-0">
                        <div className="flex items-center justify-between border-b border-slate-200 pb-2 mb-4 bg-slate-100/50 p-3 rounded-xl">
                            <h4 className="text-[10px] font-black uppercase text-brand-navy tracking-widest">{module}</h4>
                            <label className="flex items-center gap-2 cursor-pointer group">
                                <span className="text-[9px] font-bold text-slate-400 group-hover:text-brand-navy uppercase">Todo el módulo</span>
                                <input 
                                    type="checkbox"
                                    className="w-4 h-4 accent-brand-cyan cursor-pointer"
                                    checked={groupedPerms[module].length > 0 && groupedPerms[module].every((p: any) => selectedPerms.includes(p.id))}
                                    onChange={(e) => handleToggleModulePerms(module, e.target.checked)}
                                />
                            </label>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {groupedPerms[module].map((p: any) => (
                            <label key={p.id} className={`p-4 rounded-2xl border transition-all cursor-pointer flex items-start gap-4 ${selectedPerms.includes(p.id) ? 'bg-white border-brand-cyan shadow-md ring-2 ring-brand-cyan/10' : 'bg-white/50 border-slate-200 hover:border-slate-300'}`}>
                                <input 
                                    type="checkbox" 
                                    className="mt-1 w-4 h-4 accent-brand-navy cursor-pointer"
                                    checked={selectedPerms.includes(p.id)}
                                    onChange={(e) => {
                                    if (e.target.checked) setSelectedPerms([...selectedPerms, p.id]);
                                    else setSelectedPerms(selectedPerms.filter(id => id !== p.id));
                                    }}
                                />
                                <div className="flex-1">
                                    <p className={`text-sm font-bold ${selectedPerms.includes(p.id) ? 'text-brand-navy' : 'text-slate-600'}`}>{p.name}</p>
                                    <p className="text-[10px] text-slate-400 mt-0.5 font-mono">{p.code}</p>
                                </div>
                            </label>
                        ))}
                        </div>
                    </div>
                ))}
             </div>
             <div className="p-6 bg-white border-t border-slate-100 shrink-0 flex gap-4">
                <button onClick={() => setShowPermsModal(false)} className="flex-1 bg-slate-100 text-slate-600 py-3 rounded-2xl font-bold hover:bg-slate-200 transition-all text-sm">Cancelar</button>
                <button onClick={handleSavePerms} disabled={isSubmitting} className="flex-1 bg-brand-navy text-white py-3 rounded-2xl font-bold shadow-xl hover:bg-brand-cyan flex items-center justify-center gap-3 text-sm transition-all">
                   {isSubmitting ? <i className="fas fa-spinner animate-spin"></i> : 'Guardar Cambios'}
                </button>
             </div>
          </div>
        </div>
      )}

      {/* MODAL AUDITORÍA FORENSE */}
      {showLogsModal && selectedUserForLogs && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center px-4">
           <div className="absolute inset-0 bg-brand-navy/80 backdrop-blur-sm" onClick={() => setShowLogsModal(false)}></div>
           <div className="relative bg-white w-full max-w-4xl max-h-[85vh] rounded-[40px] shadow-2xl flex flex-col overflow-hidden animate-in zoom-in">
              <div className="p-8 border-b border-slate-100 bg-slate-50/50 flex justify-between items-center shrink-0">
                 <div>
                    <h3 className="text-xl font-bold text-brand-navy">Bitácora Forense</h3>
                    <p className="text-xs text-slate-400 mt-1">Registros históricos del usuario: <span className="font-bold text-brand-navy">{selectedUserForLogs.first_name}</span></p>
                 </div>
                 <i className="fas fa-history text-slate-200 text-2xl"></i>
              </div>
              <div className="p-4 border-b border-slate-100 bg-white">
                 <div className="relative">
                    <i className="fas fa-search absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"></i>
                    <input 
                      type="text" 
                      placeholder="Filtrar por evento o entidad..." 
                      className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-2xl outline-none focus:border-brand-cyan text-sm"
                      value={logSearchTerm}
                      onChange={(e) => setLogSearchTerm(e.target.value)}
                    />
                 </div>
              </div>
              <div className="flex-1 overflow-y-auto p-0 custom-scrollbar bg-white">
                 <table className="w-full text-left">
                    <thead className="bg-slate-50 text-[10px] font-bold uppercase text-slate-500 sticky top-0 z-10">
                       <tr>
                          <th className="px-6 py-4">Tiempo</th>
                          <th className="px-6 py-4">Evento</th>
                          <th className="px-6 py-4">Entidad</th>
                          <th className="px-6 py-4 text-right">Acción</th>
                       </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                       {filteredLogs.length > 0 ? filteredLogs.map(log => (
                        <React.Fragment key={log.id}>
                          <tr className={`hover:bg-slate-50/50 transition-colors ${expandedLogId === log.id ? 'bg-slate-50' : ''}`}>
                             <td className="px-6 py-4 text-[11px] text-slate-500">{new Date(log.createdAt).toLocaleString()}</td>
                             <td className="px-6 py-4">
                                <span className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase border ${
                                   log.action.includes('SUCCESS') || log.action === 'CREATE' ? 'bg-brand-lime/5 text-brand-lime border-brand-lime/20' : 
                                   log.action.includes('FAILED') || log.action === 'DELETE' ? 'bg-red-50 text-brand-red border-brand-red/20' : 
                                   'bg-brand-cyan/5 text-brand-cyan border-brand-cyan/20'
                                }`}>{log.action}</span>
                             </td>
                             <td className="px-6 py-4 text-[10px] font-bold text-slate-500 uppercase tracking-tighter">{log.entity || 'Sistema'}</td>
                             <td className="px-6 py-4 text-right">
                                {log.details ? (
                                  <button 
                                    onClick={() => setExpandedLogId(expandedLogId === log.id ? null : log.id)}
                                    className="text-[9px] font-black uppercase px-3 py-1 bg-brand-navy/5 text-brand-navy hover:bg-brand-navy hover:text-white rounded-lg transition-all"
                                  >
                                    {expandedLogId === log.id ? 'Ocultar' : 'Detalles'}
                                  </button>
                                ) : <span className="text-[10px] text-slate-300 italic">N/A</span>}
                             </td>
                          </tr>
                          {expandedLogId === log.id && (
                            <tr>
                              <td colSpan={4} className="px-6 py-2 pb-6 bg-slate-50">
                                {renderDetailJson(log.details)}
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                       )) : (
                          <tr><td colSpan={4} className="p-12 text-center text-slate-400 italic text-sm">Sin registros que coincidan.</td></tr>
                       )}
                    </tbody>
                 </table>
              </div>
              <div className="p-6 bg-slate-50 border-t border-slate-100 shrink-0 flex justify-end">
                 <button onClick={() => setShowLogsModal(false)} className="bg-brand-navy text-white px-8 py-2.5 rounded-2xl font-bold hover:bg-brand-cyan transition-all text-sm shadow-xl">Cerrar Historial</button>
              </div>
           </div>
        </div>
      )}

      {/* MODAL RESTRICCIÓN */}
      {showRestrictionModal && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center px-4">
          <div className="absolute inset-0 bg-brand-navy/95 backdrop-blur-md" onClick={() => setShowRestrictionModal(false)}></div>
          <div className="relative bg-white w-full max-w-lg p-10 rounded-[40px] shadow-2xl animate-in zoom-in text-center">
             <div className="w-20 h-20 bg-amber-50 text-amber-500 rounded-full flex items-center justify-center mx-auto mb-6">
                <i className="fas fa-lock text-3xl"></i>
             </div>
             <h3 className="text-2xl font-bold text-brand-navy tracking-tight">Acción Restringida</h3>
             <div className="mt-4 p-6 bg-slate-50 rounded-2xl text-left border border-slate-100 max-h-[30vh] overflow-y-auto custom-scrollbar">
                <p className="text-slate-600 text-sm leading-relaxed whitespace-pre-line">{restrictionMessage}</p>
             </div>
             <div className="mt-8">
                <button onClick={() => setShowRestrictionModal(false)} className="w-full bg-brand-navy text-white py-2.5 rounded-2xl font-bold hover:bg-brand-cyan transition-all text-sm shadow-xl">Entendido</button>
             </div>
          </div>
        </div>
      )}

      {/* MODAL USUARIO */}
      {showUserModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center px-4">
          <div className="absolute inset-0 bg-brand-navy/60 backdrop-blur-sm" onClick={() => setShowUserModal(false)}></div>
          <div className="relative bg-white w-full max-w-lg rounded-[40px] shadow-2xl overflow-hidden animate-in zoom-in">
             <div className="p-8 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
               <h3 className="text-xl font-bold text-brand-navy">{userForm.id ? 'Editar' : 'Nueva Cuenta'}</h3>
               <button onClick={() => setShowUserModal(false)} className="text-slate-400 hover:text-brand-navy"><i className="fas fa-times"></i></button>
             </div>
             <form onSubmit={handleSaveUser} className="p-8 space-y-5">
                <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1">
                        <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Nombres</label>
                        <input required className="w-full px-4 py-2.5 bg-slate-50 border border-slate-100 rounded-2xl outline-none focus:border-brand-cyan" value={userForm.first_name} onChange={e => setUserForm({...userForm, first_name: e.target.value})} />
                    </div>
                    <div className="space-y-1">
                        <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Apellidos</label>
                        <input required className="w-full px-4 py-2.5 bg-slate-50 border border-slate-100 rounded-2xl outline-none focus:border-brand-cyan" value={userForm.last_name} onChange={e => setUserForm({...userForm, last_name: e.target.value})} />
                    </div>
                </div>
                <div className="space-y-1">
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Email</label>
                    <input required type="email" className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl outline-none focus:border-brand-cyan" value={userForm.email} onChange={e => setUserForm({...userForm, email: e.target.value})} />
                </div>
                {!userForm.id && (
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Contraseña</label>
                    <input required type="password" placeholder="8+ caracteres" className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl outline-none" value={userForm.password} onChange={e => setUserForm({...userForm, password: e.target.value})} />
                  </div>
                )}

                {userForm.id && (
                   <div className="space-y-1">
                        <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Estado de Cuenta</label>
                        <select className="w-full px-4 py-2.5 bg-slate-50 border border-slate-100 rounded-2xl outline-none font-bold text-brand-navy"
                            value={userForm.is_locked ? 'locked' : 'active'} 
                            onChange={e => setUserForm({...userForm, is_locked: e.target.value === 'locked'})}>
                            <option value="active">Activo</option>
                            <option value="locked">Bloqueado</option>
                        </select>
                   </div>
                )}
                
                <div className="flex gap-4 pt-4">
                    <button type="button" onClick={() => setShowUserModal(false)} className="flex-1 bg-brand-red text-white py-2.5 rounded-3xl font-bold text-sm shadow-md transition-all">Descartar</button>
                    <button type="submit" disabled={isSubmitting} className="flex-1 bg-brand-navy text-white px-8 py-2.5 rounded-3xl font-bold shadow-lg hover:bg-brand-cyan text-sm transition-all flex items-center justify-center gap-2">
                       {isSubmitting ? <i className="fas fa-spinner animate-spin"></i> : 'Confirmar'}
                    </button>
                </div>
             </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default SecurityUsers;