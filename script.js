// ==========================================================================
// ESTADO GLOBAL DE LA APLICACIÓN
// ==========================================================================
let estudiantes = JSON.parse(localStorage.getItem('edu_estudiantes')) || [];
let asistencias = JSON.parse(localStorage.getItem('edu_asistencias')) || [];
let html5QrScanner = null;

// ==========================================================================
// INICIALIZACIÓN Y ENRUTADOR DE SECCIONES
// ==========================================================================
document.addEventListener('DOMContentLoaded', () => {
    initApp();
    setupEventListeners();
    renderDashboard();
});

function initApp() {
    // Renderizado de Fecha Actual en Dashboard
    const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
    document.getElementById('current-date-txt').innerText = new Date().toLocaleDateString('es-ES', options);
    
    // Setear la fecha de hoy por defecto en el filtro de asistencia
    const hoy = new Date().toISOString().split('T')[0];
    document.getElementById('filter-asistencia-fecha').value = hoy;

    // Cargar Tema Guardado
    if (localStorage.getItem('theme') === 'dark') {
        document.documentElement.setAttribute('data-theme', 'dark');
        document.getElementById('theme-toggle').innerHTML = '<i class="fa-solid fa-sun"></i>';
    }
}

function setupEventListeners() {
    // Navegación de Pestañas (SPA)
    const links = document.querySelectorAll('.nav-link');
    links.forEach(link => {
        link.addEventListener('click', (e) => {
            links.forEach(l => l.classList.remove('active'));
            link.classList.add('active');
            
            const target = link.getAttribute('data-target');
            document.querySelectorAll('.app-section').forEach(sec => sec.classList.remove('active'));
            document.getElementById(target).classList.add('active');
            
            // Cerrar menú móvil si está abierto
            document.getElementById('navMenu').classList.remove('open');

            // Detener escáner si cambia de módulo
            if (target !== 'mod-asistencias') {
                stopQRScanner();
            }

            // Ejecutar cargas dinámicas según el módulo
            if (target === 'mod-dashboard') renderDashboard();
            if (target === 'mod-estudiantes') renderEstudiantes();
            if (target === 'mod-asistencias') renderAsistencias();
        });
    });

    // Menú Responsive Toggle
    document.getElementById('navToggle').addEventListener('click', () => {
        document.getElementById('navMenu').classList.toggle('open');
    });

    // Toggle de Modo Oscuro / Claro
    document.getElementById('theme-toggle').addEventListener('click', () => {
        const currentTheme = document.documentElement.getAttribute('data-theme');
        if (currentTheme === 'dark') {
            document.documentElement.removeAttribute('data-theme');
            localStorage.setItem('theme', 'light');
            document.getElementById('theme-toggle').innerHTML = '<i class="fa-solid fa-moon"></i>';
        } else {
            document.documentElement.setAttribute('data-theme', 'dark');
            localStorage.setItem('theme', 'dark');
            document.getElementById('theme-toggle').innerHTML = '<i class="fa-solid fa-sun"></i>';
        }
    });

    // Buscar Estudiantes en Tiempo Real
    document.getElementById('search-estudiante').addEventListener('input', renderEstudiantes);

    // Botón para desplegar SweetAlert con Formulario para Nuevo Estudiante
    document.getElementById('btn-nuevo-estudiante').addEventListener('click', () => abrirModalEstudiante());

    // Eventos de Cámara QR
    document.getElementById('btn-start-scanner').addEventListener('click', openQRScanner);
    document.getElementById('btn-stop-scanner').addEventListener('click', stopQRScanner);

    // Filtros de Asistencia
    document.getElementById('filter-asistencia-fecha').addEventListener('change', renderAsistencias);
    document.getElementById('filter-asistencia-buscar').addEventListener('input', renderAsistencias);
    document.getElementById('btn-exportar-asistencias').addEventListener('click', exportarAsistenciasCSV);

    // Backup
    document.getElementById('btn-export-backup').addEventListener('click', exportarBackupJSON);
    document.getElementById('file-import-backup').addEventListener('change', importarBackupJSON);
}

