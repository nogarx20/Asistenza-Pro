
import React, { useState, useEffect } from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import { api } from '../services/api';

interface ReportsProps {
  tenantId: string;
}

const Reports: React.FC<ReportsProps> = ({ tenantId }) => {
  const [loading, setLoading] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [chartData, setChartData] = useState<any[]>([]);
  const [pieData, setPieData] = useState<any[]>([]);
  const [anomalies, setAnomalies] = useState<any[]>([]);

  const fetchReports = async () => {
    setLoading(true);
    try {
      const stats = await api.reports.getStats();
      setChartData(stats.chartData || []);
      setPieData(stats.pieData || []);
      setAnomalies([
        { id: 1, name: 'Carlos Ruiz', zone: 'Sede Principal', date: 'Hoy ' + new Date().toLocaleTimeString(), dist: 'Fuera de Radio' },
        { id: 2, name: 'Ana Beltrán', zone: 'Bodega Norte', date: 'Ayer 14:20', dist: 'Fuera de Radio' },
      ]);
    } catch (err) {
      console.error("Error en analítica", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReports();
  }, [tenantId]);

  const exportGeneralCSV = () => {
    if (chartData.length === 0) return;
    setIsExporting(true);
    
    setTimeout(() => {
        try {
            const headers = "Colaborador,Programado (Turnos),Ejecutado (Asistencias),Porcentaje Puntualidad\n";
            const rows = chartData.map(d => `${d.name},${d.programado},${d.ejecutado},${d.puntualidad}%`).join("\n");
            const blob = new Blob([headers + rows], { type: 'text/csv;charset=utf-8;' });
            const url = URL.createObjectURL(blob);
            const link = document.createElement("a");
            link.setAttribute("href", url);
            link.setAttribute("download", `Reporte_Consolidado_${new Date().toISOString().split('T')[0]}.csv`);
            link.click();
        } finally {
            setIsExporting(false);
        }
    }, 1500);
  };

  return (
    <div className="space-y-8 animate-in fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
        <div>
          <h2 className="text-2xl font-bold text-brand-navy tracking-tight">Analítica y Cumplimiento</h2>
          <p className="text-slate-500 text-sm">Monitoreo histórico de KPI operacionales y auditoría de perímetros.</p>
        </div>
        <div className="flex gap-3">
          <button 
            onClick={exportGeneralCSV} 
            disabled={isExporting || loading}
            className="bg-white border border-slate-200 text-brand-navy px-8 py-2.5 rounded-2xl font-bold flex items-center gap-3 hover:bg-slate-50 shadow-sm disabled:opacity-50"
          >
            {isExporting ? <i className="fas fa-spinner animate-spin"></i> : <i className="fas fa-file-export text-brand-cyan"></i>} 
            {isExporting ? 'Generando...' : 'Exportar Auditoría'}
          </button>
          <button 
            onClick={fetchReports} 
            disabled={loading}
            className="bg-brand-navy text-white px-8 py-2.5 rounded-2xl font-bold flex items-center gap-3 hover:bg-brand-cyan shadow-xl shadow-brand-navy/10 disabled:opacity-50"
          >
            <i className={`fas fa-sync-alt ${loading ? 'animate-spin' : ''}`}></i> 
            Sincronizar
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-8">
          <div className="bg-white p-10 rounded-[40px] border border-slate-200 shadow-sm relative overflow-hidden">
            <h3 className="font-bold text-brand-navy mb-10 flex items-center gap-4">
                <div className="w-10 h-10 bg-brand-navy/5 text-brand-navy rounded-xl flex items-center justify-center"><i className="fas fa-chart-column"></i></div>
                Desempeño Individual de Asistencia
            </h3>
            <div className="h-96 w-full">
              {loading ? (
                <div className="h-full flex flex-col items-center justify-center gap-4 text-slate-400">
                  <i className="fas fa-spinner animate-spin text-brand-cyan text-4xl"></i>
                  <p className="text-xs font-bold uppercase tracking-widest">Analizando registros de asistencia...</p>
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                      <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{fill: '#94a3b8', fontSize: 10}} />
                      <YAxis axisLine={false} tickLine={false} tick={{fill: '#94a3b8', fontSize: 10}} />
                      <Tooltip contentStyle={{borderRadius: '24px', border: 'none', boxShadow: '0 20px 25px -5px rgb(0 0 0 / 0.1)'}} />
                      <Legend verticalAlign="top" align="right" />
                      <Bar dataKey="programado" fill="#e2e8f0" radius={[12, 12, 0, 0]} name="Turnos" barSize={30} />
                      <Bar dataKey="ejecutado" fill="#00A3C4" radius={[12, 12, 0, 0]} name="Marcajes" barSize={30} />
                    </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Reports;
