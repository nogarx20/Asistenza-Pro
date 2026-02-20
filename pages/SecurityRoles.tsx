import React, { useState, useEffect } from 'react';
import { api } from '../services/api';

const SecurityRoles: React.FC<{ tenantId: string }> = ({ tenantId }) => {
  const [users, setUsers] = useState<any[]>([]);
  const [roles, setRoles] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  
  // Filtros
  const [roleFilter, setRoleFilter] = useState('');

  // Modales
  const [showRoleModal, setShowRoleModal] = useState(false);
  const [showPermsModal, setShowPermsModal] = useState(false);
  const [showRoleUsersModal, setShowRoleUsersModal] = useState(false);
  const [showRoleDeleteConfirm, setShowRoleDeleteConfirm] = useState(false);
  const [showRestrictionModal, setShowRestrictionModal] = useState(false);
  const [restrictionMessage, setRestrictionMessage] = useState('');
  
  // Gestión de Permisos
  const [editingEntity, setEditingEntity] = useState<{ id: string, name: string } | null>(null);
  const [availablePerms, setAvailablePerms] = useState<any[]>([]);
  const [selectedPerms, setSelectedPerms] = useState<string[]>([]);
  const [permSearchTerm, setPermSearchTerm] = useState('');

  // Gestión de Usuarios por Rol
  const [availableRoleUsers, setAvailableRoleUsers] = useState<any[]>([]);
  const [selectedRoleUsers, setSelectedRoleUsers] = useState<string[]>([]);
  const [userSearchTerm, setUserSearchTerm] = useState('');

  // Estados de confirmación
  const [roleToDelete, setRoleToDelete] = useState<any>(null);

  const [roleForm, setRoleForm] = useState({
    id: '', name: '', description: ''
  });

  const fetchData = async () => {
    setLoading(true);
    try {
      const [u, r] = await Promise.all([api.users.list(''), api.roles.list(roleFilter)]);
      setUsers(u); setRoles(r);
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
            api.roles.list(roleFilter).then(r => { setRoles(r); setLoading(false); }).catch(() => setLoading(false));
        }
    }, 1000);
    return () => clearTimeout(timer);
  }, [roleFilter]);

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

  const exportRolesCSV = () => {
    if (roles.length === 0) return;
    const headers = "Nombre,Descripción,Usuarios,Permisos\n";
    const rows = roles.map(r => `"${r.name}","${r.description || ''}",${r.user_count},${r.perm_count}`).join("\n");
    const blob = new Blob([headers + rows], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `Roles_${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
  };

  const handleDeleteRole = async () => {
    if (!roleToDelete) return;
    setIsSubmitting(true);
    try {
      await api.roles.delete(roleToDelete.id);
      setShowRoleDeleteConfirm(false);
      setRoleToDelete(null);
      await fetchData();
    } catch (err: any) {
      handleApiError(err);
      setShowRoleDeleteConfirm(false);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSaveRole = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      if (roleForm.id) await api.roles.update(roleForm.id, roleForm);
      else await api.roles.create(roleForm);
      setShowRoleModal(false);
      await fetchData();
    } catch (e: any) { 
      handleApiError(e);
    } finally { 
      setIsSubmitting(false); 
    }
  };

  const openPermsMatrix = async (entityId: string, name: string) => {
    setEditingEntity({ id: entityId, name });
    setPermSearchTerm('');
    setIsSubmitting(true);
    try {
      const perms = await api.roles.getPermissions(entityId);
      setAvailablePerms(perms);
      setSelectedPerms(perms.filter((p: any) => p.assigned == 1 || p.assigned == true).map((p: any) => p.id));
      setShowPermsModal(true);
    } catch (e: any) { 
      handleApiError(e);
    } finally {
      setIsSubmitting(false);
    }
  };

  const openRoleUsersMatrix = async (roleId: string, name: string) => {
    setEditingEntity({ id: roleId, name });
    setUserSearchTerm('');
    setIsSubmitting(true);
    try {
      const roleUsers = await api.roles.getUsers(roleId);
      setAvailableRoleUsers(roleUsers);
      setSelectedRoleUsers(roleUsers.filter((u: any) => u.assigned == 1 || u.assigned == true).map((u: any) => u.id));
      setShowRoleUsersModal(true);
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
      await api.roles.updatePermissions(editingEntity.id, selectedPerms);
      setShowPermsModal(false);
      await fetchData();
    } catch (e: any) { 
      handleApiError(e);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSaveRoleUsers = async () => {
    if (!editingEntity) return;
    setIsSubmitting(true);
    try {
      await api.roles.updateUsers(editingEntity.id, selectedRoleUsers);
      setShowRoleUsersModal(false);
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

  const filteredRoleUsers = availableRoleUsers.filter(u =>
    u.first_name?.toLowerCase().includes(userSearchTerm.toLowerCase()) ||
    u.last_name?.toLowerCase().includes(userSearchTerm.toLowerCase()) ||
    u.email?.toLowerCase().includes(userSearchTerm.toLowerCase())
  );

  const handleSelectAllPerms = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.checked) {
      setSelectedPerms(filteredPerms.map(p => p.id));
    } else {
      setSelectedPerms([]);
    }
  };

  const handleSelectAllRoleUsers = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.checked) {
      setSelectedRoleUsers(filteredRoleUsers.map(u => u.id));
    } else {
      setSelectedRoleUsers([]);
    }
  };

  const filteredRoles = roles.filter(r => 
    r.name.toLowerCase().includes(roleFilter.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center bg-white p-6 rounded-[32px] border border-slate-200 shadow-sm">
         <div className="flex items-center gap-6">
            <div className="relative w-48">
               <i className="fas fa-search absolute left-3 top-1/2 -translate-y-1/2 text-slate-300 text-[10px]"></i>
               <input type="text" placeholder="Filtrar roles..." value={roleFilter} onChange={e => setRoleFilter(e.target.value)} className="w-full pl-8 pr-4 py-1.5 bg-slate-50 border border-slate-100 rounded-xl text-[10px] outline-none focus:border-brand-cyan" />
            </div>
         </div>
         <div className="flex gap-2">
            <button onClick={exportRolesCSV} className="bg-white border border-slate-200 text-brand-navy px-4 py-2 rounded-xl text-xs font-bold hover:bg-slate-50 transition-all flex items-center gap-2">
               <i className="fas fa-file-export"></i> Exportar
            </button>
            <button onClick={() => { setRoleForm({id: '', name: '', description: ''}); setShowRoleModal(true); }} className="bg-brand-navy text-white px-8 py-2.5 rounded-xl text-xs font-bold hover:bg-brand-cyan transition-all flex items-center gap-2 shadow-md">
                <i className="fas fa-shield-plus"></i> Nuevo perfil
            </button>
         </div>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {loading && filteredRoles.length === 0 ? (
          <div className="col-span-full py-20 flex flex-col items-center justify-center gap-4 text-slate-400 text-xs">Cargando perfiles...</div>
        ) : filteredRoles.map(r => (
          <div key={r.id} className="bg-white rounded-[32px] border border-slate-200 shadow-sm flex flex-col hover:border-brand-cyan transition-all overflow-hidden group">
             <div className="p-6 flex-1">
                <div className="flex justify-between items-start mb-4">
                    <div className="w-12 h-12 bg-brand-navy/5 text-brand-navy rounded-2xl flex items-center justify-center">
                        <i className="fas fa-shield-halved text-xl"></i>
                    </div>
                    <div className="flex gap-1">
                        <button title="Editar Información" onClick={() => { setRoleForm({id: r.id, name: r.name, description: r.description || ''}); setShowRoleModal(true); }} className="w-7 h-7 rounded-lg bg-slate-50 text-slate-400 hover:bg-brand-navy hover:text-white transition-all flex items-center justify-center"><i className="fas fa-pen text-[10px]"></i></button>
                        <button title="Eliminar Rol" onClick={() => { setRoleToDelete(r); setShowRoleDeleteConfirm(true); }} className="w-7 h-7 rounded-lg bg-red-50 text-brand-red hover:bg-brand-red hover:text-white transition-all flex items-center justify-center"><i className="fas fa-trash text-[10px]"></i></button>
                    </div>
                </div>
                <h4 className="font-bold text-brand-navy text-lg">{r.name}</h4>
                <div className="flex gap-4 mt-1">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-tighter"><i className="fas fa-users mr-1"></i> {r.user_count} usuarios</span>
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-tighter"><i className="fas fa-key mr-1"></i> {r.perm_count} permisos</span>
                </div>
                <p className="text-xs text-slate-400 mt-2 line-clamp-2 leading-relaxed min-h-[32px]">{r.description || 'Perfil sin descripción asignada.'}</p>
             </div>
             <div className="px-6 pb-6 mt-auto flex gap-2">
                <button onClick={() => openRoleUsersMatrix(r.id, r.name)} className="flex-1 py-2 bg-brand-navy/5 text-brand-navy text-[10px] font-black uppercase rounded-xl hover:bg-brand-navy hover:text-white transition-all flex items-center justify-center gap-2">
                   <i className="fas fa-users"></i> usuarios
                </button>
                <button onClick={() => openPermsMatrix(r.id, r.name)} className="flex-1 py-2 bg-slate-50 text-brand-navy text-[10px] font-black uppercase rounded-xl hover:bg-brand-navy hover:text-white transition-all flex items-center justify-center gap-2">
                   <i className="fas fa-key"></i> permisos
                </button>
             </div>
          </div>
        ))}
        {filteredRoles.length === 0 && !loading && (
           <div className="col-span-full py-12 text-center text-slate-400 italic text-sm">No se encontraron roles</div>
        )}
      </div>

      {/* MODAL ELIMINACIÓN ROL */}
      {showRoleDeleteConfirm && roleToDelete && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center px-4">
          <div className="absolute inset-0 bg-brand-navy/90 backdrop-blur-sm" onClick={() => setShowRoleDeleteConfirm(false)}></div>
          <div className="relative bg-white w-full max-w-sm p-8 rounded-[40px] shadow-2xl animate-in zoom-in text-center">
            <div className="w-16 h-16 bg-red-50 text-brand-red rounded-full flex items-center justify-center mx-auto mb-6">
              <i className="fas fa-shield-slash text-2xl"></i>
            </div>
            <h3 className="text-xl font-bold text-brand-navy">¿Eliminar Rol?</h3>
            <p className="text-slate-500 text-sm mt-2 leading-relaxed">¿Está seguro que desea borrar permanentemente el rol <span className="font-bold text-brand-navy">{roleToDelete.name}</span>?</p>
            <div className="mt-8 flex gap-4">
              <button onClick={() => setShowRoleDeleteConfirm(false)} className="flex-1 bg-slate-100 text-slate-600 py-2.5 rounded-2xl font-bold transition-all text-sm">Cancelar</button>
              <button onClick={handleDeleteRole} disabled={isSubmitting} className="flex-1 bg-brand-red text-white py-2.5 rounded-2xl font-bold shadow-lg flex items-center justify-center gap-2 hover:bg-red-700 transition-all text-sm">
                {isSubmitting ? <i className="fas fa-spinner animate-spin"></i> : 'Confirmar'}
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
                   <h3 className="text-xl font-bold text-brand-navy">Matriz de Privilegios de Rol</h3>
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

      {/* MODAL USUARIOS DEL ROL */}
      {showRoleUsersModal && editingEntity && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center px-4">
          <div className="absolute inset-0 bg-brand-navy/80 backdrop-blur-sm" onClick={() => setShowRoleUsersModal(false)}></div>
          <div className="relative bg-white w-full max-w-2xl max-h-[85vh] rounded-[40px] shadow-2xl flex flex-col overflow-hidden animate-in zoom-in">
             <div className="p-8 border-b border-slate-100 bg-slate-50/50 flex justify-between items-center shrink-0">
                <div>
                   <h3 className="text-xl font-bold text-brand-navy">Asignación de Usuarios</h3>
                   <p className="text-xs text-slate-500 mt-1">Perfil Seleccionado: <span className="font-bold text-brand-cyan">{editingEntity.name}</span></p>
                </div>
                <button onClick={() => setShowRoleUsersModal(false)} className="text-slate-400 hover:text-brand-navy"><i className="fas fa-times"></i></button>
             </div>
             <div className="p-6 bg-white border-b border-slate-100 space-y-4 shrink-0">
                <div className="relative">
                   <i className="fas fa-search absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"></i>
                   <input 
                      type="text" 
                      placeholder="Buscar por nombre o email..." 
                      className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl outline-none focus:border-brand-cyan text-sm"
                      value={userSearchTerm}
                      onChange={(e) => setUserSearchTerm(e.target.value)}
                   />
                </div>
                <div className="flex items-center justify-between px-2">
                   <label className="flex items-center gap-3 cursor-pointer group">
                      <input 
                        type="checkbox" 
                        className="w-5 h-5 accent-brand-navy cursor-pointer"
                        onChange={handleSelectAllRoleUsers}
                        checked={filteredRoleUsers.length > 0 && filteredRoleUsers.every(u => selectedRoleUsers.includes(u.id))}
                      />
                      <span className="text-xs font-bold text-slate-600 group-hover:text-brand-navy transition-colors uppercase tracking-widest">Seleccionar Todos</span>
                   </label>
                   <span className="text-[10px] font-black text-brand-cyan bg-brand-cyan/5 px-3 py-1 rounded-full uppercase">{selectedRoleUsers.length} vinculados</span>
                </div>
             </div>
             <div className="flex-1 overflow-y-auto p-6 custom-scrollbar bg-slate-50/30">
                <div className="grid grid-cols-1 gap-2">
                   {filteredRoleUsers.map(u => (
                      <label key={u.id} className={`p-4 rounded-2xl border transition-all cursor-pointer flex items-center gap-4 ${selectedRoleUsers.includes(u.id) ? 'bg-white border-brand-cyan shadow-sm ring-2 ring-brand-cyan/5' : 'bg-white/50 border-slate-200 hover:border-slate-300'}`}>
                         <input 
                            type="checkbox" 
                            className="w-4 h-4 accent-brand-navy cursor-pointer"
                            checked={selectedRoleUsers.includes(u.id)}
                            onChange={(e) => {
                               if (e.target.checked) setSelectedRoleUsers([...selectedRoleUsers, u.id]);
                               else setSelectedRoleUsers(selectedRoleUsers.filter(id => id !== u.id));
                            }}
                         />
                         <div className="w-10 h-10 bg-slate-100 rounded-xl flex items-center justify-center shrink-0">
                            <i className="fas fa-user text-slate-400"></i>
                         </div>
                         <div className="flex-1 min-w-0">
                            <p className={`text-sm font-bold truncate ${selectedRoleUsers.includes(u.id) ? 'text-brand-navy' : 'text-slate-600'}`}>{u.first_name} {u.last_name}</p>
                            <p className="text-xs text-slate-400 truncate">{u.email}</p>
                         </div>
                      </label>
                   ))}
                </div>
             </div>
             <div className="p-6 bg-white border-t border-slate-100 shrink-0 flex gap-4">
                <button onClick={() => setShowRoleUsersModal(false)} className="flex-1 bg-slate-100 text-slate-600 py-3 rounded-2xl font-bold hover:bg-slate-200 transition-all text-sm">Cancelar</button>
                <button onClick={handleSaveRoleUsers} disabled={isSubmitting} className="flex-1 bg-brand-navy text-white py-3 rounded-2xl font-bold shadow-xl hover:bg-brand-cyan flex items-center justify-center gap-3 text-sm transition-all">
                   {isSubmitting ? <i className="fas fa-spinner animate-spin"></i> : 'Confirmar Asignación'}
                </button>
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

      {/* MODAL ROLES */}
      {showRoleModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center px-4">
          <div className="absolute inset-0 bg-brand-navy/60 backdrop-blur-sm" onClick={() => setShowRoleModal(false)}></div>
          <div className="relative bg-white w-full max-w-md rounded-[40px] shadow-2xl overflow-hidden animate-in zoom-in">
             <div className="p-8 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
               <h3 className="text-xl font-bold text-brand-navy">{roleForm.id ? 'Modificar' : 'Nuevo Rol'}</h3>
               <button onClick={() => setShowRoleModal(false)} className="text-slate-400 hover:text-brand-navy"><i className="fas fa-times"></i></button>
             </div>
             <form onSubmit={handleSaveRole} className="p-8 space-y-5">
                <div className="space-y-1">
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Nombre</label>
                    <input required className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl outline-none focus:border-brand-cyan" placeholder="Ej: Supervisor" value={roleForm.name} onChange={e => setRoleForm({...roleForm, name: e.target.value})} />
                </div>
                <div className="space-y-1">
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Descripción</label>
                    <textarea rows={3} className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl focus:border-brand-cyan outline-none" value={roleForm.description} onChange={e => setRoleForm({...roleForm, description: e.target.value})} />
                </div>
                <div className="flex gap-4 pt-4">
                    <button type="button" onClick={() => setShowRoleModal(false)} className="flex-1 bg-brand-red text-white py-2.5 rounded-3xl font-bold transition-all text-sm">Cancelar</button>
                    <button type="submit" disabled={isSubmitting} className="flex-1 bg-brand-navy text-white px-8 py-2.5 rounded-3xl font-bold hover:bg-brand-cyan transition-all text-sm shadow-md">
                       {isSubmitting ? <i className="fas fa-spinner animate-spin"></i> : 'Guardar'}
                    </button>
                </div>
             </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default SecurityRoles;