// Persistencia Atómica
function guardarEnLocalStorage() {
    localStorage.setItem('edu_estudiantes', JSON.stringify(estudiantes));
    localStorage.setItem('edu_asistencias', JSON.stringify(asistencias));
}

// ==========================================================================
// MÓDULO 1: GESTIÓN DE ESTUDIANTES (CRUD INTERACTIVO)
// ==========================================================================
function renderEstudiantes() {
    const tbody = document.querySelector('#tabla-estudiantes tbody');
    const query = document.getElementById('search-estudiante').value.toLowerCase();
    tbody.innerHTML = '';

    const filtrados = estudiantes.filter(e => 
        e.dni.includes(query) || 
        e.nombres.toLowerCase().includes(query) || 
        e.apellidos.toLowerCase().includes(query) || 
        e.curso.toLowerCase().includes(query)
    );

    if (filtrados.length === 0) {
        tbody.innerHTML = `<tr><td colspan="6" style="text-align:center; color:var(--text-muted);">No se encontraron estudiantes registrados.</td></tr>`;
        return;
    }

    filtrados.forEach(e => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td data-label="DNI"><strong>${e.dni}</strong></td>
            <td data-label="Estudiante">${e.apellidos}, ${e.nombres}<br><small style="color:var(--text-muted)">${e.genero} (${e.edad} años)</small></td>
            <td data-label="Grado / Sección">${e.curso} - "${e.seccion}"</td>
            <td data-label="Contacto"><small>${e.correo}</small><br><small>${e.telefono}</small></td>
            <td data-label="Estado"><span class="badge ${e.estado === 'Activo' ? 'badge-active' : 'badge-inactive'}">${e.estado}</span></td>
            <td data-label="Acciones" class="actions-cell">
                <button class="btn-icon edit" onclick="abrirModalEstudiante('${e.dni}')" title="Editar"><i class="fa-solid fa-pen-to-square"></i></button>
                <button class="btn-icon delete" onclick="eliminarEstudiante('${e.dni}')" title="Eliminar"><i class="fa-solid fa-trash"></i></button>
            </td>
        `;
        tbody.appendChild(tr);
    });
}

function abrirModalEstudiante(dniEditar = null) {
    const esEdicion = dniEditar !== null;
    let est = esEdicion ? estudiantes.find(e => e.dni === dniEditar) : {
        dni: '', nombres: '', apellidos: '', edad: '', genero: 'M', curso: '', seccion: '', telefono: '', correo: '', estado: 'Activo'
    };

    Swal.fire({
        title: esEdicion ? '✏️ Editar Información de Estudiante' : '➕ Registrar Nuevo Estudiante',
        html: `
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px; text-align: left; font-size:0.9rem;">
                <div>
                    <label><b>DNI (Obligatorio)</b></label>
                    <input id="swal-dni" class="swal2-input" style="width:100%; margin:5px 0;" placeholder="DNI" value="${est.dni}" ${esEdicion ? 'disabled' : ''}>
                </div>
                <div>
                    <label><b>Nombres</b></label>
                    <input id="swal-nombres" class="swal2-input" style="width:100%; margin:5px 0;" placeholder="Nombres" value="${est.nombres}">
                </div>
                <div>
                    <label><b>Apellidos</b></label>
                    <input id="swal-apellidos" class="swal2-input" style="width:100%; margin:5px 0;" placeholder="Apellidos" value="${est.apellidos}">
                </div>
                <div>
                    <label><b>Edad</b></label>
                    <input id="swal-edad" type="number" class="swal2-input" style="width:100%; margin:5px 0;" placeholder="Edad" value="${est.edad}">
                </div>
                <div>
                    <label><b>Género</b></label>
                    <select id="swal-genero" class="swal2-input" style="width:100%; margin:5px 0; height:42px;">
                        <option value="M" ${est.genero === 'M' ? 'selected' : ''}>Masculino</option>
                        <option value="F" ${est.genero === 'F' ? 'selected' : ''}>Femenino</option>
                        <option value="Otro" ${est.genero === 'Otro' ? 'selected' : ''}>Otro</option>
                    </select>
                </div>
                <div>
                    <label><b>Grado o Curso</b></label>
                    <input id="swal-curso" class="swal2-input" style="width:100%; margin:5px 0;" placeholder="Ej: 5to Secundaria" value="${est.curso}">
                </div>
                <div>
                    <label><b>Sección</b></label>
                    <input id="swal-seccion" class="swal2-input" style="width:100%; margin:5px 0;" placeholder="Ej: A" value="${est.seccion}">
                </div>
                <div>
                    <label><b>Teléfono</b></label>
                    <input id="swal-telefono" class="swal2-input" style="width:100%; margin:5px 0;" placeholder="Teléfono" value="${est.telefono}">
                </div>
                <div style="grid-column: span 2;">
                    <label><b>Correo Electrónico</b></label>
                    <input id="swal-correo" type="email" class="swal2-input" style="width:100%; margin:5px 0;" placeholder="correo@ejemplo.com" value="${est.correo}">
                </div>
                <div style="grid-column: span 2;">
                    <label><b>Estado Operativo</b></label>
                    <select id="swal-estado" class="swal2-input" style="width:100%; margin:5px 0; height:42px;">
                        <option value="Activo" ${est.estado === 'Activo' ? 'selected' : ''}>Activo</option>
                        <option value="Inactivo" ${est.estado === 'Inactivo' ? 'selected' : ''}>Inactivo</option>
                    </select>
                </div>
            </div>
        `,
        focusConfirm: false,
        showCancelButton: true,
        confirmButtonText: '💾 Guardar Datos',
        cancelButtonText: 'Cancelar',
        confirmButtonColor: '#4c51bf',
        preConfirm: () => {
            const dni = document.getElementById('swal-dni').value.trim();
            const nombres = document.getElementById('swal-nombres').value.trim();
            const apellidos = document.getElementById('swal-apellidos').value.trim();
            const edad = document.getElementById('swal-edad').value.trim();
            const genero = document.getElementById('swal-genero').value;
            const curso = document.getElementById('swal-curso').value.trim();
            const seccion = document.getElementById('swal-seccion').value.trim();
            const telefono = document.getElementById('swal-telefono').value.trim();
            const correo = document.getElementById('swal-correo').value.trim();
            const estado = document.getElementById('swal-estado').value;

            if (!dni || !nombres || !apellidos || !curso || !seccion) {
                Swal.showValidationMessage('Por favor completa los campos principales obligatorios (DNI, Nombres, Apellidos, Curso, Sección)');
                return false;
            }

            if (!esEdicion && estudiantes.some(e => e.dni === dni)) {
                Swal.showValidationMessage('Error crítico: El DNI ingresado ya pertenece a otro estudiante.');
                return false;
            }

            return { dni, nombres, apellidos, edad, genero, curso, seccion, telefono, correo, estado };
        }
    }).then((result) => {
        if (result.isConfirmed) {
            if (esEdicion) {
                const index = estudiantes.findIndex(e => e.dni === dniEditar);
                estudiantes[index] = result.value;
                Swal.fire('¡Actualizado!', 'La ficha del alumno fue modificada correctamente.', 'success');
            } else {
                estudiantes.push(result.value);
                Swal.fire('¡Registrado!', 'El alumno se integró a la base de datos.', 'success');
            }
            guardarEnLocalStorage();
            renderEstudiantes();
        }
    });
}

function eliminarEstudiante(dni) {
    const est = estudiantes.find(e => e.dni === dni);
    Swal.fire({
        title: `¿Estás seguro de eliminar a ${est.nombres}?`,
        text: "Esta acción purgará de forma definitiva al estudiante. Los registros históricos de asistencia no serán borrados pero quedarán huérfanos.",
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#f56565',
        cancelButtonColor: '#718096',
        confirmButtonText: 'Sí, borrar del sistema',
        cancelButtonText: 'Cancelar'
    }).then((result) => {
        if (result.isConfirmed) {
            estudiantes = estudiantes.filter(e => e.dni !== dni);
            guardarEnLocalStorage();
            renderEstudiantes();
            Swal.fire('Eliminado', 'El estudiante ha sido dado de baja de los registros.', 'success');
        }
    });
}

// ==========================================================================
// MÓDULO 2: ASISTENCIAS Y ESCÁNER QR POR CÁMARA
// ==========================================================================
function openQRScanner() {
    document.getElementById('btn-start-scanner').disabled = true;
    document.getElementById('btn-stop-scanner').disabled = false;

    html5QrScanner = new Html5Qrcode("qr-reader");
    
    const config = { 
        fps: 15, 
        qrbox: { width: 250, height: 250 },
        aspectRatio: 1.333333
    };

    html5QrScanner.start(
        { facingMode: "environment" }, 
        config, 
        onScanSuccess, 
        onScanFailure
    ).catch(err => {
        Swal.fire('Error de Acceso', 'No se pudo iniciar la cámara: ' + err, 'error');
        stopQRScanner();
    });
}

function stopQRScanner() {
    if (html5QrScanner) {
        html5QrScanner.stop().then(() => {
            html5QrScanner = null;
            document.getElementById('btn-start-scanner').disabled = false;
            document.getElementById('btn-stop-scanner').disabled = true;
        }).catch(err => console.error("Error al apagar cámara:", err));
    } else {
        document.getElementById('btn-start-scanner').disabled = false;
        document.getElementById('btn-stop-scanner').disabled = true;
    }
}

function onScanSuccess(decodedText, decodedResult) {
    // Al procesar exitosamente un QR, la librería devuelve el contenido como string
    const dniEscaneado = decodedText.trim();
    
    // Buscar estudiante activo
    const alumno = estudiantes.find(e => e.dni === dniEscaneado);
    
    if (!alumno) {
        Swal.fire({
            title: 'Código No Reconocido',
            text: `El DNI "${dniEscaneado}" obtenido del QR no coincide con ningún estudiante registrado.`,
            icon: 'error',
            timer: 3000
        });
        return;
    }

    if (alumno.estado !== 'Activo') {
        Swal.fire({
            title: 'Estudiante Inactivo',
            text: `El estudiante ${alumno.nombres} se encuentra registrado como Inactivo.`,
            icon: 'warning',
            timer: 3000
        });
        return;
    }

    // Registrar Asistencia de forma automática
    const estadoAsignado = document.getElementById('asistencia-status-select').value;
    const resultado = registrarAsistenciaManual(alumno.dni, estadoAsignado);

    if (resultado.success) {
        // Alerta interactiva flotante de éxito sin bloquear el hilo completo por mucho tiempo
        Swal.fire({
            title: `¡Asistencia Registrada!`,
            text: `${alumno.apellidos}, ${alumno.nombres} -> ${estadoAsignado}`,
            icon: 'success',
            timer: 1500,
            showConfirmButton: false
        });
    } else {
        Swal.fire({
            title: 'Registro Duplicado',
            text: resultado.message,
            icon: 'info',
            timer: 2000
        });
    }
}

function onScanFailure(error) {
    // Silencioso por consola para evitar ralentizar la renderización de la cámara por cada frame fallido
    console.debug(`Fallo de lectura de QR en frame: ${error}`);
}

function registrarAsistenciaManual(dni, estado) {
    const hoy = new Date().toISOString().split('T')[0];
    const ahora = new Date().toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit', second: '2-digit' });

    // Validar duplicado en la misma fecha
    const yaExiste = asistencias.some(a => a.dni === dni && a.fecha === hoy);
    if (yaExiste) {
        return { success: false, message: 'El alumno ya cuenta con un estado de asistencia asignado para el día de hoy.' };
    }

    const alumno = estudiantes.find(e => e.dni === dni);
    const nombreCompleto = alumno ? `${alumno.apellidos}, ${alumno.nombres}` : 'Estudiante No Encontrado';

    const nuevoRegistro = {
        id: Date.now().toString(),
        dni: dni,
        nombre: nombreCompleto,
        fecha: hoy,
        hora: ahora,
        estado: estado
    };

    asistencias.unshift(nuevoRegistro); // Insertar al inicio
    guardarEnLocalStorage();
    renderAsistencias();
    return { success: true };
}

function renderAsistencias() {
    const tbody = document.querySelector('#tabla-asistencias tbody');
    const filtroFecha = document.getElementById('filter-asistencia-fecha').value;
    const filtroBuscar = document.getElementById('filter-asistencia-buscar').value.toLowerCase();
    
    tbody.innerHTML = '';

    let filtrados = asistencias;

    if (filtroFecha) {
        filtrados = filtrados.filter(a => a.fecha === filtroFecha);
    }
    if (filtroBuscar) {
        filtrados = filtrados.filter(a => a.dni.includes(filtroBuscar) || a.nombre.toLowerCase().includes(filtroBuscar));
    }

    if (filtrados.length === 0) {
        tbody.innerHTML = `<tr><td colspan="5" style="text-align:center; color:var(--text-muted);">No hay logs de asistencia para los criterios seleccionados.</td></tr>`;
        return;
    }

    filtrados.forEach(a => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td data-label="Fecha/Hora"><b>${a.fecha}</b><br><small>${a.hora}</small></td>
            <td data-label="DNI">${a.dni}</td>
            <td data-label="Estudiante">${a.nombre}</td>
            <td data-label="Estado"><span class="badge badge-${a.estado.toLowerCase()}">${a.estado}</span></td>
            <td data-label="Acciones" class="actions-cell">
                <button class="btn-icon edit" onclick="editarAsistencia('${a.id}')" title="Cambiar Estado"><i class="fa-solid fa-arrows-rotate"></i></button>
                <button class="btn-icon delete" onclick="eliminarAsistencia('${a.id}')" title="Borrar Log"><i class="fa-solid fa-circle-minus"></i></button>
            </td>
        `;
        tbody.appendChild(tr);
    });
}

