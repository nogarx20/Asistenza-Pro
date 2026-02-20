import React, { useState, useEffect } from 'react';
import { api } from '../services/api';

interface LandingProps {
  onLogin: (projects?: any[]) => void;
}

const Landing: React.FC<LandingProps> = ({ onLogin }) => {
  const [showLogin, setShowLogin] = useState(false);
  const [isForgot, setIsForgot] = useState(false);
  const [isRegister, setIsRegister] = useState(false);
  const [email, setEmail] = useState('admin@kineto.com');
  const [password, setPassword] = useState('GalaxyS2');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [availableLogins, setAvailableLogins] = useState<any[] | null>(null);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);
    try {
      const response = await api.auth.login(email, password);
      if (response.multiple && response.options) {
        setAvailableLogins(response.options);
      } else {
        localStorage.setItem('auth_token', response.token);
        localStorage.setItem('user_data', JSON.stringify(response.user));
        onLogin([response]);
      }
    } catch (err: any) {
      setError(err.message || 'Error de conexión');
    } finally {
      setIsLoading(false);
    }
  };

  const handleForgot = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);
    try {
      const res = await api.auth.forgotPassword(email);
      setSuccess(res.message);
      setTimeout(() => {
          setIsForgot(false);
          setSuccess('');
      }, 5000);
    } catch (err: any) {
      setError(err.message || 'Error procesando solicitud');
    } finally {
      setIsLoading(false);
    }
  };

  const selectCompany = (loginOption: any) => {
    localStorage.setItem('auth_token', loginOption.token);
    localStorage.setItem('user_data', JSON.stringify(loginOption.user));
    onLogin(availableLogins || [loginOption]);
  };

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-white text-brand-dark font-sans selection:bg-brand-cyan/20">
      {/* --- STICKY HEADER --- */}
      <nav className={`fixed top-0 left-0 right-0 z-[100] transition-all duration-500 ${scrolled ? 'bg-white/80 backdrop-blur-lg border-b border-slate-100 py-3 shadow-sm' : 'bg-transparent py-6'}`}>
        <div className="max-w-7xl mx-auto px-6 flex items-center justify-between">
          <div className="flex items-center gap-2.5 text-brand-navy font-bold text-2xl tracking-tight cursor-pointer" onClick={() => window.scrollTo({top: 0, behavior: 'smooth'})}>
            <div className="w-10 h-10 bg-brand-navy text-white rounded-xl flex items-center justify-center shadow-lg shadow-brand-navy/20">
                <i className="fas fa-fingerprint"></i>
            </div>
            <span>Asistenza<span className="text-brand-cyan">Pro</span></span>
          </div>
          
          <div className="hidden md:flex items-center gap-8">
            {['Funciones', 'Cómo funciona', 'Beneficios', 'Planes'].map((item, idx) => (
              <button 
                key={idx} 
                onClick={() => scrollToSection(item.toLowerCase().replace(' ', '-'))}
                className="text-sm font-semibold text-slate-500 hover:text-brand-navy transition-colors"
              >
                {item}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-3">
            <button 
              onClick={() => setShowLogin(true)}
              className="hidden sm:block text-sm font-bold text-brand-navy px-5 py-2 hover:bg-slate-50 rounded-xl transition-all"
            >
              Log In
            </button>
            <button 
              onClick={() => { setIsRegister(true); setShowLogin(true); }}
              className="bg-brand-navy text-white px-6 py-2.5 rounded-xl font-bold hover:bg-brand-cyan transition-all text-sm shadow-xl shadow-brand-navy/10 active:scale-95"
            >
              Empezar Gratis
            </button>
          </div>
        </div>
      </nav>

      {/* --- SECTION 1: HERO --- */}
      <section className="relative pt-40 pb-24 overflow-hidden">
        <div className="max-w-7xl mx-auto px-6 grid grid-cols-1 lg:grid-cols-2 gap-16 items-center">
          <div className="space-y-8 animate-in fade-in slide-in-from-left-8 duration-1000">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 bg-brand-cyan/5 border border-brand-cyan/10 rounded-full">
                <span className="relative flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-brand-cyan opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-brand-cyan"></span>
                </span>
                <span className="text-[10px] font-black uppercase tracking-widest text-brand-cyan">Nueva Versión 3.0 Enterprise</span>
            </div>
            <h1 className="text-5xl md:text-7xl font-extrabold text-brand-navy leading-[1.1] tracking-tight">
              Control total de tu <span className="text-brand-cyan">talento</span> y accesos en una sola plataforma
            </h1>
            <p className="text-xl text-slate-500 max-w-lg leading-relaxed">
              Optimiza la seguridad, el control de asistencia y la gestión de personal desde un ecosistema inteligente basado en la nube.
            </p>
            <div className="flex flex-wrap gap-4 pt-4">
              <button onClick={() => { setIsRegister(true); setShowLogin(true); }} className="bg-brand-navy text-white px-8 py-4 rounded-2xl font-bold text-lg hover:bg-brand-dark transition-all shadow-2xl shadow-brand-navy/20 flex items-center gap-3">
                Crear mi cuenta <i className="fas fa-arrow-right text-sm"></i>
              </button>
              <button onClick={() => setShowLogin(true)} className="bg-white border border-slate-200 text-slate-600 px-8 py-4 rounded-2xl font-bold text-lg hover:bg-slate-50 transition-all">
                Solicitar Demo
              </button>
            </div>
            <div className="flex items-center gap-6 pt-4 border-t border-slate-100">
                <div className="flex -space-x-3">
                    {[1,2,3,4].map(i => (
                        <div key={i} className="w-10 h-10 rounded-full border-2 border-white bg-slate-200 overflow-hidden shadow-sm">
                            <img src={`https://i.pravatar.cc/100?u=${i}`} alt="" />
                        </div>
                    ))}
                </div>
                <p className="text-xs font-medium text-slate-400">
                    <span className="font-bold text-brand-navy">+500 empresas</span> ya confían en Asistenza Pro
                </p>
            </div>
          </div>

          <div className="relative animate-in fade-in slide-in-from-right-8 duration-1000 delay-200">
            <div className="relative z-10 bg-white rounded-[40px] shadow-[0_50px_100px_-20px_rgba(10,46,80,0.15)] border border-slate-100 overflow-hidden group">
                <img src="https://images.unsplash.com/photo-1460925895917-afdab827c52f?auto=format&fit=crop&q=80&w=2426" className="w-full h-auto opacity-90 group-hover:scale-105 transition-transform duration-700" alt="Dashboard Mockup" />
                <div className="absolute inset-0 bg-gradient-to-tr from-brand-navy/20 to-transparent"></div>
                <div className="absolute top-0 left-0 w-full h-1 bg-brand-cyan/50 shadow-[0_0_20px_rgba(0,163,196,1)] animate-scan-line"></div>
            </div>
            {/* Elementos flotantes */}
            <div className="absolute -top-6 -right-6 bg-brand-lime text-white p-6 rounded-3xl shadow-xl animate-bounce-slow z-20">
                <i className="fas fa-check-circle text-2xl"></i>
            </div>
            <div className="absolute -bottom-10 -left-10 bg-white p-6 rounded-[32px] shadow-2xl border border-slate-50 z-20 hidden md:block">
                <div className="flex items-center gap-4">
                    <div className="w-12 h-12 bg-brand-cyan/10 text-brand-cyan rounded-2xl flex items-center justify-center">
                        <i className="fas fa-shield-alt"></i>
                    </div>
                    <div>
                        <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">Seguridad</p>
                        <p className="text-sm font-black text-brand-navy">Encriptación AES-256</p>
                    </div>
                </div>
            </div>
          </div>
        </div>
        
        {/* Decoración fondo */}
        <div className="absolute top-0 right-0 -z-10 w-1/3 h-1/3 bg-brand-cyan/5 blur-[120px] rounded-full"></div>
        <div className="absolute bottom-0 left-0 -z-10 w-1/4 h-1/4 bg-brand-lime/5 blur-[100px] rounded-full"></div>
      </section>

      {/* --- SECTION 2: ¿QUÉ ES? --- */}
      <section id="funciones" className="py-32 bg-slate-50/50">
        <div className="max-w-7xl mx-auto px-6">
          <div className="text-center max-w-3xl mx-auto mb-20 space-y-4">
            <h2 className="text-[10px] font-black uppercase tracking-[0.4em] text-brand-cyan">Innovación Corporativa</h2>
            <h3 className="text-4xl md:text-5xl font-extrabold text-brand-navy">Tecnología diseñada para escalar tu operación</h3>
            <p className="text-slate-500 leading-relaxed">Nuestra plataforma integra las áreas críticas de tu empresa para ofrecerte una visión 360 de tu capital humano.</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-10">
            {[
              { title: 'Control de Acceso', desc: 'Sistemas biométricos y geolocalización dinámica para garantizar que tu personal esté donde debe estar.', icon: 'fa-fingerprint', color: 'text-brand-navy', bg: 'bg-brand-navy/5' },
              { title: 'Gestión de Talento', desc: 'Fichas integrales, gestión de contratos, nómina y novedades en un flujo de trabajo simplificado.', icon: 'fa-users-cog', color: 'text-brand-cyan', bg: 'bg-brand-cyan/5' },
              { title: 'Analítica en Vivo', desc: 'KPIs en tiempo real, reportes de cumplimiento y predicción de ausentismo con inteligencia de datos.', icon: 'fa-chart-pie', color: 'text-brand-lime', bg: 'bg-brand-lime/5' }
            ].map((item, i) => (
              <div key={i} className="bg-white p-10 rounded-[40px] border border-slate-100 shadow-sm hover:shadow-xl hover:-translate-y-2 transition-all duration-500 group">
                <div className={`w-16 h-16 ${item.bg} ${item.color} rounded-2xl flex items-center justify-center text-2xl mb-8 group-hover:scale-110 transition-transform`}>
                  <i className={`fas ${item.icon}`}></i>
                </div>
                <h4 className="text-2xl font-bold text-brand-navy mb-4">{item.title}</h4>
                <p className="text-slate-500 leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* --- SECTION 3: CÓMO FUNCIONA --- */}
      <section id="cómo-funciona" className="py-32 overflow-hidden">
        <div className="max-w-7xl mx-auto px-6">
          <div className="flex flex-col lg:flex-row gap-20">
            <div className="lg:w-1/2 space-y-12">
              <div className="space-y-4">
                <h2 className="text-[10px] font-black uppercase tracking-[0.4em] text-brand-cyan">Implementación Ágil</h2>
                <h3 className="text-4xl md:text-5xl font-extrabold text-brand-navy">Tu empresa activa en minutos</h3>
              </div>

              <div className="space-y-10 relative">
                <div className="absolute left-6 top-8 bottom-8 w-px bg-slate-100 hidden md:block"></div>
                
                {[
                  { step: '01', title: 'Registro Estructurado', desc: 'Crea el perfil de tu organización y carga tu base de colaboradores de forma masiva.' },
                  { step: '02', title: 'Configuración de Reglas', desc: 'Define turnos, geocercas de seguridad y jerarquías de permisos personalizadas.' },
                  { step: '03', title: 'Supervisión Activa', desc: 'Monitorea ingresos y salidas en tiempo real desde cualquier dispositivo móvil.' },
                  { step: '04', title: 'Toma de Decisiones', desc: 'Exporta auditorías y utiliza los insights para optimizar tu productividad.' }
                ].map((step, i) => (
                  <div key={i} className="flex gap-8 group relative z-10">
                    <div className="w-12 h-12 rounded-2xl bg-white border border-slate-200 flex items-center justify-center font-black text-brand-navy shadow-sm group-hover:bg-brand-navy group-hover:text-white transition-all duration-300">
                      {step.step}
                    </div>
                    <div className="flex-1 pt-1">
                      <h4 className="text-xl font-bold text-brand-navy mb-2">{step.title}</h4>
                      <p className="text-slate-500 leading-relaxed">{step.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:w-1/2 relative flex items-center justify-center">
                <div className="w-full aspect-square bg-brand-cyan/5 rounded-[80px] absolute -rotate-6 scale-110"></div>
                <div className="w-full aspect-square bg-white rounded-[60px] shadow-2xl relative z-10 p-12 flex flex-col justify-center border border-slate-100">
                    <div className="space-y-8">
                        <div className="flex items-center justify-between">
                            <p className="font-black text-brand-navy uppercase tracking-widest text-xs">Carga de Datos</p>
                            <span className="text-brand-lime font-bold">85%</span>
                        </div>
                        <div className="h-3 w-full bg-slate-100 rounded-full overflow-hidden">
                            <div className="h-full bg-brand-cyan w-[85%] rounded-full animate-pulse"></div>
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                            {[1,2,3,4].map(i => (
                                <div key={i} className="p-4 bg-slate-50 rounded-2xl border border-slate-100">
                                    <div className="w-8 h-8 rounded-lg bg-white mb-3 shadow-sm"></div>
                                    <div className="h-2 w-1/2 bg-slate-200 rounded-full mb-1"></div>
                                    <div className="h-2 w-3/4 bg-slate-100 rounded-full"></div>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            </div>
          </div>
        </div>
      </section>

      {/* --- SECTION 4: BENEFICIOS --- */}
      <section id="beneficios" className="py-32 bg-brand-navy">
        <div className="max-w-7xl mx-auto px-6 text-center text-white">
          <div className="max-w-3xl mx-auto mb-20 space-y-6">
            <h2 className="text-[10px] font-black uppercase tracking-[0.4em] text-brand-cyan">Ventaja Competitiva</h2>
            <h3 className="text-4xl md:text-5xl font-extrabold">Diseñado para el ROI empresarial</h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {[
              { title: 'Zero Errores', desc: 'Elimina las discrepancias en nómina causadas por registros manuales defectuosos.', icon: 'fa-shield-virus' },
              { title: 'Ahorro de Tiempo', desc: 'Automatiza procesos repetitivos en RRHH y enfócate en el crecimiento.', icon: 'fa-bolt' },
              { title: 'Seguridad Blindada', desc: 'Protocolos de acceso con biometría para evitar suplantaciones de identidad.', icon: 'fa-lock' },
              { title: 'Escalabilidad', desc: 'Plataforma lista para crecer desde 10 hasta 10,000 colaboradores sin fricción.', icon: 'fa-rocket' },
              { title: 'Cumplimiento Legal', desc: 'Reportes listos para auditorías laborales bajo normativas vigentes.', icon: 'fa-balance-scale' },
              { title: 'Soporte 24/7', desc: 'Equipo técnico especializado siempre listo para acompañar tu operación.', icon: 'fa-headset' }
            ].map((benefit, i) => (
              <div key={i} className="bg-white/5 border border-white/10 p-10 rounded-[40px] text-left hover:bg-white/10 transition-all duration-300">
                <div className="w-12 h-12 bg-brand-cyan rounded-2xl flex items-center justify-center text-brand-navy text-xl mb-6 shadow-lg shadow-brand-cyan/20">
                  <i className={`fas ${benefit.icon}`}></i>
                </div>
                <h4 className="text-xl font-bold mb-3">{benefit.title}</h4>
                <p className="text-white/60 text-sm leading-relaxed">{benefit.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* --- SECTION 5: PLANES --- */}
      <section id="planes" className="py-32">
        <div className="max-w-7xl mx-auto px-6">
          <div className="text-center max-w-3xl mx-auto mb-20 space-y-4">
            <h2 className="text-[10px] font-black uppercase tracking-[0.4em] text-brand-cyan">Suscripción Flexible</h2>
            <h3 className="text-4xl md:text-5xl font-extrabold text-brand-navy">Planes que crecen contigo</h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 items-stretch">
            {[
              { plan: 'Basic', price: '49', color: 'slate', features: ['Hasta 50 colaboradores', 'Geolocalización estándar', 'Reportes CSV', 'Soporte vía email'], recommended: false },
              { plan: 'Professional', price: '99', color: 'cyan', features: ['Colaboradores ilimitados', 'Biometría facial', 'App móvil supervisores', 'API de integración', 'Soporte prioritario'], recommended: true },
              { plan: 'Enterprise', price: 'Personalizado', color: 'navy', features: ['Multisucursal global', 'Gestión de nómina avanzada', 'Módulo de IA predictivo', 'Account Manager dedicado', 'SLA garantizado'], recommended: false }
            ].map((item, i) => (
              <div key={i} className={`flex flex-col p-10 rounded-[48px] border transition-all duration-500 relative ${item.recommended ? 'border-brand-cyan shadow-2xl scale-105 z-10 bg-white' : 'border-slate-100 hover:border-brand-navy/20 bg-slate-50/50'}`}>
                {item.recommended && (
                    <div className="absolute -top-4 left-1/2 -translate-x-1/2 bg-brand-cyan text-white text-[10px] font-black uppercase px-4 py-1.5 rounded-full tracking-widest shadow-lg">Más Popular</div>
                )}
                <div className="mb-10">
                    <h4 className="text-xl font-bold text-brand-navy mb-4">{item.plan}</h4>
                    <div className="flex items-baseline gap-1">
                        <span className="text-4xl font-black text-brand-navy">{item.price === 'Personalizado' ? '' : '$'}{item.price}</span>
                        {item.price !== 'Personalizado' && <span className="text-slate-400 font-bold">/mes</span>}
                    </div>
                </div>
                <div className="space-y-4 mb-12 flex-1">
                    {item.features.map((f, j) => (
                        <div key={j} className="flex items-center gap-3 text-sm font-medium text-slate-600">
                            <i className="fas fa-check-circle text-brand-lime"></i> {f}
                        </div>
                    ))}
                </div>
                <button 
                  onClick={() => { setIsRegister(true); setShowLogin(true); }}
                  className={`w-full py-4 rounded-[24px] font-bold transition-all active:scale-95 ${item.recommended ? 'bg-brand-cyan text-white shadow-xl shadow-brand-cyan/20 hover:bg-brand-navy' : 'bg-brand-navy text-white hover:bg-brand-dark'}`}
                >
                    Elegir {item.plan}
                </button>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* --- SECTION 6: CONFIANZA --- */}
      <section className="py-24 border-t border-slate-100">
        <div className="max-w-7xl mx-auto px-6">
            <p className="text-center text-[10px] font-black text-slate-300 uppercase tracking-[0.5em] mb-12">Empresas líderes en el sector utilizan Asistenza Pro</p>
            <div className="flex flex-wrap justify-center items-center gap-12 md:gap-24 opacity-30 grayscale transition-all hover:grayscale-0">
                <i className="fab fa-amazon text-5xl"></i>
                <i className="fab fa-microsoft text-5xl"></i>
                <i className="fab fa-google text-5xl"></i>
                <i className="fab fa-apple text-5xl"></i>
                <i className="fab fa-stripe text-5xl"></i>
            </div>
        </div>
      </section>

      {/* --- FOOTER --- */}
      <footer className="bg-slate-50 pt-24 pb-12 border-t border-slate-200">
        <div className="max-w-7xl mx-auto px-6">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-16 mb-20">
                <div className="space-y-6">
                    <div className="flex items-center gap-2.5 text-brand-navy font-bold text-2xl tracking-tight">
                        <div className="w-10 h-10 bg-brand-navy text-white rounded-xl flex items-center justify-center">
                            <i className="fas fa-fingerprint"></i>
                        </div>
                        <span>Asistenza<span className="text-brand-cyan">Pro</span></span>
                    </div>
                    <p className="text-sm text-slate-500 leading-relaxed">Infraestructura tecnológica para la gestión eficiente de capital humano y seguridad física corporativa.</p>
                    <div className="flex gap-4">
                        {['twitter', 'facebook', 'linkedin', 'instagram'].map(s => (
                            <a key={s} href="#" className="w-10 h-10 bg-white border border-slate-200 rounded-xl flex items-center justify-center text-slate-400 hover:text-brand-navy hover:border-brand-navy transition-all shadow-sm">
                                <i className={`fab fa-${s}`}></i>
                            </a>
                        ))}
                    </div>
                </div>

                <div>
                    <h5 className="font-bold text-brand-navy mb-8 uppercase text-[10px] tracking-widest">Producto</h5>
                    <ul className="space-y-4 text-sm text-slate-500 font-medium">
                        <li><a href="#" className="hover:text-brand-cyan transition-colors">Características</a></li>
                        <li><a href="#" className="hover:text-brand-cyan transition-colors">Seguridad</a></li>
                        <li><a href="#" className="hover:text-brand-cyan transition-colors">API Docs</a></li>
                        <li><a href="#" className="hover:text-brand-cyan transition-colors">Precios</a></li>
                    </ul>
                </div>

                <div>
                    <h5 className="font-bold text-brand-navy mb-8 uppercase text-[10px] tracking-widest">Empresa</h5>
                    <ul className="space-y-4 text-sm text-slate-500 font-medium">
                        <li><a href="#" className="hover:text-brand-cyan transition-colors">Sobre nosotros</a></li>
                        <li><a href="#" className="hover:text-brand-cyan transition-colors">Clientes</a></li>
                        <li><a href="#" className="hover:text-brand-cyan transition-colors">Carreras</a></li>
                        <li><a href="#" className="hover:text-brand-cyan transition-colors">Blog</a></li>
                    </ul>
                </div>

                <div>
                    <h5 className="font-bold text-brand-navy mb-8 uppercase text-[10px] tracking-widest">Soporte</h5>
                    <ul className="space-y-4 text-sm text-slate-500 font-medium">
                        <li><a href="#" className="hover:text-brand-cyan transition-colors">Centro de Ayuda</a></li>
                        <li><a href="#" className="hover:text-brand-cyan transition-colors">Contacto</a></li>
                        <li><a href="#" className="hover:text-brand-cyan transition-colors">Estatus</a></li>
                        <li><a href="#" className="hover:text-brand-cyan transition-colors">Privacidad</a></li>
                    </ul>
                </div>
            </div>

            <div className="pt-12 border-t border-slate-200 flex flex-col md:flex-row justify-between items-center gap-6">
                <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">© 2024 Asistenza Pro. Todos los derechos reservados.</p>
                <div className="flex gap-8 text-xs font-bold text-slate-400 uppercase tracking-widest">
                    <a href="#" className="hover:text-brand-navy transition-colors">Términos</a>
                    <a href="#" className="hover:text-brand-navy transition-colors">Privacidad</a>
                    <a href="#" className="hover:text-brand-navy transition-colors">Cookies</a>
                </div>
            </div>
        </div>
      </footer>

      {/* --- AUTH MODAL (LOGIN / REGISTER / FORGOT) --- */}
      {showLogin && (
        <div className="fixed inset-0 z-[1000] flex items-center justify-center px-4 overflow-y-auto">
          <div className="absolute inset-0 bg-brand-navy/60 backdrop-blur-md" onClick={() => { setShowLogin(false); setAvailableLogins(null); setIsForgot(false); setIsRegister(false); }}></div>
          <div className="relative bg-white w-full max-w-md p-10 rounded-[48px] shadow-2xl animate-in zoom-in duration-300">
            <div className="text-center mb-10">
              <div className="w-16 h-16 bg-brand-navy/5 text-brand-navy rounded-[24px] flex items-center justify-center mx-auto mb-6 text-2xl">
                 <i className={`fas ${isForgot ? 'fa-key' : isRegister ? 'fa-building' : 'fa-lock-open'}`}></i>
              </div>
              <h2 className="text-3xl font-black text-brand-navy tracking-tight">
                {availableLogins ? 'Selector Global' : isForgot ? 'Recuperar Cuenta' : isRegister ? 'Registro Empresas' : 'Bienvenido'}
              </h2>
              <p className="text-slate-400 mt-2 font-medium">
                {availableLogins ? 'Detectamos múltiples organizaciones vinculadas' : isForgot ? 'Le enviaremos un token de acceso' : isRegister ? 'Inicia tu prueba gratuita hoy mismo' : 'Ingresa tus credenciales corporativas'}
              </p>
            </div>
            
            {error && <div className="mb-6 p-4 bg-red-50 text-brand-red text-xs font-black rounded-2xl border border-brand-red/10 text-center animate-shake uppercase tracking-tighter">{error}</div>}
            {success && <div className="mb-6 p-4 bg-brand-lime/10 text-brand-lime text-xs font-black rounded-2xl border border-brand-lime/20 text-center uppercase tracking-tighter">{success}</div>}
            
            {availableLogins ? (
              <div className="space-y-3">
                {availableLogins.map((option, idx) => (
                  <button 
                    key={idx}
                    onClick={() => selectCompany(option)}
                    className="w-full p-5 text-left border border-slate-100 rounded-3xl hover:bg-brand-cyan/5 hover:border-brand-cyan transition-all flex items-center justify-between group bg-slate-50/50"
                  >
                    <div>
                      <p className="font-bold text-brand-navy group-hover:text-brand-cyan">{option.companyName}</p>
                      <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mt-1">Acceso Administrativo</p>
                    </div>
                    <i className="fas fa-chevron-right text-slate-300 group-hover:text-brand-cyan group-hover:translate-x-1 transition-all"></i>
                  </button>
                ))}
                <button 
                  onClick={() => setAvailableLogins(null)}
                  className="w-full text-center text-xs font-black text-slate-400 mt-6 hover:text-brand-navy uppercase tracking-widest transition-colors"
                >
                  Regresar al login
                </button>
              </div>
            ) : isForgot ? (
              <form className="space-y-6" onSubmit={handleForgot}>
                <div className="space-y-1">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] ml-2">Email Registrado</label>
                    <input type="email" placeholder="email@empresa.com" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full px-6 py-4 bg-slate-50 border border-slate-100 rounded-[24px] outline-none focus:bg-white focus:border-brand-cyan transition-all font-medium" required />
                </div>
                <button type="submit" disabled={isLoading} className="w-full bg-brand-navy text-white py-4 rounded-[24px] font-black text-lg shadow-xl shadow-brand-navy/20 hover:bg-brand-cyan transition-all active:scale-95 disabled:opacity-50">
                  {isLoading ? <i className="fas fa-circle-notch animate-spin"></i> : 'Enviar Instrucciones'}
                </button>
                <button type="button" onClick={() => setIsForgot(false)} className="w-full text-center text-xs font-black text-slate-400 mt-2 hover:text-brand-navy uppercase tracking-widest transition-colors">
                  Volver al inicio de sesión
                </button>
              </form>
            ) : isRegister ? (
                <div className="space-y-6">
                    <div className="space-y-4">
                        <div className="space-y-1">
                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] ml-2">Nombre de la Empresa</label>
                            <input type="text" placeholder="Compañía S.A.S" className="w-full px-6 py-4 bg-slate-50 border border-slate-100 rounded-[24px] outline-none focus:bg-white focus:border-brand-cyan transition-all font-medium" />
                        </div>
                        <div className="space-y-1">
                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] ml-2">Email de Contacto</label>
                            <input type="email" placeholder="admin@empresa.com" className="w-full px-6 py-4 bg-slate-50 border border-slate-100 rounded-[24px] outline-none focus:bg-white focus:border-brand-cyan transition-all font-medium" />
                        </div>
                    </div>
                    <button className="w-full bg-brand-navy text-white py-4 rounded-[24px] font-black text-lg shadow-xl shadow-brand-navy/20 hover:bg-brand-cyan transition-all active:scale-95">
                        Crear Organización
                    </button>
                    <div className="text-center">
                        <button onClick={() => setIsRegister(false)} className="text-xs font-black text-slate-400 uppercase tracking-widest hover:text-brand-navy transition-colors">
                            ¿Ya tienes cuenta? Entra aquí
                        </button>
                    </div>
                </div>
            ) : (
              <form className="space-y-6" onSubmit={handleLogin}>
                <div className="space-y-4">
                    <div className="space-y-1">
                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] ml-2">Correo Corporativo</label>
                        <input type="email" placeholder="usuario@kineto.com" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full px-6 py-4 bg-slate-50 border border-slate-100 rounded-[24px] outline-none focus:bg-white focus:border-brand-cyan transition-all font-medium" required />
                    </div>
                    <div className="space-y-1">
                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] ml-2">Contraseña Segura</label>
                        <input type="password" placeholder="••••••••" value={password} onChange={(e) => setPassword(e.target.value)} className="w-full px-6 py-4 bg-slate-50 border border-slate-100 rounded-[24px] outline-none focus:bg-white focus:border-brand-cyan transition-all font-medium" required />
                    </div>
                </div>
                <div className="flex justify-between items-center px-2">
                    <label className="flex items-center gap-2 cursor-pointer">
                        <input type="checkbox" className="w-4 h-4 accent-brand-navy" />
                        <span className="text-[10px] font-bold text-slate-500 uppercase tracking-tighter">Recordarme</span>
                    </label>
                    <button type="button" onClick={() => setIsForgot(true)} className="text-[10px] font-black text-brand-cyan uppercase tracking-widest hover:underline">
                        ¿Olvidaste el acceso?
                    </button>
                </div>
                <button type="submit" disabled={isLoading} className="w-full bg-brand-navy text-white py-4 rounded-[24px] font-black text-lg shadow-xl shadow-brand-navy/20 hover:bg-brand-cyan transition-all active:scale-95 flex items-center justify-center gap-3">
                  {isLoading ? <i className="fas fa-circle-notch animate-spin"></i> : <><i className="fas fa-sign-in-alt"></i> Autenticar</>}
                </button>
                <div className="relative py-4">
                    <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-slate-100"></div></div>
                    <div className="relative flex justify-center text-[10px] font-black uppercase tracking-widest"><span className="bg-white px-4 text-slate-300">O acceder con</span></div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                    <button type="button" className="flex items-center justify-center gap-2 py-3 border border-slate-200 rounded-2xl hover:bg-slate-50 transition-all font-bold text-xs"><i className="fab fa-google text-red-500"></i> Google</button>
                    <button type="button" className="flex items-center justify-center gap-2 py-3 border border-slate-200 rounded-2xl hover:bg-slate-50 transition-all font-bold text-xs"><i className="fab fa-microsoft text-blue-500"></i> Microsoft</button>
                </div>
                <div className="text-center pt-2">
                    <button type="button" onClick={() => setIsRegister(true)} className="text-xs font-black text-slate-400 uppercase tracking-widest hover:text-brand-navy transition-colors">
                        ¿No tienes empresa? Regístrate
                    </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default Landing;