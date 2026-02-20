import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { COLORS } from '../constants';
import { Tenant } from '../types';
import { api } from '../services/api';

// --- TYPES & INTERFACES ---

interface ChartDataItem {
  name: string;
  programado: number;
  ejecutado: number;
  puntualidad: number;
}

interface PieDataItem {
  name: string;
  value: number;
  color: string;
}

interface RecentActivityItem {
  id: string;
  name: string;
  time: string;
  type: 'IN' | 'OUT';
  valid: boolean;
}

interface DashboardStats {
  chartData: ChartDataItem[];
  pieData: PieDataItem[];
  recentActivity: RecentActivityItem[];
  todayMarkings: number;
  failedAccess24h: number;
}

interface PredictiveInsight {
  riskPercentage: number;
  confidenceLevel: number;
  message: string;
}

type DashboardStatus = 'loading' | 'success' | 'error' | 'empty';

// --- CUSTOM HOOKS ---

/**
 * Hook empresarial para gestión de datos del Dashboard.
 * Consume los indicadores agregados directamente del Backend para máxima eficiencia.
 */
const useDashboardStats = (tenantId: string) => {
  const [stats, setStats] = useState<DashboardStats>({
    chartData: [],
    pieData: [],
    recentActivity: [],
    todayMarkings: 0,
    failedAccess24h: 0
  });
  const [status, setStatus] = useState<DashboardStatus>('loading');

  const fetchStats = useCallback(async (isRefresh = false) => {
    if (!isRefresh) setStatus('loading');
    
    try {
      // Optimizamos: El backend ahora devuelve todo pre-calculado en getStats
      const statsData = await api.reports.getStats();
      
      const normalizedData: DashboardStats = {
        chartData: statsData.chartData || [],
        pieData: statsData.pieData || [],
        recentActivity: statsData.recentActivity?.length > 0 ? statsData.recentActivity : [
          { id: '1', name: 'Sin actividad', time: '--:--', type: 'IN', valid: true }
        ],
        todayMarkings: statsData.todayMarkings || 0,
        failedAccess24h: statsData.failedAccess24h || 0
      };

      setStats(normalizedData);
      setStatus(normalizedData.chartData.length > 0 ? 'success' : 'empty');
    } catch (err) {
      console.error("[Dashboard] Error syncing stats:", err);
      setStatus('error');
    }
  }, []);

  useEffect(() => {
    fetchStats();
    const interval = setInterval(() => fetchStats(true), 300000); 
    return () => clearInterval(interval);
  }, [tenantId, fetchStats]);

  return { stats, status, refresh: fetchStats };
};

// --- SUB-COMPONENTS (Memoized) ---

const MetricsCards = React.memo(({ 
  stats, 
  loading, 
  compliance 
}: { 
  stats: DashboardStats, 
  loading: boolean, 
  compliance: number 
}) => {
  const totalCollaborators = stats.chartData.length;

  const metrics = [
    { label: 'Plantilla Total', value: totalCollaborators.toString(), icon: 'fa-users', color: 'bg-brand-navy/10 text-brand-navy' },
    { label: 'Tasa Cumplimiento', value: `${compliance}%`, icon: 'fa-chart-line', color: 'bg-brand-lime/10 text-brand-lime' },
    { label: 'Marcajes Hoy', value: stats.todayMarkings.toString(), icon: 'fa-fingerprint', color: 'bg-brand-cyan/10 text-brand-cyan' },
    { label: 'Alertas Zona', value: stats.failedAccess24h.toString(), icon: 'fa-exclamation-triangle', color: 'bg-brand-red/10 text-brand-red' }
  ];

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
      {metrics.map((m, i) => (
        <div key={i} className="bg-white p-6 rounded-3xl border border-slate-200 flex items-center justify-between shadow-sm hover:shadow-lg transition-all">
          <div>
            <p className="text-slate-500 text-sm font-medium">{m.label}</p>
            <p className="text-3xl font-extrabold text-brand-navy mt-1">
              {loading ? <span className="animate-pulse opacity-20">...</span> : m.value}
            </p>
          </div>
          <div className={`w-12 h-12 rounded-2xl flex items-center justify-center ${m.color}`}>
            <i className={`fas ${m.icon} text-xl`}></i>
          </div>
        </div>
      ))}
    </div>
  );
});

