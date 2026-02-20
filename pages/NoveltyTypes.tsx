import React, { useState, useEffect } from 'react';
import { api } from '../services/api';

interface NoveltyTypesProps {
  tenantId: string;
  userPermissions: string[];
}

const NoveltyTypes: React.FC<NoveltyTypesProps> = ({ tenantId, userPermissions }) => {
  const [noveltyTypes, setNoveltyTypes] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [showStatusConfirm, setShowStatusConfirm] = useState(false);
  const [showRestrictionModal, setShowRestrictionModal] = useState(false);
  const [restrictionMessage, setRestrictionMessage] = useState('');
  const [confirmData, setConfirmData] = useState<{id: string, name: string, action?: string} | null>(null);
  const [typeToToggle, setTypeToToggle] = useState<any>(null);

  // Filtros y Vista
  const [typeFilter, setTypeFilter] = useState('');
  const [classificationFilter, setClassificationFilter] = useState('All');
  const [periodFilter, setPeriodFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState<'All' | 'Active' | 'Inactive'>('All');
  const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards');

  // Permisos
  const canManage = userPermissions.includes('novelties.manage');

  // Formulario
  const [typeForm, setTypeForm] = useState({
    id: '', name: '', prefix: '', period: 'Día', type: 'Ausencia Justificada', generates_man_hours: false, is_active: true
  });

  const fetchData = async () => {
    setLoading(true);
    try {
      const typesData = await api.novelties.listTypes();
      setNoveltyTypes(typesData);
    } catch (err) {
      console.error("Error cargando tipos de novedad", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [tenantId]);

  const handleSaveType = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManage) return;
    setIsSubmitting(true);
    try {
      if (typeForm.id) await api.novelties.updateType(typeForm.id, typeForm);
      else await api.novelties.createType(typeForm);
      setShowModal(false);
      fetchData();
    } catch (err: any) {
      handleApiError(err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleApiError = (err: any) => {
    const msg = err.message || 'Error en la operación';
    if (msg.includes('Restricción') || msg.includes('solicitudes') || msg.includes('integridad')) {
      setRestrictionMessage(msg);
      setShowRestrictionModal(true);
    } else {
      alert(msg);
    }
  };

  const openDeleteConfirm = (type: any) => {
    if (!canManage) return;
    if (type.request_count > 0) {
      setRestrictionMessage(`Acción Denegada: El tipo de novedad "${type.name}" posee ${type.request_count} solicitud(es) registradas en el historial. \n\nNo es posible eliminar categorías con datos vinculados por integridad histórica. Le recomendamos marcar el tipo como "Inactivo" para suspender su uso.`);
      setShowRestrictionModal(true);
    } else {
      setConfirmData({ id: type.id, name: type.name });
      setShowConfirmModal(true);
    }
  };

  const openStatusToggle = (type: any) => {
    if (!canManage) return;
    if (type.is_active && type.active_request_count > 0) {
      setRestrictionMessage(`Acción Denegada: No es posible inactivar el tipo "${type.name}" porque existen ${type.active_request_count} solicitud(es) activas en este momento. \n\nDebe esperar a que estas finalicen o anularlas antes de suspender esta categoría.`);
      setShowRestrictionModal(true);
    } else {
      setTypeToToggle(type);
      setShowStatusConfirm(true);
    }
  };

  const executeDelete = async () => {
    if (!confirmData || !canManage) return;
    setIsSubmitting(true);
    try {
      await api.novelties.deleteType(confirmData.id);
      setShowConfirmModal(false);
      setConfirmData(null);
      fetchData();
    } catch (err: any) {
      handleApiError(err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const executeStatusToggle = async () => {
    if (!typeToToggle || !canManage) return;
    setIsSubmitting(true);
    try {
      await api.novelties.updateType(typeToToggle.id, {
        ...typeToToggle,
        is_active: !typeToToggle.is_active
      });
      setShowStatusConfirm(false);
      setTypeToToggle(null);
      fetchData();
    } catch (err: any) {
      handleApiError(err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleExportCSV = () => {
    if (filteredTypes.length === 0) return;
    const headers = "Nombre,Prefijo,Periodo,Clasificación,H.Hombre,Vínculos,Estado\n";
    const rows = filteredTypes.map(t => 
      `"${t.name}","${t.prefix}","${t.period}","${t.type}",${t.generates_man_hours ? 'Sí' : 'No'},${t.request_count || 0},"${t.is_active ? 'Activo' : 'Inactivo'}"`
    ).join("\n");
    const blob = new Blob([headers + rows], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `Tipos_Novedad_${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
  };

  const filteredTypes = noveltyTypes.filter(t => {
    const matchesSearch = t.name.toLowerCase().includes(typeFilter.toLowerCase()) || 
                         t.prefix.toLowerCase().includes(typeFilter.toLowerCase());
    const matchesClassification = classificationFilter === 'All' || t.type === classificationFilter;
    const matchesPeriod = periodFilter === 'All' || t.period === periodFilter;
    const matchesStatus = statusFilter === 'All' || (statusFilter === 'Active' ? t.is_active : !t.is_active);
    return matchesSearch && matchesClassification && matchesPeriod && matchesStatus;
  });

  const stats = {
    total: filteredTypes.length,
    active: filteredTypes.filter(t => t.is_active).length,
    inactive: filteredTypes.filter(t => !t.is_active).length,
    links: filteredTypes.reduce((acc, curr) => acc + (curr.request_count || 0), 0)
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500 relative pb-20">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-brand-navy">Catálogo de Tipos de Novedad</h2>
          <p className="text-slate-500 text-sm">Configuración de incidencias permitidas en el sistema.</p>
        </div>
      </div>

      <div className="bg-white rounded-[32px] border border-slate-200 overflow-hidden shadow-sm relative min-h-[400px]">
        {loading && (
          <div className="absolute inset-0 bg-white/60 backdrop-blur-[1px] z-50 flex items-center justify-center"><i className="fas fa-spinner animate-spin text-brand-cyan text-3xl"></i></div>
        )}

        <div className="p-6 border-b border-slate-100 flex flex-wrap items-center justify-between bg-slate-50/30 gap-4">
            <div className="flex flex-wrap items-center gap-4 w-full md:flex-1">
                <div className="relative w-full sm:w-64">
                    <i className="fas fa-search absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 text-xs"></i>
                    <input type="text" placeholder="Filtrar por nombre o prefijo..." value={typeFilter} onChange={e => setTypeFilter(e.target.value)} className="w-full pl-10 pr-4 py-2 bg-white rounded-xl border border-slate-200 outline-none text-xs shadow-sm focus:border-brand-cyan transition-all" />
                </div>
                
                <select value={classificationFilter} onChange={e => setClassificationFilter(e.target.value)} className="bg-white border border-slate-200 rounded-xl px-4 py-2 text-xs font-bold text-brand-navy outline-none h-9 shadow-sm">
                    <option value="All">Clasificación: Todas</option>
                    <option value="Ausencia Justificada">Ausencia Justificada</option>
                    <option value="Ausencia no Justificada">No Justificada</option>
                    <option value="Permanentes">Permanentes</option>
                </select>

                <select value={periodFilter} onChange={e => setPeriodFilter(e.target.value)} className="bg-white border border-slate-200 rounded-xl px-4 py-2 text-xs font-bold text-brand-navy outline-none h-9 shadow-sm">
                    <option value="All">Periodo: Todos</option>
                    <option value="Día">Día</option>
                    <option value="Hora">Hora</option>
                </select>

                <div className="flex bg-slate-100 p-1 rounded-xl shadow-inner border border-slate-200 h-fit">
                    {[{id:'All',label:'Todos'},{id:'Active',label:'Activos'},{id:'Inactive',label:'Inactivos'}].map(s => (
                        <button key={s.id} onClick={() => setStatusFilter(s.id as any)} className={`px-4 py-1.5 rounded-lg text-[10px] font-black uppercase transition-all ${statusFilter === s.id ? 'bg-white text-brand-navy shadow-sm' : 'text-slate-400 hover:text-slate-600'}`}>{s.label}</button>
                    ))}
                </div>
            </div>

            <div className="flex items-center gap-3">
                <div className="flex gap-1.5 mr-2 border-r border-slate-200 pr-4">
                    <button onClick={handleExportCSV} className="w-9 h-9 rounded-xl bg-white border border-slate-200 text-brand-navy flex items-center justify-center hover:bg-slate-50 transition-all shadow-sm" title="Exportar CSV">
                        <i className="fas fa-file-excel text-brand-lime"></i>
                    </button>
                    <button onClick={fetchData} className="w-9 h-9 rounded-xl bg-white border border-slate-200 text-brand-navy flex items-center justify-center hover:bg-slate-50 transition-all shadow-sm" title="Refrescar">
                        <i className="fas fa-sync-alt"></i>
                    </button>
                    {canManage && (
                        <button onClick={() => { setTypeForm({ id: '', name: '', prefix: '', period: 'Día', type: 'Ausencia Justificada', generates_man_hours: false, is_active: true }); setShowModal(true); }} className="w-9 h-9 rounded-xl bg-brand-navy text-white flex items-center justify-center hover:bg-brand-cyan transition-all shadow-md" title="Nuevo Tipo">
                            <i className="fas fa-plus"></i>
                        </button>
                    )}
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

        {viewMode === 'cards' ? (
          <div className="p-8 grid grid-cols-1 md:grid-cols-3 lg:grid-cols-4 gap-8">
              {filteredTypes.map(type => (
                <div key={type.id} className={`bg-slate-50 border border-slate-100 rounded-[32px] p-6 hover:shadow-xl transition-all flex flex-col justify-between animate-in zoom-in h-full ${!type.is_active ? 'grayscale-[0.5] opacity-80' : ''}`}>
                  <div>
                      <div className="flex justify-between items-start mb-6">
                          <div className={`w-14 h-14 bg-white border border-slate-200 rounded-2xl flex items-center justify-center font-black text-xl shadow-inner transition-colors ${type.is_active ? 'text-brand-navy' : 'text-slate-400'}`}>
                              {type.prefix}
                          </div>
                          <div className="flex gap-1.5">
                              {canManage && (
                                  <>
                                      <button onClick={() => { setTypeForm({ ...type, generates_man_hours: type.generates_man_hours == 1, is_active: !!type.is_active }); setShowModal(true); }} className="w-8 h-8 rounded-xl bg-white text-slate-400 hover:text-brand-navy shadow-sm transition-all flex items-center justify-center" title="Editar"><i className="fas fa-edit text-xs"></i></button>
                                      <button onClick={() => openDeleteConfirm(type)} className="w-8 h-8 rounded-xl bg-white text-brand-red hover:bg-brand-red hover:text-white shadow-sm transition-all flex items-center justify-center" title="Eliminar"><i className="fas fa-trash text-xs"></i></button>
                                  </>
                              )}
                          </div>
                      </div>
                      <h3 className="font-bold text-brand-navy text-base leading-tight mb-2 line-clamp-1">{type.name}</h3>
                      <div className="flex flex-wrap gap-2">
                          <span className="text-[9px] font-black uppercase px-2 py-0.5 bg-slate-200 text-slate-500 rounded-md border border-slate-300">{type.period}</span>
                          <span className="text-[9px] font-black uppercase px-2 py-0.5 bg-brand-cyan/10 text-brand-cyan rounded-md border border-brand-cyan/20">{type.type}</span>
                      </div>
                  </div>
                  
                  <div className="mt-6 pt-4 border-t border-slate-200 space-y-3">
                      <div className="flex items-center justify-between">
                          <span onClick={() => openStatusToggle(type)} className={`px-3 py-1 rounded-full text-[9px] font-black uppercase border cursor-pointer transition-all ${type.is_active ? 'bg-brand-lime/10 text-brand-lime border-brand-lime/20' : 'bg-red-50 text-brand-red border-brand-red/20'}`}>
                              {type.is_active ? 'Activo' : 'Inactivo'}
                          </span>
                          <div className="flex items-center gap-1.5 text-[10px] font-black text-slate-400">
                              <i className="fas fa-file-signature"></i>
                              <span>{type.request_count || 0} vínc.</span>
                          </div>
                      </div>
                      <div className="flex items-center justify-between text-[9px] font-bold text-slate-400">
                          <span className="uppercase tracking-widest">H. Hombre de labor</span>
                          <div className={`w-5 h-5 rounded-full flex items-center justify-center ${type.generates_man_hours ? 'bg-brand-lime text-white' : 'bg-slate-300 text-white'}`}>
                              <i className={`fas ${type.generates_man_hours ? 'fa-check' : 'fa-times'} text-[8px]`}></i>
                          </div>
                      </div>
                  </div>
                </div>
              ))}
              {filteredTypes.length === 0 && !loading && (
                  <div className="col-span-full py-20 text-center text-slate-400 italic text-sm">No se encontraron registros.</div>
              )}
          </div>
        ) : (
          <div className="overflow-x-auto">
              <table className="w-full text-left">
                  <thead className="bg-slate-50 text-[10px] font-bold uppercase text-slate-500 tracking-wider">
                      <tr>
                          <th className="px-8 py-5">Nombre / Prefijo</th>
                          <th className="px-8 py-5">Clasificación</th>
                          <th className="px-8 py-5 text-center">Periodo</th>
                          <th className="px-8 py-5 text-center">Horas Hombre</th>
                          <th className="px-8 py-5 text-center">Solicitudes</th>
                          <th className="px-8 py-5 text-center">Estado</th>
                          <th className="px-8 py-5 text-right">Acciones</th>
                      </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                      {filteredTypes.map(type => (
                          <tr key={type.id} className={`hover:bg-slate-50/50 transition-colors ${!type.is_active ? 'opacity-60 bg-slate-50/20' : ''}`}>
                              <td className="px-8 py-5">
                                  <div className="flex items-center gap-4">
                                      <span className="w-9 h-9 bg-brand-navy text-white rounded-lg flex items-center justify-center font-black text-xs shrink-0 shadow-sm">{type.prefix}</span>
                                      <span className="text-sm font-bold text-brand-navy">{type.name}</span>
                                  </div>
                              </td>
                              <td className="px-8 py-5">
                                  <span className="px-2.5 py-1 rounded-full text-[9px] font-black uppercase bg-brand-cyan/10 text-brand-cyan border border-brand-cyan/20">{type.type}</span>
                              </td>
                              <td className="px-8 py-5 text-center text-xs font-bold text-slate-500">{type.period}</td>
                              <td className="px-8 py-5 text-center">
                                  <i className={`fas ${type.generates_man_hours ? 'fa-check-circle text-brand-lime' : 'fa-times-circle text-slate-300'} text-lg`}></i>
                              </td>
                              <td className="px-8 py-5 text-center">
                                  <span className="text-xs font-black text-brand-navy">{type.request_count || 0}</span>
                              </td>
                              <td className="px-8 py-5 text-center">
                                  <span 
                                      onClick={() => openStatusToggle(type)}
                                      className={`px-3 py-1 rounded-full text-[9px] font-black uppercase border cursor-pointer transition-all ${type.is_active ? 'bg-brand-lime/10 text-brand-lime border-brand-lime/20 hover:bg-brand-lime hover:text-white' : 'bg-red-50 text-brand-red border-brand-red/20 hover:bg-red-500 hover:text-white'}`}>
                                      {type.is_active ? 'Activo' : 'Inactivo'}
                                  </span>
                              </td>
                              <td className="px-8 py-5 text-right">
                                  <div className="flex justify-end gap-1.5">
                                      <button onClick={() => { setTypeForm({ ...type, generates_man_hours: type.generates_man_hours == 1, is_active: !!type.is_active }); setShowModal(true); }} className="w-8 h-8 rounded-xl bg-slate-50 text-slate-400 hover:bg-brand-navy hover:text-white transition-all flex items-center justify-center"><i className="fas fa-edit text-xs"></i></button>
                                      <button onClick={() => openDeleteConfirm(type)} className="w-8 h-8 rounded-xl bg-red-50 text-brand-red hover:bg-brand-red hover:text-white transition-all flex items-center justify-center"><i className="fas fa-trash text-xs"></i></button>
                                  </div>
                              </td>
                          </tr>
                      ))}
                  </tbody>
              </table>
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
                    <p className="text-[10px] font-black opacity-60 uppercase tracking-tighter">Registros</p>
                    <p className="text-lg font-black mt-1">{stats.total}</p>
                </div>
                <div className="text-center">
                    <p className="text-[10px] font-black text-brand-lime uppercase tracking-tighter">Vigentes</p>
                    <p className="text-lg font-black mt-1 text-brand-lime">{stats.active}</p>
                </div>
                <div className="text-center">
                    <p className="text-[10px] font-black text-brand-red uppercase tracking-tighter">Suspendidos</p>
                    <p className="text-lg font-black mt-1 text-brand-red">{stats.inactive}</p>
                </div>
                <div className="text-center">
                    <p className="text-[10px] font-black text-brand-cyan uppercase tracking-tighter">Vínculos</p>
                    <p className="text-lg font-black mt-1 text-brand-cyan">{stats.links}</p>
                </div>
            </div>
        </div>
      </div>

      {/* MODAL TIPO NOVEDAD */}
      {showModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-brand-navy/70 backdrop-blur-sm" onClick={() => setShowModal(false)}></div>
          <div className="relative bg-white w-fit max-w-lg p-10 rounded-[40px] shadow-2xl animate-in zoom-in">
             <div className="flex items-center gap-4 mb-8">
                <div className="w-12 h-12 bg-brand-navy/5 text-brand-navy rounded-2xl flex items-center justify-center">
                    <i className={`fas fa-tags text-xl`}></i>
                </div>
                <h3 className="text-2xl font-bold text-brand-navy whitespace-nowrap">{typeForm.id ? 'Editar Tipo' : 'Nuevo Tipo'}</h3>
             </div>

             <form onSubmit={handleSaveType} className="space-y-4">
                <div className="grid grid-cols-3 gap-4">
                    <div className="col-span-2 space-y-1">
                        <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Nombre</label>
                        <input required type="text" className="w-full px-4 py-2.5 bg-slate-50 border border-slate-100 rounded-2xl outline-none focus:border-brand-cyan" value={typeForm.name} onChange={e => setTypeForm({...typeForm, name: e.target.value})} />
                    </div>
                    <div className="space-y-1">
                        <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Prefijo</label>
                        <input required type="text" maxLength={5} className="w-full px-4 py-2.5 bg-slate-50 border border-slate-100 rounded-2xl outline-none font-black uppercase text-center" value={typeForm.prefix} onChange={e => setTypeForm({...typeForm, prefix: e.target.value})} />
                    </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1">
                        <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Periodo</label>
                        <select className="w-full px-4 py-2.5 bg-slate-50 border border-slate-100 rounded-2xl font-medium" value={typeForm.period} onChange={e => {
                            const newPeriod = e.target.value;
                            let newType = typeForm.type;
                            if (newPeriod === 'Hora' && newType === 'Permanentes') {
                                newType = 'Ausencia Justificada';
                            }
                            setTypeForm({...typeForm, period: newPeriod, type: newType});
                        }}>
                            <option value="Día">Día</option>
                            <option value="Hora">Hora</option>
                        </select>
                    </div>
                    <div className="space-y-1">
                        <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Clasificación</label>
                        <select className="w-full px-4 py-2.5 bg-slate-50 border border-slate-100 rounded-2xl font-medium" value={typeForm.type} onChange={e => setTypeForm({...typeForm, type: e.target.value})}>
                            <option value="Ausencia Justificada">Justificada</option>
                            <option value="Ausencia no Justificada">No Justificada</option>
                            {typeForm.period === 'Día' && <option value="Permanentes">Permanente</option>}
                        </select>
                    </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="flex items-center gap-4 p-4 bg-brand-cyan/5 rounded-2xl border border-brand-cyan/10">
                        <input type="checkbox" id="gens" checked={typeForm.generates_man_hours} onChange={e => setTypeForm({...typeForm, generates_man_hours: e.target.checked})} className="w-5 h-5 accent-brand-navy" />
                        <label htmlFor="gens" className="text-[10px] font-bold text-brand-navy cursor-pointer uppercase">Contabilizar como labor</label>
                    </div>
                    <div className="flex items-center justify-between p-4 bg-slate-50 rounded-2xl border border-slate-100">
                        <span className="text-[10px] font-bold text-slate-400 uppercase">Vigencia</span>
                        <button 
                            type="button"
                            onClick={() => setTypeForm({ ...typeForm, is_active: !typeForm.is_active })}
                            className={`relative inline-flex h-6 w-11 items-center rounded-full transition-all duration-300 ${typeForm.is_active ? 'bg-brand-lime' : 'bg-slate-300'}`}
                        >
                            <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-sm transition-all duration-300 ${typeForm.is_active ? 'translate-x-6' : 'translate-x-1'}`} />
                        </button>
                    </div>
                </div>
                <div className="flex gap-4 pt-4">
                    <button type="button" onClick={() => setShowModal(false)} className="flex-1 bg-brand-red text-white py-2.5 rounded-3xl font-bold text-sm">Descartar</button>
                    <button type="submit" disabled={isSubmitting} className="flex-1 bg-brand-navy text-white py-2.5 rounded-3xl font-bold shadow-xl flex items-center justify-center gap-3 text-sm">
                        {isSubmitting ? <i className="fas fa-spinner animate-spin"></i> : 'Confirmar'}
                    </button>
                </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL CONFIRMACIÓN ESTADO */}
      {showStatusConfirm && typeToToggle && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center px-4">
          <div className="absolute inset-0 bg-brand-navy/90 backdrop-blur-sm" onClick={() => setShowStatusConfirm(false)}></div>
          <div className="relative bg-white w-fit max-w-sm p-8 rounded-[40px] shadow-2xl animate-in zoom-in text-center h-fit">
            <div className={`w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-6 ${typeToToggle.is_active ? 'bg-red-50 text-brand-red' : 'bg-brand-lime/10 text-brand-lime'}`}>
              <i className={`fas ${typeToToggle.is_active ? 'fa-power-off' : 'fa-check-circle'} text-2xl`}></i>
            </div>
            <h3 className="text-xl font-bold text-brand-navy tracking-tight">¿Confirmar Cambio de Estado?</h3>
            <p className="text-slate-500 text-sm mt-2 leading-relaxed px-4">
              Está a punto de {typeToToggle.is_active ? 'inactivar' : 'activar'} la categoría <span className="font-bold">{typeToToggle.name}</span>.
            </p>
            <div className="mt-8 flex gap-4">
              <button onClick={() => setShowStatusConfirm(false)} className="flex-1 bg-slate-100 text-slate-600 py-2.5 rounded-2xl font-bold transition-all text-sm">Cancelar</button>
              <button onClick={executeStatusToggle} disabled={isSubmitting} className={`flex-1 text-white py-2.5 rounded-2xl font-bold shadow-lg flex items-center justify-center gap-2 transition-all text-sm ${typeToToggle.is_active ? 'bg-brand-red hover:bg-red-700' : 'bg-brand-navy hover:bg-brand-cyan'}`}>
                {isSubmitting ? <i className="fas fa-spinner animate-spin"></i> : 'Confirmar'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL CONFIRMACIÓN ELIMINACIÓN */}
      {showConfirmModal && confirmData && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-brand-navy/90 backdrop-blur-sm" onClick={() => setShowConfirmModal(false)}></div>
          <div className="relative bg-white p-8 rounded-[40px] shadow-2xl animate-in zoom-in text-center w-fit max-w-md h-fit">
            <div className={`w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-6 bg-red-50 text-brand-red`}>
              <i className={`fas fa-trash-alt text-2xl`}></i>
            </div>
            <h3 className="text-xl font-bold text-brand-navy tracking-tight whitespace-nowrap">Eliminar Tipo de Novedad</h3>
            <p className="text-slate-500 text-sm mt-2 leading-relaxed px-4 min-w-[280px]">
              ¿Desea borrar permanentemente el tipo <span className="font-bold text-brand-navy">{confirmData.name}</span>? Esta acción no se puede deshacer.
            </p>
            <div className="mt-8 flex gap-4 px-4">
              <button onClick={() => setShowConfirmModal(false)} className="flex-1 bg-slate-100 text-slate-600 py-2.5 rounded-2xl font-bold transition-all text-sm">Cancelar</button>
              <button onClick={executeDelete} disabled={isSubmitting} className={`flex-1 text-white py-2.5 rounded-2xl font-bold shadow-lg flex items-center justify-center gap-2 transition-all text-sm disabled:opacity-50 bg-brand-red hover:bg-red-700`}>
                {isSubmitting ? <i className="fas fa-spinner animate-spin"></i> : 'Sí, borrar'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL RESTRICCIÓN */}
      {showRestrictionModal && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-brand-navy/95 backdrop-blur-md" onClick={() => setShowRestrictionModal(false)}></div>
          <div className="relative bg-white w-full max-w-lg p-10 rounded-[40px] shadow-2xl animate-in zoom-in text-center">
             <div className="w-20 h-20 bg-amber-50 text-amber-500 rounded-full flex items-center justify-center mx-auto mb-6">
                <i className="fas fa-lock text-3xl"></i>
             </div>
             <h3 className="text-2xl font-bold text-brand-navy tracking-tight">Acción Restringida</h3>
             <div className="mt-4 p-6 bg-slate-50 rounded-2xl text-left border border-slate-100 max-h-[30vh] overflow-y-auto custom-scrollbar">
                <p className="text-slate-600 text-sm leading-relaxed whitespace-pre-line">{restrictionMessage}</p>
             </div>
             <div className="mt-8 px-4">
                <button onClick={() => setShowRestrictionModal(false)} className="w-full bg-brand-navy text-white py-2.5 rounded-2xl font-bold hover:bg-brand-cyan transition-all text-sm shadow-xl">Entendido</button>
             </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default NoveltyTypes;