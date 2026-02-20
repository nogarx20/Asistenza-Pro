import React, { useState, useEffect, useRef } from 'react';
import { api } from '../services/api';
import * as faceapi from 'face-api.js';

interface MarkingProps {
  tenantId: string;
}

const Marking: React.FC<MarkingProps> = ({ tenantId }) => {
  const [currentTime, setCurrentTime] = useState(new Date());
  // Inicia directamente en biometría para reconocimiento automático
  const [markingStep, setMarkingStep] = useState<'biometrics' | 'scanning' | 'success' | 'error'>('biometrics');
  const [feedback, setFeedback] = useState<any>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [errorSubtext, setErrorSubtext] = useState('');
  const [modelsLoaded, setModelsLoaded] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  
  const [failCount, setFailCount] = useState(0);
  const [isLocked, setIsLocked] = useState(false);

  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const isCameraActive = useRef<boolean>(false);
  const detectionIntervalRef = useRef<number | null>(null);

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    const loadModels = async () => {
        try {
            const MODEL_URL = 'https://raw.githubusercontent.com/justadudewhohacks/face-api.js/master/weights';
            await Promise.all([
                faceapi.loadSsdMobilenetv1Model(MODEL_URL),
                faceapi.loadFaceLandmarkModel(MODEL_URL),
                faceapi.loadFaceRecognitionModel(MODEL_URL)
            ]);
            setModelsLoaded(true);
        } catch (err) { console.error("Error biometría", err); }
    };
    loadModels();
    return () => { 
        clearInterval(timer); 
        stopCamera();
        if (detectionIntervalRef.current) clearInterval(detectionIntervalRef.current);
    };
  }, []);

  // Iniciar cámara automáticamente al cargar o al resetear a biometrics
  useEffect(() => {
    if (modelsLoaded && markingStep === 'biometrics' && !isLocked) {
        startCamera();
    }
  }, [modelsLoaded, markingStep, isLocked]);

  const stopCamera = () => {
    isCameraActive.current = false;
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(t => t.stop());
      streamRef.current = null;
    }
    if (detectionIntervalRef.current) {
        clearInterval(detectionIntervalRef.current);
        detectionIntervalRef.current = null;
    }
  };

  const startCamera = async () => {
    if (isCameraActive.current) return;
    isCameraActive.current = true;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' } });
      if (!isCameraActive.current) { stream.getTracks().forEach(t => t.stop()); return; }
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
        startDetectionLoop();
      }
    } catch (err) {
      handleFaceIdError({ status: 500, message: 'No pudimos acceder a tu cámara. Revisa los permisos del navegador.' });
    }
  };

  const startDetectionLoop = () => {
      if (detectionIntervalRef.current) clearInterval(detectionIntervalRef.current);
      detectionIntervalRef.current = window.setInterval(async () => {
          if (!videoRef.current || isProcessing || markingStep !== 'biometrics' || !modelsLoaded) return;
          try {
              const detection = await faceapi.detectSingleFace(videoRef.current).withFaceLandmarks().withFaceDescriptor();
              if (detection && detection.detection.score > 0.85) {
                  processMarking(Array.from(detection.descriptor) as number[]);
              }
          } catch (e) { console.warn(e); }
      }, 600);
  };

  const handleFaceIdError = (err: any) => {
    stopCamera();
    setIsProcessing(false);
    const status = err.status || (err.code === 'MATCH_FAILED' ? 401 : 500);
    
    let title = "¡Vaya! Algo no salió bien";
    let subtext = "Tuvimos un problema al intentar reconocerte. Por favor, inténtalo de nuevo.";
    
    if (status === 401) {
        const currentFails = failCount + 1;
        setFailCount(currentFails);
        if (currentFails >= 3) {
            setIsLocked(true);
            title = "Estación en pausa";
            subtext = "Has superado los intentos permitidos. Por favor, contacta con tu supervisor para que te ayude.";
        } else {
            title = "No pudimos reconocerte";
            subtext = `Tu rostro no coincide con nuestros registros. Intento ${currentFails} de 3.`;
        }
    } else if (status === 400) {
        title = "Mejora tu posición";
        subtext = "Asegúrate de estar frente a la cámara y en un lugar con buena iluminación para que podamos verte bien.";
    } else if (err.message && err.message.includes('geocerca')) {
        title = "Ubicación no permitida";
        subtext = "Detectamos que no estás dentro del área de marcaje autorizada.";
    }

    setErrorMsg(title);
    setErrorSubtext(subtext);
    setMarkingStep('error');
    
    // Auto reset tras error si no está bloqueado para permitir nueva detección
    if (!isLocked && (status !== 401 || failCount + 1 < 3)) {
        setTimeout(() => {
            // Solo si seguimos en la pantalla de error
            setMarkingStep('biometrics');
            setFeedback(null);
            setIsProcessing(false);
            // La cámara se reiniciará por el useEffect dependiente de markingStep
        }, 5000);
    }
  };

  const processMarking = async (descriptor: number[]) => {
    if (isLocked || isProcessing) return;
    setIsProcessing(true);
    setMarkingStep('scanning');
    
    try {
      const coords = await new Promise<any>((res) => {
        navigator.geolocation.getCurrentPosition(p => res({lat: p.coords.latitude, lng: p.coords.longitude}), () => res({lat: 0, lng: 0}), {timeout: 5000});
      });

      const response = await api.biometrics.identifyAndMark({ 
        descriptor,
        lat: coords.lat || undefined, 
        lng: coords.lng || undefined 
      });
      
      stopCamera();
      setFeedback(response);
      setFailCount(0); 
      setMarkingStep('success');
      setIsProcessing(false);
      
      // Regresar a la detección tras 8 segundos de éxito
      setTimeout(() => { 
        setFeedback(null);
        setMarkingStep('biometrics'); 
      }, 8000);
    } catch (err: any) {
      handleFaceIdError(err);
    }
  };

  return (
    <div className="max-w-4xl mx-auto h-full flex flex-col items-center justify-center space-y-12 py-12 animate-in fade-in">
      <div className="text-center space-y-2">
        <h2 className="text-7xl font-black text-brand-navy tracking-tight tabular-nums">
          {currentTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
        </h2>
        <p className="text-lg text-slate-400 font-bold uppercase tracking-[0.3em]">
          {currentTime.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' })}
        </p>
      </div>

      <div className="w-full max-w-md bg-white rounded-[48px] shadow-2xl border border-slate-200 p-10 relative overflow-hidden transition-all duration-500">
        
        {markingStep === 'biometrics' && (
          <div className="text-center space-y-8 animate-in zoom-in duration-500">
            <div className="relative w-64 h-64 mx-auto bg-black rounded-[40px] overflow-hidden border-4 border-brand-navy shadow-2xl">
              <video ref={videoRef} autoPlay playsInline muted className="w-full h-full object-cover" />
              <div className="absolute inset-0 border-[20px] border-white/10 pointer-events-none"></div>
              <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-48 h-48 border-2 border-brand-cyan rounded-full border-dashed animate-pulse"></div>
              <div className="absolute top-0 left-0 w-full h-1 bg-brand-cyan shadow-[0_0_20px_rgba(0,163,196,1)] animate-scan-line"></div>
            </div>
            <div>
              <h3 className="text-xl font-bold text-brand-navy">Hola, por favor acércate</h3>
              <p className="text-slate-400 text-sm mt-2">Estamos listos para reconocerte automáticamente.</p>
              {failCount > 0 && <p className="text-xs text-brand-red font-bold mt-1">Llevamos {failCount} {failCount === 1 ? 'intento' : 'intentos'}. Tienes 3 en total.</p>}
            </div>
            <div className="py-4 flex flex-col items-center justify-center gap-3 text-brand-cyan font-bold">
                <i className="fas fa-circle-notch animate-spin text-2xl"></i> 
                <span className="text-[10px] uppercase tracking-widest">Identificando...</span>
            </div>
          </div>
        )}

        {markingStep === 'scanning' && (
          <div className="text-center space-y-8 animate-in zoom-in py-10">
            <div className="w-24 h-24 border-4 border-brand-cyan border-t-transparent rounded-full animate-spin mx-auto"></div>
            <div>
              <h3 className="text-2xl font-bold text-brand-navy">Estamos validando</h3>
              <p className="text-slate-500 mt-2">Revisando tu horario y ubicación...</p>
            </div>
          </div>
        )}

        {markingStep === 'success' && feedback && (
          <div className="text-center space-y-6 animate-in zoom-in duration-300">
            <div className="w-20 h-20 bg-brand-lime text-white rounded-full flex items-center justify-center mx-auto shadow-xl animate-bounce">
              <i className="fas fa-check text-4xl"></i>
            </div>
            <div>
              <h3 className="text-3xl font-black text-brand-navy tracking-tight leading-tight">¡Todo listo!</h3>
              <p className="text-brand-cyan text-lg mt-1 font-bold uppercase">{feedback.collaboratorName}</p>
            </div>
            
            <div className="space-y-2">
                <div className={`p-4 rounded-2xl border flex items-center justify-between ${feedback.validation?.shift_match ? 'bg-brand-lime/5 border-brand-lime/20 text-brand-lime' : 'bg-red-50 border-brand-red/20 text-brand-red'}`}>
                    <div className="flex items-center gap-3 text-left">
                        <i className={`fas ${feedback.validation?.shift_match ? 'fa-clock' : 'fa-calendar-times'}`}></i>
                        <span className="text-[10px] font-black uppercase tracking-widest">{feedback.validation?.shift_match ? 'Turno correcto' : (feedback.validation?.has_schedule ? 'Fuera de horario' : 'Sin turno programado')}</span>
                    </div>
                </div>
                <div className={`p-4 rounded-2xl border flex items-center justify-between ${feedback.validation?.zone_match ? 'bg-brand-cyan/5 border-brand-cyan/20 text-brand-cyan' : 'bg-amber-50 border-amber-200 text-amber-600'}`}>
                    <div className="flex items-center gap-3 text-left">
                        <i className={`fas ${feedback.validation?.zone_match ? 'fa-location-dot' : 'fa-map-pin'}`}></i>
                        <span className="text-[10px] font-black uppercase tracking-widest">{feedback.validation?.zone_match ? 'Ubicación confirmada' : 'Fuera del área permitida'}</span>
                    </div>
                </div>
            </div>

            <div className="bg-slate-50 p-4 rounded-2xl border border-slate-100 flex justify-between">
                <div className="text-left">
                  <p className="text-[9px] uppercase font-black text-slate-400">Hora</p>
                  <p className="text-sm font-bold text-brand-navy">{new Date(feedback.time).toLocaleTimeString()}</p>
                </div>
                <div className="text-right">
                  <p className="text-[9px] uppercase font-black text-slate-400">Tipo</p>
                  <p className={`text-sm font-bold ${feedback.type === 'IN' ? 'text-brand-lime' : 'text-brand-red'}`}>
                    {feedback.type === 'IN' ? 'ENTRADA' : 'SALIDA'}
                  </p>
                </div>
            </div>
            <p className="text-[9px] text-slate-400 italic">Identidad confirmada al {Math.round(feedback.confidence * 100)}%.</p>
          </div>
        )}

        {markingStep === 'error' && (
          <div className="text-center space-y-8 animate-in zoom-in">
            <div className="w-24 h-24 bg-red-50 text-brand-red rounded-full flex items-center justify-center mx-auto">
              <i className="fas fa-exclamation-triangle text-3xl"></i>
            </div>
            <div>
              <h3 className="text-2xl font-black text-brand-navy">{errorMsg}</h3>
              <p className="text-slate-500 text-sm mt-2 px-4 leading-relaxed">{errorSubtext}</p>
            </div>
            {!isLocked && (
                <div className="pt-4 flex flex-col gap-2">
                    <button 
                        onClick={() => { setMarkingStep('biometrics'); startCamera(); }} 
                        className="w-full bg-brand-navy text-white py-4 rounded-2xl font-bold hover:bg-brand-dark transition-all text-sm shadow-lg"
                    >
                        Intentar de nuevo ahora
                    </button>
                    <p className="text-[10px] text-slate-400 animate-pulse">La detección se reiniciará sola en unos segundos...</p>
                </div>
            )}
            {isLocked && (
                <div className="pt-4">
                    <button onClick={() => window.location.reload()} className="w-full bg-slate-900 text-white py-4 rounded-2xl font-bold text-sm">Reiniciar sistema</button>
                </div>
            )}
          </div>
        )}
      </div>
      
      <div className="flex gap-8 text-[10px] font-black text-slate-300 uppercase tracking-widest">
         <div className="flex items-center gap-2"><i className="fas fa-shield-alt text-brand-cyan"></i> Identidad por IA</div>
         <div className="flex items-center gap-2"><i className="fas fa-satellite text-brand-lime"></i> Validación GPS</div>
         <div className="flex items-center gap-2"><i className="fas fa-clock text-brand-cyan"></i> Turnos en Tiempo Real</div>
      </div>
    </div>
  );
};

export default Marking;