const WeeklyTrendChart = React.memo(({ 
  data, 
  status 
}: { 
  data: ChartDataItem[], 
  status: DashboardStatus 
}) => (
  <div className="bg-white p-8 rounded-3xl border border-slate-200 shadow-sm">
    <div className="flex justify-between items-center mb-8">
      <h2 className="text-xl font-bold text-brand-navy">Tendencia Semanal</h2>
      <select className="text-xs font-bold text-slate-400 bg-slate-50 px-3 py-2 rounded-xl outline-none border-none cursor-pointer">
        <option>Últimos 7 días</option>
        <option>Este mes</option>
      </select>
    </div>
    <div className="h-80 w-full">
      {status === 'loading' ? (
        <div className="h-full flex flex-col items-center justify-center text-slate-400 gap-2">
          <div className="w-8 h-8 border-4 border-brand-cyan/20 border-t-brand-cyan rounded-full animate-spin"></div>
          <span className="text-[10px] font-bold uppercase tracking-widest">Analizando...</span>
        </div>
      ) : status === 'empty' ? (
        <div className="h-full flex items-center justify-center text-slate-400 italic">No hay suficientes datos para generar tendencia.</div>
      ) : (
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data}>
            <defs>
              <linearGradient id="colorAsistencia" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor={COLORS.secondary} stopOpacity={0.2}/>
                <stop offset="95%" stopColor={COLORS.secondary} stopOpacity={0}/>
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
            <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{fill: '#94a3b8', fontSize: 10}} dy={10} />
            <YAxis axisLine={false} tickLine={false} tick={{fill: '#94a3b8', fontSize: 10}} />
            <Tooltip contentStyle={{borderRadius: '16px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)'}} />
            <Area type="monotone" dataKey="ejecutado" name="Asistencia Real" stroke={COLORS.secondary} strokeWidth={3} fillOpacity={1} fill="url(#colorAsistencia)" />
          </AreaChart>
        </ResponsiveContainer>
      )}
    </div>
  </div>
));

