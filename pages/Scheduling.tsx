import React, { useState, useEffect, useCallback } from 'react';
import { api } from '../services/api';

interface SchedulingProps {
  tenantId: string;
}

type ViewMode = 'daily' | 'weekly' | 'biweekly' | 'monthly';

const Scheduling: React.FC<SchedulingProps> = ({ tenantId }) => {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [viewMode, setViewMode] = useState<ViewMode>('weekly');
  const [collaborators, setCollaborators] = useState<any[]>([]);
  const [shifts, setShifts] = useState<any[]>([]);
  const [costCenters, setCostCenters] = useState<any[]>([]);
  const [schedules, setSchedules] = useState<any[]>([]);
  const [history, setHistory] = useState<any[][]>([]);
  const [redoHistory, setRedoHistory] = useState<any[][]>([]);
  const [loadingShifts, setLoadingShifts] = useState(false);
  const [loadingCalendar, setLoadingCalendar] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [clipboard, setClipboard] = useState<any>(null);
  const [updatingCells, setUpdatingCells] = useState<{collabId: string, date: string}[]>([]);
  
  const [shiftSearch, setShiftSearch] = useState('');
  const [collabSearch, setCollabSearch] = useState('');
  
  const [showErrorModal, setShowErrorModal] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [errorTitle, setErrorTitle] = useState('Restricción Contractual');
  
  const HOLIDAYS = ['2024-01-01', '2024-05-01', '2024-07-20', '2024-08-07', '2024-12-25', '2025-01-01'];

  const formatLocalDate = (dateStr: string) => {
    if (!dateStr) return '';
    const cleanDate = dateStr.split('T')[0];
    const [year, month, day] = cleanDate.split('-').map(Number);
    return new Date(year, month - 1, day).toLocaleDateString('es-CO');
  };

  const formatDateDB = (date: Date) => {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  };

  const getPeriodDates = (start: Date, mode: ViewMode) => {
    const dates = [];
    let count = 7;
    if (mode === 'daily') count = 1;
    if (mode === 'biweekly') count = 15;
    if (mode === 'monthly') {
        const firstDay = new Date(start.getFullYear(), start.getMonth(), 1);
        const lastDay = new Date(start.getFullYear(), start.getMonth() + 1, 0);
        const daysInMonth = lastDay.getDate();
        for (let i = 0; i < daysInMonth; i++) {
            const d = new Date(start.getFullYear(), start.getMonth(), i + 1);
            dates.push(d);
        }
        return dates;
    }
    for (let i = 0; i < count; i++) {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      dates.push(d);
    }
    return dates;
  };

  const getStartDate = (date: Date, mode: ViewMode) => {
    const d = new Date(date);
    if (mode === 'weekly' || mode === 'biweekly') {
        const day = d.getDay();
        const diff = d.getDate() - day + (day === 0 ? -6 : 1);
        return new Date(d.setDate(diff));
    }
    if (mode === 'monthly') return new Date(d.getFullYear(), d.getMonth(), 1);
    return d;
  };

  const startPeriod = getStartDate(currentDate, viewMode);
  const periodDates = getPeriodDates(startPeriod, viewMode);

  const fetchShifts = async () => {
    setLoadingShifts(true);
    try {
      const shiftsData = await api.shifts.list();
      setShifts(shiftsData);
    } catch (error) {
      console.error(error);
    } finally {
      setLoadingShifts(false);
    }
  };

  const fetchCalendarData = async () => {
    setLoadingCalendar(true);
    try {
      const start = formatDateDB(periodDates[0]);
      const end = formatDateDB(periodDates[periodDates.length - 1]);
      const [collabsData, schedulesData, ccsData] = await Promise.all([
        api.collaborators.list(),
        api.scheduling.getWeekly(start, end),
        api.collaborators.listCostCenters()
      ]);
      setCollaborators(collabsData);
      setSchedules(schedulesData);
      setCostCenters(ccsData);
    } catch (error) {
      console.error(error);
    } finally {
      setLoadingCalendar(false);
    }
  };

  useEffect(() => {
    fetchShifts();
    fetchCalendarData();
  }, [tenantId, currentDate, viewMode]);

  const saveHistory = () => {
    setHistory(prev => [...prev.slice(-10), [...schedules]]);
    setRedoHistory([]);
  };

  const handleUndo = async () => {
    if (history.length === 0) return;
    const targetState = history[history.length - 1];
    const currentState = [...schedules];
    
    const affected: {collabId: string, date: string}[] = [];
    const toDelete = currentState.filter(curr => !targetState.find(t => 
        t.collaborator_id === curr.collaborator_id && t.date.split('T')[0] === curr.date.split('T')[0]
    ));
    const toAssign = targetState.filter(t => {
        const curr = currentState.find(c => c.collaborator_id === t.collaborator_id && c.date.split('T')[0] === t.date.split('T')[0]);
        return !curr || curr.shift_id !== t.shift_id || curr.cost_center_id !== t.cost_center_id;
    });

    toDelete.forEach(item => affected.push({ collabId: item.collaborator_id, date: item.date.split('T')[0] }));
    toAssign.forEach(item => affected.push({ collabId: item.collaborator_id, date: item.date.split('T')[0] }));
    setUpdatingCells(affected);

    try {
        for(const item of toDelete) { await api.scheduling.delete(item.id); }
        for(const item of toAssign) {
            await api.scheduling.assign({
                collaboratorId: item.collaborator_id,
                shiftId: item.shift_id,
                date: item.date.split('T')[0],
                costCenterId: item.cost_center_id
            });
        }
        setRedoHistory(prev => [...prev.slice(-10), currentState]);
        setHistory(prev => prev.slice(0, -1));
        await fetchCalendarData();
    } catch (error) {
        console.error("Error sincronizando deshacer:", error);
        await fetchCalendarData();
    } finally {
        setUpdatingCells([]);
    }
  };

  const handleRedo = async () => {
    if (redoHistory.length === 0) return;
    const targetState = redoHistory[redoHistory.length - 1];
    const currentState = [...schedules];

    const affected: {collabId: string, date: string}[] = [];
    const toDelete = currentState.filter(curr => !targetState.find(t => 
        t.collaborator_id === curr.collaborator_id && t.date.split('T')[0] === curr.date.split('T')[0]
    ));
    const toAssign = targetState.filter(t => {
        const curr = currentState.find(c => c.collaborator_id === t.collaborator_id && c.date.split('T')[0] === t.date.split('T')[0]);
        return !curr || curr.shift_id !== t.shift_id || curr.cost_center_id !== t.cost_center_id;
    });

    toDelete.forEach(item => affected.push({ collabId: item.collaborator_id, date: item.date.split('T')[0] }));
    toAssign.forEach(item => affected.push({ collabId: item.collaborator_id, date: item.date.split('T')[0] }));
    setUpdatingCells(affected);

    try {
        for(const item of toDelete) { await api.scheduling.delete(item.id); }
        for(const item of toAssign) {
            await api.scheduling.assign({
                collaboratorId: item.collaborator_id,
                shiftId: item.shift_id,
                date: item.date.split('T')[0],
                costCenterId: item.cost_center_id
            });
        }
        setHistory(prev => [...prev.slice(-10), currentState]);
        setRedoHistory(prev => prev.slice(0, -1));
        await fetchCalendarData();
    } catch (error) {
        console.error("Error sincronizando rehacer:", error);
        await fetchCalendarData();
    } finally {
        setUpdatingCells([]);
    }
  };

  const calculateSegmentHoursNum = (start: string, end: string) => {
    if (!start || !end) return 0;
    const [h1, m1] = start.split(':').map(Number);
    const [h2, m2] = end.split(':').map(Number);
    let diff = (h2 * 60 + m2) - (h1 * 60 + m1);
    if (diff < 0) diff += 1440;
    return diff / 60;
  };

  const isRestDay = (collab: any, date: Date) => {
    const daysMap: any = { 'L': 1, 'M': 2, 'X': 3, 'J': 4, 'V': 5, 'S': 6, 'D': 0 };
    const restDays = (collab.rest_days || '').split(',');
    return restDays.some((d: string) => daysMap[d.trim()] === date.getDay());
  };

  const isHoliday = (date: Date) => HOLIDAYS.includes(formatDateDB(date));

  const isWithinContract = (date: Date, start?: string, end?: string) => {
    if (!start) return false;
    const dStr = formatDateDB(date);
    const s = start.split('T')[0];
    const e = end ? end.split('T')[0] : '9999-12-31';
    return dStr >= s && dStr <= e;
  };

  const calculateCollabPeriodHours = (collabId: string) => {
    const startStr = formatDateDB(periodDates[0]);
    const endStr = formatDateDB(periodDates[periodDates.length - 1]);
    
    const collab = collaborators.find(c => c.id === collabId);
    if (!collab) return { hours: 0, limit: 0 };

    const shouldDiscountLunch = collab.discount_lunch == 1 || collab.discount_lunch === true;

    const collabSchedules = schedules.filter(s => 
        s.collaborator_id === collabId && 
        s.date.split('T')[0] >= startStr && 
        s.date.split('T')[0] <= endStr
    );

    const hours = collabSchedules.reduce((acc, s) => {
        if (s.shift_type === 'Descanso') return acc;
        let total = calculateSegmentHoursNum(s.start_time, s.end_time);
        if (s.shift_type === 'Partido' && s.start_time_2 && s.end_time_2) {
            total += calculateSegmentHoursNum(s.start_time_2, s.end_time_2);
        } else if (shouldDiscountLunch && s.lunch_start && s.lunch_end) {
            total -= calculateSegmentHoursNum(s.lunch_start, s.lunch_end);
        }
        return acc + total;
    }, 0);

    const workingDaysList = (collab.working_days || '').split(',').map((d: string) => d.trim()).filter((x: string) => x);
    const weeklyPactHours = collab.weekly_hours || 44; 
    const hoursPerDay = workingDaysList.length > 0 ? weeklyPactHours / workingDaysList.length : 0;

    let aptDaysCount = 0;
    const dayCodeMap = ['D', 'L', 'M', 'X', 'J', 'V', 'S'];

    periodDates.forEach(d => {
        const dayCode = dayCodeMap[d.getDay()];
        if (isWithinContract(d, collab.contract_start, collab.contract_end) && 
            !isHoliday(d) && 
            workingDaysList.includes(dayCode)) {
            aptDaysCount++;
        }
    });

    const limit = hoursPerDay * aptDaysCount;
    return { hours, limit };
  };

  const handleAssign = async (collabId: string, shiftId: string | null, date: string, costCenterId?: string, sourceScheduleId?: string) => {
    saveHistory();
    const affected = [{ collabId, date }];
    if (sourceScheduleId) {
        const src = schedules.find(s => s.id === sourceScheduleId);
        if (src) affected.push({ collabId: src.collaborator_id, date: src.date.split('T')[0] });
    }
    setUpdatingCells(prev => [...prev, ...affected]);
    
    const collab = collaborators.find(c => c.id === collabId);
    const existingSchedule = schedules.find(s => s.collaborator_id === collabId && s.date.startsWith(date));
    const finalCCId = costCenterId || existingSchedule?.cost_center_id || collab?.cost_center_id;

    if (!shiftId) {
        if (existingSchedule) {
            try {
                await api.scheduling.delete(existingSchedule.id);
                await fetchCalendarData();
            } catch (e: any) {
                setErrorTitle('Error de Sistema');
                setErrorMessage(e.message || 'Error al eliminar el turno.');
                setShowErrorModal(true);
                await fetchCalendarData();
            } finally {
                setUpdatingCells(prev => prev.filter(c => !affected.some(a => a.collabId === c.collabId && a.date === c.date)));
            }
        } else {
            setUpdatingCells(prev => prev.filter(c => !affected.some(a => a.collabId === c.collabId && a.date === c.date)));
        }
        return;
    }

    try {
        const shift = shifts.find(s => s.id === shiftId);
        const shouldDiscountLunch = collab?.discount_lunch == 1 || collab?.discount_lunch === true;
        
        const { hours: currentPeriodTotal, limit } = calculateCollabPeriodHours(collabId);
        let oldHours = 0;
        if (existingSchedule) {
            oldHours = calculateSegmentHoursNum(existingSchedule.start_time, existingSchedule.end_time);
            if (existingSchedule.shift_type === 'Partido' && existingSchedule.start_time_2) {
                oldHours += calculateSegmentHoursNum(existingSchedule.start_time_2, existingSchedule.end_time_2);
            } else if (shouldDiscountLunch && existingSchedule.lunch_start && existingSchedule.lunch_end) {
                oldHours -= calculateSegmentHoursNum(existingSchedule.lunch_start, existingSchedule.lunch_end);
            }
        }
        let newShiftHours = calculateSegmentHoursNum(shift?.start_time, shift?.end_time);
        if (shift?.shift_type === 'Partido' && shift?.start_time_2) {
            newShiftHours += calculateSegmentHoursNum(shift?.start_time_2, shift?.end_time_2);
        } else if (shouldDiscountLunch && shift?.lunch_start && shift?.lunch_end) {
            newShiftHours -= calculateSegmentHoursNum(shift?.lunch_start, shift?.lunch_end);
        }
        
        const projectedTotal = (currentPeriodTotal - oldHours) + newShiftHours;
        if (projectedTotal > limit && limit > 0) {
          setErrorTitle('Alerta de Carga Horaria');
          setErrorMessage(`Atención: Esta asignación llevará al colaborador a un total de ${projectedTotal.toFixed(1)} horas, superando el límite proporcional de ${limit.toFixed(1)} horas para los días de contrato activos.`);
          setShowErrorModal(true);
        }

        if (sourceScheduleId) {
            await api.scheduling.delete(sourceScheduleId);
        }
        await api.scheduling.assign({ collaboratorId: collabId, shiftId, date, costCenterId: finalCCId });
        await fetchCalendarData();
    } catch (e: any) {
        setErrorTitle('Restricción Operativa');
        setErrorMessage(e.message || 'Error en validación.');
        setShowErrorModal(true);
        await fetchCalendarData();
    } finally {
        setUpdatingCells(prev => prev.filter(c => !affected.some(a => a.collabId === c.collabId && a.date === c.date)));
    }
  };

  const handleDrop = (e: React.DragEvent, collabId: string, date: Date) => {
    e.preventDefault();
    const existing = getSchedule(collabId, date);
    if (existing) return;

    const shiftId = e.dataTransfer.getData("shiftId");
    const sourceScheduleId = e.dataTransfer.getData("sourceScheduleId");
    const targetDate = formatDateDB(date);

    if (shiftId) {
        handleAssign(collabId, shiftId, targetDate, undefined, sourceScheduleId || undefined);
    }
  };

  const calculateTotalPeriodStats = () => {
    const collabData = filteredCollaborators.map(c => {
        const { hours, limit } = calculateCollabPeriodHours(c.id);
        return { name: `${c.first_name} ${c.last_name}`, hours, limit };
    }).filter(d => d.hours > 0);

    const activeWorkers = collabData.length;
    const totalHours = collabData.reduce((acc, d) => acc + d.hours, 0);
    const avgHours = activeWorkers > 0 ? totalHours / activeWorkers : 0;
    const overloadedCount = collabData.filter(d => d.hours > d.limit && d.limit > 0).length;

    let maxPerson = { name: 'N/A', hours: 0 };
    let minPerson = { name: 'N/A', hours: 0 };

    if (activeWorkers > 0) {
        const sorted = [...collabData].sort((a, b) => b.hours - a.hours);
        maxPerson = { name: sorted[0].name, hours: sorted[0].hours };
        minPerson = { name: sorted[sorted.length - 1].name, hours: sorted[sorted.length - 1].hours };
    }

    return { activeWorkers, totalHours, avgHours, maxPerson, minPerson, overloadedCount };
  };

  const getSchedule = (collabId: string, date: Date) => {
    const dStr = formatDateDB(date);
    return schedules.find(s => s.collaborator_id === collabId && s.date.startsWith(dStr));
  };

  const changeDate = (offset: number) => {
      const d = new Date(currentDate);
      if (viewMode === 'daily') d.setDate(d.getDate() + offset);
      else if (viewMode === 'weekly') d.setDate(d.getDate() + (offset * 7));
      else if (viewMode === 'biweekly') d.setDate(d.getDate() + (offset * 15));
      else d.setMonth(d.getMonth() + offset);
      setCurrentDate(d);
  };

  const getDynamicShiftStyle = (startTime: string, endTime: string, isSpecial: boolean, shiftType?: string) => {
    if (shiftType === 'Descanso') return { bg: 'bg-red-500', text: 'text-white', icon: 'fa-umbrella-beach' };
    if (isSpecial) return { bg: 'bg-red-600', text: 'text-white', icon: 'fa-exclamation-circle' };
    if (!startTime || !endTime) return { bg: 'bg-brand-navy', text: 'text-white', icon: 'fa-clock' };
    
    const sH = parseInt(startTime.split(':')[0]);
    const eH = parseInt(endTime.split(':')[0]);
    const isDay = (h: number) => h >= 6 && h < 17;
    const startIsDay = isDay(sH);
    const endIsDay = isDay(eH);

    if (startIsDay && endIsDay) return { bg: 'bg-sky-400', text: 'text-brand-navy', icon: 'fa-sun' };
    else if (!startIsDay && !endIsDay) return { bg: 'bg-indigo-950', text: 'text-indigo-100', icon: 'fa-moon' };
    else if (startIsDay && !endIsDay) return { bg: 'bg-gradient-to-r from-sky-400 to-indigo-950', text: 'text-white', icon: 'fa-cloud-moon' };
    else return { bg: 'bg-gradient-to-r from-indigo-950 to-sky-400', text: 'text-white', icon: 'fa-cloud-sun' };
  };

  const filteredShifts = shifts.filter(s => 
    (s.is_active == 1 || s.is_active === true) &&
    (s.name.toLowerCase().includes(shiftSearch.toLowerCase()) || 
    s.prefix.toLowerCase().includes(shiftSearch.toLowerCase()))
  );
  
  const filteredCollaborators = collaborators
    .filter(c => 
      `${c.first_name} ${c.last_name}`.toLowerCase().includes(collabSearch.toLowerCase()) ||
      (c.identification || '').includes(collabSearch)
    )
    .sort((a, b) => {
      const nameA = `${a.first_name} ${a.last_name}`.toLowerCase();
      const nameB = `${b.first_name} ${b.last_name}`.toLowerCase();
      return nameA.localeCompare(nameB, 'es');
    });

  const periodStats = calculateTotalPeriodStats();

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div>
          <h2 className="text-2xl font-bold text-brand-navy">Planificador Maestro</h2>
          <p className="text-slate-500 text-sm">Gestión de cuadrantes operativos.</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex bg-white p-1 rounded-xl border border-slate-200 shadow-sm mr-2">
            {[{id: 'daily', label: 'D'}, {id: 'weekly', label: 'S'}, {id: 'biweekly', label: 'Q'}, {id: 'monthly', label: 'M'}].map(m => (
                <button key={m.id} onClick={() => setViewMode(m.id as any)} className={`w-8 h-8 rounded-lg text-[10px] font-black transition-all ${viewMode === m.id ? 'bg-brand-navy text-white shadow-md' : 'text-slate-400 hover:bg-slate-50'}`}>{m.label}</button>
            ))}
          </div>
          <div className="flex items-center gap-2">
             <button onClick={handleUndo} disabled={history.length === 0} className="bg-white border border-slate-200 text-brand-navy px-4 py-2 rounded-xl font-bold text-xs hover:bg-slate-50 disabled:opacity-50 transition-all shadow-sm"><i className="fas fa-undo mr-2"></i> Deshacer</button>
             <button onClick={handleRedo} disabled={redoHistory.length === 0} className="bg-white border border-slate-200 text-brand-navy px-4 py-2 rounded-xl font-bold text-xs hover:bg-slate-50 disabled:opacity-50 transition-all shadow-sm"><i className="fas fa-redo mr-2"></i> Rehacer</button>
          </div>
          <div className="flex items-center bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
            <button onClick={() => changeDate(-1)} className="p-2 hover:bg-slate-50 text-slate-600 border-r border-slate-100"><i className="fas fa-chevron-left text-xs"></i></button>
            <div className="px-4 font-bold text-brand-navy text-[10px] uppercase min-w-[120px] text-center">
                {periodDates[0].toLocaleDateString('es-ES', { month: 'short', day: 'numeric' })} - {periodDates[periodDates.length - 1].toLocaleDateString('es-ES', { month: 'short', day: 'numeric' })}
            </div>
            <button onClick={() => changeDate(1)} className="p-2 hover:bg-slate-50 text-slate-600 border-l border-slate-100"><i className="fas fa-chevron-right text-xs"></i></button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-8 items-start pb-24">
        <div className="lg:col-span-1 bg-white p-6 rounded-[32px] border border-slate-200 space-y-6 h-fit sticky top-24 shadow-sm w-full relative">
          {loadingShifts && (
              <div className="absolute inset-0 bg-white/60 backdrop-blur-[1px] z-50 flex flex-col items-center justify-center gap-3 rounded-[32px]">
                <i className="fas fa-spinner animate-spin text-brand-cyan text-3xl"></i>
                <p className="text-[10px] font-black text-brand-navy uppercase tracking-widest">Sincronizando...</p>
              </div>
          )}
          <div className="flex items-center justify-between border-b border-slate-100 pb-4">
            <h3 className="font-bold text-brand-navy text-sm uppercase tracking-widest">Turnos</h3>
          </div>
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <i className="fas fa-filter absolute left-3 top-1/2 -translate-y-1/2 text-slate-300 text-[10px]"></i>
              <input type="text" placeholder="Filtrar turnos..." className="w-full pl-8 pr-3 py-2 bg-slate-50 border border-slate-100 rounded-xl text-[10px] outline-none focus:border-brand-cyan transition-all" value={shiftSearch} onChange={(e) => setShiftSearch(e.target.value)} />
            </div>
            <button onClick={fetchShifts} className="w-8 h-8 rounded-xl bg-slate-50 border border-slate-100 text-slate-400 hover:text-brand-navy flex items-center justify-center shrink-0 transition-all shadow-sm">
                <i className="fas fa-sync-alt text-[10px]"></i>
            </button>
          </div>
          <div className="space-y-3 max-h-[50vh] overflow-y-auto custom-scrollbar pr-2">
            {filteredShifts.map((shift) => {
              const style = getDynamicShiftStyle(shift.start_time, shift.shift_type === 'Partido' ? shift.end_time_2 : shift.end_time, false, shift.shift_type);
              return (
                <div key={shift.id} draggable onDragStart={(e) => e.dataTransfer.setData("shiftId", shift.id)} className="bg-slate-50 border border-slate-100 rounded-2xl cursor-grab hover:shadow-md hover:border-brand-cyan transition-all group select-none overflow-hidden">
                  <div className="flex items-stretch h-full min-h-[70px]">
                    <div className={`w-14 ${style.bg} ${style.text} flex flex-col items-center justify-center shrink-0 transition-colors`}>
                        <i className={`fas ${style.icon} text-base mb-1`}></i>
                        <span className="font-bold text-lg">{shift.prefix}</span>
                    </div>
                    <div className="flex-1 p-2 text-left flex flex-col justify-center">
                      <p className="text-[11px] font-bold text-brand-navy truncate capitalize italic flex items-center gap-1.5"><i className="fas fa-bookmark text-[7px] text-brand-cyan"></i>{shift.name.toLowerCase()}</p>
                      <div className="mt-1.5 space-y-0.5">
                          {shift.shift_type !== 'Descanso' ? (
                            <>
                              <div className="flex items-center justify-start gap-1.5 text-[8px] font-bold text-slate-500"><i className="fas fa-sun text-sky-500 w-2.5 text-center"></i><span className="text-brand-navy">{shift.start_time?.slice(0,5)} - {shift.end_time?.slice(0,5)}</span></div>
                              {shift.shift_type === 'Partido' && <div className="flex items-center justify-start gap-1.5 text-[8px] font-bold text-brand-cyan"><i className="fas fa-moon text-brand-navy w-2.5 text-center"></i><span>{shift.start_time_2?.slice(0,5)} - {shift.end_time_2?.slice(0,5)}</span></div>}
                              {(shift.lunch_start || shift.lunch_end) && (
                                  <div className="flex items-center justify-start gap-1.5 text-[8px] text-sky-600">
                                      <i className="fas fa-utensils w-2.5 text-center"></i>
                                      <span>{shift.lunch_start?.slice(0,5)} - {shift.lunch_end?.slice(0,5)}</span>
                                  </div>
                              )}
                            </>
                          ) : <p className="text-[8px] font-black text-brand-red uppercase tracking-tighter">Día de Reposo</p>}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-4 bg-white rounded-[40px] border border-slate-200 overflow-hidden shadow-sm relative w-full h-fit self-start">
          {loadingCalendar && (
              <div className="absolute inset-0 bg-white/60 backdrop-blur-[1px] z-50 flex flex-col items-center justify-center gap-3 rounded-[40px]">
                <i className="fas fa-spinner animate-spin text-brand-cyan text-3xl"></i>
                <p className="text-[10px] font-black text-brand-navy uppercase tracking-widest">Sincronizando Cuadrante...</p>
              </div>
          )}
          <div className="overflow-x-auto custom-scrollbar h-full">
            <table className="w-full border-collapse">
              <thead>
                <tr className="bg-slate-50/50">
                  <th className="px-6 py-5 border-b border-slate-100 text-left text-brand-navy font-bold uppercase text-[10px] tracking-widest w-64 sticky left-0 bg-slate-50/95 backdrop-blur z-10">
                    <div className="flex items-center gap-2">
                      <div className="relative flex-1">
                          <i className="fas fa-search absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-[10px]"></i>
                          <input type="text" placeholder="Filtrar colaboradores..." className="w-full pl-8 pr-3 py-2 bg-white/50 border border-slate-200 rounded-xl text-[10px] outline-none focus:border-brand-cyan transition-all font-medium" value={collabSearch} onChange={(e) => setCollabSearch(e.target.value)} />
                      </div>
                      <button onClick={fetchCalendarData} className="w-8 h-8 rounded-xl bg-white/50 border border-slate-200 text-slate-400 hover:text-brand-navy flex items-center justify-center shrink-0 transition-all shadow-sm">
                        <i className="fas fa-sync-alt text-[10px]"></i>
                      </button>
                    </div>
                  </th>
                  {periodDates.map((d, i) => {
                    const isToday = d.toDateString() === new Date().toDateString();
                    return (
                        <th key={i} className={`px-2 py-4 border-b border-slate-100 text-center min-w-[120px] transition-colors ${isToday ? 'bg-brand-cyan/10 border-b-2 border-brand-cyan' : isHoliday(d) ? 'bg-red-50/20' : ''}`}>
                            <p className={`text-[9px] font-black uppercase tracking-widest ${isToday ? 'text-brand-cyan' : isHoliday(d) ? 'text-brand-red' : 'text-slate-400'}`}>{d.toLocaleDateString('es-ES', { weekday: 'short' })}</p>
                            <p className={`text-lg font-black mt-1 ${isToday ? 'text-brand-cyan underline decoration-2' : 'text-brand-navy'}`}>{d.getDate()}</p>
                        </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {collaborators.filter(c => c.contract_start).length === 0 && !loadingCalendar ? (
                    <tr><td colSpan={periodDates.length + 1} className="p-20 text-center"><p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">No hay colaboradores con contrato activo</p></td></tr>
                ) : filteredCollaborators.filter(c => c.contract_start).map((collab) => {
                  const { hours: hoursTotal, limit: hoursLimit } = calculateCollabPeriodHours(collab.id);
                  const isExceeded = hoursLimit > 0 && hoursTotal > hoursLimit;
                  
                  return (
                    <tr key={collab.id} className={`group ${isExceeded ? 'bg-red-50' : 'even:bg-slate-100 odd:bg-white'} transition-colors h-[110px]`}>
                      <td className={`px-8 py-4 sticky left-0 bg-white group-hover:bg-slate-200 transition-colors z-10 border-r border-slate-50 ${isExceeded ? 'ring-2 ring-inset ring-brand-red/20 !bg-red-50' : ''}`}>
                        <div className="flex items-start gap-4 h-full">
                          <div className="w-16 h-16 bg-brand-navy/5 text-brand-navy rounded-2xl flex items-center justify-center font-bold text-sm uppercase border border-brand-navy/10 shrink-0 shadow-inner overflow-hidden">
                            {collab.photo ? <img src={collab.photo} className="w-full h-full object-cover" alt="" /> : <span className="text-brand-navy text-xs">{collab.first_name?.[0]}{collab.last_name?.[0]}</span>}
                          </div>
                          <div className="flex-1 min-w-0 pt-0.5">
                            <p className="text-sm font-bold text-brand-navy truncate leading-none mb-1">{collab.first_name} {collab.last_name}</p>
                            <p className="text-[9px] font-black text-brand-cyan uppercase tracking-tighter mb-1 truncate">{collab.position_name || 'Operativo'}</p>
                            <p className={`text-[8px] font-bold uppercase flex items-center gap-1 ${isExceeded ? 'text-brand-red animate-pulse' : 'text-slate-500'}`}><i className={`fas fa-clock ${isExceeded ? 'text-brand-red' : 'text-brand-lime'}`}></i> {hoursTotal.toFixed(1)} / {hoursLimit.toFixed(1)}h</p>
                            <div className="mt-0.5">
                              {collab.cost_center_code && <p className="text-[8px] font-black text-brand-navy uppercase mt-0.5"><i className="fas fa-tag text-[7px] text-brand-cyan mr-1"></i> CC: {collab.cost_center_code}</p>}
                            </div>
                          </div>
                        </div>
                      </td>
                      {periodDates.map((d, i) => {
                        const schedule = getSchedule(collab.id, d);
                        const holiday = isHoliday(d);
                        const rest = isRestDay(collab, d);
                        const dateStr = formatDateDB(d);
                        const isSpecialDay = holiday || rest;
                        const withinContract = isWithinContract(d, collab.contract_start, collab.contract_end);
                        const isUpdating = updatingCells.some(cell => cell.collabId === collab.id && cell.date === dateStr);

                        let displaySchedule = schedule;
                        if (!schedule && isSpecialDay && withinContract) {
                          const autoRestShift = shifts.find(s => s.shift_type === 'Descanso');
                          if (autoRestShift) {
                            displaySchedule = {
                              ...autoRestShift,
                              shift_id: autoRestShift.id,
                              shift_prefix: autoRestShift.prefix,
                              collaborator_id: collab.id,
                              date: dateStr,
                              cost_center_id: collab.cost_center_id,
                              is_auto: true
                            };
                          }
                        }
                        
                        const s1Style = displaySchedule ? getDynamicShiftStyle(displaySchedule.start_time, displaySchedule.end_time, isSpecialDay, displaySchedule.shift_type) : null;
                        const s2Style = displaySchedule?.shift_type === 'Partido' ? getDynamicShiftStyle(displaySchedule.start_time_2, displaySchedule.end_time_2, isSpecialDay) : null;
                        const lunchStyle = displaySchedule?.lunch_start ? getDynamicShiftStyle(displaySchedule.lunch_start, displaySchedule.lunch_end, isSpecialDay) : null;

                        return (
                          <td key={i} onDragOver={(e) => e.preventDefault()} onDrop={(e) => handleDrop(e, collab.id, d)} className={`p-0 border-l border-slate-50 transition-colors h-[110px] align-middle relative ${d.toDateString() === new Date().toDateString() ? 'bg-brand-cyan/5 shadow-inner' : isSpecialDay ? 'bg-red-50/20' : ''}`}>
                            {isUpdating && (
                              <div className="absolute inset-0 bg-white/60 backdrop-blur-[1px] z-50 flex items-center justify-center">
                                  <i className="fas fa-circle-notch animate-spin text-brand-cyan text-lg"></i>
                              </div>
                            )}
                            {displaySchedule ? (
                              <div 
                                draggable={!displaySchedule.is_auto}
                                onDragStart={(e) => {
                                    if (!displaySchedule.is_auto) {
                                        e.dataTransfer.setData("shiftId", displaySchedule.shift_id || displaySchedule.id);
                                        e.dataTransfer.setData("sourceScheduleId", displaySchedule.id);
                                    }
                                }}
                                className={`space-y-0 relative group/card flex flex-col px-1 ${displaySchedule.is_auto ? 'opacity-90 grayscale-[0.3] hover:grayscale-0' : 'cursor-grab active:cursor-grabbing'}`}
                              >
                                  <div className={`p-2 shadow-lg border border-white/10 relative group/seg1 ${s1Style?.bg} ${s1Style?.text} rounded-t-xl ${displaySchedule.shift_type === 'Descanso' ? 'rounded-b-xl' : 'rounded-b-none'} text-center`}>
                                      <div className="flex justify-between items-center mb-0.5 text-white">
                                        <i className={`fas ${s1Style?.icon} text-[9px]`}></i>
                                        {displaySchedule.shift_type !== 'Descanso' && (
                                          <div className="bg-white/10 text-[8px] font-black px-1 rounded">
                                            {calculateSegmentHoursNum(displaySchedule.start_time, displaySchedule.end_time).toFixed(1)}h
                                          </div>
                                        )}
                                      </div>
                                      <p className="text-[10px] font-black leading-none mb-1">{displaySchedule.shift_prefix}</p>
                                      <p className="text-[9px] font-bold opacity-70 mb-1">{displaySchedule.shift_type === 'Descanso' ? 'Reposon' : `${displaySchedule.start_time?.slice(0,5)} - ${displaySchedule.end_time?.slice(0,5)}`}</p>
                                      <div className="flex justify-center z-30">
                                        <select className="bg-white/10 text-[8px] font-black px-1 rounded border border-white/5 uppercase outline-none cursor-pointer hover:bg-white/20 w-full max-w-[45px]" value={displaySchedule.cost_center_id || ''} onChange={(e) => handleAssign(collab.id, displaySchedule.shift_id || displaySchedule.id, dateStr, e.target.value)}>
                                          <option value="" className="text-black">---</option>
                                          {costCenters.map(cc => <option key={cc.id} value={cc.id} className="text-black">{cc.code}</option>)}
                                        </select>
                                      </div>
                                  </div>
                                  {displaySchedule.shift_type === 'Partido' ? (
                                      <div className={`p-1.5 shadow-md border border-white/10 animate-in slide-in-from-top-1 relative group/seg2 ${s2Style?.bg || 'bg-slate-100'} ${s2Style?.text || 'text-slate-400'} rounded-b-xl rounded-t-none text-center`}>
                                          <div className="flex justify-between items-center mb-0.5">
                                            <i className={`fas ${s2Style?.icon || 'fa-clock'} text-[7px]`}></i>
                                            <div className="bg-white/10 text-[8px] font-black px-1 rounded">{displaySchedule.start_time_2 ? calculateSegmentHoursNum(displaySchedule.start_time_2, displaySchedule.end_time_2).toFixed(1) : '0.0'}h</div>
                                          </div>
                                          <p className="text-[9px] font-bold opacity-80 mb-0">{displaySchedule.start_time_2 ? `${displaySchedule.start_time_2.slice(0,5)} - ${displaySchedule.end_time_2.slice(0,5)}` : '--:--'}</p>
                                      </div>
                                  ) : displaySchedule.shift_type !== 'Descanso' ? (
                                      <div className={`p-1.5 shadow-md border border-white/10 animate-in slide-in-from-top-1 relative group/lunch ${lunchStyle?.bg || 'bg-slate-100'} ${lunchStyle?.text || 'text-slate-400'} rounded-b-xl rounded-t-none text-center`}>
                                          <div className="flex justify-between items-center mb-0.5">
                                            <i className="fas fa-utensils text-[7px] opacity-100"></i>
                                            <div className="bg-white/10 text-[8px] font-black px-1 rounded">{displaySchedule.lunch_start ? calculateSegmentHoursNum(displaySchedule.lunch_start, displaySchedule.lunch_end).toFixed(1) : '0.0'}h</div>
                                          </div>
                                          <p className="text-[9px] font-bold opacity-80 mb-0">{displaySchedule.lunch_start ? `${displaySchedule.lunch_start.slice(0,5)} - ${displaySchedule.lunch_end.slice(0,5)}` : 'S. Almuerzo'}</p>
                                      </div>
                                  ) : null}
                                  {!displaySchedule.is_auto && (
                                    <div className={`absolute left-0 top-0 bottom-0 w-8 ${s1Style?.bg || 'bg-brand-navy'} backdrop-blur-sm opacity-0 group-hover/card:opacity-100 transition-opacity rounded-l-xl flex flex-col items-center justify-center gap-6 z-40 pointer-events-none group-hover/card:pointer-events-auto shadow-2xl`}>
                                        <button onClick={() => setClipboard(displaySchedule)} className="w-6 h-6 bg-white/10 text-white rounded-lg hover:bg-brand-cyan transition-colors" title="Copiar"><i className="fas fa-copy text-[10px]"></i></button>
                                        <button onClick={() => handleAssign(collab.id, null, dateStr)} className="w-6 h-6 bg-white/10 text-white rounded-lg hover:bg-white/20 transition-colors" title="Quitar"><i className="fas fa-trash-alt text-[10px]"></i></button>
                                    </div>
                                  )}
                              </div>
                            ) : (
                              <div className="h-full w-full flex items-center justify-center p-1">
                                  {isSpecialDay && withinContract ? (
                                      <div className="bg-brand-red text-white p-2 rounded-2xl text-center shadow-lg border border-brand-red/20 w-11/12 mx-auto relative group/rest animate-in fade-in zoom-in h-5/6 flex flex-col justify-center items-center">
                                        <p className="text-[9px] font-black uppercase tracking-widest leading-none text-red-100">Descanso</p>
                                        {holiday && <p className="text-[7px] font-bold mt-1 opacity-80 uppercase tracking-tighter">Festivo</p>}
                                        <div className="absolute inset-0 bg-brand-red/90 backdrop-blur-sm opacity-0 group-hover/rest:opacity-100 transition-opacity rounded-2xl flex items-center justify-center z-10">
                                          {clipboard ? <button onClick={() => handleAssign(collab.id, clipboard.shift_id || clipboard.id, dateStr, clipboard.cost_center_id)} className="w-10 h-10 rounded-full bg-white text-brand-red hover:scale-110 transition-transform shadow-xl" title="Pegar"><i className="fas fa-paste text-sm"></i></button> : <button onClick={() => handleAssign(collab.id, null, dateStr)} className="w-10 h-10 bg-white/20 text-white rounded-full hover:bg-white hover:text-brand-red transition-all shadow-xl"><i className="fas fa-trash-alt text-sm"></i></button>}
                                        </div>
                                      </div>
                                  ) : <div className="h-full w-full flex items-center justify-center group/empty border-2 border-dashed border-slate-200 rounded-2xl">{clipboard ? <button onClick={() => handleAssign(collab.id, clipboard.shift_id || clipboard.id, dateStr, clipboard.cost_center_id)} className="w-10 h-10 rounded-full bg-brand-cyan/20 text-brand-cyan opacity-0 group-hover/empty:opacity-100 transition-all hover:scale-110"><i className="fas fa-paste text-sm"></i></button> : <i className="fas fa-plus text-[10px] text-slate-100 opacity-0 group-hover/empty:opacity-100 transition-opacity"></i>}</div>}
                              </div>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* TARJETA DE TOTALES FLOTANTE INTEGRADA (ESTILO AZUL CON DATOS DE LA CLARA E ICONOS) */}
        <div className="fixed bottom-6 right-8 z-40 animate-in slide-in-from-bottom-4 max-w-[90vw]">
            <div className="bg-brand-navy text-white rounded-[32px] shadow-2xl p-5 border border-white/10 flex items-center gap-6 glass-morphism overflow-x-auto custom-scrollbar">
                <div className="flex flex-col items-center shrink-0">
                    <span className="text-[10px] font-black opacity-60 uppercase tracking-widest leading-none">Power-By</span>
                    <div className="flex items-center gap-1 mt-0.5">
                    <i className="fas fa-fingerprint text-brand-cyan text-sm"></i>
                    <span className="text-sm font-black tracking-tighter">Asistenza<span className="text-brand-cyan">Pro</span></span>
                    </div>
                </div>
                <div className="h-10 w-px bg-white/10 shrink-0"></div>
                <div className="flex gap-6 shrink-0 pr-4">
                    <div className="text-center min-w-[80px]">
                        <p className="text-[10px] font-black opacity-60 uppercase tracking-widest leading-none mb-1.5 flex items-center justify-center gap-1.5">
                            <i className="fas fa-users-cog"></i> Personal
                        </p>
                        <p className="text-lg font-black leading-none">{periodStats.activeWorkers}</p>
                    </div>
                    <div className="text-center min-w-[80px]">
                        <p className="text-[10px] font-black text-brand-cyan uppercase tracking-widest leading-none mb-1.5 flex items-center justify-center gap-1.5">
                            <i className="fas fa-clock"></i> H. Totales
                        </p>
                        <p className="text-lg font-black text-brand-cyan leading-none">{periodStats.totalHours.toFixed(1)}</p>
                    </div>
                    <div className="text-center min-w-[80px]">
                        <p className="text-[10px] font-black text-brand-lime uppercase tracking-widest leading-none mb-1.5 flex items-center justify-center gap-1.5">
                            <i className="fas fa-chart-line"></i> Prom/P
                        </p>
                        <p className="text-lg font-black text-brand-lime leading-none">{periodStats.avgHours.toFixed(1)}</p>
                    </div>
                    <div className="text-center min-w-[100px] border-l border-white/5 pl-6">
                        <p className="text-[10px] font-black opacity-60 uppercase tracking-widest leading-none mb-1 flex items-center justify-center gap-1.5">
                            <i className="fas fa-arrow-up"></i> Máximo
                        </p>
                        <p className="text-[9px] font-bold text-brand-cyan truncate max-w-[80px] mx-auto leading-tight" title={periodStats.maxPerson.name}>{periodStats.maxPerson.name}</p>
                        <p className="text-xs font-black text-brand-cyan mt-0.5">{periodStats.maxPerson.hours.toFixed(1)}h</p>
                    </div>
                    <div className="text-center min-w-[100px]">
                        <p className="text-[10px] font-black opacity-60 uppercase tracking-widest leading-none mb-1 flex items-center justify-center gap-1.5">
                            <i className="fas fa-arrow-down"></i> Mínimo
                        </p>
                        <p className="text-[9px] font-bold text-brand-lime truncate max-w-[80px] mx-auto leading-tight" title={periodStats.minPerson.name}>{periodStats.minPerson.name}</p>
                        <p className="text-xs font-black text-brand-lime mt-0.5">{periodStats.minPerson.hours.toFixed(1)}h</p>
                    </div>
                    <div className="text-center min-w-[80px] border-l border-white/5 pl-6">
                        <p className="text-[10px] font-black text-brand-red uppercase tracking-widest leading-none mb-1.5 flex items-center justify-center gap-1.5">
                            <i className="fas fa-exclamation-triangle"></i> Sobrecarga
                        </p>
                        <p className="text-lg font-black text-brand-red leading-none">{periodStats.overloadedCount}</p>
                    </div>
                </div>
            </div>
        </div>
      </div>

      {showErrorModal && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center px-4">
          <div className="absolute inset-0 bg-brand-navy/95 backdrop-blur-md" onClick={() => setShowErrorModal(false)}></div>
          <div className="relative bg-white w-full max-w-lg p-10 rounded-[40px] shadow-2xl animate-in zoom-in text-center">
             <div className={`w-20 h-20 ${errorTitle.includes('Alerta') ? 'bg-amber-50 text-amber-500' : 'bg-red-50 text-brand-red'} rounded-full flex items-center justify-center mx-auto mb-6`}>
                <i className={`fas ${errorTitle.includes('Alerta') ? 'fa-exclamation-triangle' : 'fa-exclamation-circle'} text-3xl`}></i>
             </div>
             <h3 className="text-2xl font-bold text-brand-navy tracking-tight">{errorTitle}</h3>
             <div className="mt-4 p-6 bg-slate-50 rounded-2xl text-left border border-slate-100 max-h-[30vh] overflow-y-auto custom-scrollbar">
                <p className="text-slate-600 text-sm leading-relaxed whitespace-pre-line">{errorMessage}</p>
             </div>
             <div className="mt-8">
                <button onClick={() => setShowErrorModal(false)} className="w-full bg-brand-navy text-white py-2.5 rounded-2xl font-bold hover:bg-brand-cyan transition-all text-sm shadow-xl">Entendido</button>
             </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Scheduling;