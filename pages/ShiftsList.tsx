import React, { useState, useEffect } from 'react';
import { api } from '../services/api';

interface ShiftsListProps {
  tenantId: string;
}

const ShiftsList: React.FC<ShiftsListProps> = ({ tenantId }) => {
  const [shifts, setShifts] = useState<any[]>([]);
  const [zones, setZones] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [viewMode, setViewMode] = useState<'table' | 'cards'>('table');
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [itemToDelete, setItemToDelete] = useState<{id: string, name: string} | null>(null);
  const [editingShiftId, setEditingShiftId] = useState<string | null>(null);
  const [shiftFilter, setShiftFilter] = useState('');
  const [shiftTypeFilter, setShiftTypeFilter] = useState('All');
  const [shiftZoneFilter, setShiftZoneFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState<'All' | 'Active' | 'Inactive'>('All');
  const [showRestrictionModal, setShowRestrictionModal] = useState(false);
  const [restrictionMessage, setRestrictionMessage] = useState('');
  const [showStatusConfirm, setShowStatusConfirm] = useState(false);
  const [shiftToToggle, setShiftToToggle] = useState<any>(null);

  const [shiftForm, setShiftForm] = useState({ 
    name: '', prefix: '', shift_type: 'Simple', 
    start_time: '', end_time: '', start_time_2: '', end_time_2: '',
    entry_start_buffer: 15, entry_end_buffer: 15, exit_start_buffer: 15, exit_end_buffer: 15,
    entry_start_buffer_2: 15, entry_end_buffer_2: 15, exit_start_buffer_2: 15, exit_end_buffer_2: 15,
    rounding: 0, lunch_start: '', lunch_end: '', marking_zone_id: '', is_active: true,
    is_automatic_marking: false, marking_zones_json: [] as string[]
  });

  const fetchData = async () => {
    setLoading(true);
    try {
      const [shiftsData, zonesData] = await Promise.all([
        api.shifts.list(),
        api.shifts.listZones()
      ]);
      setShifts(shiftsData);
      setZones(zonesData);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchData(); }, [tenantId]);

  const handleSaveShift = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      // Si es descanso, forzar marcaje manual
      const finalForm = shiftForm.shift_type === 'Descanso' ? { ...shiftForm, is_automatic_marking: false } : shiftForm;
      
      if (editingShiftId) {
        await api.shifts.update(editingShiftId, finalForm);
      } else {
        await api.shifts.create(finalForm);
      }
      closeModal();
      fetchData();
    } catch (err: any) {
      handleApiError(err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleApiError = (err: any) => {
    const msg = err.message || 'Error en la operación';
    if (msg.includes('Restricción') || msg.includes('asignaciones') || msg.includes('operativa')) {
      setRestrictionMessage(msg);
      setShowRestrictionModal(true);
    } else {
      alert(msg);
    }
  };

  const openEditShift = (shift: any) => {
    setEditingShiftId(shift.id);
    
    let mzArr: string[] = [];
    try {
      const raw = shift.marking_zones_json;
      if (typeof raw === 'string' && raw.trim() !== '') {
        mzArr = JSON.parse(raw);
      } else if (Array.isArray(raw)) {
        mzArr = raw;
      }
    } catch (e) {
      mzArr = [];
    }
    
    // Normalizar a IDs de tipo string y limpiar nulos
    const finalZones = (Array.isArray(mzArr) ? mzArr : []).filter(id => id).map(id => String(id));

    setShiftForm({
      name: shift.name || '',
      prefix: shift.prefix || '',
      shift_type: shift.shift_type || 'Simple',
      start_time: shift.start_time || '',
      end_time: shift.end_time || '',
      start_time_2: shift.start_time_2 || '',
      end_time_2: shift.end_time_2 || '',
      entry_start_buffer: shift.entry_start_buffer || 15,
      entry_end_buffer: shift.entry_end_buffer || 15,
      exit_start_buffer: shift.exit_start_buffer || 15,
      exit_end_buffer: shift.exit_end_buffer || 15,
      entry_start_buffer_2: shift.entry_start_buffer_2 || 15,
      entry_end_buffer_2: shift.entry_end_buffer_2 || 15,
      exit_start_buffer_2: shift.exit_start_buffer_2 || 15,
      exit_end_buffer_2: shift.exit_end_buffer_2 || 15,
      rounding: shift.rounding || 0,
      lunch_start: shift.lunch_start || '',
      lunch_end: shift.lunch_end || '',
      marking_zone_id: shift.marking_zone_id || '',
      is_active: shift.is_active === 1 || shift.is_active === true,
      is_automatic_marking: shift.is_automatic_marking === 1 || shift.is_automatic_marking === true,
      marking_zones_json: finalZones
    });
    setShowModal(true);
  };

  const closeModal = () => {
    setShowModal(false);
    setEditingShiftId(null);
    setShiftForm({ 
        name: '', prefix: '', shift_type: 'Simple', 
        start_time: '', end_time: '', start_time_2: '', end_time_2: '',
        entry_start_buffer: 15, entry_end_buffer: 15, exit_start_buffer: 15, exit_end_buffer: 15,
        entry_start_buffer_2: 15, entry_end_buffer_2: 15, exit_start_buffer_2: 15, exit_end_buffer_2: 15,
        rounding: 0, lunch_start: '', lunch_end: '', marking_zone_id: '', is_active: true,
        is_automatic_marking: false, marking_zones_json: []
    });
  };

  const handleToggleStatus = (shift: any) => {
    // REGLA: Si el turno está activo y tiene vinculaciones VIGENTES (Hoy o Futuro), mostramos restricción antes de confirmar inactivación
    const activeSchedCount = shift.active_schedule_count || 0;
    if (shift.is_active && activeSchedCount > 0) {
      setRestrictionMessage(`Acción Denegada: No es posible inactivar el turno "${shift.name}" porque posee ${activeSchedCount} asignaciones registradas para el periodo actual o futuro. \n\nDebe reasignar a estos colaboradores a otro turno antes de suspender la vigencia operativa de este horario.`);
      setShowRestrictionModal(true);
    } else {
      setShiftToToggle(shift);
      setShowStatusConfirm(true);
    }
  };

  const executeStatusToggle = async () => {
    if (!shiftToToggle) return;
    setIsSubmitting(true);
    try {
      let currentZones = [];
      try {
        if (typeof shiftToToggle.marking_zones_json === 'string') {
          currentZones = JSON.parse(shiftToToggle.marking_zones_json);
        } else if (Array.isArray(shiftToToggle.marking_zones_json)) {
          currentZones = shiftToToggle.marking_zones_json;
        }
      } catch (e) { currentZones = []; }

      await api.shifts.update(shiftToToggle.id, { 
        ...shiftToToggle, 
        is_active: !shiftToToggle.is_active,
        marking_zones_json: currentZones
      });
      setShowStatusConfirm(false);
      setShiftToToggle(null);
      fetchData();
    } catch (err: any) {
      handleApiError(err);
      setShowStatusConfirm(false);
    } finally {
      setIsSubmitting(false);
    }
  };

  const confirmDelete = (shift: any) => {
    // REGLA: Si el turno tiene vinculaciones, mostramos restricción antes de la confirmación
    if (shift.schedule_count > 0) {
      setRestrictionMessage(`Acción Denegada: El turno "${shift.name}" posee ${shift.schedule_count} asignaciones registradas en la programación operativa. \n\nNo es posible eliminar turnos con historial activo. Por favor, elimine o reasigne estos registros antes de proceder.`);
      setShowRestrictionModal(true);
    } else {
      setItemToDelete({ id: shift.id, name: shift.name });
      setShowDeleteConfirm(true);
    }
  };

  const executeDelete = async () => {
    if (!itemToDelete) return;
    setIsSubmitting(true);
    try {
      await api.shifts.delete(itemToDelete.id);
      setShowDeleteConfirm(false);
      setItemToDelete(null);
      fetchData();
    } catch (e: any) { 
      handleApiError(e);
    } finally { 
      setIsSubmitting(false); 
    }
  };

  const calculateSegmentHours = (start: string, end: string) => {
    if (!start || !end) return "0.0";
    const [h1, m1] = start.split(':').map(Number);
    const [h2, m2] = end.split(':').map(Number);
    let diff = (h2 * 60 + m2) - (h1 * 60 + m1);
    if (diff < 0) diff += 1440;
    return (diff / 60).toFixed(1);
  };

  const getAssignedZoneNames = (shift: any) => {
    let mzArr: string[] = [];
    try {
      const raw = shift.marking_zones_json;
      if (typeof raw === 'string' && raw.trim() !== '') {
        mzArr = JSON.parse(raw);
      } else if (Array.isArray(raw)) {
        mzArr = raw;
      }
    } catch (e) {
      mzArr = [];
    }
    
    const assignedZones = zones.filter(z => mzArr.some(id => String(id) === String(z.id)));
    if (assignedZones.length === 0) return shift.zone_name || 'Sin geocerca';
    return assignedZones.map(z => z.name).join(', ');
  };

  const filteredShifts = shifts.filter(s => {
    const matchesFilter = (s.name.toLowerCase().includes(shiftFilter.toLowerCase()) || 
                          s.prefix.toLowerCase().includes(shiftFilter.toLowerCase()));
    const matchesType = (shiftTypeFilter === 'All' || s.shift_type === shiftTypeFilter);
    const matchesStatus = (statusFilter === 'All' || (statusFilter === 'Active' ? s.is_active : !s.is_active));
    
    let matchesZone = true;
    if (shiftZoneFilter !== 'All') {
        let mzArr = [];
        try { mzArr = typeof s.marking_zones_json === 'string' ? JSON.parse(s.marking_zones_json) : (s.marking_zones_json || []); } catch(e) {}
        matchesZone = (s.marking_zone_id === shiftZoneFilter || (Array.isArray(mzArr) && mzArr.includes(shiftZoneFilter)));
    }

    return matchesFilter && matchesType && matchesStatus && matchesZone;
  }).sort((a, b) => a.name.localeCompare(b.name, 'es'));

  const totals = {
    total: filteredShifts.length,
    active: filteredShifts.filter(s => s.is_active).length,
    inactive: filteredShifts.filter(s => !s.is_active).length,
    links: filteredShifts.reduce((acc, curr) => acc + (curr.schedule_count || 0), 0)
  };

  const exportShiftsToCSV = () => {
    const headers = ["Nombre", "Prefijo", "Tipo", "Inicio", "Fin", "Zonas", "Estado", "Vínculos"];
    const csvContent = [
      headers.join(','), 
      ...filteredShifts.map(item => [
        `"${item.name}"`, 
        `"${item.prefix}"`, 
        `"${item.shift_type}"`, 
        `"${item.start_time}"`, 
        `"${item.end_time}"`, 
        `"${getAssignedZoneNames(item)}"`,
        `"${item.is_active ? 'Activo' : 'Inactivo'}"`,
        item.schedule_count || 0
      ].join(','))
    ].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `Turnos_${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
  };

  const getDynamicShiftStyle = (startTime: string, endTime: string, shiftType?: string) => {
    if (shiftType === 'Descanso') return { bg: 'bg-red-500', text: 'text-white', icon: 'fa-umbrella-beach' };
    if (!startTime || !endTime) return { bg: 'bg-brand-navy', text: 'text-white', icon: 'fa-clock' };
    const sH = parseInt(startTime.split(':')[0]);
    const isMorning = (h: number) => h >= 6 && h < 14;
    const isAfternoon = (h: number) => h >= 14 && h < 22;
    
    if (isMorning(sH)) return { bg: 'bg-sky-400', text: 'text-brand-navy', icon: 'fa-sun' };
    if (isAfternoon(sH)) return { bg: 'bg-brand-cyan', text: 'text-white', icon: 'fa-cloud-sun' };
    return { bg: 'bg-indigo-950', text: 'text-indigo-100', icon: 'fa-moon' };
  };

  const toggleZoneInForm = (zoneId: string) => {
    setShiftForm(prev => {
        const zoneIdStr = String(zoneId);
        const current = Array.isArray(prev.marking_zones_json) ? prev.marking_zones_json : [];
        if (current.includes(zoneIdStr)) {
            return { ...prev, marking_zones_json: current.filter(id => id !== zoneIdStr) };
        } else {
            return { ...prev, marking_zones_json: [...current, zoneIdStr] };
        }
    });
  };

  return (
    <div className="space-y-6 animate-in fade-in relative pb-20">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-brand-navy">Gestión de Turnos</h2>
          <p className="text-slate-500 text-sm">Define y administra los horarios laborales de la organización.</p>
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
                <div className="relative w-full sm:w-72">
                    <i className="fas fa-search absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 text-xs"></i>
                    <input type="text" placeholder="Filtrar turnos o prefijo..." value={shiftFilter} onChange={e => setShiftFilter(e.target.value)} className="w-full pl-10 pr-4 py-2 bg-white rounded-xl border border-slate-200 outline-none text-xs shadow-sm focus:border-brand-cyan transition-all" />
                </div>
                
                <select value={shiftTypeFilter} onChange={e => setShiftTypeFilter(e.target.value)} className="bg-white border border-slate-200 rounded-xl px-4 py-2 text-xs font-bold text-brand-navy outline-none h-9 shadow-sm focus:border-brand-cyan transition-all">
                    <option value="All">Todos los Tipos</option>
                    <option value="Simple">Simple</option>
                    <option value="Partido">Partido</option>
                    <option value="Descanso">Descanso</option>
                </select>

                <select value={shiftZoneFilter} onChange={e => setShiftZoneFilter(e.target.value)} className="bg-white border border-slate-200 rounded-xl px-4 py-2 text-xs font-bold text-brand-navy outline-none h-9 shadow-sm focus:border-brand-cyan transition-all">
                    <option value="All">Todas las Zonas</option>
                    {zones.map(z => <option key={z.id} value={z.id}>{z.name}</option>)}
                </select>

                <div className="flex bg-slate-100 p-1 rounded-xl shadow-inner border border-slate-200 h-fit">
                    {[{id:'All',label:'Todos'},{id:'Active',label:'Activos'},{id:'Inactive',label:'Inactivos'}].map(s => (
                        <button key={s.id} onClick={() => setStatusFilter(s.id as any)} className={`px-4 py-1.5 rounded-lg text-[10px] font-black uppercase transition-all ${statusFilter === s.id ? 'bg-white text-brand-navy shadow-sm' : 'text-slate-400 hover:text-slate-600'}`}>{s.label}</button>
                    ))}
                </div>
            </div>

            <div className="flex items-center gap-3">
                <div className="flex gap-1.5 mr-2 border-r border-slate-200 pr-4">
                    <button onClick={exportShiftsToCSV} className="w-9 h-9 rounded-xl bg-white border border-slate-200 text-brand-navy flex items-center justify-center hover:bg-slate-50 transition-all shadow-sm" title="Exportar CSV">
                        <i className="fas fa-file-excel text-brand-lime"></i>
                    </button>
                    <button onClick={fetchData} className="w-9 h-9 rounded-xl bg-white border border-slate-200 text-brand-navy flex items-center justify-center hover:bg-slate-50 transition-all shadow-sm" title="Refrescar">
                        <i className="fas fa-sync-alt"></i>
                    </button>
                    <button onClick={() => setShowModal(true)} className="w-9 h-9 rounded-xl bg-brand-navy text-white flex items-center justify-center hover:bg-brand-cyan transition-all shadow-md" title="Nuevo Turno">
                        <i className="fas fa-plus"></i>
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
                  <thead className="bg-slate-50 text-[10px] font-bold uppercase text-slate-500 tracking-wider">
                      <tr>
                          <th className="px-8 py-5">Nombre del Turno</th>
                          <th className="px-8 py-5">Prefijo</th>
                          <th className="px-8 py-5">Tipo</th>
                          <th className="px-8 py-5">Horario Detallado</th>
                          <th className="px-8 py-5">Geovallas</th>
                          <th className="px-8 py-5 text-center">Vínculos</th>
                          <th className="px-8 py-5 text-center">Estado</th>
                          <th className="px-8 py-5 text-right">Acciones</th>
                      </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                      {filteredShifts.map(shift => {
                          const style = getDynamicShiftStyle(shift.start_time, shift.shift_type === 'Partido' ? shift.end_time_2 : shift.end_time, shift.shift_type);
                          return (
                            <tr key={shift.id} className="hover:bg-slate-50/50 transition-colors">
                                <td className="px-8 py-5">
                                    <div className="flex items-center gap-3">
                                        <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${style.bg} ${style.text} shadow-sm shrink-0`}>
                                            <i className={`fas ${style.icon} text-[10px]`}></i>
                                        </div>
                                        <div className="min-w-0">
                                            <p className="text-sm font-bold text-brand-navy truncate">{shift.name}</p>
                                            {shift.shift_type !== 'Descanso' && (
                                                <div className="flex items-center gap-2 mt-0.5">
                                                    <span className={`text-[8px] font-black uppercase tracking-tighter ${shift.is_automatic_marking ? 'text-brand-cyan' : 'text-slate-400'}`}>
                                                        <i className={`fas ${shift.is_automatic_marking ? 'fa-magic' : 'fa-hand-pointer'} mr-1`}></i> 
                                                        {shift.is_automatic_marking ? 'Auto-Marcaje' : 'Marcaje Manual'}
                                                    </span>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                </td>
                                <td className="px-8 py-5">
                                    <span className="px-2 py-0.5 bg-brand-navy/5 text-brand-navy text-[10px] font-black rounded border border-brand-navy/10 uppercase">{shift.prefix}</span>
                                </td>
                                <td className="px-8 py-5 text-xs font-bold text-slate-500">{shift.shift_type}</td>
                                <td className="px-8 py-5 whitespace-nowrap">
                                    {shift.shift_type === 'Partido' ? (
                                        <div className="space-y-1">
                                            <div className="text-[11px] font-bold text-slate-600">
                                                <i className="fas fa-sun text-[9px] text-sky-400 mr-1.5 w-3"></i>
                                                P1: {shift.start_time?.slice(0,5)} - {shift.end_time?.slice(0,5)}
                                            </div>
                                            <div className="text-[11px] font-bold text-brand-cyan">
                                                <i className="fas fa-moon text-[9px] text-brand-navy mr-1.5 w-3"></i>
                                                P2: {shift.start_time_2?.slice(0,5)} - {shift.end_time_2?.slice(0,5)}
                                            </div>
                                        </div>
                                    ) : shift.shift_type === 'Simple' ? (
                                        <div className="space-y-1">
                                            <div className="text-[11px] font-bold text-slate-600">
                                                <i className="fas fa-clock text-[9px] text-slate-400 mr-1.5 w-3"></i>
                                                Lab: {shift.start_time?.slice(0,5)} - {shift.end_time?.slice(0,5)}
                                            </div>
                                            {(shift.lunch_start || shift.lunch_end) && (
                                                <div className="text-[10px] font-bold text-slate-400 italic">
                                                    <i className="fas fa-utensils text-[8px] mr-1.5 w-3"></i>
                                                    Alm: {shift.lunch_start?.slice(0,5)} - {shift.lunch_end?.slice(0,5)}
                                                </div>
                                            )}
                                        </div>
                                    ) : (
                                        <span className="text-[10px] font-black text-brand-red uppercase">REPOSO OPERATIVO</span>
                                    )}
                                </td>
                                <td className="px-8 py-5 text-xs text-slate-400 font-medium max-w-[150px]">
                                    <div className="flex items-center gap-1.5">
                                        <i className="fas fa-location-dot shrink-0 text-brand-cyan"></i> 
                                        <span className="truncate" title={getAssignedZoneNames(shift)}>{getAssignedZoneNames(shift)}</span>
                                    </div>
                                </td>
                                <td className="px-8 py-5 text-center text-xs font-black text-slate-600">
                                    {shift.schedule_count || 0}
                                </td>
                                <td className="px-8 py-5 text-center">
                                    <span 
                                      onClick={() => handleToggleStatus(shift)}
                                      className={`px-2.5 py-1 rounded-full text-[9px] font-black uppercase border cursor-pointer transition-all ${shift.is_active ? 'bg-brand-lime/10 text-brand-lime border-brand-lime/20 hover:bg-brand-lime hover:text-white' : 'bg-red-50 text-brand-red border-brand-red/20 hover:bg-red-500 hover:text-white'}`}>
                                        {shift.is_active ? 'Activo' : 'Inactivo'}
                                    </span>
                                </td>
                                <td className="px-8 py-5 text-right">
                                    <div className="flex justify-end gap-1.5">
                                        <button onClick={() => openEditShift(shift)} className="w-8 h-8 rounded-xl bg-slate-50 text-slate-400 hover:bg-brand-navy hover:text-white transition-all flex items-center justify-center"><i className="fas fa-edit text-xs"></i></button>
                                        <button onClick={() => confirmDelete(shift)} className="w-8 h-8 rounded-xl bg-red-50 text-brand-red hover:bg-brand-red hover:text-white transition-all flex items-center justify-center"><i className="fas fa-trash text-xs"></i></button>
                                    </div>
                                </td>
                            </tr>
                          );
                      })}
                      {filteredShifts.length === 0 && !loading && (
                        <tr><td colSpan={8} className="p-20 text-center text-slate-400 italic text-sm">No se encontraron turnos configurados.</td></tr>
                      )}
                  </tbody>
              </table>
          </div>
        ) : (
          <div className="p-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredShifts.map((shift) => {
                  const style = getDynamicShiftStyle(shift.start_time, shift.shift_type === 'Partido' ? shift.end_time_2 : shift.end_time, shift.shift_type);
                  return (
                      <div key={shift.id} className="bg-white border border-slate-200 rounded-[32px] p-6 hover:shadow-xl transition-all group relative h-full flex flex-col">
                        <div className="flex justify-between items-start mb-6">
                            <div className="flex items-center gap-4">
                                <div className={`w-14 h-14 ${style.bg} ${style.text} rounded-2xl flex items-center justify-center font-bold text-xl shrink-0 shadow-sm transition-opacity group-hover:opacity-90`}><i className={`fas ${style.icon}`}></i></div>
                                <div className="min-w-0">
                                    <h3 className="text-lg font-bold text-brand-navy line-clamp-1 leading-tight">{shift.name}</h3>
                                    <div className="flex items-center gap-2 mt-1">
                                      <p className="text-sm font-black text-brand-cyan uppercase tracking-tighter">{shift.prefix}</p>
                                      <span 
                                        onClick={() => handleToggleStatus(shift)}
                                        className={`px-2 py-0.5 rounded text-[8px] font-black uppercase cursor-pointer transition-all ${shift.is_active ? 'bg-brand-lime/10 text-brand-lime hover:bg-brand-lime hover:text-white' : 'bg-red-50 text-brand-red border-brand-red/20 hover:bg-red-500 hover:text-white'}`}>
                                        {shift.is_active ? 'Activo' : 'Inactivo'}
                                      </span>
                                    </div>
                                    {shift.shift_type !== 'Descanso' && (
                                        <p className={`text-[8px] font-black uppercase mt-1 tracking-tighter ${shift.is_automatic_marking ? 'text-brand-cyan' : 'text-slate-400'}`}>
                                            <i className={`fas ${shift.is_automatic_marking ? 'fa-magic' : 'fa-hand-pointer'} mr-1`}></i>
                                            {shift.is_automatic_marking ? 'Auto-Marcaje' : 'Marcaje Manual'}
                                        </p>
                                    )}
                                </div>
                            </div>
                            <div className="flex gap-1 shrink-0">
                                <button onClick={() => openEditShift(shift)} className="w-8 h-8 rounded-xl bg-slate-50 text-slate-400 hover:bg-brand-navy hover:text-white transition-all flex items-center justify-center"><i className="fas fa-edit text-xs"></i></button>
                                <button onClick={() => confirmDelete(shift)} className="w-8 h-8 rounded-xl bg-red-50 text-brand-red hover:bg-brand-red hover:text-white transition-all flex items-center justify-center"><i className="fas fa-trash text-xs"></i></button>
                            </div>
                        </div>
                        <div className="grid grid-cols-1 gap-4 mt-auto">
                            {shift.shift_type !== 'Descanso' ? (
                              <>
                                  <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100">
                                      <div className="flex justify-between items-center mb-1">
                                          <p className="text-[10px] uppercase font-bold text-slate-400">{shift.shift_type === 'Partido' ? 'Tramo Inicial' : 'Horario Laboral'}</p>
                                          <span className="text-[10px] font-black text-brand-cyan bg-brand-cyan/5 px-2 py-0.5 rounded-lg">{calculateSegmentHours(shift.start_time, shift.end_time)}h</span>
                                      </div>
                                      <p className="font-bold text-slate-700 text-sm">{shift.start_time?.slice(0,5)} - {shift.end_time?.slice(0,5)}</p>
                                  </div>
                                  {shift.shift_type === 'Partido' && (
                                    <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100 border-dashed">
                                        <div className="flex justify-between items-center mb-1">
                                            <p className="text-[10px] uppercase font-bold text-brand-cyan">Tramo Final</p>
                                            <span className="text-[10px] font-black text-brand-cyan bg-brand-cyan/5 px-2 py-0.5 rounded-lg">{calculateSegmentHours(shift.start_time_2, shift.end_time_2)}h</span>
                                        </div>
                                        <p className="font-bold text-slate-700 text-sm">{shift.start_time_2?.slice(0,5)} - {shift.end_time_2?.slice(0,5)}</p>
                                    </div>
                                  )}
                                  {shift.shift_type === 'Simple' && (shift.lunch_start || shift.lunch_end) && (
                                    <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100 border-dashed">
                                        <div className="flex justify-between items-center mb-1">
                                            <p className="text-[10px] uppercase font-bold text-slate-400 flex items-center gap-1.5"><i className="fas fa-utensils text-[9px]"></i> Almuerzo</p>
                                            <span className="text-[10px] font-black text-slate-400 bg-slate-200 px-2 py-0.5 rounded-lg">{calculateSegmentHours(shift.lunch_start, shift.lunch_end)}h</span>
                                        </div>
                                        <p className="font-bold text-slate-500 text-sm italic">{shift.lunch_start?.slice(0,5)} - {shift.lunch_end?.slice(0,5)}</p>
                                    </div>
                                  )}
                                  <div className="grid grid-cols-2 gap-2">
                                    <div className="p-3 bg-slate-50 rounded-2xl border border-slate-100 flex items-center gap-2">
                                        <i className="fas fa-location-dot text-[10px] text-brand-cyan"></i>
                                        <p className="font-bold text-slate-500 text-[10px] truncate" title={getAssignedZoneNames(shift)}>{getAssignedZoneNames(shift)}</p>
                                    </div>
                                    <div className="p-3 bg-slate-50 rounded-2xl border border-slate-100 flex items-center justify-center gap-2">
                                        <i className="fas fa-calendar-alt text-[10px] text-slate-400"></i>
                                        <p className="font-black text-slate-600 text-[10px]">{shift.schedule_count || 0} vínc.</p>
                                    </div>
                                  </div>
                              </>
                            ) : (
                              <div className="p-8 bg-red-50 rounded-2xl border border-red-100 text-center flex flex-col items-center gap-3">
                                  <i className="fas fa-suitcase-rolling text-2xl text-brand-red opacity-30"></i>
                                  <p className="text-[10px] font-black text-brand-red uppercase tracking-widest">Día de Reposo</p>
                                  <p className="text-[9px] font-bold text-slate-400 uppercase tracking-tighter">{shift.schedule_count || 0} Asignaciones</p>
                              </div>
                            )}
                        </div>
                      </div>
                  );
              })}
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
                    <p className="text-[10px] font-black opacity-60 uppercase tracking-widest">Turnos</p>
                    <p className="text-lg font-black mt-1">{totals.total}</p>
                </div>
                <div className="text-center">
                    <p className="text-[10px] font-black text-brand-lime uppercase tracking-tighter">Activos</p>
                    <p className="text-lg font-black mt-1 text-brand-lime">{totals.active}</p>
                </div>
                <div className="text-center">
                    <p className="text-[10px] font-black text-brand-red uppercase tracking-tighter">Inactivos</p>
                    <p className="text-lg font-black mt-1 text-brand-red">{totals.inactive}</p>
                </div>
                <div className="text-center">
                    <p className="text-[10px] font-black text-brand-cyan uppercase tracking-tighter">Vínculos</p>
                    <p className="text-lg font-black mt-1 text-brand-cyan">{totals.links}</p>
                </div>
            </div>
        </div>
      </div>

      {/* MODAL CONFIRMACIÓN CAMBIO ESTADO */}
      {showStatusConfirm && shiftToToggle && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center px-4">
          <div className="absolute inset-0 bg-brand-navy/90 backdrop-blur-sm" onClick={() => setShowStatusConfirm(false)}></div>
          <div className="relative bg-white w-fit max-w-sm p-8 rounded-[40px] shadow-2xl animate-in zoom-in text-center h-fit">
            <div className={`w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-6 ${shiftToToggle.is_active ? 'bg-red-50 text-brand-red' : 'bg-brand-lime/10 text-brand-lime'}`}>
              <i className={`fas ${shiftToToggle.is_active ? 'fa-power-off' : 'fa-check-circle'} text-2xl`}></i>
            </div>
            <h3 className="text-xl font-bold text-brand-navy tracking-tight">¿Confirmar Cambio de Estado?</h3>
            <p className="text-slate-500 text-sm mt-2 leading-relaxed px-4">
              Está a punto de {shiftToToggle.is_active ? 'inactivar' : 'activar'} el turno <span className="font-bold">{shiftToToggle.name}</span>.
              {shiftToToggle.is_active && " El sistema validará que no existan programaciones vigentes vinculadas."}
            </p>
            <div className="mt-8 flex gap-4">
              <button onClick={() => setShowStatusConfirm(false)} className="flex-1 bg-slate-100 text-slate-600 py-2.5 rounded-2xl font-bold transition-all text-sm">Cancelar</button>
              <button onClick={executeStatusToggle} disabled={isSubmitting} className={`flex-1 text-white py-2.5 rounded-2xl font-bold shadow-lg flex items-center justify-center gap-2 transition-all text-sm ${shiftToToggle.is_active ? 'bg-brand-red hover:bg-red-700' : 'bg-brand-navy hover:bg-brand-cyan'}`}>
                {isSubmitting ? <i className="fas fa-spinner animate-spin"></i> : 'Confirmar'}
              </button>
            </div>
          </div>
        </div>
      )}

      {showModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center px-4">
          <div className="absolute inset-0 bg-brand-navy/60 backdrop-blur-sm" onClick={closeModal}></div>
          <div className="relative bg-white w-full max-w-2xl rounded-[40px] shadow-2xl overflow-hidden animate-in zoom-in flex flex-col max-h-[90vh]">
            <div className="p-8 border-b border-slate-100 bg-slate-50/50 flex justify-between items-center shrink-0">
                <h3 className="text-2xl font-bold text-brand-navy">{editingShiftId ? 'Editar Turno' : 'Nuevo Turno'}</h3>
                <button onClick={closeModal} className="text-slate-400 hover:text-brand-navy"><i className="fas fa-times"></i></button>
            </div>
            <form onSubmit={handleSaveShift} className="flex-1 overflow-hidden flex flex-col">
                <div className="flex-1 overflow-y-auto p-8 space-y-6 custom-scrollbar">
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                        <div className="md:col-span-2 space-y-1">
                            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Nombre del Turno</label>
                            <input required type="text" className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl outline-none focus:border-brand-cyan" 
                                value={shiftForm.name} onChange={e => setShiftForm({...shiftForm, name: e.target.value})} />
                        </div>
                        <div className="space-y-1">
                            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Prefijo</label>
                            <input required type="text" className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl uppercase font-black text-center" placeholder="SIGLA" maxLength={5}
                                value={shiftForm.prefix} onChange={e => setShiftForm({...shiftForm, prefix: e.target.value})} />
                        </div>
                        <div className="space-y-1">
                            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Tipo de Turno</label>
                            <select required className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl font-bold"
                                value={shiftForm.shift_type} onChange={e => setShiftForm({...shiftForm, shift_type: e.target.value})}>
                                <option value="Simple">Simple</option>
                                <option value="Partido">Partido</option>
                                <option value="Descanso">Descanso</option>
                            </select>
                        </div>
                    </div>

                    {shiftForm.shift_type !== 'Descanso' ? (
                    <>
                        <div className="space-y-4 bg-slate-50/50 p-6 rounded-[32px] border border-slate-100">
                            <p className="text-[10px] font-black text-brand-navy uppercase tracking-widest mb-2">
                                {shiftForm.shift_type === 'Partido' ? 'Horario Inicial (Parte 1)' : 'Horario Laboral'}
                            </p>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div className="space-y-4">
                                    <div className="space-y-1">
                                        <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Hora Entrada</label>
                                        <input required type="time" className="w-full px-4 py-3 bg-white border border-slate-200 rounded-2xl" 
                                            value={shiftForm.start_time} onChange={e => setShiftForm({...shiftForm, start_time: e.target.value})} />
                                    </div>
                                    <div className="grid grid-cols-2 gap-3">
                                        <div className="space-y-1">
                                            <label className="text-[9px] font-bold text-slate-400 uppercase">Límite Antes (min)</label>
                                            <input type="number" className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs" 
                                                value={shiftForm.entry_start_buffer} onChange={e => setShiftForm({...shiftForm, entry_start_buffer: parseInt(e.target.value)})} />
                                        </div>
                                        <div className="space-y-1">
                                            <label className="text-[9px] font-bold text-slate-400 uppercase">Límite Después (min)</label>
                                            <input type="number" className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs" 
                                                value={shiftForm.entry_end_buffer} onChange={e => setShiftForm({...shiftForm, entry_end_buffer: parseInt(e.target.value)})} />
                                        </div>
                                    </div>
                                </div>
                                <div className="space-y-4">
                                    <div className="space-y-1">
                                        <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Hora Salida</label>
                                        <input required type="time" className="w-full px-4 py-3 bg-white border border-slate-200 rounded-2xl" 
                                            value={shiftForm.end_time} onChange={e => setShiftForm({...shiftForm, end_time: e.target.value})} />
                                    </div>
                                    <div className="grid grid-cols-2 gap-3">
                                        <div className="space-y-1">
                                            <label className="text-[9px] font-bold text-slate-400 uppercase">Límite Antes (min)</label>
                                            <input type="number" className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs" 
                                                value={shiftForm.exit_start_buffer} onChange={e => setShiftForm({...shiftForm, exit_start_buffer: parseInt(e.target.value)})} />
                                        </div>
                                        <div className="space-y-1">
                                            <label className="text-[9px] font-bold text-slate-400 uppercase">Límite Después (min)</label>
                                            <input type="number" className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs" 
                                                value={shiftForm.exit_end_buffer} onChange={e => setShiftForm({...shiftForm, exit_end_buffer: parseInt(e.target.value)})} />
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {shiftForm.shift_type === 'Partido' && (
                            <div className="space-y-4 bg-slate-50/50 p-6 rounded-[32px] border border-slate-100 animate-in slide-in-from-top-4">
                                <p className="text-[10px] font-black text-brand-cyan uppercase tracking-widest mb-2">Horario Final (Parte 2)</p>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div className="space-y-4">
                                        <div className="space-y-1">
                                            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Hora Entrada 2</label>
                                            <input required type="time" className="w-full px-4 py-3 bg-white border border-slate-200 rounded-2xl" 
                                                value={shiftForm.start_time_2} onChange={e => setShiftForm({...shiftForm, start_time_2: e.target.value})} />
                                        </div>
                                        <div className="grid grid-cols-2 gap-3">
                                            <div className="space-y-1">
                                                <label className="text-[9px] font-bold text-slate-400 uppercase">Límite Antes (min)</label>
                                                <input type="number" className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs" 
                                                    value={shiftForm.entry_start_buffer_2} onChange={e => setShiftForm({...shiftForm, entry_start_buffer_2: parseInt(e.target.value)})} />
                                            </div>
                                            <div className="space-y-1">
                                                <label className="text-[9px] font-bold text-slate-400 uppercase">Límite Después (min)</label>
                                                <input type="number" className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs" 
                                                    value={shiftForm.entry_end_buffer_2} onChange={e => setShiftForm({...shiftForm, entry_end_buffer_2: parseInt(e.target.value)})} />
                                            </div>
                                        </div>
                                    </div>
                                    <div className="space-y-4">
                                        <div className="space-y-1">
                                            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Hora Salida 2</label>
                                            <input required type="time" className="w-full px-4 py-3 bg-white border border-slate-200 rounded-2xl" 
                                                value={shiftForm.end_time_2} onChange={e => setShiftForm({...shiftForm, end_time_2: e.target.value})} />
                                        </div>
                                        <div className="grid grid-cols-2 gap-3">
                                            <div className="space-y-1">
                                                <label className="text-[9px] font-bold text-slate-400 uppercase">Límite Antes (min)</label>
                                                <input type="number" className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs" 
                                                    value={shiftForm.exit_start_buffer_2} onChange={e => setShiftForm({...shiftForm, exit_start_buffer_2: parseInt(e.target.value)})} />
                                            </div>
                                            <div className="space-y-1">
                                                <label className="text-[9px] font-bold text-slate-400 uppercase">Límite Después (min)</label>
                                                <input type="number" className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs" 
                                                    value={shiftForm.exit_end_buffer_2} onChange={e => setShiftForm({...shiftForm, exit_end_buffer_2: parseInt(e.target.value)})} />
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        )}

                        {shiftForm.shift_type === 'Simple' && (
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div className="space-y-1">
                                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Almuerzo Inicio</label>
                                    <input type="time" className="w-full px-4 py-3 bg-slate-50 border border-slate-100 rounded-2xl" 
                                        value={shiftForm.lunch_start} onChange={e => setShiftForm({...shiftForm, lunch_start: e.target.value})} />
                                </div>
                                <div className="space-y-1">
                                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Almuerzo Fin</label>
                                    <input type="time" className="w-full px-4 py-3 bg-slate-50 border border-slate-100 rounded-2xl" 
                                        value={shiftForm.lunch_end} onChange={e => setShiftForm({...shiftForm, lunch_end: e.target.value})} />
                                </div>
                            </div>
                        )}

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div className="space-y-1">
                                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Redondeo (min)</label>
                                <select className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl font-bold"
                                    value={shiftForm.rounding} onChange={e => setShiftForm({...shiftForm, rounding: parseInt(e.target.value)})}>
                                    <option value="0">Desactivado</option>
                                    <option value="5">5 Minutos</option>
                                    <option value="10">10 Minutos</option>
                                    <option value="15">15 Minutos</option>
                                    <option value="20">20 Minutos</option>
                                    <option value="30">30 Minutos</option>
                                </select>
                            </div>
                            <div className="space-y-1">
                                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Geocercas Autorizadas (Múltiple)</label>
                                <div className="w-full max-h-32 overflow-y-auto bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-2 custom-scrollbar shadow-inner">
                                    {zones.length === 0 ? (
                                        <p className="text-[10px] text-slate-400 italic">No hay geocercas configuradas.</p>
                                    ) : (
                                        zones.map(z => {
                                            const isActive = z.is_active === 1 || z.is_active === true;
                                            const isChecked = (shiftForm.marking_zones_json || []).some(id => String(id) === String(z.id));
                                            return (
                                                <label key={z.id} className={`flex items-center gap-3 group ${!isActive ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'}`}>
                                                    <input 
                                                      type="checkbox" 
                                                      className="w-4 h-4 accent-brand-navy rounded"
                                                      checked={isChecked}
                                                      onChange={() => isActive && toggleZoneInForm(z.id)}
                                                      disabled={!isActive}
                                                    />
                                                    <span className={`text-[11px] font-bold transition-colors ${isActive ? 'text-slate-600 group-hover:text-brand-navy' : 'text-slate-400'}`}>
                                                        {z.name} {!isActive && <span className="text-[8px] font-black text-brand-red ml-1 uppercase">(Inactiva)</span>}
                                                    </span>
                                                </label>
                                            );
                                        })
                                    )}
                                </div>
                            </div>
                        </div>
                    </>
                    ) : (
                    <div className="p-10 bg-red-50/50 rounded-[32px] border-2 border-dashed border-brand-red/20 text-center space-y-4">
                        <div className="w-20 h-20 bg-brand-red/10 text-brand-red rounded-full flex items-center justify-center mx-auto shadow-sm">
                            <i className="fas fa-umbrella-beach text-3xl"></i>
                        </div>
                        <div>
                            <h4 className="font-bold text-brand-navy">Configuración de Descanso</h4>
                            <p className="text-xs text-slate-400 mt-1 max-w-xs mx-auto">Este tipo de turno no requiere horarios de entrada/salida ni validaciones geográficas. Se utilizará para marcar días de reposo en el calendario.</p>
                        </div>
                    </div>
                    )}
                    
                    {/* Atributos Especiales */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="flex items-center justify-between p-4 bg-slate-50 rounded-[24px] border border-slate-100">
                            <div className="flex flex-col">
                                <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Vigencia Operativa</span>
                                <span className={`text-xs font-bold ${shiftForm.is_active ? 'text-brand-lime' : 'text-brand-red'}`}>
                                    {shiftForm.is_active ? 'Vigente' : 'Suspendido'}
                                </span>
                            </div>
                            <button 
                                type="button"
                                onClick={() => setShiftForm({ ...shiftForm, is_active: !shiftForm.is_active })}
                                className={`relative inline-flex h-7 w-12 items-center rounded-full transition-all duration-300 focus:outline-none shadow-inner ${shiftForm.is_active ? 'bg-brand-lime' : 'bg-slate-300'}`}
                            >
                                <span className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-md transition-all duration-300 ${shiftForm.is_active ? 'translate-x-6' : 'translate-x-1'}`} />
                            </button>
                        </div>
                        
                        {/* Marcaje Automático - Oculto si es Descanso */}
                        {shiftForm.shift_type !== 'Descanso' && (
                            <div className="flex items-center justify-between p-4 bg-brand-cyan/5 rounded-[24px] border border-brand-cyan/10">
                                <div className="flex flex-col">
                                    <span className="text-[9px] font-black text-brand-cyan uppercase tracking-widest">Asistencia IA</span>
                                    <span className={`text-xs font-bold ${shiftForm.is_automatic_marking ? 'text-brand-cyan' : 'text-slate-400'}`}>
                                        {shiftForm.is_automatic_marking ? 'Marcaje Automático' : 'Marcaje Manual'}
                                    </span>
                                </div>
                                <button 
                                    type="button"
                                    onClick={() => setShiftForm({ ...shiftForm, is_automatic_marking: !shiftForm.is_automatic_marking })}
                                    className={`relative inline-flex h-7 w-12 items-center rounded-full transition-all duration-300 focus:outline-none shadow-inner ${shiftForm.is_automatic_marking ? 'bg-brand-cyan' : 'bg-slate-300'}`}
                                >
                                    <span className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-md transition-all duration-300 ${shiftForm.is_automatic_marking ? 'translate-x-6' : 'translate-x-1'}`} />
                                </button>
                            </div>
                        )}
                    </div>
                </div>

                <div className="p-8 bg-white border-t border-slate-100 shrink-0 flex gap-4">
                    <button type="button" onClick={closeModal} className="flex-1 bg-brand-red text-white py-3 rounded-3xl font-bold shadow-lg text-sm transition-colors hover:bg-red-700">Descartar</button>
                    <button type="submit" disabled={isSubmitting} className="flex-1 bg-brand-navy text-white py-3 rounded-3xl font-bold shadow-xl hover:bg-brand-cyan flex items-center justify-center gap-3 text-sm transition-all">
                      {isSubmitting ? <i className="fas fa-spinner animate-spin"></i> : (editingShiftId ? 'Actualizar' : 'Confirmar')}
                    </button>
                </div>
            </form>
          </div>
        </div>
      )}

      {showDeleteConfirm && itemToDelete && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center px-4">
          <div className="absolute inset-0 bg-brand-navy/90 backdrop-blur-sm" onClick={() => setShowDeleteConfirm(false)}></div>
          <div className="relative bg-white w-fit max-w-sm p-8 rounded-[40px] shadow-2xl animate-in zoom-in text-center h-fit">
            <div className={`w-16 h-16 bg-red-50 text-brand-red rounded-full flex items-center justify-center mx-auto mb-6`}>
              <i className="fas fa-trash text-2xl"></i>
            </div>
            <h3 className="text-xl font-bold text-brand-navy">Eliminar Turno</h3>
            <p className="text-slate-500 text-sm mt-2 px-4">¿Desea borrar permanentemente <span className="font-bold">{itemToDelete.name}</span>?</p>
            <div className="mt-8 flex gap-4 px-6">
              <button onClick={() => setShowDeleteConfirm(false)} className="flex-1 bg-slate-100 py-2.5 rounded-2xl font-bold text-sm">No</button>
              <button onClick={executeDelete} disabled={isSubmitting} className="flex-1 bg-brand-red text-white py-2.5 rounded-2xl font-bold transition-all text-sm shadow-lg">
                {isSubmitting ? <i className="fas fa-spinner animate-spin"></i> : 'Sí, borrar'}
              </button>
            </div>
          </div>
        </div>
      )}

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

export default ShiftsList;