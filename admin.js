// Paso 1: Asegúrate de que el DOM esté completamente cargado
document.addEventListener('DOMContentLoaded', function() {
    // Aquí empiezan los eventos para el modal de login

    const btnLogin = document.getElementById('btn-login');
    const userBox = document.getElementById('user-box');
    const modalLogin = document.getElementById('modal-login');

    // Asegúrate de que el botón de login solo se muestre si el usuario NO está logueado
    if (btnLogin) {
        btnLogin.addEventListener('click', abrirLogin);
    }

    // Y para el cierre del login
    const cerrarLoginBtn = document.getElementById('cerrar-login-btn');
    if (cerrarLoginBtn) {
        cerrarLoginBtn.addEventListener('click', cerrarLogin);
    }

    // Aquí abajo pones el código para abrir y cerrar el modal de login
    function abrirLogin() {
        const m = document.getElementById('modal-login');
        if (m) m.style.display = 'flex';  // Abre el modal de login

        // Hacer visible el user-box si ya está logueado
        const btnLogin = document.getElementById('btn-login');
        const userBox = document.getElementById('user-box');
        if (btnLogin) btnLogin.style.display = 'none';  // Oculta el botón de login
        if (userBox) userBox.style.display = 'flex';  // Muestra el user-box
    }

    function cerrarLogin() {
        const m = document.getElementById('modal-login');
        if (m) m.style.display = 'none';  // Cierra el modal de login

        // Mostrar de nuevo el botón de login y ocultar el user-box
        const btnLogin = document.getElementById('btn-login');
        const userBox = document.getElementById('user-box');
        if (btnLogin) btnLogin.style.display = 'inline-block';  
        if (userBox) userBox.style.display = 'none';  // Ocultar el user-box
    }
});

/* admin.js - Admin Pro separado (Dark) */
/* =================================================
   CONFIG SUPABASE
   ================================================= */
const SUPABASE_URL = "https://unkjmzpbgbmbkbeydjno.supabase.co";
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InVua2ptenBiZ2JtYmtiZXlkam5vIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjMzNDI4ODIsImV4cCI6MjA3ODkxODg4Mn0.pWizWsFhCnON9mu9SWQQU52sBtEGC4RaEbifa49b1Q";
const sb = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

/* =================================================
   MODELOS POR TIPO (según tú lo definiste)
   ================================================= */
const modelosPorTipo = {
  sudadera: ["oversize","boxy","clasico"],
  polera: ["oversize","boxy","clasico"],
  polo: ["oversize","boxy","clasico"],
  jogger: ["oversize","clasico"],
  buzo: ["oversize","baggy","clasico"],
  casaca: ["oversize","boxy","clasico"],
  jean: ["recto","baggy"],
  personalizado: ["cualquiera"]
};

/* =================================================
   Estado y util
   ================================================= */
const state = {
  page: 1,
  perPage: 12,
  productos: [],
  categorias: [],
  currentEditId: null,
};

const qs = s => document.querySelector(s);
const qsa = s => Array.from(document.querySelectorAll(s));

/* =================================================
   Init
   ================================================= */
