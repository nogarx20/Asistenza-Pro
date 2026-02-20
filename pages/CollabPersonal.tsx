import React, { useState, useEffect, useRef } from 'react';
import { api } from '../services/api';
import * as faceapi from 'face-api.js';

interface CollabPersonalProps {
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

const CollabPersonal: React.FC<CollabPersonalProps> = ({ tenantId, userPermissions }) => {
  const [collaborators, setCollaborators] = useState<any[]>([]);
  const [costCenters, setCostCenters] = useState<any[]>([]);
  const [positions, setPositions] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [showPass, setShowPass] = useState(false);
  
  // Vista activa: 'table' (predeterminada para pantallas grandes) o 'cards'
  const [viewMode, setViewMode] = useState<'table' | 'cards'>(window.innerWidth >= 1024 ? 'table' : 'cards');
  
  // Biometría - Huellas
  const [modelsLoaded, setModelsLoaded] = useState(false);
  const [showFingerModal, setShowFingerModal] = useState(false);
  const [selectedCollabForFinger, setSelectedCollabForFinger] = useState<any>(null);
  const [registeredFingers, setRegisteredFingers] = useState<any[]>([]);
  const [scanningDevices, setScanningDevices] = useState(false);
  const [foundDevices, setFoundDevices] = useState<any[]>([
    { id: 'dev_01', name: 'DigitalPersona 4500', type: 'local' },
    { id: 'dev_02', name: 'ZKTeco SLK20R', type: 'local' }
  ]);
  const [selectedDevice, setSelectedDevice] = useState<any>(null);
  const [fingerEnrollStep, setFingerEnrollStep] = useState<'device_select' | 'finger_map' | 'scanning' | 'success'>('device_select');
  const [selectedFingerForEnroll, setSelectedFingerForEnroll] = useState<string | null>(null);

  const fingerNames = [
    'Pulgar Izquierdo', 'Índice Izquierdo', 'Medio Izquierdo', 'Anular Izquierdo', 'Meñique Izquierdo',
    'Pulgar Derecho', 'Índice Derecho', 'Medio Derecho', 'Anular Derecho', 'Meñique Derecho'
  ];

  // PIN
  const [showPinModal, setShowPinModal] = useState(false);
  const [selectedCollabForPin, setSelectedCollabForPin] = useState<any>(null);
  const [pinValue, setPinValue] = useState('');

  // Filtros
  const [collabFilter, setCollabFilter] = useState('');
  const [contractFilter, setContractFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | 'Active' | 'Inactive'>('All');

  // Modales
  const [showCollabModal, setShowCollabModal] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [showStatusConfirm, setShowStatusConfirm] = useState(false);
  const [showContractInfoModal, setShowContractInfoModal] = useState(false);
  const [showContractAddModal, setShowContractAddModal] = useState(false);
  const [collabToToggle, setCollabToToggle] = useState<any>(null);
  const [selectedCollabForContract, setSelectedCollabForContract] = useState<any>(null);
  const [catalogToDelete, setCatalogToDelete] = useState<{id: string, name: string, type: 'collaborator' | 'finger'} | null>(null);
  const [showRestrictionModal, setShowRestrictionModal] = useState(false);
  const [restrictionMessage, setRestrictionMessage] = useState('');

  // FaceID
  const [showFaceIdModal, setShowFaceIdModal] = useState(false);
  const [faceIdStep, setFaceIdStep] = useState<'camera' | 'scanning' | 'success' | 'error'>('camera');
  const [faceIdMode, setFaceIdMode] = useState<'enroll' | 'verify'>('enroll');
  const [selectedCollabForId, setSelectedCollabForId] = useState<any>(null);
  const [idError, setIdError] = useState('');
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [formData, setFormData] = useState({
    id: '', identification: '', first_name: '', last_name: '', email: '', phone: '',
    address: '', gender: 'M', birth_date: '', username: '', password: '', is_active: true, photo: '', pin: ''
  });

  const [contractFormData, setContractFormData] = useState({
    id: '', collaborator_id: '', cost_center_id: '', start_date: '', end_date: '',
    position_name: '', contract_type: 'Legal' as 'Legal' | 'Convencional', weekly_hours: 48, 
    working_days: 'L,M,X,J,V,S', rest_days: 'D', generates_overtime: true, status: 'Activo',
    discount_lunch: true
  });

  const canManage = userPermissions.includes('collaborators.create');

  const fetchData = async () => {
    setLoading(true);
    try {
      const [collabs, ccs, pos] = await Promise.all([
        api.collaborators.list(),
        api.collaborators.listCostCenters(),
        api.collaborators.listPositions()
      ]);
      setCollaborators(collabs);
      setCostCenters(ccs);
      setPositions(pos);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
    const loadModels = async () => {
      try {
        const MODEL_URL = 'https://raw.githubusercontent.com/justadudewhohacks/face-api.js/master/weights';
        await Promise.all([
          faceapi.loadSsdMobilenetv1Model(MODEL_URL),
          faceapi.loadFaceLandmarkModel(MODEL_URL),
          faceapi.loadFaceRecognitionModel(MODEL_URL)
        ]);
        setModelsLoaded(true);
      } catch (err) { console.error(err); }
    };
    loadModels();
  }, [tenantId]);

  const handleApiError = (err: any) => {
    const msg = err.message || 'Error en la operación';
    const isRestriction = msg.toLowerCase().includes('restricción') || 
                          msg.toLowerCase().includes('dependencias') || 
                          msg.toLowerCase().includes('denegada') ||
                          msg.toLowerCase().includes('integridad') ||
                          msg.toLowerCase().includes('vinculados');

    if (msg.toLowerCase().includes('insuficientes') || msg.includes('403')) {
      setRestrictionMessage(`Acceso Denegado: Su perfil no cuenta con los permisos necesarios.`);
      setShowRestrictionModal(true);
    } else if (isRestriction) {
      setRestrictionMessage(msg);
      setShowRestrictionModal(true);
    } else {
      alert(msg);
    }
  };

  const openCollabForm = (collab?: any) => {
    if (collab) setFormData({ 
      ...collab, 
      birth_date: collab.birth_date ? collab.birth_date.split('T')[0] : '', 
      is_active: !!collab.is_active,
      password: '' 
    });
    else setFormData({ id: '', identification: '', first_name: '', last_name: '', email: '', phone: '', address: '', gender: 'M', birth_date: '', username: '', password: '', is_active: true, photo: '', pin: '' });
    setShowCollabModal(true);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploading(true);
    try {
      const res = await api.files.upload(file);
      setFormData(prev => ({ ...prev, photo: res.url }));
    } catch (err: any) {
      handleApiError(err);
    } finally {
      setIsUploading(false);
    }
  };

  const handleSaveCollaborator = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      if (formData.id) await api.collaborators.update(formData.id, formData);
      else await api.collaborators.create(formData);
      setShowCollabModal(false);
      fetchData();
    } catch (err: any) { 
        handleApiError(err); 
    } finally { 
        setIsSubmitting(false); 
    }
  };

  const openPinModal = (collab: any) => {
    setSelectedCollabForPin(collab);
    setPinValue(collab.pin || '');
    setShowPinModal(true);
  };

  const handleSavePin = async () => {
    if (pinValue && (pinValue.length < 4 || pinValue.length > 10)) {
      alert("El PIN debe tener entre 4 y 10 dígitos.");
      return;
    }
    setIsSubmitting(true);
    try {
      await api.collaborators.update(selectedCollabForPin.id, { ...selectedCollabForPin, pin: pinValue || null });
      setShowPinModal(false);
      fetchData();
    } catch (err: any) { 
        handleApiError(err); 
    } finally { 
        setIsSubmitting(false); 
    }
  };