function editarAsistencia(id) {
    const registro = asistencias.find(a => a.id === id);
    if (!registro) return;

    Swal.fire({
        title: 'Modificar Estado de Asistencia',
        text: `Modificar estado para ${registro.nombre} en la fecha ${registro.fecha}`,
        input: 'select',
        inputOptions: {
            'Presente': 'Presente',
            'Tardanza': 'Tardanza',
            'Falta': 'Falta'
        },
        inputValue: registro.estado,
        showCancelButton: true,
        confirmButtonText: 'Actualizar',
        confirmButtonColor: '#4c51bf',
    }).then((result) => {
        if (result.isConfirmed) {
            registro.estado = result.value;
            guardarEnLocalStorage();
            renderAsistencias();
            Swal.fire('Actualizado', 'El registro de asistencia fue modificado.', 'success');
        }
    });
}

function eliminarAsistencia(id) {
    Swal.fire({
        title: '¿Remover este registro?',
        text: "Se eliminará permanentemente la marca horaria seleccionada.",
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#f56565',
        confirmButtonText: 'Sí, eliminar',
        cancelButtonText: 'Cancelar'
    }).then((result) => {
        if (result.isConfirmed) {
            asistencias = asistencias.filter(a => a.id !== id);
            guardarEnLocalStorage();
            renderAsistencias();
            Swal.fire('Removido', 'El log de asistencia ha sido depurado.', 'success');
        }
    });
}

