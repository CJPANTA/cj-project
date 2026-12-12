import { useState, useEffect } from 'react';
import PrintButton from '../components/PrintButton';
import { catalogoAHtml } from '../utils/printService';
import { supabase } from '../lib/supabaseClient';
import AdminBiblioteca from '../components/AdminBiblioteca';

export default function Biblioteca({ temaOscuro }) {
  const [libros, setLibros] = useState([]);
  const [categorias, setCategorias] = useState([]);
  const [catActiva, setCatActiva] = useState('Todas');
  const [archivoSeleccionado, setArchivoSeleccionado] = useState(null);
  const [busqueda, setBusqueda] = useState('');
  const [cargando, setCargando] = useState(true);
  const [mostrarAdmin, setMostrarAdmin] = useState(false); // NUEVO ESTADO
  const [esAdmin, setEsAdmin] = useState(false);

  // Validar si el usuario actual es Admin (rol 1)
  useEffect(() => {
    const verificarRol = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (session?.user) {
        const { data: perfil } = await supabase
          .from('profiles')
          .select('rol')
          .eq('id', session.user.id)
          .single();
        
        if (perfil && perfil.rol === 1) {
          setEsAdmin(true);
        }
      }
    };
    verificarRol();
  }, []);

  useEffect(() => {
    const cargarDatos = async () => {
      try {
        // Leemos directamente de la tabla en Supabase
        const { data, error } = await supabase
          .from('libros')
          .select('*')
          .order('creado_en', { ascending: false });

        if (error) throw error;

        if (data) {
          setLibros(data);
          const cats = [...new Set(data.map(l => l.categoria || l.curso_relacionado).filter(Boolean))].sort();
          setCategorias(cats);
        }
        setCargando(false);
      } catch (e) {
        console.error("Error en Biblioteca:", e);
        setCargando(false);
      }
    };
    cargarDatos();
  }, []);

  // ============================================================
  // Preparar el visor con detección de extensión
  // ============================================================
  const prepararLector = (item) => {
    // Tomamos el nombre exacto de la columna nombre_archivo
    let nombreArchivo = item.nombre_archivo || 'documento_desconocido.pdf';
    
    // Reemplazamos espacios por guiones bajos (por si las dudas)
    nombreArchivo = nombreArchivo.replace(/\s+/g, '_');

    // Si por error no tiene extensión, le ponemos .pdf
    if (!nombreArchivo.toLowerCase().endsWith('.pdf') && !nombreArchivo.toLowerCase().endsWith('.pptx') && !nombreArchivo.toLowerCase().endsWith('.ppt')) {
      nombreArchivo += '.pdf';
    }

    // Detectar extensión
    let extension = 'pdf';
    const match = nombreArchivo.match(/\.([^.]+)$/);
    if (match) {
      extension = match[1].toLowerCase();
    }

    // Construir URL pública del archivo en Supabase Storage
    const { data } = supabase.storage
      .from('biblioteca-pdfs')
      .getPublicUrl(nombreArchivo); 
    
    const rawUrl = data.publicUrl;

    // Título bonito para mostrar en pantalla (sin guiones bajos ni .pdf)
    const tituloPantalla = nombreArchivo.replace(`.${extension}`, '').replace(/_/g, ' ');

    // Seleccionar visor según extensión
    let viewerUrl = null;
    const esPpt = ['ppt', 'pptx'].includes(extension);
    const esPdf = extension === 'pdf';

    if (esPdf) {
      viewerUrl = `https://docs.google.com/viewer?url=${encodeURIComponent(rawUrl)}&embedded=true`;
    } else if (esPpt) {
      viewerUrl = `https://view.officeapps.live.com/op/embed.aspx?src=${encodeURIComponent(rawUrl)}`;
    } else {
      viewerUrl = null;
    }

    setArchivoSeleccionado({
      titulo: tituloPantalla,
      autor: item.autor || 'Institucional',
      viewer: viewerUrl,
      download: rawUrl,
      extension: extension,
      esPpt: esPpt,
      esPdf: esPdf,
      soportado: esPdf || esPpt,
    });
  };

  const normalizar = (str) => str.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

  const filtrados = libros.filter(l => {
    const coincideCat = catActiva === 'Todas' || l.categoria === catActiva || l.curso_relacionado === catActiva;
    const textoBusqueda = (l.titulo || '').toLowerCase();
    const coincideBusq = !busqueda || normalizar(textoBusqueda).includes(normalizar(busqueda));
    return coincideCat && coincideBusq;
  });

  // ============================================================
  // Preparar items para imprimir el catálogo filtrado
  // ============================================================
  const prepararCatalogoImprimible = () => {
    return filtrados.map((l) => {
      const nombre = l.titulo || 'Desconocido';
      const extension = (nombre.match(/\.([^.]+)$/)?.[1] || 'PDF').toUpperCase();
      const tituloLimpio = nombre
        .replace(/_/g, ' ')
        .replace(`.${extension.toLowerCase()}`, '');
      return {
        titulo: tituloLimpio,
        subtitulo: `Por: ${l.autor || 'Institucional'}`,
        meta: `Categoría: ${l.categoria || 'General'} · Curso: ${l.curso_relacionado || '—'}`,
        badge: extension,
      };
    });
  };

  // PALETA GLOBAL (Día/Noche)
  const bgPanel = temaOscuro ? 'bg-[#0a141d]' : 'bg-white shadow-xl';
  const bgTarjeta = temaOscuro ? 'bg-black/40' : 'bg-white';
  const textoColor = temaOscuro ? 'text-white' : 'text-[#0f172a]';
  const subTexto = temaOscuro ? 'text-[#94a3b8]' : 'text-gray-500';
  const bordeColor = temaOscuro ? 'border-gray-800' : 'border-gray-200';

  return (
    <main className={`${bgPanel} border ${bordeColor} rounded-3xl p-6 h-full flex flex-col overflow-hidden animate-fade-in shadow-inner relative transition-colors duration-500`}>
      <header className={`mb-6 border-b ${bordeColor} pb-4 flex justify-between items-end shrink-0`}>
        <div>
          <h1 className={`text-3xl font-black uppercase tracking-tighter ${textoColor}`}>BIBLIOTECA <span className="text-[#22d3ee]">SISTEMAS</span></h1>
          <p className={`${subTexto} text-[10px] font-bold uppercase tracking-[0.2em]`}>Fuente: Supabase DB | Carpeta: 02_SISTEMAS</p>
        </div>
        <div className="flex items-center gap-2">
          <div className={`px-4 py-2 rounded-lg border text-[10px] font-black uppercase tracking-widest ${temaOscuro ? 'bg-[#10b981]/10 border-[#10b981]/30 text-[#10b981]' : 'bg-emerald-50 border-emerald-200 text-emerald-600'}`}>
            {cargando ? '🔄 Sincronizando...' : `${libros.length} TÍTULOS`}
          </div>
          
          {esAdmin && (
            <button 
              onClick={() => setMostrarAdmin(!mostrarAdmin)} 
              className={`px-4 py-2 rounded-lg border text-[10px] font-black uppercase tracking-widest transition-all ${temaOscuro ? 'bg-purple-500/10 border-purple-500/30 text-purple-400 hover:bg-purple-500/20' : 'bg-purple-50 border-purple-200 text-purple-600 hover:bg-purple-100'}`}
            >
              {mostrarAdmin ? '← Volver' : '⚙️ Panel Admin'}
            </button>
          )}

          <PrintButton
            titulo="Biblioteca de Sistemas"
            subtitulo={`Catálogo — ${catActiva === 'Todas' ? 'Todos los archivos' : catActiva}${busqueda ? ` (filtro: "${busqueda}")` : ''}`}
            contenido={catalogoAHtml(prepararCatalogoImprimible())}
            metadata={{
              fecha: new Date().toLocaleDateString('es-PE'),
              autor: 'CJ Fisioterapia',
              extra: [`${filtrados.length} título${filtrados.length === 1 ? '' : 's'}`],
            }}
            className="px-4 py-2 rounded-lg border border-[#22d3ee]/30 bg-[#22d3ee]/10 text-[#22d3ee] text-[10px] font-black uppercase tracking-widest hover:bg-[#22d3ee]/20 transition-all disabled:opacity-50"
            icon="🖨️"
            label="Imprimir"
            disabled={filtrados.length === 0}
            title="Imprimir el catálogo filtrado actual"
          />
        </div>
      </header>

      {/* CONDICIONAL: MOSTRAR ADMIN O MOSTRAR BIBLIOTECA */}
      {mostrarAdmin ? (
        <div className="flex-1 overflow-y-auto custom-scrollbar pr-2 pb-4 animate-fade-in">
          <AdminBiblioteca temaOscuro={temaOscuro} onActualizar={() => window.location.reload()} />
        </div>
      ) : (
        <div className="flex-1 grid grid-cols-1 lg:grid-cols-4 gap-6 min-h-0 overflow-hidden">
          
          {/* FILTROS LATERALES */}
          <section className={`${temaOscuro ? 'bg-black/20' : 'bg-gray-50'} border ${bordeColor} rounded-2xl p-4 flex flex-col gap-4 overflow-hidden shadow-sm`}>
            <input
              type="text"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar en biblioteca..."
              className={`w-full ${temaOscuro ? 'bg-[#0a141d]' : 'bg-white'} border ${bordeColor} rounded-xl px-4 py-3 text-xs focus:border-[#22d3ee] outline-none ${textoColor} transition-colors`}
            />
            <div className="flex-1 overflow-y-auto custom-scrollbar pr-2 space-y-2">
              <button onClick={() => setCatActiva('Todas')} className={`w-full text-left p-3 rounded-xl text-[10px] font-bold uppercase border transition-all ${catActiva === 'Todas' ? 'bg-[#22d3ee]/10 border-[#22d3ee]/30 text-[#22d3ee] shadow-sm' : `border-transparent ${subTexto} hover:bg-black/5`}`}>📚 Todos los Libros</button>
              {categorias.map((c, i) => (
                <button key={i} onClick={() => setCatActiva(c)} className={`w-full text-left p-3 rounded-xl text-[10px] font-bold uppercase border transition-all ${catActiva === c ? 'bg-[#22d3ee]/10 border-[#22d3ee]/30 text-[#22d3ee] shadow-sm' : `border-transparent ${subTexto} hover:bg-black/5`}`}>📁 {c}</button>
              ))}
            </div>
          </section>

          {/* VISOR O LISTADO DE LIBROS */}
          <section className={`lg:col-span-3 ${temaOscuro ? 'bg-[#0a141d]' : 'bg-white'} border ${bordeColor} rounded-2xl p-6 overflow-hidden flex flex-col shadow-sm`}>
            <div className={`flex justify-between items-center mb-6 border-b ${bordeColor} pb-3 shrink-0`}>
              <h2 className="text-[#22d3ee] text-xs font-black uppercase tracking-widest truncate">
                {archivoSeleccionado ? `LECTOR: ${archivoSeleccionado.titulo}` : `CATÁLOGO: ${catActiva}`}
              </h2>
              {archivoSeleccionado && (
                <button onClick={() => setArchivoSeleccionado(null)} className={`text-[10px] font-black ${subTexto} hover:${textoColor} uppercase border ${bordeColor} px-3 py-1.5 rounded-lg transition-colors`}>
                  ← Salir del Lector
                </button>
              )}
            </div>

            <div className="flex-1 overflow-y-auto custom-scrollbar pr-2 pb-4">
              {archivoSeleccionado ? (
                /* MODO VISOR COMPLETO */
                <div className="h-full flex flex-col gap-4 animate-fade-in">
                  {archivoSeleccionado.soportado ? (
                    <iframe
                      src={archivoSeleccionado.viewer}
                      className={`w-full h-full rounded-xl border ${bordeColor} bg-[#1e1e1e]`}
                      title="Visor de Documentos"
                      sandbox="allow-scripts allow-same-origin"
                    />
                  ) : (
                    <div className={`flex-1 flex flex-col items-center justify-center border-2 border-dashed ${bordeColor} rounded-xl p-8 text-center`}>
                      <p className={`text-lg font-bold ${textoColor} mb-2`}>📄 Vista previa no disponible</p>
                      <p className={`text-sm ${subTexto}`}>
                        El formato <strong>{archivoSeleccionado.extension?.toUpperCase()}</strong> no es soportado para visualización en línea.
                      </p>
                      <p className={`text-sm ${subTexto} mt-2`}>Puedes descargar el archivo original usando el botón de abajo.</p>
                    </div>
                  )}
                  <a
                    href={archivoSeleccionado.download}
                    target="_blank"
                    rel="noreferrer"
                    className={`w-full py-3 text-center text-[10px] font-black rounded-xl border transition-all ${
                      archivoSeleccionado.soportado
                        ? 'bg-[#10b981]/10 text-[#10b981] border-[#10b981]/30 hover:bg-[#10b981]/20'
                        : 'bg-[#facc15]/10 text-[#facc15] border-[#facc15]/30 hover:bg-[#facc15]/20'
                    } uppercase`}
                  >
                    {archivoSeleccionado.soportado ? '📥 Descargar Original' : '📥 Descargar Archivo'}
                  </a>
                </div>
              ) : (
                /* MODO GALERÍA DE TARJETAS */
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5 content-start">
                  {filtrados.length > 0 ? filtrados.map((l, i) => {
                    const nombre = l.titulo || 'Desconocido';
                    const extension = nombre.match(/\.([^.]+)$/)?.[1]?.toUpperCase() || 'PDF';
                    return (
                      <div key={i} className={`${bgTarjeta} border ${bordeColor} p-6 rounded-2xl flex flex-col justify-between hover:border-[#22d3ee]/50 transition-all group shadow-sm hover:shadow-md`}>
                        <div className="mb-5">
                          <div className="flex justify-between items-start mb-2">
                            <span className="text-[#22d3ee] text-[9px] font-black uppercase tracking-widest bg-[#22d3ee]/10 inline-block px-2 py-1 rounded">
                              {l.categoria || 'General'}
                            </span>
                            <span className={`text-[8px] font-black ${subTexto} border ${bordeColor} px-2 py-0.5 rounded`}>
                              {extension}
                            </span>
                          </div>
                          <h3 className={`${textoColor} text-sm font-bold leading-tight mb-2 group-hover:text-[#22d3ee] transition-colors line-clamp-2`}>
                            {nombre.replace(/_/g, ' ').replace(`.${extension.toLowerCase()}`, '')}
                          </h3>
                          <p className={`${subTexto} text-[10px] italic font-medium truncate`}>
                            Por: {l.autor || 'Institucional'}
                          </p>
                        </div>

                        <button
                          onClick={() => prepararLector(l)}
                          className={`w-full py-3 rounded-xl text-[10px] font-black uppercase tracking-widest border transition-all ${temaOscuro ? 'bg-[#22d3ee]/10 text-[#22d3ee] border-[#22d3ee]/30 hover:bg-[#22d3ee] hover:text-[#020813]' : 'bg-blue-50 text-blue-600 border-blue-200 hover:bg-[#22d3ee] hover:text-white hover:border-[#22d3ee]'}`}
                        >
                          {extension === 'PDF' ? '📄 Abrir Lector' : '📊 Ver Presentación'}
                        </button>
                      </div>
                    );
                  }) : (
                    <div className={`col-span-full py-20 flex flex-col items-center justify-center border-2 border-dashed ${bordeColor} rounded-3xl`}>
                      <p className={`${subTexto} text-xs font-black uppercase tracking-widest`}>No se encontraron libros</p>
                    </div>
                  )}
                </div>
              )}
            </div>
          </section>
        </div>
      )}
    </main>
  );
}