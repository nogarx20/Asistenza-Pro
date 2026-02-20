import React, { useState, useEffect } from 'react';
import { api } from '../services/api';

const Companies: React.FC<{ tenantId: string }> = ({ tenantId }) => {
  const [companies, setCompanies] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [itemToDelete, setItemToDelete] = useState<any>(null);

  // Nuevos estados para filtros tipo Tab
  const [statusTab, setStatusTab] = useState<'All' | 'Active' | 'Inactive'>('All');
  const [planTab, setPlanTab] = useState<'All' | 'Basic' | 'Pro' | 'Enterprise'>('All');

  const [formData, setFormData] = useState({
    id: '', name: '', tax_id: '', plan: 'Basic', status: 'Active'
  });

  const fetchCompanies = async () => {
    setLoading(true);
    try {
      const data = await api.companies.list();
      setCompanies(data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCompanies();
  }, [tenantId]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      if (formData.id) await api.companies.update(formData.id, formData);
      else await api.companies.create(formData);
      setShowModal(false);
      fetchCompanies();
    } catch (err: any) {
      alert(err.message || 'Error al procesar solicitud');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!itemToDelete) return;
    setIsSubmitting(true);
    try {
      await api.companies.delete(itemToDelete.id);
      setShowDeleteConfirm(false);
      setItemToDelete(null);
      fetchCompanies();
    } catch (err: any) {
      alert(err.message || 'Error al eliminar');
    } finally {
      setIsSubmitting(false);
    }
  };

  const openForm = (company?: any) => {
    if (company) setFormData(company);
    else setFormData({ id: '', name: '', tax_id: '', plan: 'Basic', status: 'Active' });
    setShowModal(true);
  };

  // Lógica de filtrado combinada
  const filtered = companies.filter(c => {
    const matchesSearch = c.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
                         c.tax_id.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = statusTab === 'All' || c.status === statusTab;
    const matchesPlan = planTab === 'All' || c.plan === planTab;
    
    return matchesSearch && matchesStatus && matchesPlan;
  });

  return (
    <div className="space-y-6 animate-in fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-brand-navy">Gestión de Organizaciones</h2>
          <p className="text-slate-500 text-sm">Control centralizado de clientes y planes SaaS.</p>
        </div>
        <button onClick={() => openForm()} className="bg-brand-navy text-white px-8 py-2.5 rounded-2xl font-bold hover:bg-brand-cyan shadow-xl transition-all text-sm flex items-center gap-2">
            <i className="fas fa-plus-circle"></i> Nueva Empresa
        </button>
      </div>

      <div className="bg-white rounded-[32px] border border-slate-200 overflow-hidden shadow-sm">
        <div className="p-6 border-b border-slate-100 bg-slate-50/30 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
                {/* Buscador */}
                <div className="relative w-full sm:w-80">
                    <i className="fas fa-search absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 text-xs"></i>
                    <input type="text" placeholder="Buscar por nombre o NIT..." value={searchTerm} onChange={e => setSearchTerm(e.target.value)} className="w-full pl-10 pr-4 py-2.5 bg-white border border-slate-200 rounded-xl text-xs outline-none focus:border-brand-cyan shadow-sm" />
                </div>

                {/* Filtros tipo Tab */}
                <div className="flex flex-wrap gap-4">
                    {/* Tabs de Estado */}
                    <div className="flex bg-slate-100 p-1 rounded-xl border border-slate-200 shadow-inner h-fit">
                        <button onClick={() => setStatusTab('All')} className={`px-4 py-1.5 rounded-lg text-[10px] font-black uppercase transition-all ${statusTab === 'All' ? 'bg-white text-brand-navy shadow-sm' : 'text-slate-400'}`}>Todos</button>
                        <button onClick={() => setStatusTab('Active')} className={`px-4 py-1.5 rounded-lg text-[10px] font-black uppercase transition-all ${statusTab === 'Active' ? 'bg-brand-lime text-white shadow-md' : 'text-slate-400'}`}>Vigentes</button>
                        <button onClick={() => setStatusTab('Inactive')} className={`px-4 py-1.5 rounded-lg text-[10px] font-black uppercase transition-all ${statusTab === 'Inactive' ? 'bg-brand-red text-white shadow-md' : 'text-slate-400'}`}>Suspendidas</button>
                    </div>

                    {/* Tabs de Plan */}
                    <div className="flex bg-slate-100 p-1 rounded-xl border border-slate-200 shadow-inner h-fit">
                        <button onClick={() => setPlanTab('All')} className={`px-4 py-1.5 rounded-lg text-[10px] font-black uppercase transition-all ${planTab === 'All' ? 'bg-white text-brand-navy shadow-sm' : 'text-slate-400'}`}>Todos los Planes</button>
                        <button onClick={() => setPlanTab('Basic')} className={`px-4 py-1.5 rounded-lg text-[10px] font-black uppercase transition-all ${planTab === 'Basic' ? 'bg-slate-600 text-white shadow-md' : 'text-slate-400'}`}>Basic</button>
                        <button onClick={() => setPlanTab('Pro')} className={`px-4 py-1.5 rounded-lg text-[10px] font-black uppercase transition-all ${planTab === 'Pro' ? 'bg-brand-cyan text-white shadow-md' : 'text-slate-400'}`}>Pro</button>
                        <button onClick={() => setPlanTab('Enterprise')} className={`px-4 py-1.5 rounded-lg text-[10px] font-black uppercase transition-all ${planTab === 'Enterprise' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-400'}`}>Enterprise</button>
                    </div>
                </div>
            </div>
        </div>
        <div className="overflow-x-auto">
            <table className="w-full text-left">
                <thead className="bg-slate-50 text-[10px] font-bold uppercase text-slate-500 tracking-widest">
                    <tr>
                        <th className="px-8 py-5">Organización</th>
                        <th className="px-8 py-5">ID Fiscal (NIT)</th>
                        <th className="px-8 py-5">Plan Activo</th>
                        <th className="px-8 py-5">Estado</th>
                        <th className="px-8 py-5 text-right">Acciones</th>
                    </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                    {loading ? (
                        <tr><td colSpan={5} className="p-20 text-center"><i className="fas fa-spinner animate-spin text-brand-cyan text-3xl"></i></td></tr>
                    ) : filtered.length === 0 ? (
                        <tr><td colSpan={5} className="p-20 text-center text-slate-400 italic text-sm">No se encontraron resultados con los filtros aplicados.</td></tr>
                    ) : filtered.map(c => (
                        <tr key={c.id} className="hover:bg-slate-50/50 transition-colors group">
                            <td className="px-8 py-5">
                                <p className="font-bold text-brand-navy text-sm">{c.name}</p>
                                <p className="text-[10px] text-slate-400">Registrada el {new Date(c.createdAt).toLocaleDateString()}</p>
                            </td>
                            <td className="px-8 py-5 text-xs font-mono text-slate-600">{c.tax_id}</td>
                            <td className="px-8 py-5">
                                <span className={`px-3 py-1 rounded-full text-[9px] font-black uppercase ${
                                    c.plan === 'Enterprise' ? 'bg-indigo-100 text-indigo-700 border border-indigo-200' : 
                                    c.plan === 'Pro' ? 'bg-brand-cyan/10 text-brand-cyan border border-brand-cyan/20' : 'bg-slate-100 text-slate-600 border border-slate-200'
                                }`}>
                                    {c.plan}
                                </span>
                            </td>
                            <td className="px-8 py-5">
                                <span className={`px-3 py-1 rounded-full text-[9px] font-black uppercase ${
                                    c.status === 'Active' ? 'bg-brand-lime/10 text-brand-lime border border-brand-lime/20' : 'bg-red-50 text-brand-red border border-brand-red/20'
                                }`}>
                                    {c.status === 'Active' ? 'Vigente' : 'Suspendida'}
                                </span>
                            </td>
                            <td className="px-8 py-5 text-right">
                                <div className="flex justify-end gap-2">
                                    <button onClick={() => openForm(c)} className="w-8 h-8 rounded-xl bg-slate-50 text-slate-400 hover:bg-brand-navy hover:text-white transition-all flex items-center justify-center"><i className="fas fa-edit text-xs"></i></button>
                                    <button onClick={() => { setItemToDelete(c); setShowDeleteConfirm(true); }} className="w-8 h-8 rounded-xl bg-red-50 text-brand-red hover:bg-brand-red hover:text-white transition-all flex items-center justify-center"><i className="fas fa-trash text-xs"></i></button>
                                </div>
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
      </div>

      {showModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-brand-navy/70 backdrop-blur-md" onClick={() => setShowModal(false)}></div>
            <div className="relative bg-white w-full max-w-md rounded-[48px] shadow-2xl overflow-hidden animate-in zoom-in">
                <div className="p-8 border-b border-slate-100 bg-slate-50/50 flex justify-between items-center">
                    <h3 className="text-xl font-bold text-brand-navy">{formData.id ? 'Editar Organización' : 'Alta de Empresa'}</h3>
                    <button onClick={() => setShowModal(false)} className="text-slate-400"><i className="fas fa-times"></i></button>
                </div>
                <form onSubmit={handleSave} className="p-8 space-y-5">
                    <div className="space-y-1">
                        <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Razón Social</label>
                        <input required className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl outline-none focus:border-brand-cyan" value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} />
                    </div>
                    <div className="space-y-1">
                        <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">NIT / Identificación Fiscal</label>
                        <input required className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl outline-none" value={formData.tax_id} onChange={e => setFormData({...formData, tax_id: e.target.value})} />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-1">
                            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Plan Comercial</label>
                            <select className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl font-bold" value={formData.plan} onChange={e => setFormData({...formData, plan: e.target.value})}>
                                <option value="Basic">Basic</option>
                                <option value="Pro">Pro Edition</option>
                                <option value="Enterprise">Enterprise</option>
                            </select>
                        </div>
                        <div className="space-y-1">
                            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Estado Operativo</label>
                            <select className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl font-bold" value={formData.status} onChange={e => setFormData({...formData, status: e.target.value})}>
                                <option value="Active">Activo</option>
                                <option value="Inactive">Inactivo</option>
                            </select>
                        </div>
                    </div>
                    <div className="flex gap-4 pt-4">
                        <button type="button" onClick={() => setShowModal(false)} className="flex-1 bg-slate-100 text-slate-500 py-3 rounded-3xl font-bold text-sm">Descartar</button>
                        <button type="submit" disabled={isSubmitting} className="flex-[2] bg-brand-navy text-white py-3 rounded-3xl font-bold shadow-xl flex items-center justify-center gap-3">
                            {isSubmitting ? <i className="fas fa-spinner animate-spin"></i> : 'Confirmar Registro'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
      )}

      {showDeleteConfirm && itemToDelete && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-brand-navy/90 backdrop-blur-sm" onClick={() => setShowDeleteConfirm(false)}></div>
          <div className="relative bg-white w-full max-w-sm p-8 rounded-[40px] shadow-2xl text-center">
            <h3 className="text-xl font-bold text-brand-navy">¿Eliminar Empresa?</h3>
            <p className="text-slate-500 text-sm mt-2">Esta acción borrará permanentemente a <span className="font-bold">{itemToDelete.name}</span> y todos sus datos relacionados.</p>
            <div className="mt-8 flex gap-4">
              <button onClick={() => setShowDeleteConfirm(false)} className="flex-1 bg-slate-100 py-2.5 rounded-2xl font-bold">Cancelar</button>
              <button onClick={handleDelete} disabled={isSubmitting} className="flex-1 bg-brand-red text-white py-2.5 rounded-2xl font-bold">Eliminar</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Companies;