function initAdmin(){
  // nav tabs
  qsa('#admin-nav .nav-item').forEach(el=>{
    el.addEventListener('click', ()=>{
      qsa('#admin-nav .nav-item').forEach(x=>x.classList.remove('active'));
      el.classList.add('active');
      showTab(el.dataset.tab);
    });
  });

  // Search
  qs('#admin-search').addEventListener('input', debounce(()=>{
    state.page = 1; cargarProductos();
  }, 400));

  qs('#prev-page').addEventListener('click', ()=>{ if(state.page>1){ state.page--; cargarProductos(); }});
  qs('#next-page').addEventListener('click', ()=>{ state.page++; cargarProductos(); });

  qs('#btn-refresh').addEventListener('click', ()=>{ cargarProductos(); cargarCategorias(); poblarInventarioFiltros(); });

  // New product actions
  qs('#btn-save-product').addEventListener('click', guardarNuevoProducto);
  qs('#btn-gen-code').addEventListener('click', generarCodigoAuto);
  qs('#btn-add-url').addEventListener('click', agregarImagenURL);
  qs('#btn-upload-local').addEventListener('click', uploadLocalPreview);

  qs('#img-file-input').addEventListener('change', e=> previewLocalFiles(e.target.files));
  qs('#images-file').addEventListener('change', e=> previewImagesList(e.target.files));
  qs('#btn-upload-images').addEventListener('click', subirImagenesMasivas);

  qs('#btn-process-excel').addEventListener('click', importarExcelFromInput);

  qs('#btn-export-csv').addEventListener('click', exportarCSV);
  qs('#btn-export-xlsx').addEventListener('click', exportarXLSX);

  qs('#btn-logout').addEventListener('click', cerrarAdmin);

  // inventario
  qs('#btn-add-inv').addEventListener('click', agregarInventario);
  qs('#btn-reset-filtros').addEventListener('click', ()=> {
    qs('#filter_talla').value = '';
    qs('#filter_color').value = '';
    cargarInventarioList();
  });

  // modelo dinámico
  actualizarModelos();

  // carga inicial
  cargarCategorias();
  cargarProductos();
  poblarInventarioFiltros();
  cargarInventarioList();
}
document.addEventListener('DOMContentLoaded', initAdmin);

/* =================================================
   Tabs
   ================================================= */
function showTab(tabId){
  qsa('.content > div.card').forEach(d => d.style.display = 'none');
  const el = qs('#' + tabId);
  if(el) el.style.display = 'block';
}

/* =================================================
   Modelos según tipo (dinámico)
   ================================================= */
function actualizarModelos(){
  const tipo = qs('#tipo_prenda') ? qs('#tipo_prenda').value : '';
  const sel = qs('#modelo');
  sel.innerHTML = '';
  if(!tipo || !modelosPorTipo[tipo]){
    sel.append(new Option('Seleccione tipo primero...',''));
    return;
  }
  sel.append(new Option('Seleccione...',''));
  modelosPorTipo[tipo].forEach(m => sel.append(new Option(m,m)));
}

/* Subdiseño visibilidad */
function mostrarSubdiseno(){
  const d = qs('#diseno').value;
  qs('#contenedor_subdiseno').style.display = d === 'con_diseño' ? 'block' : 'none';
}

/* =================================================
   Productos: listar/paginación/búsqueda
   ================================================= */
async function cargarProductos(){
  try{
    const q = qs('#admin-search').value.trim();
    const cat = qs('#admin-filtro-categoria').value;
    const offset = (state.page - 1) * state.perPage;
    let query = sb.from('productos').select('*, inventario:inventario(*)').order('id',{ascending:false}).range(offset, offset + state.perPage - 1);
    if(q) query = query.ilike('nombre', `%${q}%`);
    if(cat) query = query.eq('categoria', cat);
    const { data, error } = await query;
    if(error) throw error;
    state.productos = data || [];
    renderProductosTable();
    qs('#admin-count').innerText = `Mostrando ${state.productos.length}`;
    poblarSelectProductos();
  }catch(err){
    console.error('cargarProductos', err);
    alert('Error cargando productos (ver consola)');
  }
}

