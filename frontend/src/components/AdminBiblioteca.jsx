import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabaseClient';

export default function AdminBiblioteca({ temaOscuro, onActualizar }) {
  const [libros, setLibros] = useState([]);
  const [usadoMB, setUsadoMB] = useState(0);
  const [subiendo, setSubiendo] = useState(false);
  
  // Campos del formulario
  const [titulo, setTitulo] = useState('');
  const [autor, setAutor] = useState('');
  const [categoria, setCategoria] = useState('Anatomia');
  const [archivo, setArchivo] = useState(null);

  const LIMITE_MB = 1024; // 1 GB en MB

  useEffect(() => {
    cargarDatos();
  }, []);

  const cargarDatos = async () => {
    const { data } = await supabase.from('libros').select('*');
    if (data) {
      setLibros(data);
      const totalBytes = data.reduce((acc, curr) => acc + (curr.tamano_bytes || 0), 0);
      setUsadoMB(totalBytes / (1024 * 1024));
    }
  };

  const handleSubir = async (e) => {
    e.preventDefault();
    if (!archivo) return alert("Selecciona un archivo PDF");
    
    const pesoMB = archivo.size / (1024 * 1024);
    if (pesoMB > 50) return alert("El archivo supera los 50MB permitidos por el plan.");
    if (usadoMB + pesoMB > LIMITE_MB) return alert("¡Te quedaste sin espacio en Supabase!");

    setSubiendo(true);

    try {
      // 1. Limpiamos el nombre del archivo (sin tildes, espacios ni ñ)
      const nombreLimpio = titulo.replace(/\s+/g, '_').normalize("NFD").replace(/[\u0300-\u036f]/g, "") + '.pdf';

      // 2. Subir a Storage
      const { error: uploadError } = await supabase.storage
        .from('biblioteca-pdfs')
        .upload(nombreLimpio, archivo);

      if (uploadError) throw uploadError;

      // 3. Guardar en Base de Datos
      const { error: dbError } = await supabase.from('libros').insert([
        {
          titulo: titulo,
          autor: autor,
          categoria: categoria,
          nombre_archivo: nombreLimpio,
          tamano_bytes: archivo.size
        }
      ]);

      if (dbError) throw dbError;

      alert("¡Libro subido con éxito!");
      setTitulo(''); setAutor(''); setArchivo(null);
      cargarDatos();
      if (onActualizar) onActualizar(); // Recarga la biblioteca principal

    } catch (error) {
      console.error(error);
      alert("Error al subir: " + error.message);
    } finally {
      setSubiendo(false);
    }
  };

  const handleEliminar = async (libro) => {
    if (!window.confirm(`¿Seguro que quieres eliminar "${libro.titulo}"?`)) return;

    try {
      // 1. Borrar de Storage
      await supabase.storage.from('biblioteca-pdfs').remove([libro.nombre_archivo]);
      
      // 2. Borrar de Base de Datos
      await supabase.from('libros').delete().eq('id', libro.id);

      cargarDatos();
      if (onActualizar) onActualizar();
    } catch (error) {
      alert("Error al eliminar: " + error.message);
    }
  };

  const porcentajeUso = Math.min((usadoMB / LIMITE_MB) * 100, 100);

  return (
    <div className={`p-6 rounded-2xl border ${temaOscuro ? 'bg-[#0a141d] border-gray-800' : 'bg-white border-gray-200'}`}>
      <h2 className={`text-xl font-bold mb-4 ${temaOscuro ? 'text-white' : 'text-gray-800'}`}>
        Panel de Administrador (Biblioteca)
      </h2>

      {/* MEDIDOR DE ESPACIO */}
      <div className="mb-6">
        <div className="flex justify-between text-xs font-bold mb-1">
          <span>Almacenamiento Usado</span>
          <span>{usadoMB.toFixed(1)} MB / {LIMITE_MB} MB</span>
        </div>
        <div className="w-full bg-gray-300 rounded-full h-2.5">
          <div className="bg-cyan-500 h-2.5 rounded-full" style={{ width: `${porcentajeUso}%` }}></div>
        </div>
      </div>

      {/* FORMULARIO DE SUBIDA */}
      <form onSubmit={handleSubir} className="flex flex-col gap-3 mb-8">
        <input type="text" placeholder="Título del libro" required value={titulo} onChange={e => setTitulo(e.target.value)} className="p-2 border rounded" />
        <input type="text" placeholder="Autor" required value={autor} onChange={e => setAutor(e.target.value)} className="p-2 border rounded" />
        <input type="text" placeholder="Categoría (Ej: Anatomia)" required value={categoria} onChange={e => setCategoria(e.target.value)} className="p-2 border rounded" />
        <input type="file" accept=".pdf" required onChange={e => setArchivo(e.target.files[0])} className="p-2 border rounded" />
        <button disabled={subiendo} type="submit" className="bg-cyan-600 text-white p-2 rounded font-bold">
          {subiendo ? 'Subiendo...' : 'Subir Libro'}
        </button>
      </form>

      {/* LISTA PARA ELIMINAR */}
      <h3 className="font-bold mb-2">Libros Actuales</h3>
      <div className="flex flex-col gap-2">
        {libros.map(libro => (
          <div key={libro.id} className="flex justify-between items-center p-2 border-b">
            <span className="truncate text-sm">{libro.titulo}</span>
            <button onClick={() => handleEliminar(libro)} className="text-red-500 text-xs font-bold px-2 hover:bg-red-100 rounded">🗑️ Eliminar</button>
          </div>
        ))}
      </div>
    </div>
  );
}