  const openFaceIdModal = async (collab: any) => {
    if (!modelsLoaded) { alert("Iniciando biometría..."); return; }
    setSelectedCollabForId(collab);
    setFaceIdStep('camera');
    setFaceIdMode('enroll');
    setShowFaceIdModal(true);
    setTimeout(() => startCamera(), 150);
  };

  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' } });
      streamRef.current = stream;
      if (videoRef.current) { videoRef.current.srcObject = stream; await videoRef.current.play(); }
    } catch (err) { alert("Error cámara"); setShowFaceIdModal(false); }
  };

  const stopCamera = () => {
    if (streamRef.current) { streamRef.current.getTracks().forEach(t => t.stop()); streamRef.current = null; }
  };

  const closeFaceId = () => {
    stopCamera();
    setShowFaceIdModal(false);
    setIdError('');
  };

  const processBiometricAction = async () => {
    if (!videoRef.current) return;
    setFaceIdStep('scanning');
    try {
      const d = await faceapi.detectSingleFace(videoRef.current).withFaceLandmarks().withFaceDescriptor();
      if (!d) throw new Error("Rostro no detectado.");
      await api.biometrics.enroll(selectedCollabForId.id, Array.from(d.descriptor));
      setFaceIdStep('success');
      setTimeout(() => { closeFaceId(); fetchData(); }, 1500);
    } catch (err: any) { 
      setIdError(err.message || 'Error en biometría');
      setFaceIdStep('error'); 
    }
  };

  const handleRetryCapture = () => {
    setFaceIdStep('camera');
    setIdError('');
  };

  const openFingerModal = async (collab: any) => {
    setSelectedCollabForFinger(collab);
    setScanningDevices(true);
    setFingerEnrollStep('device_select');
    setSelectedDevice(null);
    setSelectedFingerForEnroll(null);
    setShowFingerModal(true);
    try {
        const fingers = await api.biometrics.getFingers(collab.id);
        setRegisteredFingers(fingers);
        setTimeout(() => setScanningDevices(false), 1000);
    } catch (e) { setScanningDevices(false); }
  };

  const handleEnrollFinger = async () => {
    if (!selectedFingerForEnroll || !selectedCollabForFinger) return;
    setFingerEnrollStep('scanning');
    setTimeout(async () => {
        try {
            await api.biometrics.enrollFinger({
                collaboratorId: selectedCollabForFinger.id,
                fingerName: selectedFingerForEnroll,
                template: { simulated: true, vectors: Array(256).fill(0).map(() => Math.random()) },
                deviceInfo: selectedDevice
            });
            setFingerEnrollStep('success');
            const fingers = await api.biometrics.getFingers(selectedCollabForFinger.id);
            setRegisteredFingers(fingers);
            fetchData();
            setTimeout(() => setFingerEnrollStep('finger_map'), 2000);
        } catch (e: any) {
            handleApiError(e);
            setFingerEnrollStep('finger_map');
        }
    }, 3000);
  };

  const initiateDelete = (item: any) => {
    if (item.type === 'collaborator') {
      const collab = collaborators.find(c => c.id === item.id);
      if (collab?.last_contract_code) {
        setRestrictionMessage(`Acción Denegada: El colaborador "${item.name}" posee un contrato vigente (${collab.last_contract_code}).\n\nDebe eliminar o anular el contrato antes de proceder con el borrado definitivo del perfil para garantizar la integridad histórica.`);
        setShowRestrictionModal(true);
        return;
      }
    }
    setCatalogToDelete(item);
    setShowDeleteConfirm(true);
  };

  const handleDeleteCatalog = async () => {
    if (!catalogToDelete) return;
    setIsSubmitting(true);
    try {
      if (catalogToDelete.type === 'collaborator') {
        await api.collaborators.delete(catalogToDelete.id);
      } else if (catalogToDelete.type === 'finger') {
        await api.biometrics.deleteFinger(catalogToDelete.id);
        if (selectedCollabForFinger) {
          const fingers = await api.biometrics.getFingers(selectedCollabForFinger.id);
          setRegisteredFingers(fingers);
        }
      }
      setShowDeleteConfirm(false);
      setCatalogToDelete(null);
      fetchData();
    } catch (err: any) {
      handleApiError(err);
      setShowDeleteConfirm(false);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleStatusClick = (c: any) => {
    if (c.is_active && c.last_contract_code) {
      setRestrictionMessage(`Acción Denegada: El colaborador "${c.first_name} ${c.last_name}" posee un contrato activo vinculado.\n\nPor seguridad operativa, no se permite inactivar perfiles con contratos vigentes. Por favor, finalice o suspenda el contrato en el módulo de Nómina antes de inhabilitar al colaborador.`);
      setShowRestrictionModal(true);
    } else {
      setCollabToToggle(c);
      setShowStatusConfirm(true);
    }
  };

  const executeStatusToggle = async () => {
    if (!collabToToggle) return;
    setIsSubmitting(true);
    try {
      await api.collaborators.update(collabToToggle.id, { ...collabToToggle, is_active: !collabToToggle.is_active });
      setShowStatusConfirm(false);
      setCollabToToggle(null);
      fetchData();
    } catch (err: any) {
      handleApiError(err);
      setShowStatusConfirm(false);
    } finally {
      setIsSubmitting(false);
    }
  };

  const openContractInfo = (collab: any) => {
    setSelectedCollabForContract(collab);
    setShowContractInfoModal(true);
  };

  const openAddContract = (collab: any) => {
    if (collab.last_contract_code) {
        alert("El colaborador ya posee un contrato activo en el sistema.");
        return;
    }
    setContractFormData({ 
        id: '', collaborator_id: collab.id, cost_center_id: '', start_date: '', end_date: '', 
        position_name: '', contract_type: 'Legal', weekly_hours: 48, 
        working_days: 'L,M,X,J,V,S', rest_days: 'D', generates_overtime: true, 
        status: 'Activo', discount_lunch: true 
    });
    setShowContractAddModal(true);
  };

  const handleSaveContract = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      await api.collaborators.createContract(contractFormData);
      setShowContractAddModal(false);
      fetchData();
    } catch (err: any) { 
      handleApiError(err); 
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
          // Deselección de día hábil -> Pasa automáticamente a descanso
          working = working.filter(d => d !== dayId);
          if (!rest.includes(dayId)) rest.push(dayId);
        } else {
          // Selección de día hábil -> Se quita de descanso si estaba
          working.push(dayId);
          rest = rest.filter(d => d !== dayId);
        }
      } else {
        if (rest.includes(dayId)) {
          // Deselección de día de descanso -> Pasa automáticamente a hábil
          rest = rest.filter(d => d !== dayId);
          if (!working.includes(dayId)) working.push(dayId);
        } else {
          // Selección de día de descanso -> Se quita de hábil si estaba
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
    if (filteredCollabs.length === 0) return;
    const headers = "Identificación,Nombres,Apellidos,Email,Teléfono,Contrato,Estado\n";
    const rows = filteredCollabs.map(c => 
      `${c.identification},${c.first_name},${c.last_name},${c.email},${c.phone || ''},${c.last_contract_code || 'N/A'},${c.is_active ? 'Activo' : 'Inactivo'}`
    ).join("\n");
    const blob = new Blob([headers + rows], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `Colaboradores_${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
  };

  const filteredCollabs = collaborators
    .filter(c => {
      const matchesGeneral = `${c.first_name} ${c.last_name}`.toLowerCase().includes(collabFilter.toLowerCase()) || 
                            c.identification.toLowerCase().includes(collabFilter.toLowerCase());
      const matchesContract = (c.last_contract_code || '').toLowerCase().includes(contractFilter.toLowerCase());
      const matchesStatus = statusFilter === 'All' || (statusFilter === 'Active' ? !!c.is_active : !c.is_active);
      return matchesGeneral && matchesContract && matchesStatus;
    })
    .sort((a, b) => {
      const nameA = `${a.first_name} ${a.last_name}`.toLowerCase();
      const nameB = `${b.first_name} ${b.last_name}`.toLowerCase();
      return nameA.localeCompare(nameB, 'es');
    });

  const stats = {
    total: filteredCollabs.length,
    active: filteredCollabs.filter(c => c.is_active).length,
    inactive: filteredCollabs.filter(c => !c.is_active).length
  };

  const handleKeypadPress = (val: string) => {
    if (pinValue.length < 10) setPinValue(prev => prev + val);
  };

  const handleKeypadDelete = () => {
    setPinValue(prev => prev.slice(0, -1));
  };

  return (
    <div className="space-y-6 relative pb-20">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-brand-navy">Gestión de Personal</h2>
          <p className="text-slate-500 text-sm">Administración de perfiles y credenciales de acceso.</p>
        </div>
      </div>

      <div className="bg-white rounded-[32px] border border-slate-200 overflow-hidden shadow-sm relative min-h-[400px]">
        {loading && (
          <div className="absolute inset-0 bg-white/60 backdrop-blur-[1px] z-50 flex flex-col items-center justify-center gap-3">
            <i className="fas fa-spinner animate-spin text-brand-cyan text-3xl"></i>
            <p className="text-[10px] font-black text-brand-navy uppercase tracking-widest">Sincronizando...</p>
          </div>
        )}
        <div className="p-6 border-b border-slate-100 flex flex-wrap justify-between items-center gap-4 bg-slate-50/30">
            <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto">
                <div className="relative w-full sm:w-64">
                    <i className="fas fa-search absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 text-xs"></i>
                    <input type="text" placeholder="Nombre o Identificación..." value={collabFilter} onChange={e => setCollabFilter(e.target.value)} className="w-full pl-10 pr-4 py-2 bg-white rounded-xl border border-slate-200 outline-none text-xs" />
                </div>
                <div className="relative w-full sm:w-48">
                    <i className="fas fa-file-contract absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 text-xs"></i>
                    <input type="text" placeholder="Código Contrato..." value={contractFilter} onChange={e => setContractFilter(e.target.value)} className="w-full pl-10 pr-4 py-2 bg-white rounded-xl border border-slate-200 outline-none text-xs" />
                </div>
                <div className="flex bg-slate-100 p-1 rounded-xl shadow-inner border border-slate-200">
                    {[{id:'All',label:'Todos'},{id:'Active',label:'Activos'},{id:'Inactive',label:'Inactivos'}].map(s => (
                        <button key={s.id} onClick={() => setStatusFilter(s.id as any)} className={`px-4 py-1.5 rounded-lg text-[10px] font-black uppercase transition-all ${statusFilter === s.id ? 'bg-white text-brand-navy shadow-sm' : 'text-slate-400 hover:text-slate-600'}`}>{s.label}</button>
                    ))}
                </div>
            </div>
            
            <div className="flex flex-wrap items-center gap-4">
                <div className="flex gap-2 mr-2 border-r border-slate-200 pr-4">
                    <button onClick={handleExportCSV} className="w-9 h-9 rounded-xl bg-white border border-slate-200 text-brand-navy flex items-center justify-center hover:bg-slate-50 transition-all shadow-sm" title="Exportar CSV">
                        <i className="fas fa-file-excel text-brand-lime"></i>
                    </button>
                    <button onClick={fetchData} className="w-9 h-9 rounded-xl bg-white border border-slate-200 text-brand-navy flex items-center justify-center hover:bg-slate-50 transition-all shadow-sm" title="Refrescar">
                        <i className="fas fa-sync-alt"></i>
                    </button>
                    {canManage && (
                        <button onClick={() => openCollabForm()} className="w-9 h-9 rounded-xl bg-brand-navy text-white flex items-center justify-center hover:bg-brand-cyan transition-all shadow-md" title="Nuevo Registro">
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
                  <thead className="bg-slate-50/50 text-slate-500 text-[10px] font-bold uppercase tracking-wider">
                    <tr>
                      <th className="px-6 py-4">Colaborador</th>
                      <th className="px-6 py-4">Información de Contacto</th>
                      <th className="px-6 py-4">Contrato</th>
                      <th className="px-6 py-4 text-center">Estado</th>
                      <th className="px-6 py-4 text-center">Enrolamiento</th>
                      <th className="px-6 py-4 text-right">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredCollabs.map(c => (
                      <tr key={c.id} className="hover:bg-slate-50/50 transition-colors">
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-3">
                              <div className="w-9 h-9 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center shrink-0 overflow-hidden shadow-inner">
                                  {c.photo ? <img src={c.photo} className="w-full h-full object-cover" /> : <i className="fas fa-user text-slate-300 text-sm"></i>}
                              </div>
                              <div>
                                  <p className="text-sm font-bold text-brand-navy leading-none">{c.first_name} {c.last_name}</p>
                                  <p className="text-[10px] text-brand-cyan font-bold uppercase mt-1">ID: {c.identification}</p>
                              </div>
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <p className="text-xs text-slate-600 font-medium">{c.email}</p>
                          <p className="text-[10px] text-slate-400 font-bold uppercase mt-0.5">{c.phone || '---'}</p>
                        </td>
                        <td className="px-6 py-4">
                           <button onClick={() => c.last_contract_code && openContractInfo(c)} className={`text-[10px] font-black px-2 py-1 rounded-md border uppercase transition-all ${c.last_contract_code ? 'bg-brand-navy/5 text-brand-navy border-brand-navy/10 hover:bg-brand-navy hover:text-white' : 'bg-slate-50 text-slate-400 border-slate-100 cursor-default'}`}>
                            {c.last_contract_code || 'SIN CONTRATO'}
                           </button>
                        </td>
                        <td className="px-6 py-4 text-center">
                           <span onClick={() => handleToggleStatusClick(c)} className={`px-3 py-1 rounded-full text-[9px] font-black uppercase border cursor-pointer transition-all ${c.is_active ? 'bg-brand-lime/10 text-brand-lime border-brand-lime/20 hover:bg-brand-lime/20' : 'bg-red-50 text-brand-red border-brand-red/20 hover:bg-red-100'}`}>{c.is_active ? 'Activo' : 'Inactivo'}</span>
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex justify-center gap-1.5">
                            <button 
                              onClick={() => openFingerModal(c)} 
                              className={`w-7 h-7 rounded-lg transition-all flex items-center justify-center relative ${c.finger_count > 0 ? 'bg-brand-lime/10 text-brand-lime hover:bg-brand-lime hover:text-white' : 'bg-slate-50 text-slate-400 hover:bg-brand-navy hover:text-white'}`} 
                              title="Huella Dactilar"
                            >
                                <i className="fas fa-fingerprint text-[10px]"></i>
                                {c.finger_count > 0 && <span className="absolute -top-1 -right-1 bg-brand-lime text-white text-[7px] font-black w-3 h-3 rounded-full flex items-center justify-center border border-white shadow-sm">{c.finger_count}</span>}
                            </button>
                            <button onClick={() => openFaceIdModal(c)} className={`w-7 h-7 rounded-lg transition-all flex items-center justify-center ${c.has_faceid ? 'bg-brand-cyan/10 text-brand-cyan hover:bg-brand-cyan hover:text-white' : 'bg-slate-50 text-slate-400 hover:bg-brand-navy hover:text-white'}`} title="FaceID"><i className="fas fa-face-smile text-[10px]"></i></button>
                            <button onClick={() => openPinModal(c)} className={`w-7 h-7 rounded-lg transition-all flex items-center justify-center ${c.pin ? 'bg-amber-50 text-amber-500 hover:bg-amber-500 hover:text-white' : 'bg-slate-50 text-slate-400 hover:bg-brand-navy hover:text-white'}`} title="PIN"><i className="fas fa-key text-[10px]"></i></button>
                          </div>
                        </td>
                        <td className="px-6 py-4 text-right">
                          <div className="flex justify-end gap-1.5">
                            {!c.last_contract_code && canManage && (
                                <button onClick={() => openAddContract(c)} className="w-8 h-8 rounded-lg bg-brand-lime/10 text-brand-lime hover:bg-brand-lime hover:text-white transition-all flex items-center justify-center" title="Asignar Contrato"><i className="fas fa-file-signature text-xs"></i></button>
                            )}
                            <button onClick={() => openCollabForm(c)} className="w-8 h-8 rounded-lg bg-slate-50 text-slate-400 hover:bg-brand-navy hover:text-white transition-all flex items-center justify-center" title="Editar"><i className="fas fa-edit text-xs"></i></button>
                            <button onClick={() => initiateDelete({id: c.id, name: `${c.first_name} ${c.last_name}`, type: 'collaborator'})} className="w-8 h-8 rounded-lg bg-red-50 text-brand-red hover:bg-brand-red hover:text-white transition-all flex items-center justify-center" title="Eliminar"><i className="fas fa-trash text-xs"></i></button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
            </div>
        ) : (
            <div className="p-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-8">
                {filteredCollabs.map(c => (
                    <div key={c.id} className="bg-slate-50 border border-slate-100 rounded-[40px] p-6 hover:shadow-xl transition-all relative group flex flex-col h-full animate-in zoom-in">
                        <div className="flex justify-between items-start mb-4">
                            <div className="w-16 h-16 rounded-[24px] bg-white border border-slate-200 overflow-hidden shadow-inner flex items-center justify-center shrink-0">
                                {c.photo ? <img src={c.photo} className="w-full h-full object-cover" /> : <i className="fas fa-user text-slate-200 text-2xl"></i>}
                            </div>
                            <span onClick={() => handleToggleStatusClick(c)} className={`px-3 py-1 rounded-full text-[8px] font-black uppercase border cursor-pointer transition-all ${c.is_active ? 'bg-brand-lime/10 text-brand-lime border-brand-lime/20' : 'bg-red-50 text-brand-red border-brand-red/20'}`}>
                                {c.is_active ? 'Activo' : 'Inactivo'}
                            </span>
                        </div>
                        
                        <div className="mb-4">
                            <h3 className="text-base font-bold text-brand-navy leading-tight line-clamp-1">{c.first_name} {c.last_name}</h3>
                            <p className="text-[10px] text-brand-cyan font-bold uppercase tracking-tighter mt-1">ID: {c.identification}</p>
                        </div>

                        <div className="space-y-2 mb-6 flex-1">
                            <div className="flex items-center gap-2 text-xs text-slate-500">
                                <i className="fas fa-envelope text-[10px] opacity-40"></i>
                                <span className="truncate">{c.email}</span>
                            </div>
                            <div className="flex items-center gap-2 text-xs text-slate-500">
                                <i className="fas fa-phone text-[10px] opacity-40"></i>
                                <span>{c.phone || '---'}</span>
                            </div>
                            <div className="pt-2">
                                <button onClick={() => c.last_contract_code && openContractInfo(c)} className={`text-[10px] font-black px-3 py-1.5 rounded-xl border uppercase transition-all w-full text-center ${c.last_contract_code ? 'bg-white text-brand-navy border-slate-200 hover:border-brand-navy' : 'bg-slate-100 text-slate-400 border-transparent cursor-default'}`}>
                                    {c.last_contract_code || 'SIN CONTRATO'}
                                </button>
                            </div>
                        </div>

                        <div className="pt-6 border-t border-slate-200 flex flex-col gap-4">
                            <div className="flex justify-center gap-2">
                                <button onClick={() => openFingerModal(c)} className={`w-9 h-9 rounded-xl transition-all flex items-center justify-center relative ${c.finger_count > 0 ? 'bg-brand-lime text-white shadow-md' : 'bg-white border border-slate-200 text-slate-400 hover:text-brand-navy hover:border-brand-navy'}`}>
                                    <i className="fas fa-fingerprint text-sm"></i>
                                    {c.finger_count > 0 && <span className="absolute -top-1 -right-1 bg-brand-navy text-white text-[7px] font-black w-4 h-4 rounded-full flex items-center justify-center border-2 border-white shadow-sm">{c.finger_count}</span>}
                                </button>
                                <button onClick={() => openFaceIdModal(c)} className={`w-9 h-9 rounded-xl transition-all flex items-center justify-center ${c.has_faceid ? 'bg-brand-cyan text-white shadow-md' : 'bg-white border border-slate-200 text-slate-400 hover:text-brand-navy hover:border-brand-navy'}`}>
                                    <i className="fas fa-face-smile text-sm"></i>
                                </button>
                                <button onClick={() => openPinModal(c)} className={`w-9 h-9 rounded-xl transition-all flex items-center justify-center ${c.pin ? 'bg-amber-500 text-white shadow-md' : 'bg-white border border-slate-200 text-slate-400 hover:text-brand-navy hover:border-brand-navy'}`}>
                                    <i className="fas fa-key text-sm"></i>
                                </button>
                            </div>
                            <div className="flex gap-2">
                                {!c.last_contract_code && canManage && (
                                    <button onClick={() => openAddContract(c)} className="w-9 h-9 rounded-xl bg-brand-lime/10 text-brand-lime border border-brand-lime/20 hover:bg-brand-lime hover:text-white transition-all flex items-center justify-center">
                                        <i className="fas fa-file-signature text-xs"></i>
                                    </button>
                                )}
                                <button onClick={() => openCollabForm(c)} className="flex-1 py-2 rounded-xl bg-brand-navy text-white text-[10px] font-bold uppercase hover:bg-brand-cyan transition-all flex items-center justify-center gap-2">
                                    <i className="fas fa-edit"></i> Editar
                                </button>
                                <button onClick={() => initiateDelete({id: c.id, name: `${c.first_name} ${c.last_name}`, type: 'collaborator'})} className="w-9 h-9 rounded-xl bg-red-50 text-brand-red border border-red-100 hover:bg-brand-red hover:text-white transition-all flex items-center justify-center">
                                    <i className="fas fa-trash-alt text-xs"></i>
                                </button>
                            </div>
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
                    <p className="text-[10px] font-black opacity-60 uppercase tracking-widest text-center leading-none mb-1">Total</p>
                    <p className="text-lg font-black mt-1">{stats.total}</p>
                </div>
                <div className="text-center">
                    <p className="text-[10px] font-black text-brand-lime uppercase tracking-widest text-center leading-none mb-1">Vigentes</p>
                    <p className="text-lg font-black mt-1 text-brand-lime">{stats.active}</p>
                </div>
                <div className="text-center">
                    <p className="text-[10px] font-black text-brand-red uppercase tracking-widest text-center leading-none mb-1">Inactivos</p>
                    <p className="text-lg font-black mt-1 text-brand-red">{stats.inactive}</p>
                </div>
            </div>
        </div>
      </div>

      {/* MODAL CAMBIO DE ESTADO */}
      {showStatusConfirm && collabToToggle && (
        <div className="fixed inset-0 z-[160] flex items-center justify-center px-4">
          <div className="absolute inset-0 bg-brand-navy/90 backdrop-blur-sm" onClick={() => setShowStatusConfirm(false)}></div>
          <div className="relative bg-white w-full max-sm p-8 rounded-[40px] shadow-2xl animate-in zoom-in text-center h-fit">
            <div className={`w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-6 ${collabToToggle.is_active ? 'bg-red-50 text-brand-red' : 'bg-brand-lime/10 text-brand-lime'}`}>
              <i className={`fas ${collabToToggle.is_active ? 'fa-user-minus' : 'fa-user-plus'} text-2xl`}></i>
            </div>
            <h3 className="text-xl font-bold text-brand-navy tracking-tight">¿Cambiar Estado?</h3>
            <p className="text-slate-500 text-sm mt-2 leading-relaxed">
              Desea cambiar el estado de <span className="font-bold">{collabToToggle.first_name}</span> a <span className="font-bold text-brand-navy">{collabToToggle.is_active ? 'Inactivo' : 'Activo'}</span>.
            </p>
            <div className="mt-8 flex gap-4">
              <button onClick={() => setShowStatusConfirm(false)} className="flex-1 bg-slate-100 text-slate-600 py-2.5 rounded-2xl font-bold transition-all text-sm">Cancelar</button>
              <button onClick={executeStatusToggle} disabled={isSubmitting} className="flex-1 bg-brand-navy text-white py-2.5 rounded-2xl font-bold shadow-lg flex items-center justify-center gap-2 hover:bg-brand-cyan transition-all text-sm">
                {isSubmitting ? <i className="fas fa-spinner animate-spin"></i> : 'Confirmar'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL DETALLE CONTRATO */}
      {showContractInfoModal && selectedCollabForContract && (
        <div className="fixed inset-0 z-[150] flex items-center justify-center px-4">
          <div className="absolute inset-0 bg-brand-navy/80 backdrop-blur-sm" onClick={() => setShowContractInfoModal(false)}></div>
          <div className="relative bg-white w-full max-w-lg rounded-[40px] shadow-2xl overflow-hidden animate-in zoom-in">
            <div className="p-8 border-b border-slate-100 bg-slate-50/50 flex justify-between items-center">
              <div>
                <h3 className="text-xl font-bold text-brand-navy">Información de Contrato</h3>
                <p className="text-[10px] text-slate-400 font-bold uppercase mt-1">Código: {selectedCollabForContract.last_contract_code}</p>
              </div>
              <button onClick={() => setShowContractInfoModal(false)} className="text-slate-400 hover:text-brand-navy transition-colors"><i className="fas fa-times"></i></button>
            </div>
            <div className="p-8 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100">
                  <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Cargo Actual</p>
                  <p className="text-sm font-bold text-brand-navy mt-1">{selectedCollabForContract.position_name || 'No especificado'}</p>
                </div>
                <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100">
                  <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Centro de Costo</p>
                  <p className="text-sm font-bold text-brand-navy mt-1">{selectedCollabForContract.cost_center_code || 'N/A'}</p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100">
                  <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Fecha Inicio</p>
                  <p className="text-sm font-bold text-brand-navy mt-1">{selectedCollabForContract.contract_start ? new Date(selectedCollabForContract.contract_start).toLocaleDateString() : '---'}</p>
                </div>
                <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100">
                  <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Fecha Fin</p>
                  <p className="text-sm font-bold text-brand-navy mt-1">{selectedCollabForContract.contract_end ? new Date(selectedCollabForContract.contract_end).toLocaleDateString() : 'Indefinido'}</p>
                </div>
              </div>
              <div className="p-4 bg-brand-cyan/5 rounded-2xl border border-brand-cyan/10">
                <p className="text-[9px] font-black text-brand-cyan uppercase tracking-widest">Parámetros de Nómina</p>
                <div className="grid grid-cols-2 gap-4 mt-2">
                  <div>
                    <p className="text-[8px] font-bold text-slate-400 uppercase">Horas Semanales</p>
                    <p className="text-sm font-black text-brand-navy">{selectedCollabForContract.weekly_hours} hrs</p>
                  </div>
                  <div>
                    <p className="text-[8px] font-bold text-slate-400 uppercase">Días Laborales</p>
                    <p className="text-[10px] font-black text-brand-navy uppercase">{selectedCollabForContract.working_days}</p>
                  </div>
                </div>
              </div>
              <div className="flex gap-4">
                 <div className={`flex-1 p-3 rounded-xl border flex items-center gap-2 ${selectedCollabForContract.discount_lunch ? 'bg-brand-lime/5 border-brand-lime/20 text-brand-lime' : 'bg-slate-50 border-slate-200 text-slate-400'}`}>
                    <i className={`fas ${selectedCollabForContract.discount_lunch ? 'fa-check-circle' : 'fa-times-circle'}`}></i>
                    <span className="text-[9px] font-black uppercase">Desc. Almuerzo</span>
                 </div>
                 <div className={`flex-1 p-3 rounded-xl border flex items-center gap-2 ${selectedCollabForContract.generates_overtime ? 'bg-brand-lime/5 border-brand-lime/20 text-brand-lime' : 'bg-slate-50 border-slate-200 text-slate-400'}`}>
                    <i className={`fas ${selectedCollabForContract.generates_overtime ? 'fa-check-circle' : 'fa-times-circle'}`}></i>
                    <span className="text-[9px] font-black uppercase">Horas Extras</span>
                 </div>
              </div>
              <button onClick={() => setShowContractInfoModal(false)} className="w-full bg-brand-navy text-white py-3 rounded-2xl font-bold text-sm hover:bg-brand-cyan transition-all mt-4">Cerrar Detalle</button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL AGREGAR CONTRATO */}
      {showContractAddModal && (
        <div className="fixed inset-0 z-[160] flex items-center justify-center px-4">
          <div className="absolute inset-0 bg-brand-navy/80 backdrop-blur-sm" onClick={() => setShowContractAddModal(false)}></div>
          <div className="relative bg-white w-full max-w-4xl max-h-[90vh] rounded-[40px] shadow-2xl overflow-y-auto custom-scrollbar animate-in zoom-in">
             <div className="p-8 border-b border-slate-100 flex justify-between items-center bg-slate-50/50 sticky top-0 z-10">
                <h3 className="text-xl font-bold text-brand-navy">Nuevo Contrato de Nómina</h3>
                <button onClick={() => setShowContractAddModal(false)} className="text-slate-400 hover:text-brand-navy transition-colors"><i className="fas fa-times"></i></button>
             </div>
             <form onSubmit={handleSaveContract} className="p-8 space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                   <div className="space-y-1">
                      <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Colaborador Vinculado (No editable)</label>
                      <select required disabled className="w-full px-4 py-2.5 bg-slate-100 border border-slate-200 rounded-2xl cursor-not-allowed" 
                        value={contractFormData.collaborator_id}>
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
                        <select className="w-full px-4 py-2.5 bg-slate-50 border border-slate-100 rounded-2xl font-bold text-brand-navy transition-all"
                            value={contractFormData.status} onChange={e => setContractFormData({...contractFormData, status: e.target.value})}>
                            <option value="Activo">Activo</option>
                            <option value="Inactivo">Inactivo</option>
                            <option value="Cancelado">Cancelado</option>
                        </select>
                    </div>
                    <div className="space-y-1">
                        <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Horas Pactadas / Sem</label>
                        <input type="number" className="w-full px-4 py-2.5 bg-slate-50 border border-slate-100 rounded-2xl font-bold text-brand-navy transition-all" 
                          value={contractFormData.weekly_hours} onChange={e => setContractFormData({...contractFormData, weekly_hours: parseInt(e.target.value)})} />
                    </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="flex items-center gap-4 p-5 bg-brand-cyan/5 rounded-[24px] border border-brand-cyan/10">
                        <input type="checkbox" id="overtime_chk_add" className="w-6 h-6 accent-brand-navy cursor-pointer" 
                          checked={contractFormData.generates_overtime} onChange={e => setContractFormData({...contractFormData, generates_overtime: e.target.checked})} />
                        <label htmlFor="overtime_chk_add" className="text-sm font-bold text-brand-navy cursor-pointer flex flex-col">
                          Habilitar Horas Extras
                          <span className="text-[10px] text-slate-400 font-medium">Permitir registro de tiempo adicional.</span>
                        </label>
                    </div>
                    <div className="flex items-center gap-4 p-5 bg-brand-navy/5 rounded-[24px] border border-brand-navy/10">
                        <input type="checkbox" id="discount_lunch_chk_add" className="w-6 h-6 accent-brand-navy cursor-pointer" 
                          checked={contractFormData.discount_lunch} onChange={e => setContractFormData({...contractFormData, discount_lunch: e.target.checked})} />
                        <label htmlFor="discount_lunch_chk_add" className="text-sm font-bold text-brand-navy cursor-pointer flex flex-col">
                          Descontar Hora de Almuerzo
                          <span className="text-[10px] text-slate-400 font-medium">Restar tiempo de descanso del total laborado.</span>
                        </label>
                    </div>
                </div>
                <div className="flex gap-4 pt-4 sticky bottom-0 bg-white py-4 border-t border-slate-100">
                   <button type="button" onClick={() => setShowContractAddModal(false)} className="flex-1 bg-brand-red text-white py-2.5 rounded-3xl font-bold text-sm shadow-lg">Cancelar</button>
                   <button type="submit" disabled={isSubmitting} className="flex-1 bg-brand-navy text-white py-2.5 rounded-3xl font-bold shadow-xl hover:bg-brand-cyan flex items-center justify-center gap-3 text-sm">
                     {isSubmitting ? <i className="fas fa-spinner animate-spin"></i> : 'Confirmar Contrato'}
                   </button>
                </div>
             </form>
          </div>
        </div>
      )}

      {/* MODAL PIN */}
      {showPinModal && selectedCollabForPin && (
        <div className="fixed inset-0 z-[150] flex items-center justify-center px-4">
            <div className="absolute inset-0 bg-brand-navy/80 backdrop-blur-sm" onClick={() => setShowPinModal(false)}></div>
            <div className="relative bg-white w-full max-w-[320px] h-fit rounded-[40px] shadow-2xl overflow-hidden animate-in zoom-in">
                <div className="p-6 border-b border-slate-100 bg-slate-50/50 flex justify-between items-center">
                    <div>
                        <h3 className="text-lg font-bold text-brand-navy leading-tight">Enrolar PIN</h3>
                        <p className="text-[9px] text-slate-400 font-bold uppercase mt-1 truncate max-w-[180px]">{selectedCollabForPin.first_name} {selectedCollabForPin.last_name}</p>
                    </div>
                    <div className="w-10 h-10 bg-brand-navy/5 rounded-xl flex items-center justify-center text-brand-navy">
                      <i className="fas fa-shield-keyhole text-xl"></i>
                    </div>
                </div>
                <div className="p-6 space-y-6">
                    <div className="space-y-4">
                        <div className="flex justify-center gap-2 py-2">
                           {[...Array(6)].map((_, i) => (
                             <div key={i} className={`w-3.5 h-3.5 rounded-full border-2 transition-all duration-300 ${i < pinValue.length ? 'bg-brand-cyan border-brand-cyan shadow-[0_0_8px_rgba(0,163,196,0.6)] scale-110' : 'bg-slate-50 border-slate-200'}`}></div>
                           ))}
                        </div>
                        
                        <div className="grid grid-cols-3 gap-3">
                           {['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'del'].map((key, idx) => {
                             if (key === '') return <div key={idx}></div>;
                             if (key === 'del') return (
                               <button key={idx} onClick={handleKeypadDelete} className="w-full aspect-square rounded-2xl bg-red-50 text-brand-red flex items-center justify-center hover:bg-brand-red hover:text-white transition-all active:scale-95 shadow-sm">
                                  <i className="fas fa-backspace"></i>
                               </button>
                             );
                             return (
                               <button key={idx} onClick={() => handleKeypadPress(key)} className="w-full aspect-square rounded-2xl bg-slate-50 text-brand-navy font-black text-xl flex items-center justify-center hover:bg-brand-cyan hover:text-white transition-all active:scale-95 border border-slate-100 shadow-sm">
                                  {key}
                               </button>
                             );
                           })}
                        </div>
                    </div>
                    
                    <div className="flex gap-2">
                        <button onClick={() => setShowPinModal(false)} className="flex-1 bg-slate-100 text-slate-500 py-3 rounded-2xl font-bold text-[10px] hover:bg-slate-200 transition-all uppercase tracking-widest">Cerrar</button>
                        <button disabled={isSubmitting || pinValue.length < 4} onClick={handleSavePin} className="flex-[2] bg-brand-navy text-white py-3 rounded-2xl font-bold text-[10px] hover:bg-brand-cyan transition-all shadow-lg flex items-center justify-center gap-2 uppercase tracking-widest disabled:opacity-30 disabled:grayscale">
                            {isSubmitting ? <i className="fas fa-spinner animate-spin"></i> : <><i className="fas fa-save"></i> Guardar</>}
                        </button>
                    </div>
                </div>
            </div>
        </div>
      )}

      {/* MODAL COLABORADOR */}
      {showCollabModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center px-4">
          <div className="absolute inset-0 bg-brand-navy/60 backdrop-blur-sm" onClick={() => setShowCollabModal(false)}></div>
          <div className="relative bg-white w-full max-w-4xl max-h-[90vh] rounded-[40px] shadow-2xl overflow-y-auto custom-scrollbar animate-in zoom-in">
             <div className="p-8 border-b border-slate-100 flex justify-between items-center bg-slate-50/50 sticky top-0 z-10">
                <h3 className="text-xl font-bold text-brand-navy">{formData.id ? 'Editar' : 'Nueva'} Ficha de Colaborador</h3>
                <button onClick={() => setShowCollabModal(false)} className="text-slate-400 hover:text-brand-navy transition-colors"><i className="fas fa-times"></i></button>
             </div>
             <form onSubmit={handleSaveCollaborator} className="p-8 space-y-6">
                <div className="flex flex-col items-center gap-4 mb-4">
                  <div className="relative group cursor-pointer" onClick={() => fileInputRef.current?.click()}>
                    <div className="w-36 h-36 rounded-full bg-slate-100 border-4 border-white shadow-xl overflow-hidden flex items-center justify-center relative transition-transform hover:scale-105">
                      {isUploading && (
                        <div className="absolute inset-0 bg-white/70 backdrop-blur-[2px] flex flex-col items-center justify-center z-10">
                          <i className="fas fa-circle-notch animate-spin text-brand-cyan text-3xl"></i>
                          <span className="text-[9px] font-black text-brand-navy mt-2 uppercase">Sincronizando...</span>
                        </div>
                      )}
                      {formData.photo ? (
                        <img src={formData.photo} className="w-full h-full object-cover" alt="Perfil" />
                      ) : (
                        <div className="text-center">
                          <i className="fas fa-camera text-4xl text-slate-300"></i>
                          <p className="text-[9px] font-bold text-slate-400 mt-2 uppercase px-4">Click para cargar foto</p>
                        </div>
                      )}
                    </div>
                    <button type="button" className="absolute bottom-2 right-2 w-10 h-10 bg-brand-navy text-white rounded-full flex items-center justify-center shadow-lg border-2 border-white group-hover:bg-brand-cyan transition-colors">
                      <i className="fas fa-plus text-xs"></i>
                    </button>
                    <input type="file" ref={fileInputRef} className="hidden" accept="image/*" onChange={handleFileChange} />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                   <div className="space-y-1">
                      <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Identificación</label>
                      <input required className="w-full px-4 py-2.5 bg-slate-50 border border-slate-100 rounded-2xl outline-none focus:border-brand-cyan transition-all" value={formData.identification} onChange={e => setFormData({...formData, identification: e.target.value})} />
                   </div>
                   <div className="space-y-1">
                      <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Email Corporativo</label>
                      <input required type="email" className="w-full px-4 py-2.5 bg-slate-50 border border-slate-100 rounded-2xl outline-none focus:border-brand-cyan transition-all" value={formData.email} onChange={e => setFormData({...formData, email: e.target.value})} />
                   </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                   <div className="space-y-1">
                      <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Nombres</label>
                      <input required className="w-full px-4 py-2.5 bg-slate-50 border border-slate-100 rounded-2xl outline-none focus:border-brand-cyan transition-all" value={formData.first_name} onChange={e => setFormData({...formData, first_name: e.target.value})} />
                   </div>
                   <div className="space-y-1">
                      <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Apellidos</label>
                      <input required className="w-full px-4 py-2.5 bg-slate-50 border border-slate-100 rounded-2xl outline-none focus:border-brand-cyan transition-all" value={formData.last_name} onChange={e => setFormData({...formData, last_name: e.target.value})} />
                   </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                   <div className="space-y-1">
                      <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Teléfono</label>
                      <input required className="w-full px-4 py-2.5 bg-slate-50 border border-slate-100 rounded-2xl transition-all" value={formData.phone} onChange={e => setFormData({...formData, phone: e.target.value})} />
                   </div>
                   <div className="space-y-1">
                      <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Sexo</label>
                      <select className="w-full px-4 py-2.5 bg-slate-50 border border-slate-100 rounded-2xl transition-all" value={formData.gender} onChange={e => setFormData({...formData, gender: e.target.value as 'M'|'F'|'O'})}>
                        <option value="M">Masculino</option>
                        <option value="F">Femenino</option>
                        <option value="O">Otro</option>
                      </select>
                   </div>
                   <div className="space-y-1">
                      <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Fecha Nacimiento</label>
                      <input type="date" className="w-full px-4 py-2.5 bg-slate-50 border border-slate-100 rounded-2xl transition-all" value={formData.birth_date} onChange={e => setFormData({...formData, birth_date: e.target.value})} />
                   </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                   <div className="space-y-1">
                      <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Dirección Residencia</label>
                      <input className="w-full px-4 py-2.5 bg-slate-50 border border-slate-100 rounded-2xl transition-all" value={formData.address} onChange={e => setFormData({...formData, address: e.target.value})} />
                   </div>
                   {formData.id && (
                     <div className="space-y-1">
                        <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Estado del Perfil</label>
                        <select className="w-full px-4 py-2.5 bg-slate-50 border border-slate-100 rounded-2xl font-bold text-brand-navy transition-all" value={formData.is_active ? '1' : '0'} onChange={e => setFormData({...formData, is_active: e.target.value === '1'})}>
                          <option value="1">Activo</option>
                          <option value="0">Inactivo</option>
                        </select>
                     </div>
                   )}
                </div>
                <div className="bg-slate-50 p-6 rounded-[32px] space-y-4 border border-slate-100">
                  <p className="text-xs font-bold text-brand-navy uppercase tracking-widest border-b border-slate-200 pb-2 flex items-center gap-2">
                    <i className="fas fa-key text-brand-cyan"></i> Credenciales de Acceso Personal
                  </p>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="space-y-1">
                        <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Nombre de Usuario</label>
                        <input className="w-full px-4 py-2.5 bg-white border border-slate-100 rounded-2xl transition-all" value={formData.username} onChange={e => setFormData({...formData, username: e.target.value})} placeholder="Ej: jper_nomina" />
                    </div>
                    <div className="space-y-1">
                        <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Contraseña</label>
                        <div className="relative">
                          <input type={showPass ? "text" : "password"} placeholder={formData.id ? "Dejar en blanco para no cambiar" : "Mín. 8 caracteres"} className="w-full px-4 py-2.5 bg-white border border-slate-100 rounded-2xl pr-10 transition-all" value={formData.password} onChange={e => setFormData({...formData, password: e.target.value})} />
                          <button type="button" onClick={() => setShowPass(!showPass)} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-brand-navy transition-colors">
                            <i className={`fas ${showPass ? 'fa-eye-slash' : 'fa-eye'} text-xs`}></i>
                          </button>
                        </div>
                    </div>
                  </div>
                </div>
                <div className="flex gap-4 pt-4 sticky bottom-0 bg-white py-4 border-t border-slate-100">
                   <button type="button" onClick={() => setShowCollabModal(false)} className="flex-1 bg-brand-red text-white py-2.5 rounded-3xl font-bold shadow-lg text-sm transition-all hover:bg-red-700">Descartar</button>
                   <button type="submit" disabled={isSubmitting} className="flex-1 bg-brand-navy text-white py-2.5 rounded-3xl font-bold shadow-xl hover:bg-brand-cyan flex items-center justify-center gap-3 text-sm transition-all">
                     {isSubmitting ? <i className="fas fa-spinner animate-spin"></i> : 'Confirmar Datos'}
                   </button>
                </div>
             </form>
          </div>
        </div>
      )}

      {/* MODAL ELIMINACIÓN */}
      {showDeleteConfirm && catalogToDelete && (
        <div className="fixed inset-0 z-[160] flex items-center justify-center px-4">
          <div className="absolute inset-0 bg-brand-navy/90 backdrop-blur-sm" onClick={() => setShowDeleteConfirm(false)}></div>
          <div className="relative bg-white w-auto max-w-sm p-8 rounded-[40px] shadow-2xl animate-in zoom-in text-center h-fit">
            <div className="w-16 h-16 bg-red-50 text-brand-red rounded-full flex items-center justify-center mx-auto mb-6"><i className="fas fa-trash text-2xl"></i></div>
            <h3 className="text-xl font-bold text-brand-navy">¿Confirmar Eliminación?</h3>
            <p className="text-slate-500 text-sm mt-2">Borrar permanentemente a <span className="font-bold">{catalogToDelete.name}</span>. Esta acción no se puede deshacer.</p>
            <div className="mt-8 flex gap-4">
              <button onClick={() => setShowDeleteConfirm(false)} className="flex-1 bg-slate-100 text-slate-600 py-2.5 rounded-2xl font-bold text-sm">No, cancelar</button>
              <button onClick={handleDeleteCatalog} disabled={isSubmitting} className="flex-1 bg-brand-red text-white py-2.5 rounded-2xl font-bold shadow-lg flex items-center justify-center gap-2 hover:bg-red-700 transition-all text-sm">
                {isSubmitting ? <i className="fas fa-spinner fa-spin"></i> : 'Confirmar'}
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
             <div className="mt-8"><button onClick={() => setShowRestrictionModal(false)} className="w-full bg-brand-navy text-white py-2.5 rounded-2xl font-bold hover:bg-brand-cyan transition-all text-sm shadow-xl">Entendido</button></div>
          </div>
        </div>
      )}

      {/* MODAL FACEID ENROLL */}
      {showFaceIdModal && selectedCollabForId && (
        <div className="fixed inset-0 z-[150] flex items-center justify-center px-4">
          <div className="absolute inset-0 bg-brand-navy/90 backdrop-blur-md" onClick={closeFaceId}></div>
          <div className="relative bg-white w-full max-w-lg rounded-[48px] shadow-2xl p-10 overflow-hidden animate-in zoom-in">
             <div className="text-center mb-8">
                <p className="text-[10px] font-black text-brand-cyan uppercase tracking-[0.2em] mb-1">Método: Registro Facial</p>
                <h3 className="text-2xl font-black text-brand-navy">Enrolar Colaborador</h3>
                <p className="text-slate-400 text-sm font-medium">{selectedCollabForId.first_name} {selectedCollabForId.last_name}</p>
             </div>
             {faceIdStep === 'camera' && (
                <div className="space-y-8 animate-in fade-in">
                    <div className="relative w-64 h-64 mx-auto bg-black rounded-[40px] overflow-hidden border-4 border-slate-100 shadow-xl">
                        <video ref={videoRef} autoPlay playsInline muted className="w-full h-full object-cover" />
                        <div className="absolute top-0 left-0 w-full h-1 bg-brand-cyan shadow-[0_0_20px_rgba(0,163,196,1)] animate-scan-line"></div>
                    </div>
                    <div className="flex gap-4">
                      <button onClick={closeFaceId} className="flex-1 bg-slate-100 text-slate-600 py-3 rounded-[24px] font-bold text-sm">Cancelar</button>
                      <button onClick={processBiometricAction} className="flex-[2] bg-brand-navy text-white py-3.5 rounded-[24px] font-bold text-lg hover:bg-brand-cyan transition-all shadow-xl flex items-center justify-center gap-3">
                          <i className="fas fa-camera"></i> Iniciar Escaneo
                      </button>
                    </div>
                </div>
             )}
             {faceIdStep === 'scanning' && (
                <div className="py-20 text-center space-y-6 animate-in zoom-in">
                    <div className="w-20 h-20 border-4 border-brand-cyan border-t-transparent rounded-full animate-spin mx-auto"></div>
                    <p className="text-sm font-bold text-brand-navy uppercase tracking-tighter">Procesando vectores biométricos...</p>
                </div>
             )}
             {faceIdStep === 'success' && (
                <div className="text-center space-y-8 animate-in zoom-in">
                    <div className="w-20 h-20 bg-brand-lime text-white rounded-full flex items-center justify-center mx-auto shadow-xl animate-bounce">
                        <i className="fas fa-check text-3xl"></i>
                    </div>
                    <h3 className="text-2xl font-black text-brand-navy">¡Operación Completada!</h3>
                </div>
             )}
             {faceIdStep === 'error' && (
                <div className="text-center space-y-8 animate-in zoom-in">
                    <div className="w-20 h-20 bg-red-50 text-brand-red rounded-full flex items-center justify-center mx-auto"><i className="fas fa-times text-3xl"></i></div>
                    <div><h3 className="text-xl font-bold text-brand-navy">Fallo en Operación</h3><p className="text-brand-red text-sm mt-2 font-bold px-4">{idError}</p></div>
                    <div className="flex gap-4">
                        <button onClick={closeFaceId} className="flex-1 bg-slate-100 text-slate-600 py-3 rounded-2xl font-bold text-sm">Cerrar</button>
                        <button onClick={handleRetryCapture} className="flex-1 bg-brand-navy text-white py-3 rounded-2xl font-bold text-sm">Reintentar</button>
                    </div>
                </div>
             )}
          </div>
        </div>
      )}

      {/* MODAL HUELLAS */}
      {showFingerModal && selectedCollabForFinger && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center px-4">
            <div className="absolute inset-0 bg-brand-navy/80 backdrop-blur-sm" onClick={() => setShowFingerModal(false)}></div>
            <div className="relative bg-white w-full max-w-4xl rounded-[48px] shadow-2xl overflow-hidden flex flex-col animate-in zoom-in max-h-[90vh]">
                <div className="p-8 border-b border-slate-100 bg-slate-50/50 flex justify-between items-center shrink-0">
                    <div>
                        <h3 className="text-2xl font-black text-brand-navy tracking-tight">Gestión de Huellas Dactilares</h3>
                        <p className="text-slate-400 text-sm font-medium mt-1 uppercase tracking-widest">{selectedCollabForFinger.first_name} {selectedCollabForFinger.last_name}</p>
                    </div>
                    <button onClick={() => setShowFingerModal(false)} className="text-slate-400 hover:text-brand-navy transition-colors"><i className="fas fa-times text-xl"></i></button>
                </div>

                <div className="flex-1 overflow-y-auto p-8 custom-scrollbar">
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 h-full">
                        <div className="lg:col-span-1 space-y-6">
                            <div className="bg-slate-50 p-6 rounded-[32px] border border-slate-100 space-y-4 shadow-sm">
                                <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] border-b border-slate-200 pb-2 flex justify-between">Lectores Disponibles {scanningDevices && <i className="fas fa-sync animate-spin text-brand-cyan"></i>}</h4>
                                <div className="space-y-2">
                                    {scanningDevices ? (
                                        <div className="py-8 text-center text-slate-400 text-[10px] font-bold animate-pulse uppercase">Escaneando puertos...</div>
                                    ) : foundDevices.length === 0 ? (
                                        <div className="p-4 bg-red-50 text-brand-red rounded-2xl text-[10px] font-bold text-center">No se detectaron lectores.</div>
                                    ) : (
                                        foundDevices.map(dev => (
                                            <button 
                                                key={dev.id} 
                                                onClick={() => { setSelectedDevice(dev); setFingerEnrollStep('finger_map'); }}
                                                className={`w-full p-4 rounded-2xl border transition-all text-left flex items-center gap-3 group ${selectedDevice?.id === dev.id ? 'bg-brand-navy border-brand-navy text-white shadow-lg' : 'bg-white border-slate-200 hover:border-brand-cyan'}`}
                                            >
                                                <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${selectedDevice?.id === dev.id ? 'bg-white/10' : 'bg-slate-100'}`}>
                                                    <i className={`fas ${dev.type === 'local' ? 'fa-usb' : 'fa-network-wired'} text-xs`}></i>
                                                </div>
                                                <div className="min-w-0">
                                                    <p className="text-[11px] font-black truncate">{dev.name}</p>
                                                    <p className={`text-[8px] uppercase font-bold ${selectedDevice?.id === dev.id ? 'text-white/60' : 'text-slate-400'}`}>Simulado por Software</p>
                                                </div>
                                            </button>
                                        ))
                                    )}
                                </div>
                            </div>

                            <div className="bg-white p-6 rounded-[32px] border border-slate-100 space-y-4 shadow-sm">
                                <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] border-b border-slate-200 pb-2">Huellas Registradas ({registeredFingers.length})</h4>
                                <div className="space-y-2 max-h-[300px] overflow-y-auto custom-scrollbar">
                                    {registeredFingers.length === 0 ? (
                                        <p className="text-[10px] text-slate-400 italic text-center py-4">Ninguna huella vinculada.</p>
                                    ) : (
                                        registeredFingers.map(f => (
                                            <div key={f.id} className="flex items-center justify-between p-3 bg-slate-50 rounded-xl border border-slate-100">
                                                <div className="flex items-center gap-3">
                                                    <i className="fas fa-fingerprint text-brand-lime text-xs"></i>
                                                    <p className="text-[11px] font-bold text-brand-navy">{f.finger_name}</p>
                                                </div>
                                                <button onClick={() => initiateDelete({id: f.id, name: f.finger_name, type: 'finger'})} className="text-slate-300 hover:text-brand-red transition-colors"><i className="fas fa-trash-alt text-xs"></i></button>
                                            </div>
                                        ))
                                    )}
                                </div>
                            </div>
                        </div>

                        <div className="lg:col-span-2 flex flex-col justify-center items-center bg-slate-50/30 rounded-[32px] border border-slate-100 p-8 min-h-[400px]">
                            {fingerEnrollStep === 'device_select' && (
                                <div className="text-center space-y-6 animate-in fade-in">
                                    <div className="w-20 h-20 bg-white border border-slate-100 rounded-full flex items-center justify-center mx-auto text-slate-200 shadow-sm"><i className="fas fa-mouse-pointer text-3xl"></i></div>
                                    <div className="space-y-2">
                                        <h4 className="text-xl font-bold text-brand-navy">Primer Paso</h4>
                                        <p className="text-slate-400 text-sm max-w-xs">Seleccione un lector biométrico de la lista lateral para iniciar el registro seguro.</p>
                                    </div>
                                </div>
                            )}

                            {fingerEnrollStep === 'finger_map' && (
                                <div className="w-full space-y-8 animate-in zoom-in">
                                    <div className="text-center">
                                        <h4 className="text-2xl font-black text-brand-navy">Mapa de Muestreo</h4>
                                        <p className="text-slate-400 text-sm">Seleccione el dedo que desea enrolar en el nodo cloud.</p>
                                    </div>

                                    <div className="grid grid-cols-2 gap-12 max-w-2xl mx-auto">
                                        <div className="space-y-6">
                                            <p className="text-center text-[10px] font-black text-slate-300 uppercase tracking-widest">MANO IZQUIERDA</p>
                                            <div className="flex justify-between items-end h-40 px-4 relative">
                                                <div className="absolute inset-x-0 bottom-0 h-1 bg-slate-200 rounded-full"></div>
                                                {fingerNames.slice(0, 5).reverse().map((name) => (
                                                    <button 
                                                        key={name} 
                                                        onClick={() => setSelectedFingerForEnroll(name)}
                                                        className={`w-6 flex flex-col items-center gap-2 group transition-all ${selectedFingerForEnroll === name ? 'scale-110' : 'hover:-translate-y-2'}`}
                                                    >
                                                        <span className={`text-[7px] font-black uppercase text-center leading-tight transition-colors ${selectedFingerForEnroll === name ? 'text-brand-navy' : 'text-slate-300'}`}>{name.split(' ')[0]}</span>
                                                        <div className={`w-6 rounded-t-full shadow-inner transition-all ${
                                                            selectedFingerForEnroll === name ? 'bg-brand-navy h-28 ring-4 ring-brand-navy/10' : 
                                                            registeredFingers.some(rf => rf.finger_name === name) ? 'bg-brand-lime h-20' : 'bg-slate-300 h-20'
                                                        }`}></div>
                                                    </button>
                                                ))}
                                            </div>
                                        </div>

                                        <div className="space-y-6">
                                            <p className="text-center text-[10px] font-black text-slate-300 uppercase tracking-widest">MANO DERECHA</p>
                                            <div className="flex justify-between items-end h-40 px-4 relative">
                                                <div className="absolute inset-x-0 bottom-0 h-1 bg-slate-200 rounded-full"></div>
                                                {fingerNames.slice(5, 10).map((name) => (
                                                    <button 
                                                        key={name} 
                                                        onClick={() => setSelectedFingerForEnroll(name)}
                                                        className={`w-6 flex flex-col items-center gap-2 group transition-all ${selectedFingerForEnroll === name ? 'scale-110' : 'hover:-translate-y-2'}`}
                                                    >
                                                        <span className={`text-[7px] font-black uppercase text-center leading-tight transition-colors ${selectedFingerForEnroll === name ? 'text-brand-navy' : 'text-slate-300'}`}>{name.split(' ')[0]}</span>
                                                        <div className={`w-6 rounded-t-full shadow-inner transition-all ${
                                                            selectedFingerForEnroll === name ? 'bg-brand-navy h-28 ring-4 ring-brand-navy/10' : 
                                                            registeredFingers.some(rf => rf.finger_name === name) ? 'bg-brand-lime h-20' : 'bg-slate-300 h-20'
                                                        }`}></div>
                                                    </button>
                                                ))}
                                            </div>
                                        </div>
                                    </div>

                                    <div className="flex justify-center pt-8">
                                        <button 
                                            onClick={handleEnrollFinger}
                                            disabled={!selectedFingerForEnroll}
                                            className="bg-brand-navy text-white px-12 py-4 rounded-[28px] font-bold text-lg shadow-2xl shadow-brand-navy/20 hover:bg-brand-cyan transition-all disabled:opacity-30 disabled:grayscale flex items-center gap-4"
                                        >
                                            <i className="fas fa-fingerprint"></i> Registrar {selectedFingerForEnroll || 'Dedo'}
                                        </button>
                                    </div>
                                </div>
                            )}

                            {fingerEnrollStep === 'scanning' && (
                                <div className="text-center space-y-10 animate-in zoom-in">
                                    <div className="relative w-40 h-40 mx-auto">
                                        <div className="absolute inset-0 border-4 border-slate-100 rounded-full"></div>
                                        <div className="absolute inset-0 border-4 border-brand-cyan border-t-transparent rounded-full animate-spin"></div>
                                        <div className="absolute inset-0 flex items-center justify-center">
                                            <i className="fas fa-fingerprint text-5xl text-brand-navy animate-pulse"></i>
                                        </div>
                                    </div>
                                    <div className="space-y-2">
                                        <h4 className="text-2xl font-black text-brand-navy uppercase tracking-tight">Capturando Huella...</h4>
                                        <p className="text-slate-400 text-sm">Por favor, coloque y mantenga el dedo en el lector <strong>{selectedDevice?.name}</strong></p>
                                        <div className="mt-4 flex justify-center gap-2">
                                            {[1, 2, 3].map(i => <div key={i} className="w-12 h-1.5 rounded-full bg-brand-cyan animate-pulse"></div>)}
                                        </div>
                                    </div>
                                </div>
                            )}

                            {fingerEnrollStep === 'success' && (
                                <div className="text-center space-y-6 animate-in zoom-in">
                                    <div className="w-24 h-24 bg-brand-lime text-white rounded-full flex items-center justify-center mx-auto shadow-xl animate-bounce">
                                        <i className="fas fa-check text-4xl"></i>
                                    </div>
                                    <div className="space-y-2">
                                        <h4 className="text-3xl font-black text-brand-navy">¡Captura Exitosa!</h4>
                                        <p className="text-slate-500 font-medium italic">La firma biométrica ha sido vinculada al colaborador.</p>
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                </div>

                <div className="p-8 border-t border-slate-100 bg-slate-50/50 flex justify-end gap-4 shrink-0">
                    <button onClick={() => setShowFingerModal(false)} className="px-8 py-3 bg-white border border-slate-200 text-slate-600 rounded-2xl font-bold text-sm hover:bg-slate-100 transition-colors">Finalizar Gestión</button>
                </div>
            </div>
        </div>
      )}
    </div>
  );
};

export default CollabPersonal;