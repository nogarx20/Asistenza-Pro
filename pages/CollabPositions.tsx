import React, { useState, useEffect } from 'react';
import { api } from '../services/api';

interface CollabPositionsProps {
  tenantId: string;
  userPermissions: string[];
}

const CollabPositions: React.FC<CollabPositionsProps> = ({ tenantId, userPermissions }) => {
  const [positions, setPositions] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [filter, setFilter] = useState('');
  const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards');
  const [editingItem, setEditingItem] = useState<any>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [itemToDelete, setItemToDelete] = useState<any>(null);
  const [showRestrictionModal, setShowRestrictionModal] = useState(false);
  const [restrictionMessage, setRestrictionMessage] = useState('');

  const canManage = userPermissions.includes('collaborators.create');

  const fetchData = async () => {
    setLoading(true);
    try {
      const data = await api.collaborators.listPositions();
      setPositions(data);
    } catch (err) { console.error(err); } finally { setLoading(false); }
  };

  useEffect(() => { fetchData(); }, [tenantId]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      if (editingItem?.id) await api.collaborators.updatePosition(editingItem.id, { name: editingItem.name });
      else await api.collaborators.createPosition({ name: editingItem.name });
      setShowModal(false);
      fetchData();
    } catch (err: any) { alert(err.message || 'Error'); } finally { setIsSubmitting(false); }
  };

  const handleExportCSV = () => {
    if (filtered.length === 0) return;
    const headers = "ID,Nombre del Cargo,Total Contratos,Activos,Inactivos\n";
    const rows = filtered.map(p => `"${p.id}","${p.name}",${(p.active_count || 0) + (p.inactive_count || 0)},${p.active_count || 0},${p.inactive_count || 0}`).join("\n");
    const blob = new Blob([headers + rows], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `Cargos_${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
  };

  const initiateDelete = (p: any) => {
    const total = (p.active_count || 0) + (p.inactive_count || 0);
    if (total > 0) {
      setRestrictionMessage(`Acción Denegada: El cargo "${p.name}" posee ${total} contrato(s) vinculado(s) en el historial de nómina.\n\nPor coherencia administrativa, debe reasignar a los colaboradores asociados a este cargo antes de proceder con el borrado definitivo de la definición.`);
      setShowRestrictionModal(true);
    } else {
      setItemToDelete(p);
      setShowDeleteConfirm(true);
    }
  };

  const executeDelete = async () => {
    if (!itemToDelete) return;
    setIsSubmitting(true);
    try { 
      await api.collaborators.deletePosition(itemToDelete.id); 
      setShowDeleteConfirm(false); 
      fetchData(); 
    } catch (e: any) { 
      const msg = e.message || 'Error en la operación';
      if (msg.includes('Restricción') || msg.includes('dependencias') || msg.includes('denegada')) {
        setRestrictionMessage(msg);
        setShowRestrictionModal(true);
        setShowDeleteConfirm(false);
      } else {
        alert(msg);
      }
    } finally { 
      setIsSubmitting(false); 
    }
  };

  const filtered = positions
    .filter(p => p.name.toLowerCase().includes(filter.toLowerCase()))
    .sort((a, b) => a.name.localeCompare(b.name, 'es'));

  const totals = {
    records: filtered.length,
    links: filtered.reduce((acc, curr) => acc + (curr.active_count || 0) + (curr.inactive_count || 0), 0)
  };

  return (
    <div className="space-y-6 animate-in fade-in relative pb-20">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-brand-navy">Cargos y Posiciones</h2>
          <p className="text-slate-500 text-sm">Definición de roles organizacionales para contratos.</p>
        </div>
      </div>

      <div className="bg-white rounded-[32px] border border-slate-200 overflow-hidden shadow-sm relative min-h-[400px]">
        {loading && (
            <div className="absolute inset-0 bg-white/60 backdrop-blur-[1px] z-50 flex items-center justify-center"><i className="fas fa-spinner animate-spin text-brand-cyan text-3xl"></i></div>
        )}
        
        <div className="p-6 border-b border-slate-100 flex flex-wrap items-center justify-between bg-slate-50/30 gap-4">
            <div className="flex flex-wrap items-center gap-4 w-full md:flex-1">
                <div className="relative w-full sm:w-80">
                    <i className="fas fa-search absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 text-xs"></i>
                    <input type="text" placeholder="Filtrar cargos..." value={filter} onChange={e => setFilter(e.target.value)} className="w-full pl-10 pr-4 py-2 bg-white rounded-xl border border-slate-200 outline-none text-xs shadow-sm focus:border-brand-cyan transition-all" />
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
                        <button onClick={() => { setEditingItem({name: ''}); setShowModal(true); }} className="w-9 h-9 rounded-xl bg-brand-navy text-white flex items-center justify-center hover:bg-brand-cyan transition-all shadow-md" title="Nuevo Cargo">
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
          <div className="p-8 grid grid-cols-1 md:grid-cols-3 lg:grid-cols-4 gap-6">
              {filtered.map(p => (
                  <div key={p.id} className="bg-slate-50 border border-slate-100 rounded-[32px] p-6 hover:shadow-xl transition-all relative group flex flex-col h-full animate-in zoom-in">
                      <div className="flex justify-between items-start mb-4">
                          <div className="w-12 h-12 bg-white border border-slate-200 rounded-2xl flex items-center justify-center shadow-inner group-hover:bg-brand-navy group-hover:text-white transition-colors">
                              <i className="fas fa-briefcase text-sm"></i>
                          </div>
                          <div className="flex gap-1 transition-opacity">
                              <button onClick={() => { setEditingItem(p); setShowModal(true); }} className="w-7 h-7 rounded-lg bg-white text-slate-400 hover:text-brand-navy shadow-sm transition-all flex items-center justify-center"><i className="fas fa-edit text-[10px]"></i></button>
                              <button onClick={() => initiateDelete(p)} className="w-7 h-7 rounded-lg bg-white text-brand-red hover:bg-brand-red hover:text-white shadow-sm transition-all flex items-center justify-center"><i className="fas fa-trash text-[10px]"></i></button>
                          </div>
                      </div>
                      <div className="mt-auto">
                          <h3 className="text-sm font-bold text-brand-navy line-clamp-2 leading-snug">{p.name}</h3>
                          
                          <div className="space-y-2 mt-4 pt-4 border-t border-slate-200">
                             <div className="flex justify-between items-center text-[10px] font-bold text-slate-500">
                                 <span>Contratos Totales</span>
                                 <span className="text-brand-navy">{(p.active_count || 0) + (p.inactive_count || 0)}</span>
                             </div>
                             <div className="flex gap-4">
                                  <div className="flex items-center gap-1.5 text-[9px] font-black uppercase text-slate-400">
                                      <div className="w-1.5 h-1.5 rounded-full bg-brand-lime"></div>
                                      <span>{p.active_count || 0} Activos</span>
                                  </div>
                                  <div className="flex items-center gap-1.5 text-[9px] font-black uppercase text-slate-400">
                                      <div className="w-1.5 h-1.5 rounded-full bg-brand-red"></div>
                                      <span>{p.inactive_count || 0} Inactivos</span>
                                  </div>
                             </div>
                          </div>
                      </div>
                  </div>
              ))}
              {filtered.length === 0 && !loading && (
                  <div className="col-span-full py-20 text-center text-slate-400 italic text-sm">No se encontraron cargos.</div>
              )}
          </div>
        ) : (
          <div className="overflow-x-auto">
              <table className="w-full text-left">
                  <thead className="bg-slate-50 text-[10px] font-bold uppercase text-slate-500 tracking-wider">
                      <tr>
                          <th className="px-8 py-5">Nombre del Cargo</th>
                          <th className="px-8 py-5 text-center">Contratos</th>
                          <th className="px-8 py-5 text-center">Activos</th>
                          <th className="px-8 py-5 text-center">Inactivos</th>
                          <th className="px-8 py-5 text-right">Acciones</th>
                      </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                      {filtered.map(p => (
                          <tr key={p.id} className="hover:bg-slate-50/50 transition-colors">
                              <td className="px-8 py-5 text-sm font-bold text-brand-navy">{p.name}</td>
                              <td className="px-8 py-5 text-center text-xs font-black">{(p.active_count || 0) + (p.inactive_count || 0)}</td>
                              <td className="px-8 py-5 text-center">
                                  <span className="px-2 py-0.5 rounded bg-brand-lime/10 text-brand-lime text-[10px] font-bold">{p.active_count || 0}</span>
                              </td>
                              <td className="px-8 py-5 text-center">
                                  <span className="px-2 py-0.5 rounded bg-red-50 text-brand-red text-[10px] font-bold">{p.inactive_count || 0}</span>
                              </td>
                              <td className="px-8 py-5 text-right">
                                  <div className="flex justify-end gap-1.5">
                                      <button onClick={() => { setEditingItem(p); setShowModal(true); }} className="w-8 h-8 rounded-xl bg-slate-50 text-slate-400 hover:bg-brand-navy hover:text-white transition-all flex items-center justify-center"><i className="fas fa-edit text-xs"></i></button>
                                      <button onClick={() => initiateDelete(p)} className="w-8 h-8 rounded-xl bg-red-50 text-brand-red hover:bg-brand-red hover:text-white transition-all flex items-center justify-center"><i className="fas fa-trash text-xs"></i></button>
                                  </div>
                              </td>
                          </tr>
                      ))}
                      {filtered.length === 0 && !loading && (
                        <tr><td colSpan={5} className="p-20 text-center text-slate-400 italic text-sm">No hay cargos que coincidan con la búsqueda</td></tr>
                      )}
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
                    <p className="text-lg font-black mt-1">{totals.records}</p>
                </div>
                <div className="text-center">
                    <p className="text-[10px] font-black text-brand-cyan uppercase tracking-tighter">Vínculos</p>
                    <p className="text-lg font-black mt-1 text-brand-cyan">{totals.links}</p>
                </div>
            </div>
        </div>
      </div>

      {/* MODAL CARGO */}
      {showModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center px-4">
          <div className="absolute inset-0 bg-brand-navy/60 backdrop-blur-sm" onClick={() => setShowModal(false)}></div>
          <div className="relative bg-white w-full max-w-md rounded-[40px] shadow-2xl overflow-hidden animate-in zoom-in">
             <div className="p-8 border-b border-slate-100 bg-slate-50/50 flex justify-between items-center">
               <h3 className="text-xl font-bold text-brand-navy">{editingItem?.id ? 'Editar' : 'Nuevo'} Cargo</h3>
               <button onClick={() => setShowModal(false)} className="text-slate-400 hover:text-brand-navy"><i className="fas fa-times"></i></button>
             </div>
             <form onSubmit={handleSave} className="p-8 space-y-5">
                <div className="space-y-1">
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Nombre del Cargo</label>
                    <input required className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl outline-none focus:border-brand-cyan transition-all" value={editingItem?.name || ''} onChange={e => setEditingItem({...editingItem, name: e.target.value})} />
                </div>
                <div className="flex gap-4 pt-4">
                    <button type="button" onClick={() => setShowModal(false)} className="flex-1 bg-brand-red text-white py-2.5 rounded-3xl font-bold transition-all text-sm">Cancelar</button>
                    <button type="submit" disabled={isSubmitting} className="flex-1 bg-brand-navy text-white px-8 py-2.5 rounded-3xl font-bold hover:bg-brand-cyan transition-all text-sm shadow-md flex items-center justify-center gap-2">
                       {isSubmitting ? <i className="fas fa-spinner animate-spin"></i> : 'Guardar'}
                    </button>
                </div>
             </form>
          </div>
        </div>
      )}

      {/* MODAL ELIMINACIÓN */}
      {showDeleteConfirm && itemToDelete && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center px-4">
          <div className="absolute inset-0 bg-brand-navy/90 backdrop-blur-sm" onClick={() => setShowDeleteConfirm(false)}></div>
          <div className="relative bg-white w-full max-w-sm p-8 rounded-[40px] shadow-2xl text-center animate-in zoom-in">
            <div className="w-16 h-16 bg-red-50 text-brand-red rounded-full flex items-center justify-center mx-auto mb-6"><i className="fas fa-trash text-2xl"></i></div>
            <h3 className="text-xl font-bold text-brand-navy">¿Eliminar Cargo?</h3>
            <p className="text-slate-500 text-sm mt-2 px-6">Esta acción borrará el cargo <span className="font-bold">{itemToDelete.name}</span>.</p>
            <div className="mt-8 flex gap-4 px-6">
              <button onClick={() => setShowDeleteConfirm(false)} className="flex-1 bg-slate-100 py-2.5 rounded-2xl font-bold text-sm">No</button>
              <button onClick={executeDelete} disabled={isSubmitting} className="flex-1 bg-brand-red text-white py-2.5 rounded-2xl font-bold shadow-lg flex items-center justify-center gap-2 hover:bg-red-700 transition-all text-sm">
                {isSubmitting ? <i className="fas fa-spinner animate-spin"></i> : 'Sí, borrar'}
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
    </div>
  );
};

export default CollabPositions;