function renderProductosTable(){
  const tbody = qs('#admin-tbody');
  tbody.innerHTML = '';
  state.productos.forEach(p => {
    const foto = p.imagen_url ? `<img src="${p.imagen_url}" class="preview">` : '<img src="https://via.placeholder.com/64" class="preview">';
    const tallas = p.tallas || '';
    const colores = p.colores || '';
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${foto}</td>
      <td style="min-width:180px"><strong>${escapeHtml(p.nombre)}</strong><div class="muted">${p.descripcion||''}</div></td>
      <td>${p.codigo_base||''}</td>
      <td>${p.categoria||''}</td>
      <td>${tallas}</td>
      <td>${colores}</td>
      <td style="text-align:right">S/ ${Number(p.precio||0).toFixed(2)}</td>
      <td style="text-align:center">
        <button class="btn btn-ghost" onclick="editarProducto(${p.id})">Editar</button>
        <button class="btn btn-ghost" onclick="eliminarProducto(${p.id})">Eliminar</button>
      </td>
    `;
    tbody.appendChild(tr);
  });
}

/* =================================================
   Crear / Editar producto (guarda en tabla productos)
   ================================================= */
async function generarCodigoAuto(){
  const tipo = qs('#tipo_prenda').value || 'PRD';
  const modelo = qs('#modelo').value || '';
  const base = `${cleanPart(tipo).slice(0,3)}-${cleanPart(modelo).slice(0,3)}-${Date.now().toString().slice(-4)}`;
  qs('#codigo_base').value = base.toUpperCase();
}

async function guardarNuevoProducto(){
  try{
    // estructura final (producto base)
    const p = {
      tipo_prenda: qs('#tipo_prenda').value || '',
      modelo: qs('#modelo').value || '',
      diseño: qs('#diseno').value || '',
      subdiseño: qs('#subdiseno').value || '',
      color_prenda: qs('#color_prenda').value || '',
      genero: qs('#genero').value || '',
      talla: qs('#talla').value || '',
      precio: Number(qs('#precio').value) || 0,
      stock: Number(qs('#stock').value) || 0,
      imagen_url: qs('#imagen_url').value.trim() || '',
      codigo_base: qs('#codigo_base').value.trim() || '',
      nombre: qs('#nombre').value.trim() || '',
      descripcion: qs('#descripcion').value.trim() || '',
      // extras para listados
      tallas: qs('#talla').value ? qs('#talla').value : '',
      colores: qs('#color_prenda').value ? qs('#color_prenda').value : '',
      categoria: qs('#tipo_prenda').value || ''
    };

    if(!p.nombre || !p.codigo_base){
      return alert('Necesitas nombre y código base');
    }

    if(state.currentEditId){
      const { error } = await sb.from('productos').update(p).eq('id', state.currentEditId);
      if(error) throw error;
      state.currentEditId = null;
      alert('Producto actualizado ✔');
    } else {
      const { data, error } = await sb.from('productos').insert([p]).select().single();
      if(error) throw error;
      alert('Producto creado ✔');
      // si el usuario llenó talla/color/stock, creamos la combinación en inventario
      if(p.talla){
        const codigo = await generarCodigoCortoFromParts(p);
        await sb.from('inventario').insert([{
          producto_id: data.id,
          codigo,
          talla: p.talla,
          color: p.color_prenda,
          stock: p.stock,
          precio: p.precio,
          imagen_url: p.imagen_url
        }]);
      }
    }

    limpiarFormularioNuevo();
    cargarProductos();
    poblarInventarioFiltros();
    cargarInventarioList();
  }catch(err){
    console.error('guardarNuevoProducto', err);
    alert('Error guardando producto (ver consola)');
  }
}

function limpiarFormularioNuevo(){
  ['#pro-nombre','#pro-desc','#pro-precio','#pro-codigo'].forEach(x=>{ if(qs(x)) qs(x).value=''; });
  qs('#tipo_prenda').value=''; actualizarModelos();
  qs('#modelo').value=''; qs('#diseno').value=''; mostrarSubdiseno();
  qs('#subdiseno').value=''; qs('#color_prenda').value=''; qs('#genero').value='';
  qs('#talla').value=''; qs('#precio').value=''; qs('#stock').value=''; qs('#imagen_url').value='';
  qs('#codigo_base').value=''; qs('#nombre').value=''; qs('#descripcion').value='';
  qs('#preview-images').innerHTML='';
}

/* =================================================
   Edit / Delete
   ================================================= */
async function editarProducto(id){
  const { data, error } = await sb.from('productos').select('*').eq('id', id).limit(1).single();
  if(error || !data) return alert('Producto no encontrado');
  state.currentEditId = id;
  // cargar al formulario
  qs('#tipo_prenda').value = data.tipo_prenda || '';
  actualizarModelos();
  qs('#modelo').value = data.modelo || '';
  qs('#diseno').value = data.diseño || '';
  mostrarSubdiseno();
  qs('#subdiseno').value = data.subdiseño || '';
  qs('#color_prenda').value = data.color_prenda || '';
  qs('#genero').value = data.genero || '';
  qs('#talla').value = data.talla || '';
  qs('#precio').value = data.precio || '';
  qs('#stock').value = data.stock || '';
  qs('#imagen_url').value = data.imagen_url || '';
  qs('#codigo_base').value = data.codigo_base || '';
  qs('#nombre').value = data.nombre || '';
  qs('#descripcion').value = data.descripcion || '';
  qs('#preview-images').innerHTML = data.imagen_url ? `<img src="${data.imagen_url}" class="preview">` : '';
  // switch tab
  qsa('#admin-nav .nav-item').forEach(x=>x.classList.remove('active'));
  qs('#admin-nav .nav-item[data-tab="tab-new"]').classList.add('active');
  showTab('tab-new');
}

async function eliminarProducto(id){
  if(!confirm('Eliminar producto y sus combinaciones en inventario?')) return;
  // borrar inventario relacionado
  await sb.from('inventario').delete().eq('producto_id', id);
  await sb.from('productos').delete().eq('id', id);
  alert('Eliminado ✔');
  cargarProductos();
  cargarInventarioList();
  poblarInventarioFiltros();
}

/* =================================================
   CATEGORÍAS
   ================================================= */
async function cargarCategorias(){
  try{
    const { data } = await sb.from('productos').select('categoria').limit(1000);
    const cats = [...new Set((data || []).map(d => d.categoria).filter(Boolean))];
    state.categorias = cats;
    const sel = qs('#admin-filtro-categoria');
    sel.innerHTML = '<option value="">Todas categorías</option>';
    cats.forEach(c => sel.append(new Option(c,c)));
  }catch(err){
    console.error('cargarCategorias', err);
  }
}

/* =================================================
   IMÁGENES - previews y subida básica (sin storage)
   ================================================= */
function agregarImagenURL(){
  const url = qs('#img-url-input').value.trim();
  if(!url) return alert('Ingresa una URL');
  const cont = qs('#preview-images');
  const img = document.createElement('img');
  img.src = url;
  img.className = 'preview';
  cont.prepend(img);
  qs('#img-url-input').value = '';
  qs('#imagen_url').value = url;
}

function previewLocalFiles(files){
  if(!files || !files.length) return;
  const f = files[0];
  const reader = new FileReader();
  reader.onload = e => {
    const img = document.createElement('img');
    img.src = e.target.result;
    img.className = 'preview';
    qs('#preview-images').prepend(img);
    qs('#imagen_url').value = e.target.result;
  };
  reader.readAsDataURL(f);
}

function previewImagesList(files){
  const cont = qs('#images-list');
  cont.innerHTML = '';
  for(const f of files){
    const reader = new FileReader();
    reader.onload = e => {
      const img = document.createElement('img');
      img.src = e.target.result;
      img.className = 'preview';
      img.style.width = '96px';
      cont.appendChild(img);
    };
    reader.readAsDataURL(f);
  }
}

async function subirImagenesMasivas(){
  alert('Subida simulada: las imágenes se mostraron en preview (integra Supabase Storage si quieres subir físicamente).');
}

/* =================================================
   INVENTARIO (mostrar, filtrar, agregar)
   ================================================= */
async function poblarSelectProductos(){
  const sel = qs('#f_producto_select');
  sel.innerHTML = '';
  const { data } = await sb.from('productos').select('id,nombre').order('nombre');
  sel.append(new Option('Selecciona producto',''));
  (data||[]).forEach(p => sel.append(new Option(p.nombre, p.id)));
}

async function agregarInventario(){
  const producto_id = Number(qs('#f_producto_select').value);
  const talla = qs('#f_talla').value.trim();
  const color = qs('#f_color').value.trim();
  const stock = Number(qs('#f_stock').value) || 0;
  if(!producto_id || !talla) return alert('Selecciona producto y talla');

  const { data: prod } = await sb.from('productos').select('codigo_base').eq('id', producto_id).limit(1).single();
  const codigo = `${prod?.codigo_base || 'PRD'}-${cleanPart(talla)}-${cleanPart(color||'COL')}`;

  const { data: exist } = await sb.from('inventario').select('*').eq('producto_id', producto_id).eq('talla', talla).eq('color', color).limit(1).single().catch(()=>({data:null}));

  if(exist){
    await sb.from('inventario').update({ stock }).eq('id', exist.id);
  } else {
    await sb.from('inventario').insert([{ producto_id, codigo, talla, color, stock }]);
  }

  alert('Inventario agregado/actualizado ✔');
  cargarInventarioList();
  poblarInventarioFiltros();
}

/* Cargar inventario listado */
async function cargarInventarioList(){
  const { data } = await sb.from('inventario').select('*, productos(*)').order('id',{ascending:false});
  const cont = qs('#inventario_list');
  cont.innerHTML = '';
  if(!data || !data.length){ cont.innerHTML = '<p class="muted">No hay combinaciones</p>'; return; }
  data.forEach(r=>{
    const p = r.productos || {};
    const div = document.createElement('div');
    div.className = 'card';
    div.style.marginBottom = '8px';
    div.innerHTML = `
      <div style="display:flex; gap:12px; align-items:center;">
        <img src="${r.imagen_url || p.imagen_url || 'https://via.placeholder.com/80'}" style="width:72px;height:72px;object-fit:cover;border-radius:8px;">
        <div style="flex:1">
          <strong>${p.nombre || r.codigo}</strong><br>
          <span class="muted">Código: ${r.codigo} • Talla: ${r.talla} • Color: ${r.color}</span>
        </div>
        <div style="text-align:right;">
          <div>Stock: <strong>${r.stock}</strong></div>
          <div>Precio: S/ ${Number(r.precio||0).toFixed(2)}</div>
        </div>
      </div>
    `;
    cont.appendChild(div);
  });
}

/* filtros */
async function poblarInventarioFiltros(){
  const { data } = await sb.from('inventario').select('talla,color');
  if(!data) return;
  const t = [...new Set(data.map(r=>r.talla).filter(Boolean))];
  const c = [...new Set(data.map(r=>r.color).filter(Boolean))];
  const ft = qs('#filter_talla');
  const fc = qs('#filter_color');
  ft.innerHTML = '<option value="">Talla</option>';
  fc.innerHTML = '<option value="">Color</option>';
  t.forEach(x => ft.append(new Option(x,x)));
  c.forEach(x => fc.append(new Option(x,x)));
}

/* =================================================
   IMPORTAR XLSX
   ================================================= */
function importarExcelFromInput(){
  const file = qs('#excel-file-input').files[0];
  if(!file) return alert('Selecciona un archivo .xlsx');
  const reader = new FileReader();
  reader.onload = async e => {
    const data = new Uint8Array(e.target.result);
    const wb = XLSX.read(data, { type: 'array' });
    const ws = wb.Sheets[wb.SheetNames[0]];
    const rows = XLSX.utils.sheet_to_json(ws, { defval: '' });
    if(!rows.length) return alert('Archivo vacío');
    for(const r of rows){
      const row = {
        tipo_prenda: r.tipo_prenda || '',
        modelo: r.modelo || '',
        diseño: r.diseño || '',
        subdiseño: r.subdiseño || '',
        color_prenda: r.color_prenda || '',
        genero: r.genero || '',
        talla: r.talla || '',
        precio: Number(r.precio || 0),
        stock: Number(r.stock || 0),
        imagen_url: r.imagen_url || '',
        codigo_base: r.codigo_base || r.codigo || '',
        nombre: r.nombre || '',
        descripcion: r.descripcion || ''
      };
      if(!row.codigo_base || !row.nombre) continue;
      const { data: exist } = await sb.from('productos').select('*').eq('codigo_base', row.codigo_base).limit(1).single().catch(()=>({data:null}));
      if(exist){
        await sb.from('productos').update(row).eq('id', exist.id);
      } else {
        const ins = await sb.from('productos').insert([row]).select().single();
        // crear inventario si talla existe
        if(ins.data && row.talla){
          const codigo = await generarCodigoCortoFromParts(row);
          await sb.from('inventario').insert([{ producto_id: ins.data.id, codigo, talla: row.talla, color: row.color_prenda, stock: row.stock, precio: row.precio, imagen_url: row.imagen_url }]);
        }
      }
    }
    alert('Importación completada ✔');
    cargarProductos();
    cargarCategorias();
    poblarInventarioFiltros();
  };
  reader.readAsArrayBuffer(file);
}

/* =================================================
   EXPORTAR CSV / XLSX
   ================================================= */
async function exportarCSV(){
  const { data } = await sb.from('inventario').select('*, productos(*)');
  if(!data) return alert('Sin datos');
  const rows = data.map(r => ({
    codigo: r.codigo, nombre: r.productos?.nombre, talla: r.talla, color: r.color, stock: r.stock, precio: r.precio
  }));
  const csv = toCSV(rows);
  downloadFile(csv, 'inventario.csv', 'text/csv');
}

async function exportarXLSX(){
  const { data } = await sb.from('inventario').select('*, productos(*)');
  if(!data) return alert('Sin datos');
  const rows = data.map(r => ({
    codigo: r.codigo, nombre: r.productos?.nombre, talla: r.talla, color: r.color, stock: r.stock, precio: r.precio
  }));
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'inventario');
  const wbout = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  const blob = new Blob([wbout], { type: 'application/octet-stream' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = url; a.download = 'inventario.xlsx'; a.click(); URL.revokeObjectURL(url);
}

/* =================================================
   GENERADOR DE CÓDIGOS (comprueba unicidad en inventario)
   ================================================= */
async function generarCodigoCortoFromParts(data){
  const pfx = data.tipo_prenda ? cleanPart(data.tipo_prenda).slice(0,3) : 'PRD';
  const m = data.modelo ? cleanPart(data.modelo).slice(0,3) : '';
  const d = data.diseño === 'con_diseño' ? 'CD' : 'SD';
  const sd = data.subdiseño ? (data.subdiseño.includes('grande') ? 'G' : 'P') : '';
  const c = data.color_prenda ? cleanPart(data.color_prenda).slice(0,3) : 'COL';
  const t = data.talla ? cleanPart(data.talla).slice(0,3) : 'XX';
  let base = `${pfx}-${m}-${d}${sd?'-'+sd:''}-${c}-${t}`.replace(/--+/g,'-');
  let code = base;
  let i = 1;
  while(true){
    const { data: check } = await sb.from('inventario').select('id').eq('codigo', code).limit(1);
    if(!check || check.length === 0) break;
    code = `${base}-${i}`; i++; if(i>999) break;
  }
  return code.toUpperCase();
}

/* =================================================
   Utilidades pequeñas
   ================================================= */
function debounce(fn, wait=300){
  let t;
  return (...args)=>{ clearTimeout(t); t = setTimeout(()=>fn.apply(this,args), wait); };
}
function toCSV(arr){
  if(!arr.length) return '';
  const keys = Object.keys(arr[0]);
  const lines = [keys.join(',')].concat(arr.map(r => keys.map(k => `"${String(r[k]||'').replace(/"/g,'""')}"`).join(',')));
  return lines.join('\n');
}
function downloadFile(content, filename, mime='text/plain'){
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = url; a.download = filename; a.click(); URL.revokeObjectURL(url);
}
function escapeHtml(s){ return (s||'').toString().replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
function cleanPart(s){ return (s||'').toString().toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^A-Z0-9]/g,'').slice(0,6); }

/* =================================================
   OTRAS FUNCIONES
   ================================================= */
async function cerrarAdmin(){ if(confirm('Cerrar admin?')) window.location.href = 'index.html'; }

/* alias */
window.editarProducto = editarProducto;
window.eliminarProducto = eliminarProducto;
