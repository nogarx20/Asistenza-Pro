import React, { useState, useEffect, useRef } from 'react';
import { api } from '../services/api';

interface ShiftsZonesProps {
  tenantId: string;
}

declare global {
  interface Window {
    google: any;
  }
}

const MiniZoneMap: React.FC<{ zone: any }> = ({ zone }) => {
    const miniMapRef = useRef<HTMLDivElement>(null);
    useEffect(() => {
        if (!window.google || !miniMapRef.current) return;
        const map = new window.google.maps.Map(miniMapRef.current, {
            center: { lat: Number(zone.lat), lng: Number(zone.lng) },
            zoom: 13,
            disableDefaultUI: true,
            gestureHandling: 'none',
            styles: [{ "featureType": "poi", "stylers": [{ "visibility": "off" }] }]
        });
        if (zone.zone_type === 'circle' || !zone.zone_type) {
            new window.google.maps.Circle({ strokeColor: "#00A3C4", fillOpacity: 0.35, fillColor: "#00A3C4", map, center: { lat: Number(zone.lat), lng: Number(zone.lng) }, radius: Number(zone.radius) });
        } else {
            const b = typeof zone.bounds === 'string' ? JSON.parse(zone.bounds) : zone.bounds;
            if (b) new window.google.maps.Rectangle({ strokeColor: "#0BC374", fillOpacity: 0.35, fillColor: "#0BC374", map, bounds: { north: Number(b.north), south: Number(b.south), east: Number(b.east), west: Number(b.west) } });
        }
    }, [zone]);
    return <div ref={miniMapRef} className="w-full h-44 rounded-2xl border border-slate-100 overflow-hidden mb-2 pointer-events-none shadow-inner"></div>;
};

