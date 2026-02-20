
import React, { useState, useEffect } from 'react';
import { api } from '../services/api';

interface SettingsProps {
  tenantId: string;
}

const Settings: React.FC<SettingsProps> = ({ tenantId }) => {
  const [activeTab, setActiveTab] = useState<'general' | 'tolerances' | 'security'>('general');
  const [loading, setLoading] = useState(false);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [expandedLogId, setExpandedLogId] = useState<string | null>(null);
  const [settings, setSettings] = useState({
    nightShiftStart: '21:00',
    nightShiftEnd: '06:00',
    sundayLimit: 16,
    autoRounding: true,
    travelTolerance: 15,
    roundingMinutes: 'none'
  });

  useEffect(() => {
    const fetchSettings = async () => {
        try {
            const company = await api.companies.getMe();
            if (company.settings) {
                setSettings(prev => ({ ...prev, ...company.settings }));
            }
        } catch (err) {
            console.error("Error cargando configuración", err);
        }
    };
    fetchSettings();
  }, [tenantId]);

  useEffect(() => {
    if (activeTab === 'security') {
      const fetchLogs = async () => {
        setLoading(true);
        try {
          const logs = await api.reports.getAuditLogs();
          const parsedLogs = logs.map((l: any) => ({
            ...l,
            details: typeof l.details === 'string' ? JSON.parse(l.details) : l.details
          }));
          setAuditLogs(parsedLogs);
        } catch (err) {
          console.error(err);
        } finally {
          setLoading(false);
        }
      };
      fetchLogs();
    }
  }, [activeTab]);

  const handleSave = async () => {
      setLoading(true);
      try {
          await api.companies.updateSettings(settings);
          alert('Configuración aplicada correctamente a toda la organización.');
      } catch (err) {
          alert('Error al guardar la configuración global.');
      } finally {
          setLoading(false);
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

  return (
    <div className="max-w-5xl mx-auto space-y-8 pb-12 animate-in fade-in duration-500">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-brand-navy">Configuración Global</h2>
          <p className="text-slate-500">Reglas de negocio, seguridad y parámetros operativos.</p>
        </div>
        <div className="flex bg-white p-1 rounded-2xl border border-slate-200 w-fit">
          <button 
            onClick={() => setActiveTab('general')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${activeTab === 'general' ? 'bg-brand-navy text-white shadow-lg' : 'text-slate-500'}`}
          >
            General
          </button>
          <button 
            onClick={() => setActiveTab('tolerances')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${activeTab === 'tolerances' ? 'bg-brand-navy text-white shadow-lg' : 'text-slate-500'}`}
          >
            Tolerancias
          </button>
          <button 
            onClick={() => setActiveTab('security')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${activeTab === 'security' ? 'bg-brand-navy text-white shadow-lg' : 'text-slate-500'}`}
          >
            Seguridad
          </button>
        </div>
      </div>

      <div className="bg-white rounded-[32px] border border-slate-200 overflow-hidden shadow-sm">
        {activeTab === 'general' && (
          <div className="p-8 space-y-8">
            <h3 className="text-lg font-bold flex items-center gap-3 text-brand-navy">
              <i className="fas fa-moon text-brand-cyan"></i> Horarios de Recargo
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <div className="space-y-4">
                <label className="block text-xs font-bold text-slate-400 uppercase">Inicio Jornada Nocturna</label>
                <input type="time" className="w-full px-4 py-4 bg-slate-50 border border-slate-200 rounded-xl outline-none" 
                   value={settings.nightShiftStart} onChange={e => setSettings({...settings, nightShiftStart: e.target.value})} />
              </div>
              <div className="space-y-4">
                <label className="block text-xs font-bold text-slate-400 uppercase">Fin Jornada Nocturna</label>
                <input type="time" className="w-full px-4 py-4 bg-slate-50 border border-slate-200 rounded-xl outline-none" 
                   value={settings.nightShiftEnd} onChange={e => setSettings({...settings, nightShiftEnd: e.target.value})} />
              </div>
            </div>
          </div>
        )}

        {activeTab === 'tolerances' && (
          <div className="p-8 space-y-8">
            <h3 className="text-lg font-bold flex items-center gap-3 text-brand-navy">
              <i className="fas fa-hourglass-half text-brand-red"></i> Márgenes de Error
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <div className="space-y-4">
                <label className="block text-xs font-bold text-slate-400 uppercase">Margen de Recorrido (min)</label>
                <div className="flex items-center gap-4">
                  <input type="range" min="1" max="60" className="flex-1 accent-brand-navy" 
                      value={settings.travelTolerance} onChange={e => setSettings({...settings, travelTolerance: parseInt(e.target.value)})} />
                  <span className="font-black text-brand-cyan bg-brand-cyan/10 px-3 py-1 rounded-lg">{settings.travelTolerance}m</span>
                </div>
              </div>
              <div className="space-y-4">
                <label className="block text-xs font-bold text-slate-400 uppercase">Redondeo Automático</label>
                <select className="w-full px-4 py-4 bg-slate-50 border border-slate-200 rounded-xl outline-none"
                   value={settings.roundingMinutes} onChange={e => setSettings({...settings, roundingMinutes: e.target.value})}>
                  <option value="none">Desactivado</option>
                  <option value="5">A los 5 minutos</option>
                  <option value="15">A los 15 minutos</option>
                </select>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'security' && (
          <div className="p-0">
            <div className="p-8 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h3 className="text-lg font-bold text-brand-navy">Registro de Auditoría Global</h3>
                <p className="text-xs text-slate-400">Trazabilidad completa de acciones administrativas e intentos de acceso.</p>
              </div>
              <i className="fas fa-shield-alt text-brand-cyan text-2xl"></i>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className="bg-slate-50 text-[10px] font-bold uppercase text-slate-500">
                  <tr>
                    <th className="px-6 py-4">Sello de Tiempo</th>
                    <th className="px-6 py-4">Evento</th>
                    <th className="px-6 py-4">Módulo</th>
                    <th className="px-6 py-4 text-right">Acción</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {loading ? (
                    <tr>
                      <td colSpan={4} className="p-20 text-center">
                        <div className="flex flex-col items-center gap-3">
                          <i className="fas fa-spinner animate-spin text-brand-cyan text-2xl"></i>
                          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Consultando registros de seguridad...</p>
                        </div>
                      </td>
                    </tr>
                  ) : auditLogs.length === 0 ? (
                    <tr><td colSpan={4} className="p-12 text-center text-slate-400">No se encontraron logs recientes.</td></tr>
                  ) : (
                    auditLogs.map((log) => (
                      <React.Fragment key={log.id}>
                        <tr className={`hover:bg-slate-50/50 transition-colors ${expandedLogId === log.id ? 'bg-slate-50' : ''}`}>
                          <td className="px-6 py-4 text-xs font-medium text-slate-600">
                            {new Date(log.createdAt).toLocaleString()}
                          </td>
                          <td className="px-6 py-4">
                            <span className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase ${
                              log.action.includes('SUCCESS') || log.action === 'CREATE' ? 'bg-brand-lime/10 text-brand-lime' : 
                              log.action.includes('FAILED') || log.action === 'DELETE' ? 'bg-brand-red/10 text-brand-red' : 
                              'bg-brand-cyan/10 text-brand-cyan'
                            }`}>
                              {log.action}
                            </span>
                          </td>
                          <td className="px-6 py-4 text-xs font-bold text-brand-navy">
                            {log.entity || 'Sistema'}
                          </td>
                          <td className="px-6 py-4 text-right">
                            {log.details ? (
                              <button 
                                onClick={() => setExpandedLogId(expandedLogId === log.id ? null : log.id)}
                                className="text-[9px] font-black uppercase px-3 py-1 bg-brand-navy/5 text-brand-navy hover:bg-brand-navy hover:text-white rounded-lg transition-all"
                              >
                                {expandedLogId === log.id ? 'Ocultar' : 'Ver Detalles'}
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
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {(activeTab === 'general' || activeTab === 'tolerances') && (
          <div className="p-8 bg-slate-50/50 flex gap-4">
            <button className="flex-1 bg-brand-red text-white py-2.5 rounded-3xl font-bold shadow-lg shadow-brand-red/10 hover:bg-red-700 transition-all">Restaurar Parámetros</button>
            <button onClick={handleSave} disabled={loading} className="flex-1 bg-brand-navy text-white py-2.5 rounded-3xl font-bold hover:bg-brand-cyan shadow-xl disabled:opacity-50 transition-all">
              {loading ? <i className="fas fa-spinner animate-spin"></i> : 'Aplicar Cambios'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default Settings;