// ==========================================================================
// EXTRA: DASHBOARD ESTADÍSTICO DE CONTROL
// ==========================================================================
function renderDashboard() {
    const hoy = new Date().toISOString().split('T')[0];
    
    // Contar estudiantes totales
    document.getElementById('stat-total-estudiantes').innerText = estudiantes.length;

    // Filtrar asistencias del día actual
    const asistenciasHoy = asistencias.filter(a => a.fecha === hoy);

    const presentes = asistenciasHoy.filter(a => a.estado === 'Presente').length;
    const tardanzas = asistenciasHoy.filter(a => a.estado === 'Tardanza').length;
    const faltas = asistenciasHoy.filter(a => a.estado === 'Falta').length;

    document.getElementById('stat-presentes').innerText = presentes;
    document.getElementById('stat-tardanzas').innerText = tardanzas;
    document.getElementById('stat-faltas').innerText = faltas;
}

// ==========================================================================
// MÓDULO 3: RESPALDO (BACKUP JSON) Y REPORTES CSV
// ==========================================================================
function exportarBackupJSON() {
    const dataBackup = {
        version: "1.0",
        fechaExportacion: new Date().toISOString(),
        estudiantes: estudiantes,
        asistencias: asistencias
    };

    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(dataBackup, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute("href", dataStr);
    downloadAnchor.setAttribute("download", `BACKUP_EDUASIST_${new Date().toISOString().split('T')[0]}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
}

function importarBackupJSON(e) {
    const fileReader = new FileReader();
    if (!e.target.files[0]) return;

    fileReader.onload = function(event) {
        try {
            const parsedData = JSON.parse(event.target.result);
            
            // Validar la estructura del archivo
            if (parsedData.estudiantes && Array.isArray(parsedData.estudiantes) && parsedData.asistencias && Array.isArray(parsedData.asistencias)) {
                
                Swal.fire({
                    title: '¿Cargar base de datos?',
                    text: `Se detectaron ${parsedData.estudiantes.length} estudiantes y ${parsedData.asistencias.length} registros de asistencia. Esto sobreescribirá la información actual.`,
                    icon: 'warning',
                    showCancelButton: true,
                    confirmButtonColor: '#48bb78',
                    confirmButtonText: 'Sí, restaurar todo'
                }).then((result) => {
                    if (result.isConfirmed) {
                        estudiantes = parsedData.estudiantes;
                        asistencias = parsedData.asistencias;
                        guardarEnLocalStorage();
                        Swal.fire('¡Restauración Exitosa!', 'La base de datos local ha sido sincronizada con el backup.', 'success');
                        document.getElementById('file-import-backup').value = ''; // Limpiar input
                    }
                });

            } else {
                Swal.fire('Error de Estructura', 'El archivo cargado no cumple con el formato estructurado del sistema EduAsist.', 'error');
            }
        } catch (err) {
            Swal.fire('Error de Lectura', 'No se pudo parsear el archivo correctamente. Asegúrate de subir un archivo .json válido.', 'error');
        }
    };
    fileReader.readAsText(e.target.files[0]);
}

// Exportar Reportes en Formato de Valores Separados por Comas (CSV) compatible con Excel
function exportarAsistenciasCSV() {
    if (asistencias.length === 0) {
        Swal.fire('Sin Datos', 'No existen registros de asistencias para exportar.', 'info');
        return;
    }

    let csvContent = "data:text/csv;charset=utf-8,\uFEFF"; // Inyectar BOM UTF-8 para compatibilidad de acentos en Excel
    csvContent += "ID,Fecha,Hora,DNI,Estudiante,Estado\n";

    asistencias.forEach(a => {
        // Escapar comas dentro del nombre por seguridad
        const row = [a.id, a.fecha, a.hora, a.dni, `"${a.nombre}"`, a.estado];
        csvContent += row.join(",") + "\n";
    });

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `Reporte_Asistencias_${document.getElementById('filter-asistencia-fecha').value || 'Completo'}.csv`);
    document.body.appendChild(link);
    link.click();
    link.remove();
}