const ShiftsZones: React.FC<ShiftsZonesProps> = ({ tenantId }) => {
  const [zones, setZones] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards');
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [showStatusConfirm, setShowStatusConfirm] = useState(false);
  const [itemToDelete, setItemToDelete] = useState<{id: string, name: string} | null>(null);
  const [itemToToggle, setItemToToggle] = useState<any>(null);
  const [editingZoneId, setEditingZoneId] = useState<string | null>(null);
  const [zoneFilter, setZoneFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | 'Active' | 'Inactive'>('All');
  const [showRestrictionModal, setShowRestrictionModal] = useState(false);
  const [restrictionMessage, setRestrictionMessage] = useState('');
  const [zoneForm, setZoneForm] = useState({ name: '', lat: 0, lng: 0, radius: 100, zone_type: 'circle' as 'circle'|'rectangle'|'square', bounds: null as any, is_active: true });

  const mapRef = useRef<HTMLDivElement>(null);
  const googleMapRef = useRef<any>(null);
  const currentShapeRef = useRef<any>(null);

  const fetchData = async () => {
    setLoading(true);
    try {
      const data = await api.shifts.listZones();
      setZones(data);
    } catch (error) { console.error(error); } finally { setLoading(false); }
  };

  useEffect(() => {
    fetchData();
    if (!window.google) {
        const script = document.createElement('script');
        script.src = `https://maps.googleapis.com/maps/api/js?key=AIzaSyAWPn4Y3gAPJFv_d91aXvH9c_mP2PeAndY&libraries=geometry,drawing`;
        script.async = true;
        document.head.appendChild(script);
    }
  }, [tenantId]);

  useEffect(() => {
    if (showModal) {
        const timer = setTimeout(() => {
            if (!mapRef.current || !window.google) return;
            const center = editingZoneId ? { lat: Number(zoneForm.lat), lng: Number(zoneForm.lng) } : { lat: 4.6097, lng: -74.0817 };
            const map = new window.google.maps.Map(mapRef.current, { center, zoom: 16, mapTypeControl: false });
            googleMapRef.current = map;
            map.addListener('click', (e: any) => updateShape(e.latLng.lat(), e.latLng.lng()));
            updateShape(center.lat, center.lng);
        }, 200);
        return () => clearTimeout(timer);
    }
  }, [showModal]);

  const updateShape = (lat: number, lng: number, forceType?: 'circle' | 'rectangle' | 'square') => {
    const type = forceType || zoneForm.zone_type;
    const map = googleMapRef.current;
    if (!map) return;
    if (currentShapeRef.current) currentShapeRef.current.setMap(null);
    let shape: any;
    if (type === 'circle') {
        shape = new window.google.maps.Circle({ strokeColor: "#00A3C4", fillColor: "#00A3C4", fillOpacity: 0.35, map, center: { lat, lng }, radius: zoneForm.radius, editable: true, draggable: true });
        const sync = () => { const c = shape.getCenter(); setZoneForm(prev => ({ ...prev, lat: c.lat(), lng: c.lng(), radius: Math.round(shape.getRadius()), zone_type: 'circle' })); };
        shape.addListener('radius_changed', sync);
        shape.addListener('center_changed', sync);
        sync();
    } else {
        const offset = 0.001;
        let bRaw = zoneForm.bounds;
        if (typeof bRaw === 'string') {
            try { bRaw = JSON.parse(bRaw); } catch(e) {}
        }
        const bounds = (editingZoneId && bRaw && !forceType) 
            ? { north: Number(bRaw.north), south: Number(bRaw.south), east: Number(bRaw.east), west: Number(bRaw.west) } 
            : { north: lat + offset, south: lat - offset, east: lng + offset, west: lng - offset };
        
        shape = new window.google.maps.Rectangle({ strokeColor: "#0BC374", fillColor: "#0BC374", fillOpacity: 0.35, map, bounds, editable: true, draggable: true });
        const sync = () => { const b = shape.getBounds(); const ne = b.getNorthEast(); const sw = b.getSouthWest(); setZoneForm(prev => ({ ...prev, lat: b.getCenter().lat(), lng: b.getCenter().lng(), zone_type: type, bounds: { north: ne.lat(), south: sw.lat(), east: ne.lng(), west: sw.lng() } })); };
        shape.addListener('bounds_changed', sync);
        sync();
    }
    currentShapeRef.current = shape;
  };

  const handleSaveZone = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      if (editingZoneId) await api.shifts.updateZone(editingZoneId, zoneForm);
      else await api.shifts.createZone(zoneForm);
      closeModal();
      fetchData();
    } catch (err) { alert('Error al guardar zona'); } finally { setIsSubmitting(false); }
  };

  const executeStatusToggle = async () => {
    if (!itemToToggle) return;
    setIsSubmitting(true);
    try {
        await api.shifts.updateZone(itemToToggle.id, {
            ...itemToToggle,
            is_active: !itemToToggle.is_active
        });
        setShowStatusConfirm(false);
        setItemToToggle(null);
        fetchData();
    } catch (err: any) {
        alert(err.message || 'Error al cambiar estado');
    } finally {
        setIsSubmitting(false);
    }
  };

  const initiateDelete = (zone: any) => {
    const activeReferences = [];
    if (zone.shift_links > 0) activeReferences.push(`Turnos operativos (${zone.shift_links} registros)`);
    if (zone.attendance_links > 0) activeReferences.push(`Historial de Marcajes (${zone.attendance_links} registros)`);

    if (activeReferences.length > 0) {
        setRestrictionMessage(`Restricción de Integridad: No es posible eliminar la geocerca "${zone.name}" porque el sistema detectó dependencias activas:\n\n` + 
                   activeReferences.map(ref => `• ${ref}`).join('\n') + 
                   `\n\nLe recomendamos marcar la zona como "Inactiva" para suspender su uso sin afectar los datos históricos registrados.`);
        setShowRestrictionModal(true);
    } else {
        setItemToDelete({ id: zone.id, name: zone.name });
        setShowDeleteConfirm(true);
    }
  };

  const closeModal = () => {
    setShowModal(false);
    setEditingZoneId(null);
    setZoneForm({ name: '', lat: 0, lng: 0, radius: 100, zone_type: 'circle', bounds: null, is_active: true });
  };

  const handleExportCSV = () => {
    if (filteredZones.length === 0) return;
    const headers = "Nombre,Tipo,Radio,Turnos,Marcajes,Estado\n";
    const rows = filteredZones.map(z => `"${z.name}","${z.zone_type}",${z.radius},${z.shift_links || 0},${z.attendance_links || 0},"${z.is_active ? 'Activo' : 'Inactivo'}"`).join("\n");
    const blob = new Blob([headers + rows], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `Geocercas_${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
  };

  const filteredZones = zones.filter(z => {
    const matchesFilter = z.name.toLowerCase().includes(zoneFilter.toLowerCase());
    const matchesStatus = statusFilter === 'All' || (statusFilter === 'Active' ? z.is_active : !z.is_active);
    return matchesFilter && matchesStatus;
  }).sort((a, b) => a.name.localeCompare(b.name, 'es'));

  const totals = {
    total: filteredZones.length,
    active: filteredZones.filter(z => z.is_active).length,
    inactive: filteredZones.filter(z => !z.is_active).length,
    shiftLinks: filteredZones.reduce((acc, curr) => acc + (curr.shift_links || 0), 0),
    attendanceLinks: filteredZones.reduce((acc, curr) => acc + (curr.attendance_links || 0), 0)
  };

  return (
    <div className="space-y-6 animate-in fade-in relative pb-20">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-brand-navy">Zonas de Marcaje</h2>
          <p className="text-slate-500 text-sm">Configura perímetros geográficos seguros para el registro de asistencia.</p>
        </div>
      </div>

      <div className="bg-white rounded-[32px] border border-slate-200 overflow-hidden shadow-sm relative min-h-[400px]">
        {loading && (
          <div className="absolute inset-0 bg-white/60 backdrop-blur-[1px] z-50 flex items-center justify-center gap-3">
            <i className="fas fa-spinner animate-spin text-brand-cyan text-3xl"></i>
            <p className="text-[10px] font-black text-brand-navy uppercase tracking-widest">Sincronizando...</p>
          </div>
        )}

        <div className="p-6 border-b border-slate-100 flex flex-wrap items-center justify-between bg-slate-50/30 gap-4">
            <div className="flex flex-wrap items-center gap-4 w-full md:flex-1">
                <div className="relative w-full sm:w-80">
                    <i className="fas fa-search absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 text-xs"></i>
                    <input type="text" placeholder="Filtrar geocercas..." value={zoneFilter} onChange={e => setZoneFilter(e.target.value)} className="w-full pl-10 pr-4 py-2 bg-white rounded-xl border border-slate-200 outline-none text-xs shadow-sm focus:border-brand-cyan transition-all" />
                </div>
                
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
                    <button onClick={() => setShowModal(true)} className="w-9 h-9 rounded-xl bg-brand-navy text-white flex items-center justify-center hover:bg-brand-cyan transition-all shadow-md" title="Nueva Zona">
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

        {viewMode === 'cards' ? (
          <div className="p-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              {filteredZones.map((zone) => (
                <div key={zone.id} className="bg-white border border-slate-200 rounded-[32px] p-4 hover:shadow-xl transition-all group relative h-full flex flex-col overflow-hidden">
                  <div className="flex justify-between items-start mb-3 gap-2">
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                          <div className="w-10 h-10 bg-brand-navy text-white rounded-xl flex items-center justify-center shrink-0 shadow-lg"><i className="fas fa-location-dot text-lg"></i></div>
                          <div className="min-w-0 flex-1">
                              <p className="font-bold text-brand-navy truncate text-sm leading-tight" title={zone.name}>{zone.name}</p>
                              <div className="flex flex-wrap items-center gap-1.5 mt-1">
                                <span className="text-[9px] font-black text-brand-cyan uppercase tracking-tighter shrink-0">{zone.zone_type === 'circle' ? `R: ${zone.radius}m` : 'Rect'}</span>
                              </div>
                          </div>
                      </div>
                      <div className="flex gap-1 shrink-0">
                          <button onClick={() => { setEditingZoneId(zone.id); setZoneForm({ ...zone, radius: Number(zone.radius), lat: Number(zone.lat), lng: Number(zone.lng), is_active: !!zone.is_active }); setShowModal(true); }} className="w-7 h-7 rounded-lg bg-slate-50 text-slate-400 hover:bg-brand-navy hover:text-white transition-all flex items-center justify-center"><i className="fas fa-edit text-[10px]"></i></button>
                          <button onClick={() => initiateDelete(zone)} className="w-7 h-7 rounded-lg bg-red-50 text-brand-red hover:bg-brand-red hover:text-white transition-all flex items-center justify-center"><i className="fas fa-trash text-[10px]"></i></button>
                      </div>
                  </div>
                  <div className="mb-3 px-1">
                    <span 
                        onClick={() => { 
                            if (zone.is_active && zone.shift_links > 0) {
                                setRestrictionMessage(`Acción Denegada: La geocerca "${zone.name}" se encuentra vinculada a ${zone.shift_links} turno(s) operativos en la base de datos. \n\nNo es posible inactivar perímetros que formen parte de la configuración vigente de horarios. Por favor, remueva esta zona de los turnos correspondientes antes de intentar suspender su vigencia.`);
                                setShowRestrictionModal(true);
                            } else {
                                setItemToToggle(zone); setShowStatusConfirm(true); 
                            }
                        }}
                        className={`inline-block px-3 py-1 rounded-full text-[9px] font-black uppercase border cursor-pointer transition-all ${zone.is_active ? 'bg-brand-lime/10 text-brand-lime border-brand-lime/20 hover:bg-brand-lime hover:text-white' : 'bg-red-50 text-brand-red border-brand-red/20 hover:bg-brand-red hover:text-white'}`}>
                        {zone.is_active ? 'Activo' : 'Inactivo'}
                    </span>
                  </div>
                  <MiniZoneMap zone={zone} />
                  <div className="mt-3 grid grid-cols-2 gap-2">
                    <div className="bg-slate-50 p-2 rounded-xl border border-slate-100 text-center">
                        <p className="text-[8px] font-black text-slate-400 uppercase leading-none">Turnos</p>
                        <p className="text-xs font-black text-brand-navy mt-1">{zone.shift_links || 0}</p>
                    </div>
                    <div className="bg-slate-50 p-2 rounded-xl border border-slate-100 text-center">
                        <p className="text-[8px] font-black text-slate-400 uppercase leading-none">Marcajes</p>
                        <p className="text-xs font-black text-brand-cyan mt-1">{zone.attendance_links || 0}</p>
                    </div>
                  </div>
                </div>
              ))}
              {filteredZones.length === 0 && !loading && (
                  <div className="col-span-full py-20 text-center text-slate-400 italic text-sm">No se encontraron geocercas configuradas.</div>
              )}
          </div>
        ) : (
          <div className="overflow-x-auto">
              <table className="w-full text-left">
                  <thead className="bg-slate-50 text-[10px] font-bold uppercase text-slate-500 tracking-wider">
                      <tr>
                          <th className="px-8 py-5">Nombre de Geocerca</th>
                          <th className="px-8 py-5">Tipo</th>
                          <th className="px-8 py-5 text-center">Detalle</th>
                          <th className="px-8 py-5 text-center">Vínculos (T / M)</th>
                          <th className="px-8 py-5 text-center">Estado</th>
                          <th className="px-8 py-5 text-right">Acciones</th>
                      </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                      {filteredZones.map(zone => (
                          <tr key={zone.id} className="hover:bg-slate-50/50 transition-colors">
                              <td className="px-8 py-5">
                                  <div className="flex items-center gap-3">
                                      <div className="w-8 h-8 rounded-lg bg-brand-navy/5 text-brand-navy flex items-center justify-center">
                                          <i className="fas fa-location-dot text-xs"></i>
                                      </div>
                                      <p className="text-sm font-bold text-brand-navy truncate max-w-[200px]" title={zone.name}>{zone.name}</p>
                                  </div>
                              </td>
                              <td className="px-8 py-5 text-xs font-bold text-slate-500 capitalize">{zone.zone_type}</td>
                              <td className="px-8 py-5 text-center text-xs font-black text-slate-600">
                                  {zone.zone_type === 'circle' ? `${zone.radius}m` : 'Poligonal'}
                              </td>
                              <td className="px-8 py-5 text-center">
                                  <div className="flex flex-col items-center">
                                      <span className="text-xs font-black text-brand-navy" title="Vínculos en Turnos">{zone.shift_links || 0} T</span>
                                      <span className="text-[10px] font-bold text-brand-cyan" title="Registros de Marcaje">{zone.attendance_links || 0} M</span>
                                  </div>
                              </td>
                              <td className="px-8 py-5 text-center">
                                  <span 
                                      onClick={() => { 
                                          if (zone.is_active && zone.shift_links > 0) {
                                              setRestrictionMessage(`Acción Denegada: La geocerca "${zone.name}" se encuentra vinculada a ${zone.shift_links} turno(s) operativos. \n\nNo es posible inactivar perímetros en uso activo.`);
                                              setShowRestrictionModal(true);
                                          } else {
                                              setItemToToggle(zone); setShowStatusConfirm(true); 
                                          }
                                      }}
                                      className={`px-2.5 py-1 rounded-full text-[9px] font-black uppercase border cursor-pointer transition-all ${zone.is_active ? 'bg-brand-lime/10 text-brand-lime border-brand-lime/20 hover:bg-brand-lime hover:text-white' : 'bg-red-50 text-brand-red border-brand-red/20 hover:bg-brand-red hover:text-white'}`}>
                                      {zone.is_active ? 'Activo' : 'Inactivo'}
                                  </span>
                              </td>
                              <td className="px-8 py-5 text-right">
                                  <div className="flex justify-end gap-1.5">
                                      <button onClick={() => { setEditingZoneId(zone.id); setZoneForm({ ...zone, radius: Number(zone.radius), lat: Number(zone.lat), lng: Number(zone.lng), is_active: !!zone.is_active }); setShowModal(true); }} className="w-8 h-8 rounded-xl bg-slate-50 text-slate-400 hover:bg-brand-navy hover:text-white transition-all flex items-center justify-center"><i className="fas fa-edit text-xs"></i></button>
                                      <button onClick={() => initiateDelete(zone)} className="w-8 h-8 rounded-xl bg-red-50 text-brand-red hover:bg-brand-red hover:text-white transition-all flex items-center justify-center"><i className="fas fa-trash text-xs"></i></button>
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
                    <p className="text-[10px] font-black opacity-60 uppercase tracking-tighter">Zonas</p>
                    <p className="text-lg font-black mt-1">{totals.total}</p>
                </div>
                <div className="text-center">
                    <p className="text-[10px] font-black text-brand-lime uppercase tracking-tighter">Activas</p>
                    <p className="text-lg font-black mt-1 text-brand-lime">{totals.active}</p>
                </div>
                <div className="text-center">
                    <p className="text-[10px] font-black text-brand-red uppercase tracking-tighter">Inactivas</p>
                    <p className="text-lg font-black mt-1 text-brand-red">{totals.inactive}</p>
                </div>
                <div className="text-center">
                    <p className="text-[10px] font-black text-brand-cyan uppercase tracking-tighter leading-tight">Vínculos<br/><span className="text-[8px] opacity-60">(T / M)</span></p>
                    <p className="text-lg font-black mt-1 text-brand-cyan">{totals.shiftLinks} / {totals.attendanceLinks}</p>
                </div>
            </div>
        </div>
      </div>

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
          <div className="absolute inset-0 bg-brand-navy/60 backdrop-blur-sm" onClick={closeModal}></div>
          <div className="relative bg-white w-full max-w-6xl overflow-hidden flex flex-col rounded-[40px] shadow-2xl animate-in zoom-in">
            <div className="p-8 border-b border-slate-100 flex justify-between items-center">
                <h3 className="text-2xl font-bold text-brand-navy">{editingZoneId ? 'Editar Geocerca' : 'Nueva Geocerca'}</h3>
                <button onClick={closeModal} className="text-slate-400"><i className="fas fa-times"></i></button>
            </div>
            <form onSubmit={handleSaveZone} className="p-8 grid grid-cols-1 lg:grid-cols-2 gap-8 overflow-y-auto max-h-[75vh] custom-scrollbar">
                <div ref={mapRef} className="w-full min-h-[400px] bg-slate-100 rounded-3xl border border-slate-200"></div>
                <div className="space-y-6">
                    <div className="space-y-1">
                        <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Nombre</label>
                        <input required type="text" className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl outline-none focus:border-brand-cyan" value={zoneForm.name} onChange={e => setZoneForm({...zoneForm, name: e.target.value})} />
                    </div>
                    <div className="space-y-1">
                        <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Tipo</label>
                        <div className="flex bg-slate-100 p-1 rounded-xl gap-1">
                            {(['circle', 'rectangle'] as const).map(t => (
                                <button key={t} type="button" onClick={() => { setZoneForm(prev => ({ ...prev, zone_type: t })); updateShape(zoneForm.lat || 4.6, zoneForm.lng || -74.0, t); }} className={`flex-1 py-2 text-[10px] font-black uppercase rounded-lg transition-all ${zoneForm.zone_type === t ? 'bg-white text-brand-navy shadow-sm' : 'text-slate-400'}`}>{t === 'circle' ? 'Círculo' : 'Rectángulo'}</button>
                            ))}
                        </div>
                    </div>
                    {zoneForm.zone_type === 'circle' && (
                        <div className="space-y-1">
                            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Radio (Metros)</label>
                            <input type="number" className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl outline-none" value={zoneForm.radius} onChange={e => { const r = parseInt(e.target.value) || 0; setZoneForm({...zoneForm, radius: r}); if (currentShapeRef.current) currentShapeRef.current.setRadius(r); }} />
                        </div>
                    )}
                    
                    {editingZoneId && (
                        <div className="flex items-center justify-between p-4 bg-slate-50 rounded-[24px] border border-slate-100">
                            <div className="flex flex-col">
                                <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Estado Operativo</span>
                                <span className={`text-xs font-bold ${zoneForm.is_active ? 'text-brand-lime' : 'text-brand-red'}`}>
                                    {zoneForm.is_active ? 'Vigente' : 'Suspendida'}
                                </span>
                            </div>
                            <button 
                                type="button"
                                onClick={() => {
                                    const currentZone = zones.find(z => z.id === editingZoneId);
                                    if (zoneForm.is_active && currentZone?.shift_links > 0) {
                                        setRestrictionMessage(`No es posible inactivar la geocerca "${zoneForm.name}" desde este panel porque tiene ${currentZone.shift_links} turno(s) vinculados. \n\nPor seguridad operativa, debe desasociar la zona en el módulo de Turnos antes de cambiar su estado.`);
                                        setShowRestrictionModal(true);
                                    } else {
                                        setZoneForm({ ...zoneForm, is_active: !zoneForm.is_active });
                                    }
                                }}
                                className={`relative inline-flex h-7 w-12 items-center rounded-full transition-all duration-300 focus:outline-none shadow-inner ${zoneForm.is_active ? 'bg-brand-lime' : 'bg-slate-300'}`}
                            >
                                <span className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-md transition-all duration-300 ${zoneForm.is_active ? 'translate-x-6' : 'translate-x-1'}`} />
                            </button>
                        </div>
                    )}

                    <div className="flex gap-4 pt-4">
                        <button type="button" onClick={closeModal} className="flex-1 bg-brand-red text-white py-2.5 rounded-3xl font-bold shadow-lg text-sm transition-all hover:bg-red-700">Descartar</button>
                        <button type="submit" disabled={isSubmitting} className="flex-1 bg-brand-navy text-white py-2.5 rounded-3xl font-bold shadow-xl hover:bg-brand-cyan flex items-center justify-center gap-3 text-sm transition-all">
                            {isSubmitting ? <i className="fas fa-spinner animate-spin"></i> : (editingZoneId ? 'Actualizar' : 'Confirmar')}
                        </button>
                    </div>
                </div>
            </form>
          </div>
        </div>
      )}

      {showStatusConfirm && itemToToggle && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center px-4">
          <div className="absolute inset-0 bg-brand-navy/90 backdrop-blur-sm" onClick={() => setShowStatusConfirm(false)}></div>
          <div className="relative bg-white w-fit max-w-sm p-8 rounded-[40px] shadow-2xl animate-in zoom-in text-center h-fit">
            <div className={`w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-6 ${itemToToggle.is_active ? 'bg-red-50 text-brand-red' : 'bg-brand-lime/10 text-brand-lime'}`}>
              <i className={`fas ${itemToToggle.is_active ? 'fa-power-off' : 'fa-check-circle'} text-2xl`}></i>
            </div>
            <h3 className="text-xl font-bold text-brand-navy tracking-tight">¿Confirmar Cambio de Estado?</h3>
            <p className="text-slate-500 text-sm mt-2 leading-relaxed px-4">
              Está a punto de {itemToToggle.is_active ? 'inactivar' : 'activar'} la geocerca <span className="font-bold">{itemToToggle.name}</span>.
            </p>
            <div className="mt-8 flex gap-4">
              <button onClick={() => setShowStatusConfirm(false)} className="flex-1 bg-slate-100 text-slate-600 py-2.5 rounded-2xl font-bold transition-all text-sm">Cancelar</button>
              <button onClick={executeStatusToggle} disabled={isSubmitting} className={`flex-1 text-white py-2.5 rounded-2xl font-bold shadow-lg flex items-center justify-center gap-2 transition-all text-sm ${itemToToggle.is_active ? 'bg-brand-red hover:bg-red-700' : 'bg-brand-navy hover:bg-brand-cyan'}`}>
                {isSubmitting ? <i className="fas fa-spinner animate-spin"></i> : 'Confirmar'}
              </button>
            </div>
          </div>
        </div>
      )}

      {showDeleteConfirm && itemToDelete && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center px-4">
          <div className="absolute inset-0 bg-brand-navy/90 backdrop-blur-sm" onClick={() => setShowDeleteConfirm(false)}></div>
          <div className="relative bg-white w-fit min-w-[320px] max-w-sm p-8 rounded-[40px] shadow-2xl text-center h-fit animate-in zoom-in">
            <div className="w-16 h-16 bg-red-50 text-brand-red rounded-full flex items-center justify-center mx-auto mb-6"><i className="fas fa-trash text-2xl"></i></div>
            <h3 className="text-xl font-bold text-brand-navy">¿Eliminar Geocerca?</h3>
            <p className="text-slate-500 text-sm mt-2 px-6">Borrar permanentemente <span className="font-bold">{itemToDelete.name}</span>. Esta acción validará dependencias existentes.</p>
            <div className="mt-8 flex gap-4 px-6">
              <button onClick={() => setShowDeleteConfirm(false)} className="flex-1 bg-slate-100 py-2.5 rounded-2xl font-bold text-sm">No</button>
              <button onClick={async () => { 
                  setIsSubmitting(true); 
                  try { 
                    await api.shifts.deleteZone(itemToDelete.id); 
                    setShowDeleteConfirm(false); 
                    fetchData(); 
                  } catch(e: any) { 
                    const msg = e.message || 'Error al eliminar';
                    if (msg.includes('Restricción') || msg.includes('referencias') || msg.includes('vinculados')) {
                        setRestrictionMessage(msg);
                        setShowRestrictionModal(true);
                        setShowDeleteConfirm(false);
                    } else {
                        alert(msg);
                    }
                  } finally { 
                    setIsSubmitting(false); 
                  } 
              }} disabled={isSubmitting} className="flex-1 bg-brand-red text-white py-2.5 rounded-2xl font-bold transition-all text-sm shadow-lg">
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

export default ShiftsZones;