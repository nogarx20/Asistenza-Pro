import React, { useState, useEffect, useRef } from 'react';
import { api } from '../services/api';

interface NoveltyRequestsProps {
  tenantId: string;
  userPermissions: string[];
}

const NoveltyRequests: React.FC<NoveltyRequestsProps> = ({ tenantId, userPermissions }) => {
  const [novelties, setNovelties] = useState<any[]>([]);
  const [noveltyTypes, setNoveltyTypes] = useState<any[]>([]);
  const [collaborators, setCollaborators] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [showRestrictionModal, setShowRestrictionModal] = useState(false);
  const [restrictionMessage, setRestrictionMessage] = useState('');
  const [confirmData, setConfirmData] = useState<{id: string, action: 'Approved' | 'Rejected' | 'Pending' | 'Delete', name: string} | null>(null);

  // Filtros y Vista
  const [requestFilter, setRequestFilter] = useState('');
  const [noveltyTypeFilter, setNoveltyTypeFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState<'All' | 'Pending' | 'Approved' | 'Rejected'>('All');
  const [viewMode, setViewMode] = useState<'cards' | 'table'>('table');
  
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Permisos
  const canManage = userPermissions.includes('novelties.manage');

  // Formulario
  const [requestForm, setRequestForm] = useState({
    id: '', collaborator_id: '', novelty_type_id: '', start_date: '', end_date: '', start_time: '', end_time: '', details: '', support_file_url: ''
  });

  const fetchData = async () => {
    setLoading(true);
    try {
      const [noveltiesData, typesData, collabsData] = await Promise.all([
        api.novelties.list(),
        api.novelties.listTypes(),
        api.collaborators.list()
      ]);
      setNovelties(noveltiesData);
      setNoveltyTypes(typesData);
      setCollaborators(collabsData);
    } catch (err) {
      console.error("Error cargando solicitudes", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [tenantId]);

  const handleSaveRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManage) return;
    setIsSubmitting(true);
    try {
      if (requestForm.id) await api.novelties.update(requestForm.id, requestForm);
      else await api.novelties.create(requestForm);
      setShowModal(false);
      fetchData();
    } catch (err) {
      alert('No se pudo registrar la solicitud');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.type !== 'application/pdf') {
      alert('Solo se permiten archivos PDF.');
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    if (file.size > 4 * 1024 * 1024) {
      alert('El archivo no debe pesar más de 4MB.');
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    setIsUploading(true);
    try {
      const res = await api.files.upload(file);
      setRequestForm({ ...requestForm, support_file_url: res.url });
    } catch (err) {
      alert('Error al subir archivo');
    } finally {
      setIsUploading(false);
    }
  };

  const openConfirm = (id: string, action: 'Approved' | 'Rejected' | 'Pending' | 'Delete', name: string) => {
    if (!canManage) {
        alert("No tiene permisos para realizar esta acción.");
        return;
    }
    setConfirmData({ id, action, name });
    setShowConfirmModal(true);
  };

  const executeAction = async () => {
    if (!confirmData || !canManage) return;
    setIsSubmitting(true);
    try {
      if (confirmData.action === 'Delete') await api.novelties.delete(confirmData.id);
      else await api.novelties.updateStatus(confirmData.id, confirmData.action);
      setShowConfirmModal(false);
      setConfirmData(null);
      fetchData();
    } catch (err: any) {
      const msg = err.message || 'Error al procesar la solicitud';
      if (msg.includes('Restricción') || msg.includes('solicitudes registradas')) {
        setRestrictionMessage(msg);
        setShowRestrictionModal(true);
        setShowConfirmModal(false);
      } else {
        alert(msg);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleExportCSV = () => {
    if (filteredRequests.length === 0) return;
    const headers = "Colaborador,Identificación,Novedad,Inicio,Fin,Estado,Fecha Registro\n";
    const rows = filteredRequests.map(n => 
      `"${n.first_name} ${n.last_name}","${n.identification}","${n.novelty_type_name}","${n.start_date?.split('T')[0]}","${n.end_date?.split('T')[0]}","${n.status}","${n.created_at}"`
    ).join("\n");
    const blob = new Blob([headers + rows], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `Solicitudes_Novedad_${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
  };

  const getSelectedTypePeriod = () => {
    const type = noveltyTypes.find(t => t.id === requestForm.novelty_type_id);
    return type?.period || 'Día';
  };

  const getSelectedTypeClassification = () => {
    const type = noveltyTypes.find(t => t.id === requestForm.novelty_type_id);
    return type?.type || 'Ausencia Justificada';
  };

  const filteredRequests = novelties.filter(n => {
    const matchesSearch = `${n.first_name} ${n.last_name}`.toLowerCase().includes(requestFilter.toLowerCase()) ||
                         n.identification.includes(requestFilter);
    const matchesNoveltyType = noveltyTypeFilter === 'All' || n.novelty_type_id === noveltyTypeFilter;
    const matchesStatus = statusFilter === 'All' || n.status === statusFilter;
    return matchesSearch && matchesNoveltyType && matchesStatus;
  }).sort((a, b) => {
    const nameA = `${a.first_name} ${a.last_name}`.toLowerCase();
    const nameB = `${b.first_name} ${b.last_name}`.toLowerCase();
    return nameA.localeCompare(nameB, 'es');
  });

  const stats = {
    total: filteredRequests.length,
    approved: filteredRequests.filter(n => n.status === 'Approved').length,
    rejected: filteredRequests.filter(n => n.status === 'Rejected').length,
    pending: filteredRequests.filter(n => n.status === 'Pending').length
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500 relative pb-20">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-brand-navy">Solicitudes de Novedades</h2>
          <p className="text-slate-500 text-sm">Seguimiento y aprobación de incidencias de personal.</p>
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
                    <input type="text" placeholder="Filtrar por nombre o ID..." value={requestFilter} onChange={e => setRequestFilter(e.target.value)} className="w-full pl-10 pr-4 py-2 bg-white rounded-xl border border-slate-200 outline-none text-xs shadow-sm focus:border-brand-cyan transition-all" />
                </div>
                
                <select value={noveltyTypeFilter} onChange={e => setNoveltyTypeFilter(e.target.value)} className="bg-white border border-slate-200 rounded-xl px-4 py-2 text-xs font-bold text-brand-navy outline-none h-9 shadow-sm">
                    <option value="All">Novedad: Todas</option>
                    {noveltyTypes.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
                </select>

                <div className="flex bg-slate-100 p-1 rounded-xl shadow-inner border border-slate-200 h-fit">
                    {[{id:'All',label:'Todos'},{id:'Pending',label:'Pendientes'},{id:'Approved',label:'Aprobadas'},{id:'Rejected',label:'Rechazadas'}].map(s => (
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
                        <button onClick={() => { setRequestForm({ id: '', collaborator_id: '', novelty_type_id: '', start_date: '', end_date: '', start_time: '', end_time: '', details: '', support_file_url: '' }); setShowModal(true); }} className="w-9 h-9 rounded-xl bg-brand-navy text-white flex items-center justify-center hover:bg-brand-cyan transition-all shadow-md" title="Nueva Solicitud">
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
              {filteredRequests.map(n => (
                <div key={n.id} className="bg-slate-50 border border-slate-100 rounded-[32px] p-6 hover:shadow-xl transition-all flex flex-col justify-between animate-in zoom-in h-full relative group">
                  <div>
                      <div className="flex justify-between items-start mb-6">
                          <div className="w-14 h-14 bg-white border border-slate-200 rounded-2xl flex items-center justify-center font-black text-xl shadow-inner text-brand-navy shrink-0">
                              {n.novelty_prefix}
                          </div>
                          <div className="flex gap-1.5 opacity-100 transition-opacity">
                              {canManage && (
                                  <>
                                      {n.status === 'Pending' ? (
                                        <>
                                            <button onClick={() => openConfirm(n.id, 'Approved', `${n.first_name} ${n.last_name}`)} className="w-8 h-8 rounded-xl bg-white text-brand-lime shadow-sm transition-all flex items-center justify-center hover:bg-brand-lime hover:text-white" title="Aprobar"><i className="fas fa-check text-xs"></i></button>
                                            <button onClick={() => openConfirm(n.id, 'Rejected', `${n.first_name} ${n.last_name}`)} className="w-8 h-8 rounded-xl bg-white text-brand-red shadow-sm transition-all flex items-center justify-center hover:bg-brand-red hover:text-white" title="Rechazar"><i className="fas fa-times text-xs"></i></button>
                                            <button onClick={() => {
                                                const sDate = n.start_date ? n.start_date.split('T')[0] : '';
                                                const eDate = n.end_date ? n.end_date.split('T')[0] : '';
                                                setRequestForm({ ...n, start_date: sDate, end_date: eDate });
                                                setShowModal(true);
                                            }} className="w-8 h-8 rounded-xl bg-white text-slate-400 shadow-sm transition-all flex items-center justify-center hover:bg-brand-navy hover:text-white" title="Editar"><i className="fas fa-edit text-xs"></i></button>
                                        </>
                                      ) : (
                                        <button onClick={() => openConfirm(n.id, 'Pending', `${n.first_name} ${n.last_name}`)} className="w-8 h-8 rounded-xl bg-white text-amber-500 shadow-sm transition-all flex items-center justify-center hover:bg-amber-500 hover:text-white" title="Revertir"><i className="fas fa-undo text-xs"></i></button>
                                      )}
                                      <button onClick={() => openConfirm(n.id, 'Delete', `${n.first_name} ${n.last_name}`)} className="w-8 h-8 rounded-xl bg-white text-slate-300 shadow-sm transition-all flex items-center justify-center hover:bg-red-500 hover:text-white" title="Eliminar"><i className="fas fa-trash-alt text-xs"></i></button>
                                  </>
                              )}
                          </div>
                      </div>
                      <h3 className="font-bold text-brand-navy text-base leading-tight mb-1 line-clamp-1">{n.first_name} {n.last_name}</h3>
                      <p className="text-[10px] text-brand-cyan font-bold uppercase tracking-tighter mb-3">ID: {n.identification}</p>
                      
                      <div className="bg-white/50 border border-slate-100 rounded-2xl p-3 space-y-2">
                        <div className="flex items-center gap-2">
                            <i className="fas fa-file-medical text-[10px] text-slate-400"></i>
                            <span className="text-[11px] font-bold text-slate-600 line-clamp-1">{n.novelty_type_name}</span>
                        </div>
                        <div className="flex items-center gap-2">
                            <i className="fas fa-calendar-day text-[10px] text-slate-400"></i>
                            <span className="text-[10px] font-bold text-slate-500">
                                {n.novelty_period === 'Día' ? 
                                    `${n.start_date?.split('T')[0]} - ${n.end_date?.split('T')[0]}` : 
                                    `${n.start_date?.split('T')[0]} (${n.start_time?.slice(0,5)} - ${n.end_time?.slice(0,5)})`
                                }
                            </span>
                        </div>
                      </div>
                  </div>
                  
                  <div className="mt-6 pt-4 border-t border-slate-200 space-y-3">
                      <div className="flex items-center justify-between">
                          <span className={`px-3 py-1 rounded-full text-[9px] font-black uppercase border ${
                              n.status === 'Approved' ? 'bg-brand-lime/10 text-brand-lime border-brand-lime/20' :
                              n.status === 'Rejected' ? 'bg-red-50 text-brand-red border-brand-red/20' :
                              'bg-amber-50 text-amber-600 border-amber-200'
                          }`}>
                              {n.status === 'Pending' ? 'En Revisión' : n.status === 'Approved' ? 'Aprobada' : 'Rechazada'}
                          </span>
                          {n.support_file_url && (
                            <a href={n.support_file_url} target="_blank" rel="noreferrer" className="text-brand-cyan text-[10px] font-black uppercase tracking-widest hover:underline flex items-center gap-1">
                                <i className="fas fa-paperclip"></i> Soporte
                            </a>
                          )}
                      </div>
                      <p className="text-[8px] font-bold text-slate-400 uppercase tracking-widest text-right italic">Reg: {new Date(n.created_at).toLocaleDateString()}</p>
                  </div>
                </div>
              ))}
              {filteredRequests.length === 0 && !loading && (
                  <div className="col-span-full py-20 text-center text-slate-400 italic text-sm">No se encontraron solicitudes.</div>
              )}
          </div>
        ) : (
          <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className="bg-slate-50 text-[10px] font-bold uppercase text-slate-500 tracking-widest">
                  <tr>
                    <th className="px-8 py-5">Colaborador</th>
                    <th className="px-8 py-5">Novedad / Prefijo</th>
                    <th className="px-8 py-5">Periodo y Registro</th>
                    <th className="px-8 py-5 text-center">Soporte</th>
                    <th className="px-8 py-5 text-center">Estado</th>
                    <th className="px-8 py-5 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredRequests.map(n => (
                    <tr key={n.id} className="hover:bg-slate-50/50 transition-colors group">
                      <td className="px-8 py-5">
                        <p className="font-bold text-brand-navy text-sm leading-none">{n.first_name} {n.last_name}</p>
                        <p className="text-[10px] text-slate-400 font-black mt-1 uppercase">ID: {n.identification}</p>
                      </td>
                      <td className="px-8 py-5">
                        <p className="font-bold text-brand-navy text-sm">{n.novelty_type_name}</p>
                        <span className="px-2 py-0.5 bg-brand-navy/5 text-brand-navy rounded text-[9px] font-black uppercase">{n.novelty_prefix}</span>
                      </td>
                      <td className="px-8 py-5">
                          <p className="text-xs text-slate-600 font-bold">
                              {n.novelty_period === 'Día' ? (
                                  `${n.start_date?.split('T')[0]} al ${n.end_date?.split('T')[0]}`
                              ) : (
                                  `${n.start_date?.split('T')[0]} (${n.start_time?.slice(0,5)} - ${n.end_time?.slice(0,5)})`
                              )}
                          </p>
                          <p className="text-[9px] text-slate-400 mt-1 uppercase tracking-tighter">F. Registro: {new Date(n.created_at).toLocaleString()}</p>
                      </td>
                      <td className="px-8 py-5 text-center">
                          {n.support_file_url ? (
                              <a href={n.support_file_url} target="_blank" rel="noreferrer" className="w-8 h-8 mx-auto rounded-lg bg-brand-cyan/10 text-brand-cyan flex items-center justify-center hover:bg-brand-cyan hover:text-white transition-all">
                                  <i className="fas fa-file-download text-xs"></i>
                              </a>
                          ) : <span className="text-[10px] text-slate-300 italic">Sin adjunto</span>}
                      </td>
                      <td className="px-8 py-5 text-center">
                          <span className={`px-3 py-1 rounded-full text-[9px] font-black uppercase border mx-auto block w-fit ${
                              n.status === 'Approved' ? 'bg-brand-lime/10 text-brand-lime border-brand-lime/20' :
                              n.status === 'Rejected' ? 'bg-red-50 text-brand-red border-brand-red/20' :
                              'bg-amber-50 text-amber-600 border-amber-200'
                          }`}>
                              {n.status === 'Pending' ? 'En Revisión' : 
                              n.status === 'Approved' ? 'Aprobada' : 'Rechazada'}
                          </span>
                      </td>
                      <td className="px-8 py-5 text-right">
                          <div className="flex justify-end gap-1.5">
                              {canManage && (
                                  <>
                                      {n.status === 'Pending' ? (
                                          <>
                                              <button onClick={() => openConfirm(n.id, 'Approved', `${n.first_name} ${n.last_name}`)} className="w-8 h-8 rounded-xl bg-slate-50 text-brand-lime hover:bg-brand-lime hover:text-white transition-all flex items-center justify-center" title="Aprobar"><i className="fas fa-check text-xs"></i></button>
                                              <button onClick={() => openConfirm(n.id, 'Rejected', `${n.first_name} ${n.last_name}`)} className="w-8 h-8 rounded-xl bg-slate-50 text-brand-red hover:bg-brand-red hover:text-white transition-all flex items-center justify-center" title="Rechazar"><i className="fas fa-times text-xs"></i></button>
                                              <button onClick={() => {
                                                  const sDate = n.start_date ? n.start_date.split('T')[0] : '';
                                                  const eDate = n.end_date ? n.end_date.split('T')[0] : '';
                                                  setRequestForm({ ...n, start_date: sDate, end_date: eDate });
                                                  setShowModal(true);
                                              }} className="w-8 h-8 rounded-xl bg-slate-50 text-slate-400 hover:bg-brand-navy hover:text-white transition-all flex items-center justify-center" title="Editar"><i className="fas fa-edit text-xs"></i></button>
                                          </>
                                      ) : (
                                          <button onClick={() => openConfirm(n.id, 'Pending', `${n.first_name} ${n.last_name}`)} className="w-8 h-8 rounded-xl bg-amber-50 text-amber-600 hover:bg-amber-600 hover:text-white transition-all flex items-center justify-center" title="Revertir a Pendiente"><i className="fas fa-undo text-xs"></i></button>
                                      )}
                                      <button onClick={() => openConfirm(n.id, 'Delete', `${n.first_name} ${n.last_name}`)} className="w-8 h-8 rounded-xl bg-red-50 text-brand-red hover:bg-brand-red hover:text-white transition-all flex items-center justify-center" title="Eliminar"><i className="fas fa-trash-alt text-xs"></i></button>
                                  </>
                              )}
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
                    <p className="text-[10px] font-black text-brand-lime uppercase tracking-tighter">Aprobadas</p>
                    <p className="text-lg font-black mt-1 text-brand-lime">{stats.approved}</p>
                </div>
                <div className="text-center">
                    <p className="text-[10px] font-black text-brand-red uppercase tracking-tighter">Rechazadas</p>
                    <p className="text-lg font-black mt-1 text-brand-red">{stats.rejected}</p>
                </div>
                <div className="text-center">
                    <p className="text-[10px] font-black text-brand-cyan uppercase tracking-tighter">Pendientes</p>
                    <p className="text-lg font-black mt-1 text-brand-cyan">{stats.pending}</p>
                </div>
            </div>
        </div>
      </div>

      {/* MODAL SOLICITUD */}
      {showModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-brand-navy/70 backdrop-blur-sm" onClick={() => setShowModal(false)}></div>
          <div className="relative bg-white w-fit max-w-lg p-10 rounded-[40px] shadow-2xl animate-in zoom-in">
             <div className="flex items-center gap-4 mb-8">
                <div className="w-12 h-12 bg-brand-navy/5 text-brand-navy rounded-2xl flex items-center justify-center">
                    <i className={`fas fa-file-signature text-xl`}></i>
                </div>
                <h3 className="text-2xl font-bold text-brand-navy whitespace-nowrap">{requestForm.id ? 'Modificar Solicitud' : 'Nueva Solicitud'}</h3>
             </div>

             <form onSubmit={handleSaveRequest} className="space-y-4">
                <div className="space-y-1">
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Colaborador</label>
                    <select required className="w-full px-4 py-2.5 bg-slate-50 border border-slate-100 rounded-2xl" value={requestForm.collaborator_id} onChange={e => setRequestForm({...requestForm, collaborator_id: e.target.value})}>
                        <option value="">Seleccione...</option>
                        {collaborators.map(c => <option key={c.id} value={c.id}>{c.first_name} {c.last_name}</option>)}
                    </select>
                </div>
                <div className="space-y-1">
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Tipo de Novedad</label>
                    <select required className="w-full px-4 py-2.5 bg-slate-50 border border-slate-100 rounded-2xl" value={requestForm.novelty_type_id} onChange={e => setRequestForm({...requestForm, novelty_type_id: e.target.value})}>
                        <option value="">Seleccione...</option>
                        {noveltyTypes.map(t => <option key={t.id} value={t.id}>{t.name} ({t.period} - {t.type})</option>)}
                    </select>
                </div>
                
                {requestForm.novelty_type_id && (
                    <>
                        {getSelectedTypePeriod() === 'Día' ? (
                            <>
                                {getSelectedTypeClassification() === 'Permanentes' ? (
                                    <div className="space-y-1">
                                        <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Fecha Inicio</label>
                                        <input required type="date" className="w-full px-4 py-2.5 bg-slate-50 border border-slate-100 rounded-2xl outline-none" value={requestForm.start_date} onChange={e => setRequestForm({...requestForm, start_date: e.target.value, end_date: e.target.value})} />
                                    </div>
                                ) : (
                                    <div className="grid grid-cols-2 gap-4">
                                        <div className="space-y-1">
                                            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Fecha Inicio</label>
                                            <input required type="date" className="w-full px-4 py-2.5 bg-slate-50 border border-slate-100 rounded-2xl outline-none" value={requestForm.start_date} onChange={e => setRequestForm({...requestForm, start_date: e.target.value})} />
                                        </div>
                                        <div className="space-y-1">
                                            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Fecha Fin</label>
                                            <input required type="date" className="w-full px-4 py-2.5 bg-slate-50 border border-slate-100 rounded-2xl outline-none" value={requestForm.end_date} onChange={e => setRequestForm({...requestForm, end_date: e.target.value})} />
                                        </div>
                                    </div>
                                )}
                            </>
                        ) : (
                            <div className="space-y-4">
                                <div className="space-y-1">
                                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Fecha de Aplicación</label>
                                    <input required type="date" className="w-full px-4 py-2.5 bg-slate-50 border border-slate-100 rounded-2xl outline-none" value={requestForm.start_date} onChange={e => setRequestForm({...requestForm, start_date: e.target.value, end_date: e.target.value})} />
                                </div>
                                <div className="grid grid-cols-2 gap-4">
                                    <div className="space-y-1">
                                        <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Hora Inicio</label>
                                        <input required type="time" className="w-full px-4 py-2.5 bg-slate-50 border border-slate-100 rounded-2xl outline-none" value={requestForm.start_time} onChange={e => setRequestForm({...requestForm, start_time: e.target.value})} />
                                    </div>
                                    <div className="space-y-1">
                                        <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Hora Fin</label>
                                        <input required type="time" className="w-full px-4 py-2.5 bg-slate-50 border border-slate-100 rounded-2xl outline-none" value={requestForm.end_time} onChange={e => setRequestForm({...requestForm, end_time: e.target.value})} />
                                    </div>
                                </div>
                            </div>
                        )}
                    </>
                )}

                <div className="space-y-1">
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Detalles / Observaciones</label>
                    <textarea rows={2} className="w-full px-4 py-2.5 bg-slate-50 border border-slate-100 rounded-2xl outline-none" value={requestForm.details} onChange={e => setRequestForm({...requestForm, details: e.target.value})} placeholder="Opcional..." />
                </div>

                <div className="space-y-1">
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Archivo de Soporte (Solo PDF, máx. 4MB)</label>
                    <div className="flex gap-2">
                       <div className="flex-1 px-4 py-2.5 bg-slate-50 border border-slate-100 rounded-2xl text-[10px] text-slate-400 truncate">
                          {isUploading ? 'Cargando...' : requestForm.support_file_url || 'Sin archivo'}
                       </div>
                       <button type="button" onClick={() => fileInputRef.current?.click()} className="px-4 py-2.5 bg-brand-navy text-white rounded-2xl font-bold text-xs"><i className="fas fa-upload mr-2"></i> Subir</button>
                    </div>
                    <input type="file" ref={fileInputRef} className="hidden" accept=".pdf" onChange={handleFileUpload} />
                </div>

                <div className="flex gap-4 pt-4">
                    <button type="button" onClick={() => setShowModal(false)} className="flex-1 bg-brand-red text-white py-2.5 rounded-3xl font-bold text-sm shadow-md">Cancelar</button>
                    <button type="submit" disabled={isSubmitting || isUploading} className="flex-1 bg-brand-navy text-white py-2.5 rounded-3xl font-bold shadow-xl flex items-center justify-center gap-3 text-sm">
                        {isSubmitting ? <i className="fas fa-spinner animate-spin"></i> : 'Confirmar'}
                    </button>
                </div>
             </form>
          </div>
        </div>
      )}

      {/* MODAL CONFIRMACIÓN */}
      {showConfirmModal && confirmData && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-brand-navy/30 backdrop-blur-[1px]" onClick={() => setShowConfirmModal(false)}></div>
          <div className="relative bg-white p-8 rounded-[40px] shadow-2xl animate-in zoom-in text-center w-fit max-w-md h-fit">
            <div className={`w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-6 ${
                confirmData.action === 'Approved' ? 'bg-brand-lime/10 text-brand-lime' : 
                confirmData.action === 'Pending' ? 'bg-amber-50 text-amber-500' :
                'bg-red-50 text-brand-red'
            }`}>
              <i className={`fas ${confirmData.action.includes('Delete') ? 'fa-trash-alt' : confirmData.action === 'Approved' ? 'fa-check' : confirmData.action === 'Pending' ? 'fa-undo' : 'fa-times'} text-2xl`}></i>
            </div>
            <h3 className="text-xl font-bold text-brand-navy tracking-tight whitespace-nowrap">
                {confirmData.action === 'Approved' ? 'Aprobar Solicitud' : 
                 confirmData.action === 'Rejected' ? 'Rechazar Solicitud' : 
                 confirmData.action === 'Pending' ? 'Revertir a Pendiente' : 'Eliminar Registro'}
            </h3>
            <p className="text-slate-500 text-sm mt-2 leading-relaxed px-4 min-w-[280px]">
              ¿Desea continuar con esta acción para <span className="font-bold text-brand-navy">{confirmData.name}</span>?
            </p>
            <div className="mt-8 flex gap-4 px-4">
              <button onClick={() => setShowConfirmModal(false)} className="flex-1 bg-slate-100 text-slate-600 py-2.5 rounded-2xl font-bold transition-all text-sm">Cancelar</button>
              <button onClick={executeAction} disabled={isSubmitting} className={`flex-1 text-white py-2.5 rounded-2xl font-bold shadow-lg flex items-center justify-center gap-2 transition-all text-sm disabled:opacity-50 ${
                confirmData.action === 'Approved' ? 'bg-brand-lime hover:bg-green-600' : 
                confirmData.action === 'Pending' ? 'bg-amber-500 hover:bg-amber-600' : 
                'bg-brand-red hover:bg-red-700'
              }`}>
                {isSubmitting ? <i className="fas fa-spinner animate-spin"></i> : 'Confirmar'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL RESTRICCIÓN */}
      {showRestrictionModal && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-brand-navy/40 backdrop-blur-[1px]" onClick={() => setShowRestrictionModal(false)}></div>
          <div className="relative bg-white p-8 rounded-[40px] shadow-2xl animate-in zoom-in text-center w-fit max-w-lg h-fit">
             <div className="w-16 h-16 bg-amber-50 text-amber-500 rounded-full flex items-center justify-center mx-auto mb-6">
                <i className="fas fa-lock text-2xl"></i>
             </div>
             <h3 className="text-xl font-bold text-brand-navy tracking-tight">Acción Restringida</h3>
             <div className="mt-4 p-5 bg-slate-50 rounded-2xl text-left border border-slate-100">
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

export default NoveltyRequests;