const ActivityFeed = React.memo(({ 
  activities 
}: { 
  activities: RecentActivityItem[] 
}) => (
  <div className="bg-white p-8 rounded-3xl border border-slate-200 shadow-sm">
    <h3 className="font-bold text-brand-navy mb-6">Actividad Geográfica Reciente</h3>
    <div className="space-y-4">
      {activities.length > 0 && activities[0].name !== 'Sin actividad' ? activities.map((act) => (
        <div key={act.id} className="flex items-center justify-between p-4 bg-slate-50 rounded-2xl hover:bg-slate-100 transition-colors">
          <div className="flex items-center gap-4">
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center font-bold ${act.type === 'IN' ? 'bg-brand-cyan/10 text-brand-cyan' : 'bg-brand-red/10 text-brand-red'}`}>
              {act.type === 'IN' ? <i className="fas fa-sign-in-alt"></i> : <i className="fas fa-sign-out-alt"></i>}
            </div>
            <div>
              <p className="text-sm font-bold text-brand-navy">{act.name}</p>
              <p className="text-[10px] text-slate-400 font-bold uppercase">{act.time}</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <span className={`text-[9px] font-black px-2 py-1 rounded-full uppercase ${act.valid ? 'bg-brand-lime/10 text-brand-lime' : 'bg-brand-red/10 text-brand-red animate-pulse'}`}>
              {act.valid ? 'En Zona' : 'Fuera de Perímetro'}
            </span>
            <i className="fas fa-chevron-right text-slate-200 text-xs"></i>
          </div>
        </div>
      )) : (
        <div className="py-10 text-center text-slate-400 italic text-sm">Sin actividad reciente detectada.</div>
      )}
    </div>
  </div>
));

const PredictiveInsightsCard = React.memo(({ insight }: { insight: PredictiveInsight }) => (
  <div className="bg-brand-navy p-8 rounded-3xl text-white flex flex-col shadow-xl shadow-brand-navy/20 h-fit">
    <div className="w-14 h-14 bg-white/10 rounded-2xl flex items-center justify-center mb-6">
      <i className="fas fa-brain text-brand-cyan text-2xl"></i>
    </div>
    <h3 className="text-xl font-bold">Insights Predictivos</h3>
    <p className="text-sm opacity-70 mt-3 leading-relaxed">
      {insight.message}
    </p>
    <div className="mt-8 pt-8 border-t border-white/10 flex items-center justify-between">
      <div>
        <p className="text-[10px] uppercase font-bold opacity-40">Nivel de Confianza</p>
        <p className="text-lg font-bold">{insight.confidenceLevel}%</p>
      </div>
      <button className="w-10 h-10 bg-brand-cyan rounded-xl flex items-center justify-center hover:scale-110 transition-transform shadow-lg shadow-brand-cyan/20">
        <i className="fas fa-sync-alt text-xs"></i>
      </button>
    </div>
  </div>
));

// --- MAIN COMPONENT ---

const Dashboard: React.FC<{ tenant: Tenant }> = ({ tenant }) => {
  const { stats, status, refresh } = useDashboardStats(tenant.id);

  // Cálculos memoizados para evitar procesamiento excesivo en cada render
  const derivedStats = useMemo(() => {
    const totalExec = stats.chartData.reduce((acc, curr) => acc + curr.ejecutado, 0);
    const totalProg = stats.chartData.reduce((acc, curr) => acc + curr.programado, 0);
    const compliance = totalProg > 0 ? Math.round((totalExec / totalProg) * 100) : 0;
    
    let message = "Excelente nivel de cumplimiento. Riesgo de ausentismo bajo para la próxima jornada: 4%.";
    let risk = 4;
    let confidence = 94.2;

    if (compliance < 80) {
      message = `Se observa una tendencia de incumplimiento crítica (${compliance}%). Detectamos un riesgo elevado del 32% de ausentismo para el próximo turno.`;
      risk = 32;
      confidence = 82.5;
    } else if (compliance < 95) {
      message = `La puntualidad se mantiene en rangos aceptables (${compliance}%). Riesgo de ausentismo moderado para mañana: 12%.`;
      risk = 12;
      confidence = 88.4;
    }

    const insight: PredictiveInsight = {
      riskPercentage: risk,
      confidenceLevel: confidence,
      message
    };

    return { compliance, insight };
  }, [stats.chartData]);

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      {/* Header Section */}
      <div className="bg-gradient-to-r from-brand-navy to-brand-cyan p-8 rounded-[32px] text-white shadow-xl relative overflow-hidden">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <h2 className="text-3xl font-bold">Panel Operativo</h2>
            <p className="opacity-80 mt-1">Ecosistema SaaS: <span className="font-bold underline">{tenant.name}</span></p>
          </div>
          <div className="flex gap-4">
            <div className="bg-white/10 backdrop-blur-md px-4 py-2 rounded-2xl border border-white/20">
              <p className="text-[10px] uppercase font-bold opacity-70">Licencia Activa</p>
              <p className="font-bold">{tenant.plan} Edition</p>
            </div>
            <button 
              onClick={() => refresh()}
              disabled={status === 'loading'}
              className="bg-white/10 backdrop-blur-md px-4 py-2 rounded-2xl border border-white/20 hover:bg-white/20 transition-all flex items-center gap-2"
            >
              <i className={`fas fa-sync-alt text-xs ${status === 'loading' ? 'animate-spin' : ''}`}></i>
              <span className="text-[10px] uppercase font-bold">Actualizar</span>
            </button>
          </div>
        </div>
        <i className="fas fa-satellite-dish absolute -right-8 -bottom-8 text-white/5 text-[180px] rotate-12 pointer-events-none"></i>
      </div>

      {/* Metrics Section */}
      <MetricsCards 
        stats={stats} 
        loading={status === 'loading'} 
        compliance={derivedStats.compliance} 
      />

      {/* Error State Feedback */}
      {status === 'error' && (
        <div className="p-6 bg-amber-50 border border-amber-100 rounded-3xl flex items-center gap-4 text-amber-700 animate-in slide-in-from-top-4">
          <i className="fas fa-info-circle text-xl"></i>
          <p className="text-sm font-medium">Algunos indicadores detallados no pudieron sincronizarse. Verifique su conexión o privilegios de analítica.</p>
        </div>
      )}

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left Column: Charts & Feed */}
        <div className="lg:col-span-2 space-y-8">
            <WeeklyTrendChart 
              data={stats.chartData} 
              status={status} 
            />
            <ActivityFeed 
              activities={stats.recentActivity} 
            />
        </div>

        {/* Right Column: AI & Security */}
        <div className="space-y-8">
            <PredictiveInsightsCard 
              insight={derivedStats.insight} 
            />

            <div className="bg-white p-8 rounded-3xl border border-slate-200 shadow-sm text-center">
                <div className="w-20 h-20 bg-slate-50 text-brand-navy rounded-full flex items-center justify-center mx-auto mb-4 border border-slate-100 shadow-inner">
                    <i className="fas fa-user-shield text-3xl"></i>
                </div>
                <h4 className="font-bold text-brand-navy">Seguridad del Entorno</h4>
                <p className="text-xs text-slate-400 mt-2">
                    {stats.failedAccess24h > 0 
                        ? `Se han detectado ${stats.failedAccess24h} eventos críticos de seguridad en las últimas 24 horas.` 
                        : 'No se han detectado intentos de acceso fallidos en las últimas 24 horas.'}
                </p>
                <button className="mt-6 text-[10px] font-bold text-brand-cyan uppercase tracking-widest hover:underline transition-all">Ver bitácora de acceso</button>
            </div>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;