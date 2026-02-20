import React, { useState, useEffect } from 'react';
import { api } from '../services/api';

interface CollabContractsProps {
  tenantId: string;
  userPermissions: string[];
}

const DAYS = [
  { id: 'L', label: 'Lun' },
  { id: 'M', label: 'Mar' },
  { id: 'X', label: 'Mié' },
  { id: 'J', label: 'Jue' },
  { id: 'V', label: 'Vie' },
  { id: 'S', label: 'Sáb' },
  { id: 'D', label: 'Dom' },
];

const CollabContracts: React.FC<CollabContractsProps> = ({ tenantId, userPermissions }) => {
  const [contracts, setContracts] = useState<any[]>([]);
  const [collaborators, setCollaborators] = useState<any[]>([]);
  const [costCenters, setCostCenters] = useState<any[]>([]);
  const [positions, setPositions] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [viewMode, setViewMode] = useState<'table' | 'cards'>(window.innerWidth >= 1024 ? 'table' : 'cards');
  
  // Modales
  const [showContractModal, setShowContractModal] = useState(false);
  const [showContractStatusModal, setShowContractStatusModal] = useState(false);
  const [showCatalogModal, setShowCatalogModal] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [contractToDelete, setContractToDelete] = useState<any>(null);
  const [showRestrictionModal, setShowRestrictionModal] = useState(false);
  const [restrictionMessage, setRestrictionMessage] = useState('');

  // Filtros
  const [filter, setFilter] = useState('');
  const [ccFilter, setCcFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');

  // Formularios
  const [contractFormData, setContractFormData] = useState({
    id: '', collaborator_id: '', cost_center_id: '', start_date: '', end_date: '',
    position_name: '', contract_type: 'Legal' as 'Legal' | 'Convencional', weekly_hours: 48, 
    working_days: 'L,M,X,J,V,S', rest_days: 'D', generates_overtime: true, status: 'Activo',
    discount_lunch: true
  });

  const [editingCatalog, setEditingCatalog] = useState<any>(null);

  const canManage = userPermissions.includes('collaborators.create');
  const daysArray = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];

  const fetchData = async () => {
    setLoading(true);
    try {
      const [cons, collabs, ccs, pos] = await Promise.all([
        api.collaborators.listContracts(),
        api.collaborators.list(),
        api.collaborators.listCostCenters(),
        api.collaborators.listPositions()
      ]);
      setContracts(cons);
      setCollaborators(collabs);
      setCostCenters(ccs);
      setPositions(pos);
    } catch (err) { 
      console.error(err); 
    } finally { 
      setLoading(false); 
    }
  };

  useEffect(() => { 
    fetchData(); 
  }, [tenantId]);

  const openForm = (contract?: any) => {
    if (contract) {
      setContractFormData({ 
        ...contract, 
        start_date: contract.start_date ? contract.start_date.split('T')[0] : '',
        end_date: contract.end_date ? contract.end_date.split('T')[0] : '',
        generates_overtime: !!contract.generates_overtime,
        discount_lunch: !!contract.discount_lunch,
        contract_type: contract.contract_type || 'Legal'
      });
    } else {
      setContractFormData({ 
        id: '', collaborator_id: '', cost_center_id: '', start_date: '', end_date: '', 
        position_name: '', contract_type: 'Legal', weekly_hours: 48, 
        working_days: 'L,M,X,J,V,S', rest_days: 'D', generates_overtime: true, 
        status: 'Activo', discount_lunch: true 
      });
    }
    setShowContractModal(true);
  };

  const handleSaveContract = async (e: React.FormEvent) => {
    if (e) e.preventDefault();
    setIsSubmitting(true);
    try {
      if (contractFormData.id) {
        await api.collaborators.updateContract(contractFormData.id, contractFormData);
      } else {
        await api.collaborators.createContract(contractFormData);
      }
      setShowContractModal(false);
      setShowContractStatusModal(false);
      fetchData();
    } catch (err: any) { 
      alert(err.message || 'Error'); 
    } finally { 
      setIsSubmitting(false); 
    }
  };

  const handleSaveCatalog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCatalog) return;
    setIsSubmitting(true);
    try {
      if (editingCatalog.type === 'position') {
        if (editingCatalog.id) await api.collaborators.updatePosition(editingCatalog.id, editingCatalog);
        else await api.collaborators.createPosition(editingCatalog);
      } else {
        if (editingCatalog.id) await api.collaborators.updateCostCenter(editingCatalog.id, editingCatalog);
        else await api.collaborators.createCostCenter(editingCatalog);
      }
      setShowCatalogModal(false);
      setEditingCatalog(null);
      fetchData();
    } catch (err: any) {
      alert(err.message || 'Error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const toggleDay = (dayId: string, type: 'working' | 'rest') => {
    setContractFormData(prev => {
      let working = prev.working_days.split(',').filter(d => d);
      let rest = prev.rest_days.split(',').filter(d => d);

      if (type === 'working') {
        if (working.includes(dayId)) {
          working = working.filter(d => d !== dayId);
          if (!rest.includes(dayId)) rest.push(dayId);
        } else {
          working.push(dayId);
          rest = rest.filter(d => d !== dayId);
        }
      } else {
        if (rest.includes(dayId)) {
          rest = rest.filter(d => d !== dayId);
          if (!working.includes(dayId)) working.push(dayId);
        } else {
          rest.push(dayId);
          working = working.filter(d => d !== dayId);
        }
      }

      return {
        ...prev,
        working_days: working.join(','),
        rest_days: rest.join(',')
      };
    });
  };

  const handleExportCSV = () => {
    if (filtered.length === 0) return;
    const headers = "Identificación,Colaborador,Contrato,Centro Costo,Cargo,Horas/Sem,Inicio,Fin,Estado\n";
    const rows = filtered.map(c => 
      `${c.identification || ''},${c.first_name} ${c.last_name},${c.contract_code},${c.cost_center_name},${c.position_name || 'N/A'},${c.weekly_hours},${c.start_date?.split('T')[0]},${c.end_date?.split('T')[0] || 'Indefinido'},${c.status}`
    ).join("\n");
    const blob = new Blob([headers + rows], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `Contratos_${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
  };

  const initiateDelete = (con: any) => {
    if (con.status === 'Activo') {
      setRestrictionMessage(`Acción Restringida: No es posible eliminar el contrato "${con.contract_code}" porque se encuentra en estado "Activo".\n\nPor seguridad contable, debe suspender o inactivar el contrato antes de proceder con su eliminación definitiva.`);
      setShowRestrictionModal(true);
    } else {
      setContractToDelete(con);
      setShowDeleteConfirm(true);
    }
  };

  const executeDelete = async () => {
    if (!contractToDelete) return;
    setIsSubmitting(true);
    try { 
      await api.collaborators.deleteContract(contractToDelete.id); 
      setShowDeleteConfirm(false); 
      fetchData(); 
    } catch (e: any) { 
      const msg = e.message || 'Error en la operación';
      // Normalizar texto para búsqueda insensible a tildes y mayúsculas
      const lowMsg = msg.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
      
      const restrictionKeywords = [
        'restriccion', 
        'dependencia', 
        'vinculado', 
        'denegada', 
        'integridad', 
        'posee registros', 
        'registros operativos',
        'conflict'
      ];
      
      if (restrictionKeywords.some(key => lowMsg.includes(key))) {
        setRestrictionMessage(msg);
        setShowRestrictionModal(true);
      } else {
        alert(msg);
      }
      setShowDeleteConfirm(false); 
    } finally { 
      setIsSubmitting(false); 
    }
  };

  const filtered = contracts.filter(c => 
    (`${c.first_name} ${c.last_name}`.toLowerCase().includes(filter.toLowerCase()) || c.contract_code?.toLowerCase().includes(filter.toLowerCase())) &&
    (ccFilter === 'All' || c.cost_center_id === ccFilter) &&
    (statusFilter === 'All' || c.status === statusFilter)
  ).sort((a, b) => {
    const nameA = `${a.first_name} ${a.last_name}`.toLowerCase();
    const nameB = `${b.first_name} ${b.last_name}`.toLowerCase();
    return nameA.localeCompare(nameB, 'es');
  });

  const stats = {
    total: filtered.length,
    active: filtered.filter(c => c.status === 'Activo').length,
    inactive: filtered.filter(c => c.status === 'Inactivo').length,
    cancelled: filtered.filter(c => c.status === 'Cancelado').length
  };

  return (
    <div className="space-y-6 animate-in fade-in relative pb-20">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-brand-navy">Gestión de Nómina</h2>
          <p className="text-slate-500 text-sm">Administración de contratos laborales y planes de turno.</p>
        </div>
      </div>

      <div className="bg-white rounded-[32px] border border-slate-200 overflow-hidden shadow-sm relative min-h-[400px]">
        {loading && (
          <div className="absolute inset-0 bg-white/60 backdrop-blur-[1px] z-50 flex flex-col items-center justify-center gap-3">
            <i className="fas fa-spinner animate-spin text-brand-cyan text-3xl"></i>
            <p className="text-[10px] font-black text-brand-navy uppercase tracking-widest">Sincronizando...</p>
          </div>
        )}
        <div className="p-6 border-b border-slate-100 flex flex-wrap items-center justify-between bg-slate-50/30 gap-4">
            <div className="flex flex-wrap items-center gap-4 w-full md:flex-1">
                <div className="relative w-full sm:w-64">
                    <i className="fas fa-search absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 text-xs"></i>
                    <input type="text" placeholder="Buscar contrato o nombre..." value={filter} onChange={e => setFilter(e.target.value)} className="w-full pl-10 pr-4 py-2 bg-white rounded-xl border border-slate-200 outline-none text-xs" />
                </div>
                
                <select value={ccFilter} onChange={e => setCcFilter(e.target.value)} className="bg-white border border-slate-200 rounded-xl px-4 py-2 text-xs font-bold text-brand-navy outline-none h-9">
                    <option value="All">Centros: Todos</option>
                    {costCenters.map(cc => <option key={cc.id} value={cc.id}>{cc.name}</option>)}
                </select>

                <div className="flex bg-slate-100 p-1 rounded-xl shadow-inner border border-slate-200 h-fit">
                    {[{id:'All',label:'Todos'},{id:'Activo',label:'Vigentes'},{id:'Inactivo',label:'Suspendidos'}].map(s => (
                        <button key={s.id} onClick={() => setStatusFilter(s.id)} className={`px-4 py-1.5 rounded-lg text-[10px] font-black uppercase transition-all ${statusFilter === s.id ? 'bg-white text-brand-navy shadow-sm' : 'text-slate-400 hover:text-slate-600'}`}>{s.label}</button>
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
                        <button onClick={() => openForm()} className="w-9 h-9 rounded-xl bg-brand-navy text-white flex items-center justify-center hover:bg-brand-cyan transition-all shadow-md" title="Nuevo Contrato">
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

        {viewMode === 'table' ? (
            <div className="overflow-x-auto">
                <table className="w-full text-left">
                    <thead className="bg-slate-50 text-[10px] font-bold uppercase text-slate-500 tracking-wider">
                        <tr>
                            <th className="px-8 py-5">Contrato</th>
                            <th className="px-8 py-5">Colaborador / Cargo</th>
                            <th className="px-8 py-5">Centro de Costo</th>
                            <th className="px-8 py-5">Plan de Días</th>
                            <th className="px-8 py-5 text-center">Estado</th>
                            <th className="px-8 py-5 text-right">Acciones</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                        {filtered.length === 0 && !loading ? (
                            <tr><td colSpan={6} className="p-20 text-center text-slate-400 italic text-sm">No hay contratos registrados</td></tr>
                        ) : filtered.map(con => (
                            <tr key={con.id} className="hover:bg-slate-50/50 transition-colors">
                                <td className="px-8 py-5">
                                    <p className="text-[11px] font-black bg-brand-navy text-white px-2 py-0.5 rounded-md uppercase inline-block">{con.contract_code}</p>
                                    <p className="text-[9px] text-slate-400 mt-1 font-bold">{con.start_date?.split('T')[0]} - {con.status === 'Activo' ? 'Vigente' : 'Inactivo'}</p>
                                </td>
                                <td className="px-8 py-5">
                                    <div className="flex items-center gap-3">
                                        <div className="w-9 h-9 rounded-full overflow-hidden bg-slate-100 border border-slate-200 shadow-inner">
                                            {con.photo ? <img src={con.photo} className="w-full h-full object-cover" /> : <i className="fas fa-user text-slate-300 text-sm mt-2 ml-2"></i>}
                                        </div>
                                        <div>
                                            <p className="text-sm font-bold text-brand-navy leading-none">{con.first_name} {con.last_name}</p>
                                            <p className="text-[10px] text-brand-cyan font-bold uppercase mt-1">{con.position_name || 'Operativo'}</p>
                                        </div>
                                    </div>
                                </td>
                                <td className="px-8 py-5">
                                    <p className="text-[10px] font-black text-slate-600 uppercase">{con.cost_center_name}</p>
                                    <p className="text-[9px] text-slate-400 font-bold uppercase">{con.cost_center_code}</p>
                                </td>
                                <td className="px-8 py-5">
                                    <div className="flex gap-1">
                                        {daysArray.map(day => (
                                            <span key={day} className={`w-5 h-5 rounded-full flex items-center justify-center text-[8px] font-black ${(con.working_days || '').includes(day) ? 'bg-brand-navy text-white' : 'bg-red-50 text-brand-red border border-red-100'}`}>{day}</span>
                                        ))}
                                    </div>
                                </td>
                                <td className="px-8 py-5 text-center">
                                    <span className={`px-3 py-1 rounded-full text-[9px] font-black uppercase border ${con.status === 'Activo' ? 'bg-brand-lime/10 text-brand-lime border-brand-lime/20' : 'bg-red-50 text-brand-red border-brand-red/20'}`}>{con.status || 'Activo'}</span>
                                </td>
                                <td className="px-8 py-5 text-right">
                                    <div className="flex justify-end gap-1.5">
                                        <button onClick={() => openForm(con)} className="w-8 h-8 rounded-lg bg-slate-50 text-slate-400 hover:bg-brand-navy hover:text-white transition-all flex items-center justify-center"><i className="fas fa-edit text-xs"></i></button>
                                        <button onClick={() => initiateDelete(con)} className="w-8 h-8 rounded-lg bg-red-50 text-brand-red hover:bg-brand-red hover:text-white transition-all flex items-center justify-center"><i className="fas fa-trash text-xs"></i></button>
                                    </div>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        ) : (
            <div className="p-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-8">
                {filtered.map(con => (
                    <div key={con.id} className="bg-slate-50 border border-slate-100 rounded-[40px] p-6 hover:shadow-xl transition-all relative group flex flex-col h-full animate-in zoom-in">
                        <div className="flex justify-between items-start mb-4">
                            <div className="w-16 h-16 rounded-[24px] bg-white border border-slate-200 overflow-hidden shadow-inner flex items-center justify-center shrink-0">
                                {con.photo ? <img src={con.photo} className="w-full h-full object-cover" /> : <i className="fas fa-user text-slate-200 text-2xl"></i>}
                            </div>
                            <span className={`px-3 py-1 rounded-full text-[8px] font-black uppercase border ${con.status === 'Activo' ? 'bg-brand-lime/10 text-brand-lime border-brand-lime/20' : 'bg-red-50 text-brand-red border-brand-red/20'}`}>
                                {con.status}
                            </span>
                        </div>

                        <div className="mb-4">
                            <h3 className="text-base font-bold text-brand-navy leading-tight line-clamp-1">{con.first_name} {con.last_name}</h3>
                            <p className="text-[10px] text-brand-cyan font-bold uppercase tracking-tighter mt-1">{con.contract_code}</p>
                        </div>

                        <div className="space-y-2 mb-6 flex-1">
                            <div className="flex items-center gap-2 text-xs text-slate-500">
                                <i className="fas fa-briefcase text-[10px] opacity-40"></i>
                                <span className="truncate">{con.position_name || 'Sin cargo'}</span>
                            </div>
                            <div className="flex items-center gap-2 text-xs text-slate-500">
                                <i className="fas fa-tag text-[10px] opacity-40"></i>
                                <span>{con.cost_center_name}</span>
                            </div>
                            <div className="pt-3">
                                <div className="flex gap-1">
                                    {daysArray.map(day => (
                                        <span key={day} className={`w-5 h-5 rounded-full flex items-center justify-center text-[8px] font-black ${(con.working_days || '').includes(day) ? 'bg-brand-navy text-white' : 'bg-slate-200 text-slate-400'}`}>{day}</span>
                                    ))}
                                </div>
                            </div>
                        </div>

                        <div className="pt-6 border-t border-slate-200 flex gap-2">
                            <button onClick={() => openForm(con)} className="flex-1 py-2 rounded-xl bg-brand-navy text-white text-[10px] font-bold uppercase hover:bg-brand-cyan transition-all flex items-center justify-center gap-2">
                                <i className="fas fa-edit"></i> Editar
                            </button>
                            <button onClick={() => initiateDelete(con)} className="w-9 h-9 rounded-xl bg-red-50 text-brand-red border border-red-100 hover:bg-brand-red hover:text-white transition-all flex items-center justify-center">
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
                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-tighter">Anulados</p>
                    <p className="text-lg font-black mt-1 text-slate-300">{stats.cancelled}</p>
                </div>
            </div>
        </div>
      </div>

      {/* MODAL CONTRATO */}
      {showContractModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center px-4">
          <div className="absolute inset-0 bg-brand-navy/60 backdrop-blur-sm" onClick={() => setShowContractModal(false)}></div>
          <div className="relative bg-white w-full max-w-4xl max-h-[90vh] rounded-[40px] shadow-2xl overflow-y-auto custom-scrollbar animate-in zoom-in">
             <div className="p-8 border-b border-slate-100 flex justify-between items-center bg-slate-50/50 sticky top-0 z-10">
                <h3 className="text-xl font-bold text-brand-navy">{contractFormData.id ? 'Modificar' : 'Nuevo'} Contrato de Nómina</h3>
                <button onClick={() => setShowContractModal(false)} className="text-slate-400 hover:text-brand-navy transition-colors"><i className="fas fa-times"></i></button>
             </div>
             <form onSubmit={handleSaveContract} className="p-8 space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                   <div className="space-y-1">
                      <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Colaborador Vinculado</label>
                      <select required disabled={!!contractFormData.id} className="w-full px-4 py-2.5 bg-slate-50 border border-slate-100 rounded-2xl transition-all" 
                        value={contractFormData.collaborator_id} onChange={e => setContractFormData({...contractFormData, collaborator_id: e.target.value})}>
                          <option value="">Seleccione personal...</option>
                          {collaborators.map(c => <option key={c.id} value={c.id}>{c.first_name} {c.last_name}</option>)}
                      </select>
                   </div>
                   <div className="space-y-1">
                      <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Centro de Costo Asignado</label>
                      <select required className="w-full px-4 py-2.5 bg-slate-50 border border-slate-100 rounded-2xl transition-all" 
                        value={contractFormData.cost_center_id} onChange={e => setContractFormData({...contractFormData, cost_center_id: e.target.value})}>
                          <option value="">Seleccione centro...</option>
                          {costCenters.map(cc => <option key={cc.id} value={cc.id}>{cc.name}</option>)}
                      </select>
                   </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                   <div className="space-y-1">
                      <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Cargo / Función</label>
                      <select required className="w-full px-4 py-2.5 bg-slate-50 border border-slate-100 rounded-2xl transition-all" 
                        value={contractFormData.position_name} onChange={e => setContractFormData({...contractFormData, position_name: e.target.value})}>
                          <option value="">Seleccione cargo...</option>
                          {positions.map(p => <option key={p.id} value={p.name}>{p.name}</option>)}
                      </select>
                   </div>
                   <div className="space-y-1">
                      <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Modelo de Contratación</label>
                      <select className="w-full px-4 py-2.5 bg-slate-50 border border-slate-100 rounded-2xl font-medium transition-all" 
                        value={contractFormData.contract_type} onChange={e => setContractFormData({...contractFormData, contract_type: e.target.value as 'Legal'|'Convencional'})}>
                        <option value="Legal">Marco Legal Estándar</option>
                        <option value="Convencional">Acuerdo Convencional</option>
                      </select>
                   </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                   <div className="space-y-1">
                      <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Fecha Inicio</label>
                      <input required type="date" className="w-full px-4 py-2.5 bg-slate-50 border border-slate-100 rounded-2xl transition-all" 
                        value={contractFormData.start_date} onChange={e => setContractFormData({...contractFormData, start_date: e.target.value})} />
                   </div>
                   <div className="space-y-1">
                      <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Fecha Cierre (Vencimiento)</label>
                      <input type="date" className="w-full px-4 py-2.5 bg-slate-50 border border-slate-100 rounded-2xl transition-all" 
                        value={contractFormData.end_date} onChange={e => setContractFormData({...contractFormData, end_date: e.target.value})} />
                   </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="space-y-2">
                        <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Días Hábiles</label>
                        <div className="flex flex-wrap gap-2">
                            {DAYS.map(d => (
                                <button key={d.id} type="button" 
                                    onClick={() => toggleDay(d.id, 'working')}
                                    className={`w-8 h-8 rounded-lg text-[10px] font-bold transition-all border ${
                                        contractFormData.working_days.split(',').includes(d.id) 
                                        ? 'bg-brand-navy text-white border-brand-navy' 
                                        : 'bg-white text-slate-400 border-slate-200 hover:border-brand-navy'
                                    }`}
                                >{d.label}</button>
                            ))}
                        </div>
                    </div>
                    <div className="space-y-2">
                        <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Días Descanso</label>
                        <div className="flex flex-wrap gap-2">
                            {DAYS.map(d => (
                                <button key={d.id} type="button" 
                                    onClick={() => toggleDay(d.id, 'rest')}
                                    className={`w-8 h-8 rounded-lg text-[10px] font-bold transition-all border ${
                                        contractFormData.rest_days.split(',').includes(d.id) 
                                        ? 'bg-brand-red text-white border-brand-red' 
                                        : 'bg-white text-slate-400 border-slate-200 hover:border-brand-red'
                                    }`}
                                >{d.label}</button>
                            ))}
                        </div>
                    </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="space-y-1">
                        <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Estado del Contrato</label>
                        <select className="w-full px-4 py-2.5 bg-slate-50 border border-slate-100 rounded-2xl font-bold text-brand-navy"
                            value={contractFormData.status} onChange={e => setContractFormData({...contractFormData, status: e.target.value})}>
                            <option value="Activo">Activo</option>
                            <option value="Inactivo">Inactivo</option>
                            <option value="Cancelado">Cancelado</option>
                        </select>
                    </div>
                    <div className="space-y-1">
                        <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Horas Pactadas / Sem</label>
                        <input type="number" className="w-full px-4 py-2.5 bg-slate-50 border border-slate-100 rounded-2xl font-bold text-brand-navy" 
                          value={contractFormData.weekly_hours} onChange={e => setContractFormData({...contractFormData, weekly_hours: parseInt(e.target.value)})} />
                    </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="flex items-center gap-4 p-5 bg-brand-cyan/5 rounded-[24px] border border-brand-cyan/10">
                        <input type="checkbox" id="overtime_chk" className="w-6 h-6 accent-brand-navy cursor-pointer" 
                          checked={contractFormData.generates_overtime} onChange={e => setContractFormData({...contractFormData, generates_overtime: e.target.checked})} />
                        <label htmlFor="overtime_chk" className="text-sm font-bold text-brand-navy cursor-pointer flex flex-col">
                          Habilitar Horas Extras
                          <span className="text-[10px] text-slate-400 font-medium">Permitir registro de tiempo adicional.</span>
                        </label>
                    </div>
                    <div className="flex items-center gap-4 p-5 bg-brand-navy/5 rounded-[24px] border border-brand-navy/10">
                        <input type="checkbox" id="discount_lunch_chk" className="w-6 h-6 accent-brand-navy cursor-pointer" 
                          checked={contractFormData.discount_lunch} onChange={e => setContractFormData({...contractFormData, discount_lunch: e.target.checked})} />
                        <label htmlFor="discount_lunch_chk" className="text-sm font-bold text-brand-navy cursor-pointer flex flex-col">
                          Descontar Hora de Almuerzo
                          <span className="text-[10px] text-slate-400 font-medium">Restar tiempo de descanso del total laborado.</span>
                        </label>
                    </div>
                </div>
                <div className="flex gap-4 pt-4 sticky bottom-0 bg-white py-4 border-t border-slate-100">
                   <button type="button" onClick={() => setShowContractModal(false)} className="flex-1 bg-brand-red text-white py-2.5 rounded-3xl font-bold text-sm shadow-lg transition-all hover:bg-red-700">Cancelar</button>
                   <button type="submit" disabled={isSubmitting} className="flex-1 bg-brand-navy text-white py-2.5 rounded-3xl font-bold shadow-xl hover:bg-brand-cyan flex items-center justify-center gap-3 text-sm transition-all">
                     {isSubmitting ? <i className="fas fa-spinner animate-spin"></i> : 'Confirmar Contrato'}
                   </button>
                </div>
             </form>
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

      {/* MODAL ELIMINACIÓN CONTRATO */}
      {showDeleteConfirm && contractToDelete && (
        <div className="fixed inset-0 z-[160] flex items-center justify-center px-4">
          <div className="absolute inset-0 bg-brand-navy/90 backdrop-blur-sm" onClick={() => setShowDeleteConfirm(false)}></div>
          <div className="relative bg-white p-8 rounded-[40px] shadow-2xl animate-in zoom-in text-center w-full max-w-sm">
            <div className="w-16 h-16 bg-red-50 text-brand-red rounded-full flex items-center justify-center mx-auto mb-6"><i className="fas fa-trash text-2xl"></i></div>
            <h3 className="text-xl font-bold text-brand-navy">¿Anular Contrato?</h3>
            <p className="text-slate-500 text-sm mt-2 px-6">Borrar el contrato <span className="font-bold">{contractToDelete.contract_code}</span> permanentemente.</p>
            <div className="mt-8 flex gap-4 px-6">
              <button onClick={() => setShowDeleteConfirm(false)} className="flex-1 bg-slate-100 py-2.5 rounded-2xl font-bold text-sm">No</button>
              <button onClick={executeDelete} disabled={isSubmitting} className="flex-1 bg-brand-red text-white py-2.5 rounded-2xl font-bold shadow-lg flex items-center justify-center gap-2 hover:bg-red-700 transition-all text-sm">
                {isSubmitting ? <i className="fas fa-spinner fa-spin"></i> : 'Borrar'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default CollabContracts;