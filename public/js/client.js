/**
 * LÓGICA DEL PORTAL DEL PACIENTE - LABORATORIO SIRIO
 */

document.addEventListener('DOMContentLoaded', () => {
  // 1. Verificar sesión del cliente
  let currentUser = SirioAuth.checkSession('cliente');
  if (!currentUser) return;

  // Presencia Activa (Heartbeat) para indicar usuario activo a los administradores
  function startPresenceHeartbeat(userId) {
    if (!userId) return;
    const sendHeartbeat = async () => {
      try {
        await fetch(`${SirioAuth.API_BASE}/api/heartbeat`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id_usuario: userId, rol: 'cliente' })
        });
      } catch (err) {
        console.error('Error enviando presencia:', err);
      }
    };
    sendHeartbeat();
    setInterval(sendHeartbeat, 15000); // Cada 15 segundos
  }
  startPresenceHeartbeat(currentUser.id_usuario);

  // Mostrar nombre del cliente en la cabecera
  document.getElementById('client-name').innerText = currentUser.nombre;
  const clientIdText = document.getElementById('client-id-text');
  if (clientIdText) {
    clientIdText.innerText = currentUser.identificacion;
  }

  // Mensaje de Bienvenida en Primer Login
  const welcomeKey = `sirio_welcome_shown_${currentUser.usuario}`;
  const welcomeModal = document.getElementById('welcome-modal');
  const closeWelcomeBtn = document.getElementById('close-welcome-btn');

  if (welcomeModal && closeWelcomeBtn && !localStorage.getItem(welcomeKey)) {
    const welcomeClinicName = document.getElementById('welcome-clinic-name');
    if (welcomeClinicName) welcomeClinicName.innerText = currentUser.nombre;

    welcomeModal.style.display = 'flex';

    closeWelcomeBtn.addEventListener('click', () => {
      welcomeModal.style.display = 'none';
      localStorage.setItem(welcomeKey, 'true');
    });
  }

  // Botón de cerrar sesión
  document.getElementById('logout-btn').addEventListener('click', () => SirioAuth.logout());

  // Variables de estado
  let allResults = [];
  let currentViewMode = localStorage.getItem('sirio_client_view_mode') || 'grid';

  // Elementos del DOM
  const resultsContainer = document.getElementById('results-container');
  const searchExamInput = document.getElementById('search-exam');
  const globalAlert = document.getElementById('client-global-alert');
  const globalAlertText = document.getElementById('client-global-alert-text');

  // Alternador de pestañas (Tabs)
  const tabButtons = document.querySelectorAll('#client-nav .nav-tab');
  const tabContents = document.querySelectorAll('.tab-content');
  
  // Elementos del Desplegable Personalizado
  const dropdownTrigger = document.getElementById('dropdown-trigger');
  const dropdownTriggerText = document.getElementById('dropdown-trigger-text');
  const dropdownTriggerChevron = document.getElementById('dropdown-trigger-chevron');
  const dropdownMenuList = document.getElementById('dropdown-menu-list');
  const dropdownItems = document.querySelectorAll('.dropdown-item');

  // Nombres descriptivos para el disparador
  const triggerLabels = {
    'tab-client-results': 'Mis Resultados 📊',
    'tab-client-ingresar': 'Ingresar Paciente ✍️',
    'tab-client-portafolio': 'Portafolio de Servicios 📑',
    'tab-client-profile': 'Mi Perfil 👤',
    'tab-client-alertas': 'Notificaciones del Laboratorio 🔔'
  };

  tabButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      const targetTab = btn.getAttribute('data-tab');

      tabButtons.forEach(b => b.classList.remove('active'));
      tabContents.forEach(c => c.style.display = 'none');

      btn.classList.add('active');
      const targetEl = document.getElementById(targetTab);
      if (targetEl) targetEl.style.display = 'block';

      // Sincronizar con el desplegable personalizado
      if (dropdownTriggerText) {
        dropdownTriggerText.innerText = triggerLabels[targetTab] || 'Seleccionar Sección';
      }
      dropdownItems.forEach(item => {
        if (item.getAttribute('data-value') === targetTab) {
          item.classList.add('active');
        } else {
          item.classList.remove('active');
        }
      });

      // Guardar pestaña activa
      sessionStorage.setItem('sirio_active_tab_client', targetTab);

      if (targetTab === 'tab-client-ingresar') {
        checkIngresoPacientesStatus();
      } else if (targetTab === 'tab-client-alertas') {
        if (typeof window.loadAlertasCliente === 'function') {
          window.loadAlertasCliente();
        }
      }
    });
  });

  // Manejar el toggle del desplegable
  if (dropdownTrigger && dropdownMenuList) {
    dropdownTrigger.addEventListener('click', (e) => {
      e.stopPropagation();
      const isOpen = dropdownMenuList.style.display === 'block';
      dropdownMenuList.style.display = isOpen ? 'none' : 'block';
      if (dropdownTriggerChevron) {
        dropdownTriggerChevron.style.transform = isOpen ? 'rotate(0deg)' : 'rotate(180deg)';
      }
    });

    // Manejar clics en las opciones del desplegable
    dropdownItems.forEach(item => {
      item.addEventListener('click', () => {
        const val = item.getAttribute('data-value');
        const matchingBtn = document.querySelector(`#client-nav .nav-tab[data-tab="${val}"]`);
        if (matchingBtn) {
          matchingBtn.click();
        }
        dropdownMenuList.style.display = 'none';
        if (dropdownTriggerChevron) {
          dropdownTriggerChevron.style.transform = 'rotate(0deg)';
        }
      });
    });

    // Cerrar el desplegable si se hace clic fuera de él
    document.addEventListener('click', (e) => {
      if (!dropdownTrigger.contains(e.target) && !dropdownMenuList.contains(e.target)) {
        dropdownMenuList.style.display = 'none';
        if (dropdownTriggerChevron) {
          dropdownTriggerChevron.style.transform = 'rotate(0deg)';
        }
      }
    });
  }

  // Restaurar pestaña activa guardada al iniciar
  const savedClientTab = sessionStorage.getItem('sirio_active_tab_client');
  if (savedClientTab) {
    const activeBtn = document.querySelector(`#client-nav .nav-tab[data-tab="${savedClientTab}"]`);
    if (activeBtn) {
      activeBtn.click();
    }
  }

  // Alternador de vista (Mosaico / Lista)
  const viewGridBtn = document.getElementById('view-grid-btn');
  const viewListBtn = document.getElementById('view-list-btn');

  function setViewMode(mode) {
    currentViewMode = mode;
    localStorage.setItem('sirio_client_view_mode', mode);

    if (mode === 'list') {
      if (resultsContainer) resultsContainer.className = 'results-list';
      if (viewListBtn) viewListBtn.classList.add('active');
      if (viewGridBtn) viewGridBtn.classList.remove('active');
    } else {
      if (resultsContainer) resultsContainer.className = 'results-grid';
      if (viewGridBtn) viewGridBtn.classList.add('active');
      if (viewListBtn) viewListBtn.classList.remove('active');
    }
  }

  // Inicializar modo de vista preferido
  setViewMode(currentViewMode);
  if (viewGridBtn) viewGridBtn.addEventListener('click', () => setViewMode('grid'));
  if (viewListBtn) viewListBtn.addEventListener('click', () => setViewMode('list'));

  // Helper to format credits with thousands separator dots
  function formatCredits(val) {
    const num = val !== undefined && val !== null ? val : 0;
    return String(num).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  }

  // Inicializar datos de perfil
  function initProfile() {
    // Lectura
    const nameVal = document.getElementById('profile-name-val');
    const usernameVal = document.getElementById('profile-username-val');

    if (nameVal) nameVal.innerText = currentUser.nombre;
    if (usernameVal) usernameVal.innerText = currentUser.usuario;

    const planVal = document.getElementById('profile-plan-val');
    const creditsVal = document.getElementById('profile-credits-val');
    if (planVal) planVal.innerText = currentUser.plan || 'Básico';
    if (creditsVal) creditsVal.innerHTML = `<i class="fa-solid fa-coins"></i> ${formatCredits(currentUser.sirio_credits)}`;

    const headerCreditsVal = document.getElementById('header-credits-val');
    const headerCreditsBadge = document.getElementById('header-credits-badge');
    if (headerCreditsVal && headerCreditsBadge) {
      headerCreditsVal.innerText = formatCredits(currentUser.sirio_credits);
      headerCreditsBadge.style.display = 'flex';
    }

    const pwdVal = document.getElementById('profile-password-val');
    if (pwdVal) {
      pwdVal.setAttribute('data-password', currentUser.contrasena || '');
      pwdVal.innerText = '••••••••';
      const toggleProfilePwdBtn = document.getElementById('toggle-profile-pwd-btn');
      if (toggleProfilePwdBtn) {
        const icon = toggleProfilePwdBtn.querySelector('i');
        if (icon) icon.className = 'fa-solid fa-eye';
      }
    }

    // IA Status details rendering
    const iaTrialItem = document.getElementById('profile-ia-trial-item');
    const iaStatusVal = document.getElementById('profile-ia-status-val');
    if (iaTrialItem && iaStatusVal) {
      iaTrialItem.style.display = 'block';
      iaStatusVal.innerHTML = `<span style="color: #10b981; font-weight: 700;"><i class="fa-solid fa-circle-check"></i> Gratuito y Habilitado para Todos los Planes</span>`;
    }
  }

  // Refrescar perfil del usuario desde el servidor
  async function refreshProfile() {
    try {
      const response = await fetch(`${SirioAuth.API_BASE}/api/client/profile?id_usuario=${currentUser.id_usuario}`);
      const data = await response.json();
      if (data.success && data.user) {
        currentUser = { ...currentUser, ...data.user };
        SirioAuth.updateSessionData(currentUser);
        initProfile();
      }
    } catch (err) {
      console.error('Error al refrescar el perfil de cliente:', err);
    }
  }

  initProfile();
  refreshProfile();

  // Botón para alternar visibilidad de contraseña
  const toggleProfilePwdBtn = document.getElementById('toggle-profile-pwd-btn');
  if (toggleProfilePwdBtn) {
    toggleProfilePwdBtn.addEventListener('click', () => {
      const pwdVal = document.getElementById('profile-password-val');
      const icon = toggleProfilePwdBtn.querySelector('i');
      if (pwdVal && icon) {
        if (pwdVal.innerText === '••••••••') {
          pwdVal.innerText = pwdVal.getAttribute('data-password') || '';
          icon.className = 'fa-solid fa-eye-slash';
        } else {
          pwdVal.innerText = '••••••••';
          icon.className = 'fa-solid fa-eye';
        }
      }
    });
  }

  // Cargar exámenes
  async function loadResults() {
    try {
      const response = await fetch(`${SirioAuth.API_BASE}/api/client/results?id_usuario=${currentUser.id_usuario}`);
      const data = await response.json();

      if (data.success) {
        allResults = data.results;

        // Mostrar aviso de resultados retenidos si aplica
        const alertContainer = document.getElementById('client-debt-alert-container');
        if (alertContainer) {
          if (data.has_retained) {
            alertContainer.innerHTML = `
              <div class="panel-card" style="background: linear-gradient(135deg, rgba(245, 158, 11, 0.08) 0%, rgba(217, 119, 6, 0.04) 100%); border: 1px dashed rgba(245, 158, 11, 0.35); border-radius: 12px; padding: 1.25rem 1.5rem; margin-bottom: 1.5rem; display: flex; gap: 1.25rem; align-items: center; justify-content: space-between; flex-wrap: wrap; animation: floatIn 0.3s ease;">
                <div style="display: flex; gap: 1rem; align-items: center; min-width: 280px; flex: 1;">
                  <div style="width: 44px; height: 44px; border-radius: 50%; background: rgba(245, 158, 11, 0.12); display: flex; align-items: center; justify-content: center; flex-shrink: 0; color: #fbbf24; border: 1px solid rgba(245, 158, 11, 0.2);">
                    <i class="fa-solid fa-clock-rotate-left" style="font-size: 1.15rem;"></i>
                  </div>
                  <div>
                    <h4 style="margin: 0 0 3px 0; color: #fbbf24; font-weight: 700; font-size: 0.92rem; text-transform: uppercase; letter-spacing: 0.5px;">Estimado Médico Veterinario</h4>
                    <p style="margin: 0; color: var(--text-muted); font-size: 0.82rem; line-height: 1.45;">
                      Le informamos que disponemos de <strong>nuevos resultados de laboratorio listos</strong> para su consulta. Estos serán publicados en su portal una vez que se regularice el estado de cuenta de su veterinaria. Agradecemos su comprensión.
                    </p>
                  </div>
                </div>
                <div style="display: flex; gap: 8px; align-items: center; flex-shrink: 0;">
                  <span style="font-size: 0.72rem; font-weight: 700; color: #fca5a5; padding: 4px 10px; border-radius: 20px; background: rgba(239, 68, 68, 0.1); border: 1px solid rgba(239, 68, 68, 0.2); text-transform: uppercase; letter-spacing: 0.5px;">
                    <i class="fa-solid fa-circle-exclamation"></i> Pendiente de Pago
                  </span>
                </div>
              </div>
            `;
          } else {
            alertContainer.innerHTML = '';
          }
        }

        lastFilteredResults = allResults;
        currentResultsPage = 1;
        updateUnreadCounter();
        renderResults(allResults);
      } else {
        showGlobalAlert(data.message || 'Error al obtener tus resultados.', 'error');
        if (resultsContainer) resultsContainer.innerHTML = '<p style="text-align: center; color: var(--error); padding: 2rem 0; grid-column: 1 / -1;">No se pudieron cargar los resultados.</p>';
      }
    } catch (error) {
      console.error('Error al cargar resultados:', error);
      showGlobalAlert('No se pudo establecer conexion con el servidor.', 'error');
      if (resultsContainer) resultsContainer.innerHTML = '<p style="text-align: center; color: var(--error); padding: 2rem 0; grid-column: 1 / -1;">Error de conexion con el servidor.</p>';
    }
  }

  // Helper: obtener URL correcta del PDF (Cloudinary o local legacy)
  function getPdfUrl(nombreArchivo) {
    if (!nombreArchivo) return '';
    // Si ya es una URL completa (Cloudinary), usarla directamente
    if (nombreArchivo.startsWith('http://') || nombreArchivo.startsWith('https://')) {
      return nombreArchivo;
    }
    // Archivo local (modo demo o legacy)
    return `/uploads/${nombreArchivo}`;
  }

  // Helper: verificar si una fecha (string ISO) corresponde al día de hoy en hora local
  function isToday(dateString) {
    if (!dateString) return false;
    const dateObj = new Date(dateString);
    const todayObj = new Date();
    return dateObj.getFullYear() === todayObj.getFullYear() &&
      dateObj.getMonth() === todayObj.getMonth() &&
      dateObj.getDate() === todayObj.getDate();
  }

  // Lógica de paginación de resultados
  let currentResultsPage = 1;
  const RESULTS_PAGE_SIZE = 10;
  let lastFilteredResults = [];

  // Caché de sesión para interpretaciones de SirIA (evita re-analizar si se cierra el modal)
  const SIRIA_CACHE_KEY = `sirio_ia_cache_${currentUser.id_usuario}`;
  const iaSessionCache = new Map();
  try {
    const rawCache = sessionStorage.getItem(SIRIA_CACHE_KEY);
    if (rawCache) {
      const parsed = JSON.parse(rawCache);
      Object.keys(parsed).forEach(k => iaSessionCache.set(k, parsed[k]));
    }
  } catch (_) {}

  function getIaCacheEntry(idResultado) {
    return idResultado ? iaSessionCache.get(String(idResultado)) || null : null;
  }

  function saveIaCacheEntry(idResultado, entry) {
    if (!idResultado) return;
    iaSessionCache.set(String(idResultado), entry);
    try {
      const obj = {};
      iaSessionCache.forEach((v, k) => { obj[k] = v; });
      sessionStorage.setItem(SIRIA_CACHE_KEY, JSON.stringify(obj));
    } catch (_) {}
  }

  // Fecha de corte: solo marcar como "Sin leer" los resultados publicados a partir de esta actualización
  const UNREAD_TRACKING_START_MS = new Date('2026-12-02T17:20:00-05:00').getTime();

  function isResultUnreadForClient(res) {
    if (!res) return false;
    if (res.visto || res.fecha_visto) return false;
    if (!res.fecha_subida) return false;
    const uploadedMs = new Date(res.fecha_subida).getTime();
    if (isNaN(uploadedMs)) return false;
    return uploadedMs >= UNREAD_TRACKING_START_MS;
  }

  // Actualizar contador de resultados sin leer en la barra de filtros
  function updateUnreadCounter() {
    const pill = document.getElementById('unread-count-pill');
    if (!pill) return;
    const unreadCount = allResults.filter(r => isResultUnreadForClient(r)).length;
    if (unreadCount > 0) {
      pill.innerText = unreadCount > 99 ? '99+' : String(unreadCount);
      pill.style.display = 'inline-block';
    } else {
      pill.style.display = 'none';
    }
  }

  // Renderizar exámenes como tarjetas con paginación
  function renderResults(results) {
    if (!resultsContainer) return;

    const pagContainer = document.getElementById('results-pagination');

    if (results.length === 0) {
      resultsContainer.innerHTML = `
        <div class="detail-view-placeholder" style="grid-column: 1 / -1; padding: 4rem 1rem;">
          <i class="fa-solid fa-file-waveform" style="font-size: 3rem; color: var(--text-dark); opacity: 0.3; margin-bottom: 1rem;"></i>
          <h3>No hay Exámenes Disponibles</h3>
          <p>No se encontraron resultados con los filtros actuales o aún no se han publicado exámenes para tu cuenta.</p>
        </div>
      `;
      if (pagContainer) pagContainer.innerHTML = '';
      return;
    }

    resultsContainer.innerHTML = '';

    // Asegurar que la clase del contenedor corresponda al modo seleccionado
    resultsContainer.className = currentViewMode === 'list' ? 'results-list' : 'results-grid';

    // Calcular páginas totales
    const totalPages = Math.ceil(results.length / RESULTS_PAGE_SIZE);
    if (currentResultsPage > totalPages) currentResultsPage = totalPages;
    if (currentResultsPage < 1) currentResultsPage = 1;

    const startIndex = (currentResultsPage - 1) * RESULTS_PAGE_SIZE;
    const endIndex = startIndex + RESULTS_PAGE_SIZE;
    const paginatedItems = results.slice(startIndex, endIndex);

    paginatedItems.forEach(res => {
      const card = document.createElement('div');
      const isViewed = !!(res.visto || res.fecha_visto);
      const isUnread = isResultUnreadForClient(res);
      card.className = `result-card${isUnread ? ' result-card-unread' : ''}`;
      card.setAttribute('data-result-id', res.id_resultado);

      const dateLabel = SirioAuth.formatDate(res.fecha_subida);
      const pdfUrl = getPdfUrl(res.nombre_archivo);
      const isRecibidoHoy = isToday(res.fecha_subida);
      const hasCachedIa = !!getIaCacheEntry(res.id_resultado);

      const statusBadgeHtml = isViewed
        ? `<span class="badge-viewed" title="Visto${res.fecha_visto ? ': ' + SirioAuth.formatDate(res.fecha_visto) : ''}"><i class="fa-solid fa-check-double"></i> Visto</span>`
        : (isUnread
            ? `<span class="badge-unread" title="Resultado nuevo sin revisar"><i class="fa-solid fa-circle"></i> Sin leer</span>`
            : '');

      card.innerHTML = `
        <div class="result-card-header">
          <div class="result-icon" style="background: rgba(14, 165, 233, 0.1); color: var(--color-primary);">
            <i class="fa-solid fa-file-pdf" style="color: var(--error); font-size: 1.25rem;"></i>
          </div>
          <div class="result-header-badges" style="display: flex; align-items: center; gap: 6px; flex-wrap: wrap; justify-content: flex-end; flex: 1;">
            ${statusBadgeHtml}
            ${isRecibidoHoy ? '<span class="badge-today"><i class="fa-solid fa-clock"></i> Hoy</span>' : ''}
            <span class="result-date"><i class="fa-solid fa-calendar-day"></i> ${dateLabel}</span>
          </div>
        </div>
        
        <div class="result-card-body" style="padding-top: 4px;">
          <h3 style="font-size: 0.95rem; font-weight: 600; color: var(--text-main); word-break: break-word; overflow-wrap: break-word; line-height: 1.45;" title="${res.nombre_examen}">
            ${res.nombre_examen}
          </h3>
        </div>
        
        <div class="result-card-footer" style="flex-wrap: wrap; gap: 8px;">
          <button type="button" class="btn btn-secondary client-view-btn" data-id="${res.id_resultado}" style="flex: 1 1 68px; min-width: 65px;" title="Visualizar resultado PDF sin salir del portal">
            <i class="fa-solid fa-eye"></i> Ver
          </button>
          <a href="/api/client/download?url=${encodeURIComponent(pdfUrl)}&nombre=${encodeURIComponent(res.nombre_examen)}&id_resultado=${encodeURIComponent(res.id_resultado)}" class="btn btn-primary client-download-btn" data-id="${res.id_resultado}" style="flex: 1 1 92px; min-width: 88px;" title="Descargar PDF">
            <i class="fa-solid fa-circle-down"></i> Descargar
          </a>
          <button type="button" class="btn btn-whatsapp-share client-share-btn" data-id="${res.id_resultado}" style="flex: 1 1 92px; min-width: 88px;" title="Compartir resultado por WhatsApp o aplicaciones">
            <i class="fa-brands fa-whatsapp"></i> Compartir
          </button>
          <button type="button" class="btn btn-accent btn-interpret-ia" data-id="${res.id_resultado}" data-archivo="${res.nombre_archivo}" style="flex: 1 1 100%; width: 100%; margin-top: 2px; gap: 6px; justify-content: center; height: 38px; font-size: 0.82rem;">
            ${hasCachedIa
              ? '<i class="fa-solid fa-bolt"></i> Ver Interpretación SirIA (Guardada)'
              : '<i class="fa-solid fa-wand-magic-sparkles"></i> Apoyo en Interpretación con SirIA'}
          </button>
        </div>
      `;

      resultsContainer.appendChild(card);
    });

    // Dibujar controles de paginación
    if (pagContainer) {
      if (totalPages <= 1) {
        pagContainer.innerHTML = '';
        return;
      }

      let pagHTML = '';

      // Botón Anterior
      pagHTML += `
        <button class="btn btn-secondary" id="btn-prev-page" style="height: 38px; padding: 0 14px; font-size: 0.82rem; display: flex; align-items: center; gap: 6px; ${currentResultsPage === 1 ? 'pointer-events: none; opacity: 0.4;' : 'cursor: pointer;'}" ${currentResultsPage === 1 ? 'disabled' : ''}>
          <i class="fa-solid fa-chevron-left"></i> Anterior
        </button>
      `;

      // Números de Página (Reducción inteligente para móvil)
      const startPage = Math.max(1, currentResultsPage - 2);
      const endPage = Math.min(totalPages, startPage + 4);
      const adjustedStartPage = Math.max(1, Math.min(startPage, totalPages - 4));

      if (adjustedStartPage > 1) {
        pagHTML += `<button class="btn btn-secondary btn-page-num" data-page="1" style="height: 38px; width: 38px; padding: 0; font-size: 0.82rem; font-weight: 600; cursor: pointer;">1</button>`;
        if (adjustedStartPage > 2) {
          pagHTML += `<span style="color: var(--text-dark); font-size: 0.82rem; padding: 0 4px;">...</span>`;
        }
      }

      for (let i = adjustedStartPage; i <= endPage; i++) {
        const isActive = i === currentResultsPage;
        pagHTML += `
          <button class="btn ${isActive ? 'btn-primary' : 'btn-secondary'} btn-page-num" data-page="${i}" style="height: 38px; width: 38px; padding: 0; font-size: 0.82rem; font-weight: 600; cursor: pointer; ${isActive ? 'pointer-events: none;' : ''}">
            ${i}
          </button>
        `;
      }

      if (endPage < totalPages) {
        if (endPage < totalPages - 1) {
          pagHTML += `<span style="color: var(--text-dark); font-size: 0.82rem; padding: 0 4px;">...</span>`;
        }
        pagHTML += `<button class="btn btn-secondary btn-page-num" data-page="${totalPages}" style="height: 38px; width: 38px; padding: 0; font-size: 0.82rem; font-weight: 600; cursor: pointer;">${totalPages}</button>`;
      }

      // Botón Siguiente
      pagHTML += `
        <button class="btn btn-secondary" id="btn-next-page" style="height: 38px; padding: 0 14px; font-size: 0.82rem; display: flex; align-items: center; gap: 6px; ${currentResultsPage === totalPages ? 'pointer-events: none; opacity: 0.4;' : 'cursor: pointer;'}" ${currentResultsPage === totalPages ? 'disabled' : ''}>
          Siguiente <i class="fa-solid fa-chevron-right"></i>
        </button>
      `;

      pagContainer.innerHTML = pagHTML;

      // Eventos de botones
      const prevBtn = document.getElementById('btn-prev-page');
      if (prevBtn && currentResultsPage > 1) {
        prevBtn.addEventListener('click', () => {
          currentResultsPage--;
          renderResults(results);
          const scrollTarget = document.querySelector('.search-container') || resultsContainer;
          if (scrollTarget) scrollTarget.scrollIntoView({ behavior: 'smooth', block: 'start' });
        });
      }

      const nextBtn = document.getElementById('btn-next-page');
      if (nextBtn && currentResultsPage < totalPages) {
        nextBtn.addEventListener('click', () => {
          currentResultsPage++;
          renderResults(results);
          const scrollTarget = document.querySelector('.search-container') || resultsContainer;
          if (scrollTarget) scrollTarget.scrollIntoView({ behavior: 'smooth', block: 'start' });
        });
      }

      pagContainer.querySelectorAll('.btn-page-num').forEach(btn => {
        btn.addEventListener('click', () => {
          const targetPage = parseInt(btn.getAttribute('data-page'));
          if (targetPage !== currentResultsPage) {
            currentResultsPage = targetPage;
            renderResults(results);
            const scrollTarget = document.querySelector('.search-container') || resultsContainer;
            if (scrollTarget) scrollTarget.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }
        });
      });
    }
  }

  // Elementos de filtros adicionales
  const filterDateInput = document.getElementById('filter-date');
  const sortOrderSelect = document.getElementById('sort-order');
  const clearFiltersBtn = document.getElementById('clear-filters-btn');

  function filterAndRenderResults(keepPage = false) {
    if (!searchExamInput) return;
    const query = searchExamInput.value.toLowerCase().trim();
    const dateVal = filterDateInput ? filterDateInput.value : ''; // formato YYYY-MM-DD
    const sortVal = sortOrderSelect ? sortOrderSelect.value : 'date-desc';

    let filtered = [...allResults];

    // 1. Filtrar por buscador
    if (query) {
      filtered = filtered.filter(res =>
        res.nombre_examen.toLowerCase().includes(query)
      );
    }

    // 2. Filtrar por fecha
    if (dateVal) {
      filtered = filtered.filter(res => {
        if (!res.fecha_subida) return false;
        const resDate = res.fecha_subida.split('T')[0];
        return resDate === dateVal;
      });
    }

    // 2.5. Filtrar por recibidos hoy
    const todayToggle = document.getElementById('filter-today-toggle');
    const isTodayFilterActive = todayToggle ? todayToggle.classList.contains('active-pill') : false;
    if (isTodayFilterActive) {
      filtered = filtered.filter(res => isToday(res.fecha_subida));
    }

    // 2.6. Filtrar por sin leer
    const unreadToggle = document.getElementById('filter-unread-toggle');
    const isUnreadFilterActive = unreadToggle ? unreadToggle.classList.contains('active-pill') : false;
    if (isUnreadFilterActive) {
      filtered = filtered.filter(res => isResultUnreadForClient(res));
    }

    // 3. Ordenar
    if (sortVal === 'date-desc') {
      filtered.sort((a, b) => new Date(b.fecha_subida) - new Date(a.fecha_subida));
    } else if (sortVal === 'date-asc') {
      filtered.sort((a, b) => new Date(a.fecha_subida) - new Date(b.fecha_subida));
    } else if (sortVal === 'name-asc') {
      filtered.sort((a, b) => a.nombre_examen.localeCompare(b.nombre_examen));
    } else if (sortVal === 'name-desc') {
      filtered.sort((a, b) => b.nombre_examen.localeCompare(a.nombre_examen));
    }

    lastFilteredResults = filtered;
    if (!keepPage) {
      currentResultsPage = 1;
    }
    renderResults(lastFilteredResults);
  }

  // Eventos de filtros
  if (searchExamInput) searchExamInput.addEventListener('keyup', () => filterAndRenderResults());
  if (filterDateInput) filterDateInput.addEventListener('change', () => filterAndRenderResults());
  if (sortOrderSelect) sortOrderSelect.addEventListener('change', () => filterAndRenderResults());

  const todayToggle = document.getElementById('filter-today-toggle');
  if (todayToggle) {
    todayToggle.addEventListener('click', () => {
      todayToggle.classList.toggle('active-pill');
      filterAndRenderResults();
    });
  }

  const unreadToggle = document.getElementById('filter-unread-toggle');
  if (unreadToggle) {
    unreadToggle.addEventListener('click', () => {
      unreadToggle.classList.toggle('active-pill');
      filterAndRenderResults();
    });
  }

  if (clearFiltersBtn) {
    clearFiltersBtn.addEventListener('click', () => {
      if (searchExamInput) searchExamInput.value = '';
      if (filterDateInput) filterDateInput.value = '';
      if (sortOrderSelect) sortOrderSelect.value = 'date-desc';
      if (todayToggle) todayToggle.classList.remove('active-pill');
      if (unreadToggle) unreadToggle.classList.remove('active-pill');
      filterAndRenderResults();
    });
  }

  // Mostrar alertas
  function showGlobalAlert(message, type = 'info') {
    if (!globalAlert || !globalAlertText) return;
    globalAlert.className = `alert alert-${type}`;
    globalAlertText.innerText = message;

    const icon = globalAlert.querySelector('i');
    if (icon) {
      if (type === 'error') {
        icon.className = 'fa-solid fa-triangle-exclamation';
      } else if (type === 'success') {
        icon.className = 'fa-solid fa-circle-check';
      } else {
        icon.className = 'fa-solid fa-circle-info';
      }
    }

    globalAlert.style.display = 'flex';

    setTimeout(() => {
      globalAlert.style.display = 'none';
    }, 5000);
  }

  // ==========================================================================
  // VISOR DE PDF INTEGRADO + COMPARTIR (WHATSAPP / WEB SHARE API)
  // ==========================================================================
  const pdfViewerModal = document.getElementById('pdf-viewer-modal');
  const closePdfViewerModalBtn = document.getElementById('close-pdf-viewer-modal');
  const closePdfViewerBtn = document.getElementById('close-pdf-viewer-btn');
  const pdfViewerTitle = document.getElementById('pdf-viewer-title');
  const pdfViewerDate = document.getElementById('pdf-viewer-date');
  const pdfViewerExternalLink = document.getElementById('pdf-viewer-external-link');
  const pdfViewerToolbar = document.getElementById('pdf-viewer-toolbar');
  const pdfPageInfo = document.getElementById('pdf-page-info');
  const pdfZoomOutBtn = document.getElementById('pdf-zoom-out');
  const pdfZoomFitBtn = document.getElementById('pdf-zoom-fit');
  const pdfZoomInBtn = document.getElementById('pdf-zoom-in');
  const pdfZoomLabel = document.getElementById('pdf-zoom-label');
  const pdfPagesContainer = document.getElementById('pdf-pages-container');
  const pdfViewerIframe = document.getElementById('pdf-viewer-iframe');
  const pdfViewerLoading = document.getElementById('pdf-viewer-loading');
  const pdfViewerDownloadBtn = document.getElementById('pdf-viewer-download-btn');
  const pdfViewerShareBtn = document.getElementById('pdf-viewer-share-btn');
  const pdfViewerInterpretBtn = document.getElementById('pdf-viewer-interpret-btn');

  // Configurar Worker de PDF.js si está disponible
  if (typeof window.pdfjsLib !== 'undefined') {
    window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
  }

  let activePdfResult = null;
  let activePdfBlobUrl = null;
  let activePdfDoc = null;
  let activePdfZoomFactor = 1.0; // 1.0 = Ajustado exactamente al 100% del ancho de pantalla
  let pdfLoadingTimeout = null;
  let pdfViewerReqId = 0;
  let pdfRenderToken = 0;

  function revokeActivePdfBlob() {
    if (activePdfBlobUrl) {
      try { URL.revokeObjectURL(activePdfBlobUrl); } catch (_) {}
      activePdfBlobUrl = null;
    }
  }

  function destroyActivePdfDoc() {
    if (activePdfDoc) {
      try { activePdfDoc.destroy(); } catch (_) {}
      activePdfDoc = null;
    }
  }

  function updatePdfZoomLabel() {
    if (!pdfZoomLabel) return;
    if (Math.abs(activePdfZoomFactor - 1.0) < 0.01) {
      pdfZoomLabel.innerText = 'Ajustar';
    } else {
      pdfZoomLabel.innerText = `${Math.round(activePdfZoomFactor * 100)}%`;
    }
  }

  async function renderAllPdfPages(reqId) {
    if (!activePdfDoc || !pdfPagesContainer) return;
    const renderToken = ++pdfRenderToken;

    // Esperar un frame para medir el ancho real disponible del modal
    await new Promise(resolve => requestAnimationFrame(resolve));
    if (reqId !== pdfViewerReqId || renderToken !== pdfRenderToken || !activePdfDoc) return;

    const isMobile = window.innerWidth <= 640;
    const horizontalPadding = isMobile ? 16 : 32;
    const availableWidth = Math.max(220, (pdfPagesContainer.clientWidth || window.innerWidth) - horizontalPadding);
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);

    pdfPagesContainer.innerHTML = '';
    pdfPagesContainer.style.display = 'flex';
    pdfPagesContainer.style.alignItems = activePdfZoomFactor > 1.01 ? 'flex-start' : 'center';

    const totalPages = activePdfDoc.numPages;
    if (pdfPageInfo) {
      pdfPageInfo.innerHTML = `<i class="fa-regular fa-file-lines"></i> ${totalPages} ${totalPages === 1 ? 'página' : 'páginas'}`;
    }
    updatePdfZoomLabel();

    for (let pageNum = 1; pageNum <= totalPages; pageNum++) {
      if (reqId !== pdfViewerReqId || renderToken !== pdfRenderToken || !activePdfDoc) return;

      const page = await activePdfDoc.getPage(pageNum);
      if (reqId !== pdfViewerReqId || renderToken !== pdfRenderToken) return;

      const baseViewport = page.getViewport({ scale: 1 });
      const fitScale = availableWidth / baseViewport.width;
      const cssScale = fitScale * activePdfZoomFactor;
      const cssViewport = page.getViewport({ scale: cssScale });
      const renderViewport = page.getViewport({ scale: cssScale * dpr });

      const pageWrapper = document.createElement('div');
      pageWrapper.className = 'pdf-page-canvas-wrapper';
      if (activePdfZoomFactor <= 1.01) {
        pageWrapper.style.width = '100%';
        pageWrapper.style.maxWidth = `${Math.floor(cssViewport.width)}px`;
      } else {
        pageWrapper.style.width = `${Math.floor(cssViewport.width)}px`;
        pageWrapper.style.maxWidth = 'none';
      }

      const canvas = document.createElement('canvas');
      canvas.className = 'pdf-page-canvas';
      canvas.width = Math.floor(renderViewport.width);
      canvas.height = Math.floor(renderViewport.height);
      if (activePdfZoomFactor <= 1.01) {
        canvas.style.width = '100%';
        canvas.style.height = 'auto';
      } else {
        canvas.style.width = `${Math.floor(cssViewport.width)}px`;
        canvas.style.height = `${Math.floor(cssViewport.height)}px`;
      }

      pageWrapper.appendChild(canvas);
      if (totalPages > 1) {
        const badge = document.createElement('span');
        badge.className = 'pdf-page-num-badge';
        badge.innerText = `Página ${pageNum} de ${totalPages}`;
        pageWrapper.appendChild(badge);
      }

      pdfPagesContainer.appendChild(pageWrapper);

      const ctx = canvas.getContext('2d', { alpha: false });
      await page.render({
        canvasContext: ctx,
        viewport: renderViewport
      }).promise;
    }

    if (reqId === pdfViewerReqId && renderToken === pdfRenderToken) {
      if (pdfViewerLoading) pdfViewerLoading.style.display = 'none';
      if (pdfViewerToolbar) pdfViewerToolbar.style.display = 'flex';
    }
  }

  function showPdfViewerLoadingState() {
    if (!pdfViewerLoading) return;
    pdfViewerLoading.innerHTML = `
      <i class="fa-solid fa-circle-notch fa-spin" style="font-size: 2rem; color: var(--color-primary);"></i>
      <span style="font-size: 0.88rem; text-align: center;">Cargando vista previa del resultado...</span>
    `;
    pdfViewerLoading.style.display = 'flex';
  }

  function showPdfViewerErrorState(pdfUrl) {
    if (!pdfViewerLoading) return;
    pdfViewerLoading.innerHTML = `
      <i class="fa-solid fa-file-circle-exclamation" style="font-size: 2.2rem; color: #f59e0b;"></i>
      <span style="font-size: 0.9rem; font-weight: 600; color: var(--text-main); text-align: center;">No se pudo cargar la vista previa aquí</span>
      <span style="font-size: 0.78rem; color: var(--text-muted); max-width: 320px; text-align: center;">Puedes abrir el documento directamente en una nueva pestaña o descargarlo.</span>
      <a href="${pdfUrl}" target="_blank" rel="noopener noreferrer" class="btn btn-primary" style="margin-top: 6px; gap: 6px; font-size: 0.82rem; padding: 8px 16px;">
        <i class="fa-solid fa-arrow-up-right-from-square"></i> Abrir PDF en pestaña nueva
      </a>
    `;
    pdfViewerLoading.style.display = 'flex';
  }

  async function openPdfViewer(res) {
    if (!res || !pdfViewerModal) return;
    const reqId = ++pdfViewerReqId;
    activePdfResult = res;
    activePdfZoomFactor = 1.0;
    markResultViewed(res.id_resultado);

    const pdfUrl = getPdfUrl(res.nombre_archivo);
    const downloadUrl = `${SirioAuth.API_BASE}/api/client/download?url=${encodeURIComponent(pdfUrl)}&nombre=${encodeURIComponent(res.nombre_examen)}&id_resultado=${encodeURIComponent(res.id_resultado)}`;

    if (pdfViewerTitle) {
      pdfViewerTitle.innerText = res.nombre_examen || 'Resultado de Laboratorio';
      pdfViewerTitle.title = res.nombre_examen || '';
    }
    if (pdfViewerDate) {
      pdfViewerDate.innerHTML = `<i class="fa-solid fa-calendar-day"></i> ${SirioAuth.formatDate(res.fecha_subida)}`;
    }
    if (pdfViewerExternalLink) pdfViewerExternalLink.href = pdfUrl;
    if (pdfViewerDownloadBtn) pdfViewerDownloadBtn.href = downloadUrl;
    if (pdfViewerInterpretBtn) {
      const hasCached = !!getIaCacheEntry(res.id_resultado);
      pdfViewerInterpretBtn.innerHTML = hasCached
        ? '<i class="fa-solid fa-bolt"></i> SirIA (Lista)'
        : '<i class="fa-solid fa-wand-magic-sparkles"></i> SirIA';
    }

    revokeActivePdfBlob();
    destroyActivePdfDoc();
    if (pdfViewerToolbar) pdfViewerToolbar.style.display = 'none';
    if (pdfPagesContainer) {
      pdfPagesContainer.innerHTML = '';
      pdfPagesContainer.style.display = 'none';
    }
    if (pdfViewerIframe) {
      pdfViewerIframe.onload = null;
      pdfViewerIframe.style.display = 'none';
      pdfViewerIframe.src = 'about:blank';
    }
    showPdfViewerLoadingState();
    pdfViewerModal.style.display = 'flex';

    try {
      const fetchTarget = (pdfUrl.startsWith('http://') || pdfUrl.startsWith('https://'))
        ? downloadUrl
        : pdfUrl;

      const resp = await fetch(fetchTarget);
      if (reqId !== pdfViewerReqId) return;

      if (!resp.ok) {
        throw new Error(`HTTP ${resp.status}`);
      }

      const arrayBuffer = await resp.arrayBuffer();
      if (reqId !== pdfViewerReqId) return;

      // Renderizado responsivo 100% adaptado a cualquier pantalla con PDF.js
      if (typeof window.pdfjsLib !== 'undefined') {
        try {
          const loadingTask = window.pdfjsLib.getDocument({ data: new Uint8Array(arrayBuffer.slice(0)) });
          activePdfDoc = await loadingTask.promise;
          if (reqId !== pdfViewerReqId) {
            destroyActivePdfDoc();
            return;
          }
          await renderAllPdfPages(reqId);
          return;
        } catch (pdfJsErr) {
          console.warn('PDF.js fallback a visor nativo:', pdfJsErr?.message || pdfJsErr);
          destroyActivePdfDoc();
        }
      }

      // Fallback seguro si PDF.js no está disponible
      const pdfBlob = new Blob([arrayBuffer], { type: 'application/pdf' });
      activePdfBlobUrl = URL.createObjectURL(pdfBlob);

      if (pdfLoadingTimeout) clearTimeout(pdfLoadingTimeout);
      pdfLoadingTimeout = setTimeout(() => {
        if (reqId === pdfViewerReqId && pdfViewerLoading) {
          pdfViewerLoading.style.display = 'none';
        }
      }, 800);

      if (pdfViewerIframe) {
        pdfViewerIframe.style.display = 'block';
        pdfViewerIframe.onload = () => {
          if (pdfLoadingTimeout) clearTimeout(pdfLoadingTimeout);
          if (reqId === pdfViewerReqId && pdfViewerLoading) {
            pdfViewerLoading.style.display = 'none';
          }
        };
        pdfViewerIframe.src = `${activePdfBlobUrl}#view=FitH`;
      }
    } catch (err) {
      if (reqId !== pdfViewerReqId) return;
      console.error('Error al cargar vista previa del PDF:', err);
      showPdfViewerErrorState(pdfUrl);
    }
  }

  function closePdfViewer() {
    pdfViewerReqId++;
    pdfRenderToken++;
    if (pdfLoadingTimeout) clearTimeout(pdfLoadingTimeout);
    if (pdfViewerModal) pdfViewerModal.style.display = 'none';
    if (pdfViewerToolbar) pdfViewerToolbar.style.display = 'none';
    if (pdfPagesContainer) {
      pdfPagesContainer.innerHTML = '';
      pdfPagesContainer.style.display = 'none';
    }
    if (pdfViewerIframe) {
      pdfViewerIframe.onload = null;
      pdfViewerIframe.style.display = 'none';
      pdfViewerIframe.src = 'about:blank';
    }
    destroyActivePdfDoc();
    revokeActivePdfBlob();
    activePdfResult = null;
  }

  // Controles de Zoom en el Visor PDF
  if (pdfZoomInBtn) {
    pdfZoomInBtn.addEventListener('click', () => {
      if (!activePdfDoc) return;
      activePdfZoomFactor = Math.min(2.5, Number((activePdfZoomFactor + 0.25).toFixed(2)));
      renderAllPdfPages(pdfViewerReqId);
    });
  }

  if (pdfZoomOutBtn) {
    pdfZoomOutBtn.addEventListener('click', () => {
      if (!activePdfDoc) return;
      activePdfZoomFactor = Math.max(0.6, Number((activePdfZoomFactor - 0.25).toFixed(2)));
      renderAllPdfPages(pdfViewerReqId);
    });
  }

  if (pdfZoomFitBtn) {
    pdfZoomFitBtn.addEventListener('click', () => {
      if (!activePdfDoc) return;
      activePdfZoomFactor = 1.0;
      renderAllPdfPages(pdfViewerReqId);
    });
  }

  // Re-ajustar automáticamente al rotar celular o cambiar tamaño de ventana
  let pdfResizeTimer = null;
  window.addEventListener('resize', () => {
    if (!activePdfDoc || !pdfViewerModal || pdfViewerModal.style.display !== 'flex') return;
    if (pdfResizeTimer) clearTimeout(pdfResizeTimer);
    pdfResizeTimer = setTimeout(() => {
      renderAllPdfPages(pdfViewerReqId);
    }, 220);
  });

  if (closePdfViewerModalBtn) closePdfViewerModalBtn.addEventListener('click', closePdfViewer);
  if (closePdfViewerBtn) closePdfViewerBtn.addEventListener('click', closePdfViewer);
  if (pdfViewerModal) {
    pdfViewerModal.addEventListener('click', (e) => {
      if (e.target === pdfViewerModal) closePdfViewer();
    });
  }

  if (pdfViewerShareBtn) {
    pdfViewerShareBtn.addEventListener('click', () => {
      if (activePdfResult) shareResult(activePdfResult, pdfViewerShareBtn);
    });
  }

  if (pdfViewerInterpretBtn) {
    pdfViewerInterpretBtn.addEventListener('click', () => {
      if (!activePdfResult) return;
      const target = activePdfResult;
      closePdfViewer();
      performInterpretation(target.id_resultado, target.nombre_archivo);
    });
  }

  // Compartir resultado: Web Share API con PDF adjunto en móvil o WhatsApp directo
  async function shareResult(res, triggerBtn = null) {
    if (!res) return;
    markResultViewed(res.id_resultado);

    const pdfUrl = getPdfUrl(res.nombre_archivo);
    const absoluteUrl = (pdfUrl.startsWith('http://') || pdfUrl.startsWith('https://'))
      ? pdfUrl
      : `${window.location.origin}${pdfUrl}`;
    const rawName = (res.nombre_examen || 'resultado_sirio').replace(/[\\/:*?"<>|]/g, '_').trim();
    const safeFileName = rawName.toLowerCase().endsWith('.pdf') ? rawName : `${rawName}.pdf`;
    const shareText = `Hola, te comparto el resultado de laboratorio "${res.nombre_examen}" emitido por Laboratorio Clínico SIRIO.`;

    const originalHtml = triggerBtn ? triggerBtn.innerHTML : null;

    // 1. Intentar Web Share API con archivo PDF real (ideal en celular Android / iOS -> WhatsApp en 1 toque)
    if (navigator.share && navigator.canShare) {
      try {
        if (triggerBtn) {
          triggerBtn.disabled = true;
          triggerBtn.innerHTML = '<i class="fa-solid fa-circle-notch fa-spin"></i> Preparando...';
        }
        const downloadProxyUrl = `${SirioAuth.API_BASE}/api/client/download?url=${encodeURIComponent(pdfUrl)}&nombre=${encodeURIComponent(res.nombre_examen)}&id_resultado=${encodeURIComponent(res.id_resultado)}`;
        const resp = await fetch(downloadProxyUrl);
        if (resp.ok) {
          const blob = await resp.blob();
          const pdfFile = new File([blob], safeFileName, { type: 'application/pdf' });
          if (navigator.canShare({ files: [pdfFile] })) {
            await navigator.share({
              title: res.nombre_examen,
              text: shareText,
              files: [pdfFile]
            });
            if (triggerBtn) {
              triggerBtn.disabled = false;
              triggerBtn.innerHTML = originalHtml;
            }
            return;
          }
        }
      } catch (err) {
        if (triggerBtn) {
          triggerBtn.disabled = false;
          triggerBtn.innerHTML = originalHtml;
        }
        if (err && err.name === 'AbortError') {
          return; // El usuario canceló el menú de compartir
        }
        console.debug('Web Share con archivo no disponible, usando WhatsApp:', err?.message || err);
      } finally {
        if (triggerBtn && triggerBtn.disabled) {
          triggerBtn.disabled = false;
          triggerBtn.innerHTML = originalHtml;
        }
      }
    }

    // 2. Fallback rápido y directo hacia WhatsApp (escritorio o navegadores sin compartir archivos)
    const waMessage = `${shareText}\n\n📄 Ver resultado PDF:\n${absoluteUrl}`;
    const waUrl = `https://wa.me/?text=${encodeURIComponent(waMessage)}`;
    window.open(waUrl, '_blank', 'noopener,noreferrer');
    showGlobalAlert('Se abrió WhatsApp con el resultado listo para compartir.', 'success');
  }

  // ==========================================================================
  // LÓGICA DE INTERPRETACIÓN CON IA (GEMINI / SIRIA MEJORADA)
  // ==========================================================================
  const interpretModal = document.getElementById('interpret-modal');
  const interpretModalBox = document.getElementById('interpret-modal-box');
  const closeInterpretModalBtn = document.getElementById('close-interpret-modal');
  const closeInterpretBtn = document.getElementById('close-interpret-btn');
  const interpretLoading = document.getElementById('interpret-loading');
  const interpretResult = document.getElementById('interpret-result');
  const interpretTextContent = document.getElementById('interpret-text-content');
  const printInterpretBtn = document.getElementById('print-interpret-btn');
  const copyInterpretBtn = document.getElementById('copy-interpret-btn');
  const interpretCacheBanner = document.getElementById('interpret-cache-banner');
  const regenerateInterpretBtn = document.getElementById('regenerate-interpret-btn');
  const siriaLockNotice = document.getElementById('siria-lock-notice');
  const siriaProgressBar = document.getElementById('siria-progress-bar');
  const siriaLoadingHeadline = document.getElementById('siria-loading-headline');
  const interpretError = document.getElementById('interpret-error');
  const interpretErrorMsg = document.getElementById('interpret-error-msg');
  const retryInterpretBtn = document.getElementById('retry-interpret-btn');

  let activeInterpretationData = null;
  let activeInterpretationPlainText = '';
  let lastSelectedInterpretExam = null; // Guarda idResultado y nombreArchivo para reintentar/regenerar
  let isInterpreting = false;
  let currentInterpretReqId = 0;
  let siriaStepTimers = [];

  const SIRIA_STAGE_HEADLINES = [
    'Leyendo documento PDF...',
    'Analizando parámetros y rangos de referencia...',
    'Correlacionando hallazgos clínicos...',
    'Redactando informe de apoyo clínico...'
  ];

  function updateSiriaStepUI(activeStepIdx, markAllDone = false) {
    const stepEls = document.querySelectorAll('#siria-progress-steps .siria-step-item');
    stepEls.forEach((el, idx) => {
      const iconWrap = el.querySelector('.siria-step-icon');
      el.classList.remove('active', 'done');
      if (markAllDone || idx < activeStepIdx) {
        el.classList.add('done');
        if (iconWrap) iconWrap.innerHTML = '<i class="fa-solid fa-circle-check"></i>';
      } else if (idx === activeStepIdx) {
        el.classList.add('active');
        if (iconWrap) iconWrap.innerHTML = '<i class="fa-solid fa-circle-notch fa-spin"></i>';
      } else {
        if (iconWrap) iconWrap.innerHTML = '<i class="fa-regular fa-circle"></i>';
      }
    });

    if (siriaProgressBar) {
      const percents = [18, 46, 74, 92];
      siriaProgressBar.style.width = markAllDone ? '100%' : `${percents[activeStepIdx] || 18}%`;
    }
    if (siriaLoadingHeadline) {
      siriaLoadingHeadline.innerText = markAllDone
        ? '¡Informe clínico listo!'
        : (SIRIA_STAGE_HEADLINES[activeStepIdx] || 'SirIA está analizando el examen...');
    }
  }

  function startSiriaProgressSteps() {
    stopSiriaProgressSteps(false);
    updateSiriaStepUI(0, false);
    siriaStepTimers.push(setTimeout(() => updateSiriaStepUI(1, false), 2200));
    siriaStepTimers.push(setTimeout(() => updateSiriaStepUI(2, false), 5200));
    siriaStepTimers.push(setTimeout(() => updateSiriaStepUI(3, false), 8800));
  }

  function stopSiriaProgressSteps(completed = false) {
    siriaStepTimers.forEach(t => clearTimeout(t));
    siriaStepTimers = [];
    if (completed) {
      updateSiriaStepUI(4, true);
    }
  }

  function flashSiriaLockProtection() {
    if (siriaLockNotice) {
      siriaLockNotice.style.display = 'inline-block';
    }
    if (interpretModalBox) {
      interpretModalBox.classList.remove('siria-shake-guard');
      void interpretModalBox.offsetWidth;
      interpretModalBox.classList.add('siria-shake-guard');
    }
  }

  function closeInterpretModal(force = false) {
    if (isInterpreting && !force) {
      const confirmClose = confirm('SirIA está analizando este examen en este momento. ¿Seguro que deseas cancelar y cerrar esta ventana?');
      if (!confirmClose) return;
      currentInterpretReqId++; // Invalidar respuesta en vuelo
      isInterpreting = false;
      stopSiriaProgressSteps(false);
    }
    if (interpretModal) interpretModal.style.display = 'none';
  }

  if (closeInterpretModalBtn) closeInterpretModalBtn.addEventListener('click', () => closeInterpretModal(false));
  if (closeInterpretBtn) closeInterpretBtn.addEventListener('click', () => closeInterpretModal(false));

  // Protección contra clic accidental fuera del modal durante el análisis
  if (interpretModal) {
    interpretModal.addEventListener('click', (e) => {
      if (e.target === interpretModal) {
        if (isInterpreting) {
          flashSiriaLockProtection();
          return;
        }
        closeInterpretModal(true);
      }
    });
  }

  // Soporte de tecla Escape para visor PDF (sin cerrar SirIA si está analizando)
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (pdfViewerModal && pdfViewerModal.style.display === 'flex') {
        closePdfViewer();
      } else if (interpretModal && interpretModal.style.display === 'flex') {
        if (isInterpreting) {
          flashSiriaLockProtection();
        } else {
          closeInterpretModal(true);
        }
      }
    }
  });

  if (printInterpretBtn) {
    printInterpretBtn.addEventListener('click', () => {
      if (activeInterpretationData && typeof SirioComprobantes !== 'undefined') {
        SirioComprobantes.printInterpretacionIa(activeInterpretationData);
      }
    });
  }

  // Convertir texto markdown de SirIA a texto limpio para pegar en historia clínica
  function markdownToCleanPlainText(mdText) {
    if (!mdText) return '';
    return mdText
      .replace(/^---+$/gm, '----------------------------------------')
      .replace(/^#{1,3}\s+/gm, '')
      .replace(/\*\*(.+?)\*\*/g, '$1')
      .replace(/\*(.+?)\*/g, '$1')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  }

  // Botón Copiar Texto del análisis con SirIA
  if (copyInterpretBtn) {
    copyInterpretBtn.addEventListener('click', async () => {
      const textToCopy = activeInterpretationPlainText || (interpretTextContent ? interpretTextContent.innerText : '');
      if (!textToCopy) return;

      let copied = false;
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(textToCopy);
          copied = true;
        }
      } catch (_) {}

      if (!copied) {
        try {
          const tempArea = document.createElement('textarea');
          tempArea.value = textToCopy;
          tempArea.style.position = 'fixed';
          tempArea.style.opacity = '0';
          document.body.appendChild(tempArea);
          tempArea.select();
          copied = document.execCommand('copy');
          document.body.removeChild(tempArea);
        } catch (_) {}
      }

      if (copied) {
        const prevHtml = copyInterpretBtn.innerHTML;
        copyInterpretBtn.innerHTML = '<i class="fa-solid fa-check"></i> ¡Copiado!';
        copyInterpretBtn.style.background = 'rgba(16, 185, 129, 0.18)';
        copyInterpretBtn.style.color = '#34d399';
        copyInterpretBtn.style.borderColor = 'rgba(16, 185, 129, 0.45)';
        showGlobalAlert('Análisis de SirIA copiado al portapapeles. Listo para pegar en tu historia clínica.', 'success');
        setTimeout(() => {
          copyInterpretBtn.innerHTML = prevHtml;
          copyInterpretBtn.style.background = '';
          copyInterpretBtn.style.color = '';
          copyInterpretBtn.style.borderColor = '';
        }, 2500);
      } else {
        showGlobalAlert('No se pudo copiar automáticamente. Selecciona el texto manualmente.', 'error');
      }
    });
  }

  if (regenerateInterpretBtn) {
    regenerateInterpretBtn.addEventListener('click', () => {
      if (lastSelectedInterpretExam) {
        performInterpretation(lastSelectedInterpretExam.idResultado, lastSelectedInterpretExam.nombreArchivo, true);
      }
    });
  }

  function formatInterpretationHtml(rawText) {
    return rawText
      .replace(/^---+$/gm, '<hr style="border:none;border-top:1px solid var(--border-light);margin:1rem 0;">')
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/\*(.+?)\*/g, '<em>$1</em>')
      .replace(/^###\s+(.+)$/gm, '<p style="font-weight:700;font-size:1rem;margin:1rem 0 0.4rem;color:var(--color-accent);">$1</p>')
      .replace(/^##\s+(.+)$/gm,  '<p style="font-weight:700;font-size:1rem;margin:1rem 0 0.4rem;color:var(--color-accent);">$1</p>')
      .replace(/^#\s+(.+)$/gm,   '<p style="font-weight:700;font-size:1.05rem;margin:1rem 0 0.4rem;color:var(--color-accent);">$1</p>')
      .split(/\n{2,}/)
      .map(block => {
        block = block.trim();
        if (!block) return '';
        if (block.startsWith('<hr') || block.startsWith('<p style')) return block;
        return '<p style="margin:0 0 0.75rem;">' + block.replace(/\n/g, '<br>') + '</p>';
      })
      .join('');
  }

  function updateCardIaButtonLabel(idResultado) {
    if (!resultsContainer || !idResultado) return;
    const btn = resultsContainer.querySelector(`.btn-interpret-ia[data-id="${idResultado}"]`);
    if (btn) {
      btn.innerHTML = '<i class="fa-solid fa-bolt"></i> Ver Interpretación SirIA (Guardada)';
    }
  }

  // Función para solicitar la interpretación y manejar las vistas (Caché, Carga, Resultado, Error)
  async function performInterpretation(idResultado, nombreArchivo, forceRegenerate = false) {
    if (!idResultado || !nombreArchivo) return;

    lastSelectedInterpretExam = { idResultado, nombreArchivo };

    // 1. Verificar caché de sesión para apertura instantánea
    if (!forceRegenerate) {
      const cached = getIaCacheEntry(idResultado);
      if (cached && cached.formattedHtml) {
        isInterpreting = false;
        stopSiriaProgressSteps(false);
        activeInterpretationData = cached.printData;
        activeInterpretationPlainText = cached.plainText || markdownToCleanPlainText(cached.rawText || '');

        if (interpretModal) interpretModal.style.display = 'flex';
        if (interpretLoading) interpretLoading.style.display = 'none';
        if (interpretError) interpretError.style.display = 'none';
        if (interpretResult) interpretResult.style.display = 'block';
        if (interpretCacheBanner) interpretCacheBanner.style.display = 'flex';
        if (interpretTextContent) {
          interpretTextContent.style.whiteSpace = 'normal';
          interpretTextContent.innerHTML = cached.formattedHtml;
        }
        if (printInterpretBtn) printInterpretBtn.style.display = 'inline-flex';
        if (copyInterpretBtn) copyInterpretBtn.style.display = 'inline-flex';
        return;
      }
    }

    // 2. Nueva solicitud a SirIA con micro-estados animados y protección contra cierre
    const reqId = ++currentInterpretReqId;
    isInterpreting = true;
    activeInterpretationData = null;
    activeInterpretationPlainText = '';

    if (printInterpretBtn) printInterpretBtn.style.display = 'none';
    if (copyInterpretBtn) copyInterpretBtn.style.display = 'none';
    if (interpretCacheBanner) interpretCacheBanner.style.display = 'none';
    if (siriaLockNotice) siriaLockNotice.style.display = 'none';

    if (interpretModal) interpretModal.style.display = 'flex';
    if (interpretLoading) interpretLoading.style.display = 'flex';
    if (interpretResult) interpretResult.style.display = 'none';
    if (interpretError) interpretError.style.display = 'none';
    if (interpretTextContent) interpretTextContent.innerHTML = '';

    startSiriaProgressSteps();

    try {
      const response = await fetch(`${SirioAuth.API_BASE}/api/client/interpret-exam`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          id_resultado: idResultado,
          nombre_archivo: nombreArchivo,
          id_usuario: currentUser.id_usuario
        })
      });

      const data = await response.json();

      // Si el usuario cerró/canceló manualmente esta solicitud, ignorar
      if (reqId !== currentInterpretReqId) return;

      isInterpreting = false;

      if (data.success) {
        stopSiriaProgressSteps(true);

        const formattedText = formatInterpretationHtml(data.interpretation);
        const plainText = markdownToCleanPlainText(data.interpretation);
        activeInterpretationPlainText = plainText;

        const resultObject = allResults.find(r => r.id_resultado === idResultado);
        activeInterpretationData = {
          fecha: new Date().toLocaleString('es-CO'),
          codigo_interpretacion: 'IA-' + idResultado,
          centro_veterinario: currentUser.nombre || 'N/A',
          nombre_examen: resultObject ? resultObject.nombre_examen : nombreArchivo,
          fecha_examen: resultObject ? SirioAuth.formatDate(resultObject.fecha_subida) : 'N/A',
          analisis_html: formattedText
        };

        // Guardar en caché de sesión
        saveIaCacheEntry(idResultado, {
          rawText: data.interpretation,
          plainText,
          formattedHtml: formattedText,
          printData: activeInterpretationData,
          savedAt: Date.now()
        });
        updateCardIaButtonLabel(idResultado);

        // Breve transición visual para que el cliente perciba la finalización del 100%
        setTimeout(() => {
          if (reqId !== currentInterpretReqId) return;
          if (interpretLoading) interpretLoading.style.display = 'none';
          if (interpretResult) interpretResult.style.display = 'block';
          if (interpretTextContent) {
            interpretTextContent.style.whiteSpace = 'normal';
            interpretTextContent.innerHTML = formattedText;
          }
          if (printInterpretBtn) printInterpretBtn.style.display = 'inline-flex';
          if (copyInterpretBtn) copyInterpretBtn.style.display = 'inline-flex';
        }, 320);
      } else {
        stopSiriaProgressSteps(false);
        if (interpretLoading) interpretLoading.style.display = 'none';
        if (interpretError) {
          interpretError.style.display = 'flex';
          if (interpretErrorMsg) {
            interpretErrorMsg.innerText = data.message || 'Hubo un error al procesar la interpretación. Por favor intenta de nuevo más tarde.';
          }
        }
      }
    } catch (error) {
      if (reqId !== currentInterpretReqId) return;
      isInterpreting = false;
      stopSiriaProgressSteps(false);
      if (interpretLoading) interpretLoading.style.display = 'none';
      if (interpretError) {
        interpretError.style.display = 'flex';
        if (interpretErrorMsg) {
          interpretErrorMsg.innerText = 'Hubo un problema de conexión al procesar la interpretación. Estamos trabajando en resolverlo, por favor inténtalo de nuevo en unos instantes.';
        }
      }
      console.error('Error al solicitar interpretación por IA:', error);
    }
  }

  // Marcar resultado como visto por el cliente (actualiza estado local, badge visual y servidor)
  async function markResultViewed(idResultado) {
    if (!idResultado) return;

    const nowIso = new Date().toISOString();
    const targetRes = allResults.find(r => r.id_resultado === idResultado);
    if (targetRes && !(targetRes.visto || targetRes.fecha_visto)) {
      targetRes.visto = true;
      targetRes.fecha_visto = nowIso;
      updateUnreadCounter();

      // Actualizar badge de la tarjeta en vivo sin perder el scroll
      if (resultsContainer) {
        const cardEl = resultsContainer.querySelector(`.result-card[data-result-id="${idResultado}"]`);
        if (cardEl) {
          cardEl.classList.remove('result-card-unread');
          const unreadBadge = cardEl.querySelector('.badge-unread');
          const viewedHtml = `<span class="badge-viewed" title="Visto: ${SirioAuth.formatDate(nowIso)}"><i class="fa-solid fa-check-double"></i> Visto</span>`;
          if (unreadBadge) {
            unreadBadge.outerHTML = viewedHtml;
          } else if (!cardEl.querySelector('.badge-viewed')) {
            const badgesWrap = cardEl.querySelector('.result-header-badges');
            if (badgesWrap) badgesWrap.insertAdjacentHTML('afterbegin', viewedHtml);
          }
        }
      }
    }

    try {
      fetch(`${SirioAuth.API_BASE}/api/client/mark-viewed`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id_resultado: idResultado })
      }).catch(err => console.debug('markResultViewed fetch:', err));
    } catch (_) {}
  }

  // Delegación de eventos para interacción con resultados (Ver en Modal, Descargar, Compartir, Interpretar)
  if (resultsContainer) {
    resultsContainer.addEventListener('click', (e) => {
      const viewBtn = e.target.closest('.client-view-btn');
      if (viewBtn && viewBtn.dataset.id) {
        const resObj = allResults.find(r => r.id_resultado === viewBtn.dataset.id);
        if (resObj) {
          openPdfViewer(resObj);
        }
        return;
      }

      const shareBtn = e.target.closest('.client-share-btn');
      if (shareBtn && shareBtn.dataset.id) {
        const resObj = allResults.find(r => r.id_resultado === shareBtn.dataset.id);
        if (resObj) {
          shareResult(resObj, shareBtn);
        }
        return;
      }

      const downloadBtn = e.target.closest('.client-download-btn');
      if (downloadBtn && downloadBtn.dataset.id) {
        markResultViewed(downloadBtn.dataset.id);
        return;
      }

      const btn = e.target.closest('.btn-interpret-ia');
      if (!btn) return;

      const idResultado = btn.dataset.id;
      const nombreArchivo = btn.dataset.archivo;

      if (idResultado) {
        markResultViewed(idResultado);
      }

      performInterpretation(idResultado, nombreArchivo);
    });
  }

  // Listener para el botón de reintentar dentro del modal
  if (retryInterpretBtn) {
    retryInterpretBtn.addEventListener('click', () => {
      if (lastSelectedInterpretExam) {
        performInterpretation(lastSelectedInterpretExam.idResultado, lastSelectedInterpretExam.nombreArchivo, true);
      }
    });
  }

  // Inicializar cargando los resultados
  loadResults();

  // Conectar a Server-Sent Events (SSE) para actualizaciones en tiempo real
  function initRealtimeUpdates() {
    if (typeof EventSource !== 'undefined') {
      const eventSource = new EventSource(`${SirioAuth.API_BASE}/api/client/events?id_usuario=${currentUser.id_usuario}`);

      eventSource.addEventListener('new_result', (event) => {
        console.log('[SSE] Nuevo resultado recibido:', event.data);
        loadResultsSilently();
      });

      eventSource.onerror = (err) => {
        console.error('[SSE] Error de conexión SSE:', err);
      };
    } else {
      console.warn('[SSE] EventSource no está soportado. Usando fallback de consulta periódica.');
      setInterval(loadResultsSilently, 30000);
    }
  }

  // Carga silenciosa en segundo plano
  async function loadResultsSilently() {
    try {
      const response = await fetch(`${SirioAuth.API_BASE}/api/client/results?id_usuario=${currentUser.id_usuario}`);
      const data = await response.json();

      if (data.success) {
        // Verificar si la cantidad de resultados o los IDs cambiaron
        const lengthChanged = data.results.length !== allResults.length;
        const idsChanged = !lengthChanged && data.results.some((res, idx) => res.id_resultado !== allResults[idx].id_resultado);

        if (lengthChanged || idsChanged) {
          allResults = data.results;

          // Actualizar aviso de resultados retenidos
          const alertContainer = document.getElementById('client-debt-alert-container');
          if (alertContainer) {
            if (data.has_retained) {
              alertContainer.innerHTML = `
                <div class="panel-card" style="background: linear-gradient(135deg, rgba(245, 158, 11, 0.08) 0%, rgba(217, 119, 6, 0.04) 100%); border: 1px dashed rgba(245, 158, 11, 0.35); border-radius: 12px; padding: 1.25rem 1.5rem; margin-bottom: 1.5rem; display: flex; gap: 1.25rem; align-items: center; justify-content: space-between; flex-wrap: wrap; animation: floatIn 0.3s ease;">
                  <div style="display: flex; gap: 1rem; align-items: center; min-width: 280px; flex: 1;">
                    <div style="width: 44px; height: 44px; border-radius: 50%; background: rgba(245, 158, 11, 0.12); display: flex; align-items: center; justify-content: center; flex-shrink: 0; color: #fbbf24; border: 1px solid rgba(245, 158, 11, 0.2);">
                      <i class="fa-solid fa-clock-rotate-left" style="font-size: 1.15rem;"></i>
                    </div>
                    <div>
                      <h4 style="margin: 0 0 3px 0; color: #fbbf24; font-weight: 700; font-size: 0.92rem; text-transform: uppercase; letter-spacing: 0.5px;">Estimado Médico Veterinario</h4>
                      <p style="margin: 0; color: var(--text-muted); font-size: 0.82rem; line-height: 1.45;">
                        Le informamos que disponemos de <strong>nuevos resultados de laboratorio listos</strong> para su consulta. Estos serán publicados en su portal una vez que se regularice el estado de cuenta de su veterinaria. Agradecemos su comprensión.
                      </p>
                    </div>
                  </div>
                  <div style="display: flex; gap: 8px; align-items: center; flex-shrink: 0;">
                    <span style="font-size: 0.72rem; font-weight: 700; color: #fca5a5; padding: 4px 10px; border-radius: 20px; background: rgba(239, 68, 68, 0.1); border: 1px solid rgba(239, 68, 68, 0.2); text-transform: uppercase; letter-spacing: 0.5px;">
                      <i class="fa-solid fa-circle-exclamation"></i> Pendiente de Pago
                    </span>
                  </div>
                </div>
              `;
            } else {
              alertContainer.innerHTML = '';
            }
          }

          // Volver a renderizar los resultados manteniendo la página activa
          updateUnreadCounter();
          filterAndRenderResults(true);
          showGlobalAlert('Tus resultados se han actualizado automáticamente.', 'success');
        }
      }
    } catch (error) {
      console.error('Error al recargar resultados en segundo plano:', error);
    }
  }

  // Inicializar actualizaciones en tiempo real
  initRealtimeUpdates();

  // Configurar botón de recarga manual (Especial para iPhone)
  const headerReloadBtn = document.getElementById('header-reload-btn');
  if (headerReloadBtn) {
    headerReloadBtn.addEventListener('click', () => {
      const icon = headerReloadBtn.querySelector('i');
      if (icon) {
        icon.classList.add('fa-spin');
      }
      setTimeout(() => {
        window.location.reload();
      }, 300);
    });
  }

  // ==========================================================================
  // PORTAFOLIO DE SERVICIOS INTERACTIVO
  // ==========================================================================
  let allExams = [];
  let customCategories = [];
  let selectedExams = new Set();
  let currentPortafolioCategory = 'TODOS';

  const portafolioTableBody = document.getElementById('portafolio-table-body');
  const searchPortafolioInput = document.getElementById('search-portafolio');
  const portafolioCatsContainer = document.getElementById('portafolio-cats');
  const portafolioCalculator = document.getElementById('portafolio-calculator');
  const selectedTestsList = document.getElementById('selected-tests-list');
  const cotizadorTotalVal = document.getElementById('cotizador-total-val');
  const clearSelectedTestsBtn = document.getElementById('clear-selected-tests');
  const printQuoteBtn = document.getElementById('print-quote-btn');
  const downloadPortafolioBtn = document.getElementById('download-portafolio-btn');

  async function loadPortafolio() {
    // Show loading state
    if (portafolioTableBody) {
      portafolioTableBody.innerHTML = `<tr><td colspan="6" style="text-align:center;padding:2.5rem 0;color:var(--text-muted);">
        <i class="fa-solid fa-spinner fa-spin" style="font-size:1.4rem;margin-bottom:0.5rem;display:block;"></i>
        Cargando portafolio...
      </td></tr>`;
    }
    try {
      const response = await fetch(`${SirioAuth.API_BASE}/api/client/portafolio`);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json();

      if (data.success) {
        const portafolioTabBtn = document.querySelector('[data-tab="tab-client-portafolio"]');
        const maintenanceView = document.getElementById('portafolio-maintenance-view');
        const mainContent = document.getElementById('portafolio-main-content');

        // El botón de la pestaña siempre permanece visible
        if (portafolioTabBtn) {
          portafolioTabBtn.style.setProperty('display', 'flex', 'important');
        }

        if (data.visible === false) {
          if (maintenanceView) maintenanceView.style.display = 'block';
          if (mainContent) mainContent.style.display = 'none';
          if (downloadPortafolioBtn) downloadPortafolioBtn.style.display = 'none';
          return;
        }

        // Si está habilitado, mostrar el contenido normal
        if (maintenanceView) maintenanceView.style.display = 'none';
        if (mainContent) mainContent.style.display = 'block';
        if (downloadPortafolioBtn) downloadPortafolioBtn.style.display = 'flex';

        const filterCard = document.querySelector('#tab-client-portafolio .panel-card:nth-of-type(2)');
        if (filterCard) filterCard.style.display = 'block';

        allExams = data.portafolio || [];
        customCategories = data.categorias_adicionales || [];
        initCategories();
        renderPortafolioTable();
        // Refrescar precios y tubos en el asistente de Ingresar Paciente si ya cargó el portafolio
        if (typeof clearPortafolioMatchCache === 'function') clearPortafolioMatchCache();
        if (typeof renderIngresarExams === 'function') renderIngresarExams();
        if (typeof updateIngresarSelectedPills === 'function') updateIngresarSelectedPills();
      } else {
        throw new Error('Portafolio vacío o sin datos');
      }
    } catch (error) {
      console.error('Error al cargar portafolio:', error);
      if (portafolioTableBody) {
        portafolioTableBody.innerHTML = `<tr><td colspan="6" style="text-align:center;padding:3rem 0;color:var(--error);">
          <i class="fa-solid fa-triangle-exclamation" style="font-size:1.8rem;display:block;margin-bottom:0.6rem;opacity:0.7;"></i>
          No se pudo cargar el portafolio.<br>
          <span style="font-size:0.75rem;color:var(--text-muted);margin-top:6px;display:block;">Verifique que el servidor esté activo e intente recargar la página.</span>
        </td></tr>`;
      }
    }
  }

  function initCategories() {
    if (!portafolioCatsContainer) return;
    const sections = ['TODOS', ...new Set([...allExams.map(item => item.seccion), ...customCategories])];
    portafolioCatsContainer.innerHTML = sections.map(sec => {
      const isActive = sec === currentPortafolioCategory;
      return `<button class="category-pill" data-category="${sec}" style="
        padding: 6px 14px; font-size: 0.78rem; border-radius: 20px; white-space: nowrap;
        height: 32px; border: 1px solid ${isActive ? 'var(--color-primary)' : 'var(--border-light)'};
        background: ${isActive ? 'var(--color-primary)' : 'rgba(255,255,255,0.03)'};
        color: ${isActive ? '#fff' : 'var(--text-muted)'}; cursor: pointer;
        transition: all 0.2s; font-family: inherit; font-weight: ${isActive ? '600' : '400'};
      ">${sec}</button>`;
    }).join('');

    portafolioCatsContainer.querySelectorAll('.category-pill').forEach(btn => {
      btn.addEventListener('click', () => {
        currentPortafolioCategory = btn.dataset.category;
        portafolioCatsContainer.querySelectorAll('.category-pill').forEach(b => {
          b.style.background = 'rgba(255,255,255,0.03)';
          b.style.color = 'var(--text-muted)';
          b.style.border = '1px solid var(--border-light)';
          b.style.fontWeight = '400';
        });
        btn.style.background = 'var(--color-primary)';
        btn.style.color = '#fff';
        btn.style.border = '1px solid var(--color-primary)';
        btn.style.fontWeight = '600';
        renderPortafolioTable();
      });
    });
  }

  function getRecipientBadge(recipiente) {
    if (!recipiente) return '';
    const text = recipiente.toLowerCase();
    let bg = 'rgba(255,255,255,0.05)', color = 'var(--text-muted)';
    if (text.includes('lila') || text.includes('edta')) { bg = 'rgba(168,85,247,0.15)'; color = '#d8b4fe'; }
    else if (text.includes('celeste') || text.includes('citrato')) { bg = 'rgba(14,165,233,0.15)'; color = '#7dd3fc'; }
    else if (text.includes('roja') || text.includes('rojo')) { bg = 'rgba(239,68,68,0.15)'; color = '#fca5a5'; }
    else if (text.includes('amarilla') || text.includes('amarillo')) { bg = 'rgba(234,179,8,0.15)'; color = '#fde047'; }
    else if (text.includes('verde') || text.includes('heparina')) { bg = 'rgba(34,197,94,0.15)'; color = '#86efac'; }
    else if (text.includes('gris') || text.includes('fluoruro')) { bg = 'rgba(148,163,184,0.15)'; color = '#cbd5e1'; }
    return `<span style="background:${bg};color:${color};padding:3px 8px;border-radius:4px;font-size:0.72rem;font-weight:500;border:1px solid rgba(255,255,255,0.06);display:inline-block;">${recipiente}</span>`;
  }

  function renderPortafolioTable() {
    if (!portafolioTableBody) return;
    const query = searchPortafolioInput ? searchPortafolioInput.value.toLowerCase().trim() : '';
    const filtered = allExams.filter(item => {
      const matchCat = currentPortafolioCategory === 'TODOS' || item.seccion === currentPortafolioCategory;
      const matchSearch = item.examen.toLowerCase().includes(query) || item.seccion.toLowerCase().includes(query);
      return matchCat && matchSearch;
    });

    if (filtered.length === 0) {
      portafolioTableBody.innerHTML = `<tr><td colspan="6" style="text-align:center;color:var(--text-dark);padding:3rem 0;">
        <i class="fa-solid fa-folder-open" style="font-size:2rem;opacity:0.3;margin-bottom:0.5rem;display:block;"></i>
        No se encontraron exámenes.
      </td></tr>`;
      return;
    }

    // Group by section if showing ALL
    if (currentPortafolioCategory === 'TODOS') {
      const sections = [...new Set(filtered.map(i => i.seccion))];
      portafolioTableBody.innerHTML = sections.map(sec => {
        const items = filtered.filter(i => i.seccion === sec);
        const rows = items.map(item => buildRow(item)).join('');
        return `<tr><td colspan="6" style="padding:12px 10px 4px;background:rgba(14,165,233,0.06);border-bottom:none;">
          <span style="font-size:0.72rem;font-weight:700;text-transform:uppercase;letter-spacing:0.8px;color:var(--color-primary);">
            <i class="fa-solid fa-circle-chevron-right" style="margin-right:5px;font-size:0.65rem;"></i>${sec}
          </span>
        </td></tr>${rows}`;
      }).join('');
    } else {
      portafolioTableBody.innerHTML = filtered.map(item => buildRow(item)).join('');
    }

    // Events
    portafolioTableBody.querySelectorAll('.portafolio-row').forEach(row => {
      row.addEventListener('mouseenter', () => row.style.background = 'rgba(14,165,233,0.04)');
      row.addEventListener('mouseleave', () => row.style.background = '');
      row.addEventListener('click', () => {
        const cb = row.querySelector('.exam-checkbox');
        if (cb) { cb.checked = !cb.checked; toggleExamSelection(cb.dataset.id, cb.checked); }
      });
    });
    portafolioTableBody.querySelectorAll('.exam-checkbox').forEach(cb => {
      cb.addEventListener('change', () => toggleExamSelection(cb.dataset.id, cb.checked));
    });
  }

  function buildRow(item) {
    const isChecked = selectedExams.has(item.id_examen) ? 'checked' : '';
    const formattedPrice = new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(item.precio);
    return `<tr class="portafolio-row" data-id="${item.id_examen}" style="border-bottom:1px solid var(--border-light);cursor:pointer;transition:background 0.15s;">
      <td style="padding:11px 10px;" onclick="event.stopPropagation();">
        <input type="checkbox" class="exam-checkbox" data-id="${item.id_examen}" ${isChecked} style="cursor:pointer;width:16px;height:16px;accent-color:var(--color-primary);">
      </td>
      <td style="padding:11px 10px;font-weight:550;color:var(--text-main);font-size:0.85rem;">${item.examen}</td>
      <td style="padding:11px 10px;text-align:right;font-weight:700;color:var(--color-accent);font-size:0.92rem;white-space:nowrap;">${formattedPrice}</td>
      <td style="padding:11px 10px;color:var(--text-muted);font-size:0.78rem;white-space:nowrap;">${item.tiempo_reporte}</td>
      <td style="padding:11px 10px;color:var(--text-muted);font-size:0.78rem;">${item.muestra}</td>
      <td style="padding:11px 10px;">${getRecipientBadge(item.recipiente)}</td>
    </tr>`;
  }

  function toggleExamSelection(idExamen, isChecked) {
    if (isChecked) selectedExams.add(idExamen);
    else selectedExams.delete(idExamen);
    updateCalculator();
  }

  function updateCalculator() {
    const grid = document.getElementById('portafolio-layout-grid');
    if (selectedExams.size === 0) {
      if (portafolioCalculator) portafolioCalculator.style.display = 'none';
      if (grid) grid.style.gridTemplateColumns = '1fr';
      return;
    }
    if (portafolioCalculator) portafolioCalculator.style.display = 'block';
    if (grid && window.innerWidth > 992) grid.style.gridTemplateColumns = '1fr 340px';

    const selectedList = allExams.filter(item => selectedExams.has(item.id_examen));
    const total = selectedList.reduce((sum, item) => sum + item.precio, 0);
    if (cotizadorTotalVal) cotizadorTotalVal.innerText = new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(total);

    if (selectedTestsList) {
      selectedTestsList.innerHTML = selectedList.map(item => {
        const priceStr = new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(item.precio);
        return `<div style="display:flex;justify-content:space-between;align-items:center;background:rgba(255,255,255,0.02);padding:8px 12px;border-radius:6px;border:1px solid var(--border-light);font-size:0.79rem;gap:8px;">
          <div style="flex:1;word-break:break-word;">
            <div style="font-weight:600;color:var(--text-main);">${item.examen}</div>
            <div style="font-size:0.68rem;color:var(--text-muted);margin-top:2px;">${item.seccion}</div>
          </div>
          <div style="display:flex;align-items:center;gap:8px;flex-shrink:0;">
            <span style="font-weight:700;color:var(--color-accent);font-size:0.82rem;">${priceStr}</span>
            <button class="remove-test-btn" data-id="${item.id_examen}" style="background:transparent;border:none;color:var(--error);cursor:pointer;padding:4px;font-size:0.85rem;" title="Quitar">
              <i class="fa-solid fa-xmark"></i>
            </button>
          </div>
        </div>`;
      }).join('');

      selectedTestsList.querySelectorAll('.remove-test-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          selectedExams.delete(btn.dataset.id);
          const cb = portafolioTableBody ? portafolioTableBody.querySelector(`.exam-checkbox[data-id="${btn.dataset.id}"]`) : null;
          if (cb) cb.checked = false;
          updateCalculator();
        });
      });
    }
  }

  if (clearSelectedTestsBtn) {
    clearSelectedTestsBtn.addEventListener('click', () => {
      selectedExams.clear();
      if (portafolioTableBody) portafolioTableBody.querySelectorAll('.exam-checkbox').forEach(cb => cb.checked = false);
      updateCalculator();
    });
  }

  if (searchPortafolioInput) searchPortafolioInput.addEventListener('input', renderPortafolioTable);

  if (printQuoteBtn) {
    printQuoteBtn.addEventListener('click', () => {
      localStorage.setItem('sirio_quote_exams', JSON.stringify([...selectedExams]));
      const userData = SirioAuth.getUser ? SirioAuth.getUser() : {};
      localStorage.setItem('sirio_client_info', JSON.stringify(userData || {}));
      window.open('/portafolio-print.html?cotizar=true', '_blank');
    });
  }

  if (downloadPortafolioBtn) {
    downloadPortafolioBtn.addEventListener('click', () => {
      window.open('/portafolio-print.html', '_blank');
    });
  }

  // ── INGRESO DE PACIENTES ───────────────────────────────────
  const EXAMS_COMUNES = [
    'Perfil Prequirúrgico 1 (Hemograma + ALT + Creatinina)',
    'Citoquímico de orina (Estudio fisicoquímico - microscópico e incluye coloración GRAM)',
    'Coprológico (Directo + Lugol + Técnica de flotación)',
    'Raspado de piel + Examen con luz de wood',
    'Cultivo 1 Oído (Bacteriológico con antibiograma + Micológico)',
    'Cultivo 2 Oídos (Bacteriológico con antibiograma + Micológico)',
    'Cultivo de otras muestras (Bacteriológico con Antibiograma)(Aerotolerantes)',
    'Hemograma automatizado (Extendido de sangre periférica + Proteínas plasmáticas + Reticulocitos)',
    'Progesterona específica canina',
    'Citología tumoral/TVT/PAAF (TVT Tumor Venéreo Transmisible - PAAF Punción Aspirada por Aguja Fina)',
    'Coprológico seriado (3 muestras) Muestra #1',
    'Coprológico seriado (3 muestras) Muestra #2',
    'Coprológico seriado (3 muestras) Muestra #3',
    'Biopsia Análisis histopatológico de 3 fragmentos de tejido por animal',
    'Perfil Prequirúrgico 1 (HLG + ALT + CRE) JORNADA (Convenio previo con el laboratorio)'
  ];

  const EXAMS_CULTIVOS = [
    'Cultivo bacteriológico + micológico + antibiograma (cualquier muestra)',
    'Cultivo micológico (Hongos) de cualquier muestra',
    'Hemocultivo + antibiograma',
    'Urocultivo (Bacteriológico con antibiograma) + Citoquímico de Orina',
    'Urocultivo (Bacteriológico + antibiograma)',
    'Coprocultivo (Bacteriológico + antibiograma)',
    'Coprocultivo (Bacteriológico - antibiograma) + Coprológico',
    'Cultivo Micobacterias',
    'Antibiograma Adicional',
    'Cultivo anaerobios estrictos',
    'Cultivo bacteriológico + antibiograma MIC (Concentración Inhibitoria Mínima) Cualquier muestra',
    'Cultivo de secreciones (Bacteriológico + antibiograma)',
    'Cultivo de piel (Bacteriológico + antibiograma)'
  ];

  const EXAMS_TOXICOLOGIA = [
    'Tamizaje de intoxicación por warfarínicos',
    'Antidepresivos tricíclicos - TCA',
    'Anfetamina-AMP',
    'Barbitúricos - BAR',
    'Benzodiazepinas - BZO',
    'Cocaína-COC',
    'Feniciclidina - PCP',
    'Marihuana-THC',
    'Metadona-MTD',
    'Metanfetamina-MET',
    'Metilendioximetanfetamina-MDMA',
    'Morfina-MOP',
    'Opiato -OPI',
    'Toxicología completa COC-AMP-THC-MTD-MET-MOP-OPI-MDMA-PCP-BAR-BZO-TCA'
  ];

  const EXAMS_PERFILES = [
    'PREQUIRÚRGICO 2 (Hemograma + ALT  Creatinina + TP + TPT) (Comunicarse y programar con el laboratorio)',
    'TP y TPT (Coordinar con el laboratorio la hora de recolección)',
    'DIAGNÓSTICO PRIMARIO 1 (Hemograma + ALT + Creatinina y Citoquímico o Coprológico o Raspado de piel)',
    'DIAGNÓSTICO PRIMARIO 2 (Hemograma + ALT + Creatinina y 2 exámenes (Coprológico + Raspado de piel o Coprológico + Citoquímico de orina o Raspado de piel + Citoquímico de orina))',
    'DIAGNÓSTICO PRIMARIO 3 (Hemograma + ALT + FA + Creatinina + Urea + BUN)',
    'CONVULSIVO 1 (Hemograma + ALT + Albúmina + AST + BilT+D + BUN /Urea  Creatinina + FA + GGT + Prot diferenciadas + Glucosa)',
    'DERMATOLÓGICO 1 (Raspado de piel + Test de wood + Cultivo bacteriológico con antibiograma + Cultivo micológico)',
    'DERMATOLÓGICO 2 (Hemograma + Raspado de piel + Cultivo bacteriológico con antibiograma + Cultivo micológico + T4 Libre + Colesterol total)',
    'DIABÉTICO 1 (Glucosa en sangre + Glucosa en orina (Cuantitativa) Sugerido para control de diabetes)',
    'DIABÉTICO 2 (Glucosa en sangre + Glucosa en orina (cuantitativa) + Citoquímico de orina)',
    'DIABÉTICO 3 (Citoquímico de orina + Glucosa semicuantitativa + Glucosa en sangre + Hemoglobina glicada (HBA1C))',
    'DIABÉTICO 4 (Citoquímico de orina + Glucosa semicuantitativa + Glucosa en sangre + Fructosamina + Hemoglobina glicada (HBA1C))',
    'DIABÉTICO 5 (Citoquímico de orina + Glucosa semicuantitativa + Fructosamina + Insulina Sugerido para felinos)',
    'DIABÉTICO 6 (Citoquímico de orina + Glucosa en orina (cuantitativa) + Glucosa en sangre + Fructosamina + Hemoglobina glicada (HBA1C))',
    'GASTROINTESTINAL 1 (Coprológico + Parvovirus)',
    'GASTROINTESTINAL 2 (Coprológico + Parvovirus + Coronavirus canino)',
    'GASTROINTESTINAL 3 (Coprograma + Parvovirus + Coronavirus canino)',
    'GASTROINTESTINAL 4 (Hemograma + Coprograma + Parvovirus + Coronavirus canino)',
    'GASTROINTESTINAL 5 (Análisis completo para diarrea persistente Hemograma + Coprograma + Coloración Ziehl Neelsen/Kinyoun + Coprocultivo + Parvovirus + Coronavirus canino)',
    'GERIÁTRICO 1 (Hemograma + ALT + AST + FA + Colesterol Total + Creatinina + Glucosa + Urea + BUN + T4L + Citoquímico de orina)',
    'GERIÁTRICO 2 (Hemograma + ALT + AST + FA + Colesterol Total + Creatinina + Glucosa + Urea + BUN + T4L + T4T específica + Citoquímico de orina)',
    'HEPÁTICO 1 (ALT + AST + FA + BIL T + BIL D + GGT)',
    'HEPÁTICO 2 (ALT + AST + FA + BIL T + BIL D + Proteínas diferenciadas + GGT)',
    'HEPÁTICO 3 (ALT + AST + FA + BIL T + BIL D + Proteínas diferenciadas + GGT + Bun + Urea)',
    'LIPÍDICO 1 (Colesterol total + triglicéridos + HDL + LDL + VLDL)',
    'PANCREÁTICO 1 (Lipasa pancreática específica (canina o felina) + Detección semicuantitativa de grasa neutra y ácidos grasos en heces)',
    'PANCREÁTICO 2 (Amilasa + Glucosa en sangre + Lipasa pancreática específica (canina o felina))',
    'PANCREÁTICO 3 (Amilasa + Glucosa en sangre + Lipasa pancreática específica (canina o felina) + Detección semicuantitativa de grasa neutra y ácidos grasos en heces)',
    'RENAL 1 (Hemograma + BUN + Urea + Creatinina)',
    'RENAL 2 (Hemograma + BUN + Urea + Creatinina + Fósforo)',
    'RENAL 3 (Hemograma + BUN + Urea+ Creatinina + Fósforo + Citoquímico (UPC Semicuantitativa)',
    'RENAL 4 (Hemograma + Creatinina + SDMA (Dimetil Arginina Simétrica))',
    'RENAL 5 (Hemograma + Creatinina + SDMA (Dimetil arginina simétrica) + Urea + BUN + Citoquímico (UPC Semicuantitativa))',
    'RENAL 6 (Citoquímico + BUN + Urea + Creatinina)',
    'RENAL 7 (Citoquímico de orina + Índice UPC Cuantitativa)',
    'RENAL 8 (Citoquímico de orina + BUN + Urea + Creatinina + Fósforo + Índice UPC Cuantitativa)',
    'TIROIDEO 1 (T4L + Colesterol)',
    'TIROIDEO 2 (T4L + Colesterol + Triglicéridos)',
    'TIROIDEO 3 (T4L + T4T no específica + Colesterol +Triglicéridos)',
    'TIROIDEO 4 (T4L + T4T no específica + TSH no específica)',
    'TIROIDEO 5 (T4L + T4T no específica + TSH no específica + Colesterol + Triglicéridos)',
    'TIROIDEO 6 (T4L + T4T específica + TSH específica canina)',
    'TIROIDEO 7 (T4L + T4T específica + TSH específica + Colesterol + Triglicéridos)',
    'ELECTROLÍTOS 1 (Ionograma 1 Sodio + Cloro + Potasio)',
    'ELECTROLÍTOS 2 (Ionograma 2 Sodio + cloro + Potasio + Calcio ionizado + pH)',
    'ELECTROLÍTOS  3 (Ionograma 3 Sodio + Cloro + Potasio + Ph + Calcio ionizado + Calcio sérico + Lactato + Creatinina)',
    'ELECTROLÍTOS  4 (Ionograma 4 Sodio + Cloro + Potasio + Fósforo + pH + Calcio sérico + Calcio ionizado + Lactato + Hematocrito + Hemoglobina + Creatinina)',
    'PCR Hemoparásitos Felino - Tiempo real (Anaplasma spp - Rickettsia spp - Ehrlichia spp - Mycoplasma spp - Hepatozoon spp - Toxoplasma gonsii - Bartonella spp)',
    'PCR Hemoparásitos Canino - Tiempo real (Anaplasma spp - Ehrlichia spp - Mycoplasma Spp - Hepatozoon spp - Babesia spp - Toxoplasma gondii - Dirofilaria spp)',
    'PCR Hemoparásitos Felino - Puno final Positivo o Negativo (Anaplasma sp, Cytauxzoon felis, Mycoplasma sp, Bartonella sp, Haemoplasmas)',
    'PCR Hemoparásitos Canino - Puno final Positivo o Negativo (Anaplasma spp - Ehrlichia spp - Hepatozoon spp - Babesia sp)'
  ];

  const EXAMS_INDIVIDUALES = [
    'Ácido Fólico/Vitamina B9', 'Ácido úrico', 'Ácidos Biliares (Una muestra)', 'Ácidos Biliares Pre - Post',
    'Albúmina', 'Aldosterona', 'Alanina aminotransferasa (ALT/GPT)', 'Amilasa Pancreática',
    'Análisis de cálculo urinario (Vejiga)', 'Análisis de cálculo vesiculares',
    'Análisis de líquidos corporales (Examen físico - químico - bioquímico - citológico y microbiológico)',
    'Análisis para diarrea persistente (Coprograma + Coloración Ziehl Neelsen/Kinyoun + Coprocultivo)',
    'Anticuerpos Tiroglobulina (TgAb)', 'Aspartato aminotransferasa (AST)', 'Bilirrubina directa (BD)',
    'Bilirrubina total (BT)', 'Brucella canis', 'BUN + Urea', 'Biopsia Análisis histopatológico de 1 fragmento adicional',
    'Calcio ionizado', 'Calcio sérico', 'Citología vaginal canina (Ciclo estral)', 'Coloración GRAM (Infecciosa)',
    'Cloro', 'Colesterol HDL', 'Colesterol total', 'Coloración Kinyoun', 'Coloración wright',
    'Coloración Ziehl-Neelsen', 'Coprograma (Coprológico + azucares reductores + sangre oculta + pH + coloración Gram + coloración Wright)',
    'Cortisol en suero (Específico canino)', 'Cortisol en suero 3 muestras (Específico canino)', 'Cortisol en suero (No específico)',
    'Cortisol en suero 3 muestras (No específico)', 'Cortisol en orina', 'Coronavirus felino + Índice A/G + Prueba de rivalta Peritonitis infecciosa felina',
    'Creatinina', 'Creatina Quinasa MB (CK-MB) (Fracción MB - específica del miocardio)', 'Creatina Quinasa Total (CK o CPK total)',
    'Detección semicuantitativa de grasa neutra y ácidos grasos *Se recomienda para evaluar insuficiencia pancreática enzimática',
    'Dímero D no específico', 'Dímero D específico canino', 'Espermograma (Examen físico - químico - morfológico - citológico - microbiológico)',
    'Estradiol', 'Exámen directo (cualquier muestra)', 'Fenobarbital', 'Ferritina', 'Fosfatasa alcalina (FA)',
    'Fósforo', 'Fructosamina', 'Gamma Glutamil Transferasa (GGT)', 'Glucosa', 'Glucosa en orina (Cuantitativa)',
    'Hemoglobina glicada (HBA1C)', 'Hierro', 'Hormona Adrenocorticótropica (ACTH)', 'Hormona folículo estimulante (FSH)',
    'Hormona de crecimiento (GH)', 'Hormona estimulante de tiroides específica canina (TSH)', 'Hormona estimulante de tiroides Inespecífica (TSH)',
    'Hormona luteinizante (LH)', 'Insulina', 'Lactato Deshidrogenasa (LDH)', 'Lactato (Ácido lactico)',
    'Lipasa pancreática especifica canina', 'Lipasa pancreática especifica felina',
    'Leptospira canino Ac IgG contra 4 serovares Canicola - Icterohaemorrhagiae (Copenhague y RGA) - Pomona y Grippotyphosa',
    'Magnesio', 'Distemper Canino', 'Parathormona', 'Parvovirus + Coronavirus Canino', 'Parvovirus + Coronavirus + Giardia Canino',
    'Proteína C reactiva no específica (PCR cuantitativa)', 'Proteína C reactiva específica canina (PCR cuantitativa)',
    'Plasma rico en plaquetas', 'Potasio', 'Prolactina', 'Proteínas diferenciadas (Albumina – Globulinas - Proteínas totales -I ndíce A/G)',
    'Proteínas totales séricas', 'Pruebas cruzadas de compatibilidad (mayor y menor)', 'Prueba de Coombs específica canina (Prueba de antiglobulina directa)',
    'Relación Proteína/Creatinina en orina (UPC)', 'Relación Cortisol/Creatinina en orina (UCCR)',
    'Raspado de piel + Tricograma + Examen con luz de wood', 'Dimetilarginina Simétrica (SDMA) + Creatinina',
    'Virus de Inmunodeficiencia Felina - Virus de la Leucemia (VIF - VLEU) Felino',
    'Virus de Inmunodeficiencia Felina/Leucemia/Dirofilaria IDEXX Felino', 'SNAP 4DX IDEXX (Dirofilaria - Enfermedad de Lyme – Ehrlichia - Anaplasma)',
    'Sodio', 'Somatomedina C', 'Suero autólogo', 'Testosterona libre', 'Testosterona total',
    'Títulos de rabia (Fluorescent Antibody Virus Neutralization - FAVN Test)',
    'Tiempo de Protrombina TP (Coordinar con el laboratorio la hora de recolección)',
    'Tiempo Parcial de Tromboplastina TPT (Coordinar con el laboratorio la hora de recolección)', 'Tiroxina libre T4L',
    'Tiroxina total específico canino o felino (T4T)', 'Tiroxina total inespecífica (T4T)', 'Toxoplasma IgG',
    'Toxoplasma IgM', 'Tricograma + Examen con luz de wood', 'Triglicéridos', 'Triyodotironina total T3T',
    'Tripsina inmunorreactiva Canina', 'Triple viral felina IgG Panleucopenia – Calicivirus - Herpesvirus (Vaccicheck)',
    'Troponina I', 'Vitamina B12 cianocobalamina', 'Vitamina D25', 'Vitamina D 1.25 Dihidroxi (Calcitrol)'
  ];

  let selectedIngresarExams = new Set();
  let currentIngresarCat = 'COMUNES';

  const ingresarVetInput = document.getElementById('ingresar-vet');
  if (ingresarVetInput && currentUser) {
    ingresarVetInput.value = currentUser.nombre;
  }

  // ── ASISTENTE INTELIGENTE: EMPAREJADOR CON PORTAFOLIO (TUBOS Y PRECIOS) ──
  const portafolioMatchCache = new Map();
  function clearPortafolioMatchCache() {
    portafolioMatchCache.clear();
  }

  function normalizeExamStr(str) {
    return String(str || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9\s]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function formatCOP(amount) {
    return new Intl.NumberFormat('es-CO', {
      style: 'currency',
      currency: 'COP',
      maximumFractionDigits: 0
    }).format(Number(amount) || 0);
  }

  function findPortafolioExamInfo(examName) {
    if (!examName || !allExams || allExams.length === 0) return null;
    if (portafolioMatchCache.has(examName)) return portafolioMatchCache.get(examName);

    const normTarget = normalizeExamStr(examName);
    const targetBase = normalizeExamStr(examName.split('(')[0]);
    const targetNoPerfil = targetBase.replace(/^perfil\s+/, '').trim();
    const targetTokens = new Set(targetNoPerfil.split(' ').filter(t => t.length > 1 || /^\d+$/.test(t)));

    let bestMatch = null;
    let bestScore = 0;

    for (const item of allExams) {
      const normItem = normalizeExamStr(item.examen);
      const itemBase = normalizeExamStr(item.examen.split('(')[0]);
      const itemNoPerfil = itemBase.replace(/^perfil\s+/, '').trim();

      // 1. Coincidencia exacta
      if (normTarget === normItem) {
        bestMatch = item;
        bestScore = 100;
        break;
      }

      // 2. Coincidencia exacta de nombre base (antes de paréntesis, ignorando prefijo "perfil")
      if (targetBase && itemBase && (targetBase === itemBase || targetNoPerfil === itemNoPerfil)) {
        if (95 > bestScore) {
          bestMatch = item;
          bestScore = 95;
        }
        continue;
      }

      // 3. Casos especiales frecuentes (ej: Hemograma automatizado -> Hemograma)
      if (targetNoPerfil.startsWith('hemograma') && itemNoPerfil.startsWith('hemograma')) {
        if (90 > bestScore) {
          bestMatch = item;
          bestScore = 90;
        }
        continue;
      }

      // 4. Contención directa del nombre base
      if (targetNoPerfil.length >= 6 && itemNoPerfil.length >= 6 &&
         (itemNoPerfil.includes(targetNoPerfil) || targetNoPerfil.includes(itemNoPerfil))) {
        const ratio = Math.min(targetNoPerfil.length, itemNoPerfil.length) / Math.max(targetNoPerfil.length, itemNoPerfil.length);
        const score = 70 + ratio * 20;
        if (score > bestScore) {
          bestMatch = item;
          bestScore = score;
        }
        continue;
      }

      // 5. Similitud por tokens
      const itemTokens = new Set(itemNoPerfil.split(' ').filter(t => t.length > 1 || /^\d+$/.test(t)));
      if (targetTokens.size > 0 && itemTokens.size > 0) {
        let overlap = 0;
        targetTokens.forEach(t => { if (itemTokens.has(t)) overlap++; });
        const score = (overlap / Math.max(targetTokens.size, itemTokens.size)) * 85;
        if (score >= 58 && score > bestScore) {
          bestMatch = item;
          bestScore = score;
        }
      }
    }

    const result = bestScore >= 58 ? bestMatch : null;
    portafolioMatchCache.set(examName, result);
    return result;
  }

  // ── ASISTENTE INTELIGENTE: HISTORIAL RÁPIDO (MÉDICO Y QUIÉN DILIGENCIA) ──
  const RECENT_MEDICOS_KEY = `sirio_recent_medicos_${currentUser.id_usuario}`;
  const RECENT_QUIEN_KEY = `sirio_recent_quien_${currentUser.id_usuario}`;

  function getRecentNames(storageKey) {
    try {
      const raw = localStorage.getItem(storageKey);
      const arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr.filter(x => typeof x === 'string' && x.trim()) : [];
    } catch (_) {
      return [];
    }
  }

  function saveRecentName(storageKey, value) {
    const clean = (value || '').trim();
    if (!clean) return;
    const list = getRecentNames(storageKey).filter(item => item.toLowerCase() !== clean.toLowerCase());
    list.unshift(clean);
    const trimmed = list.slice(0, 6);
    try {
      localStorage.setItem(storageKey, JSON.stringify(trimmed));
    } catch (_) {}
  }

  function renderQuickFillChips(storageKey, chipsContainerId, datalistId, inputId) {
    const chipsContainer = document.getElementById(chipsContainerId);
    const datalist = document.getElementById(datalistId);
    const inputEl = document.getElementById(inputId);
    const list = getRecentNames(storageKey);

    if (datalist) {
      datalist.innerHTML = list.map(name => `<option value="${name.replace(/"/g, '&quot;')}"></option>`).join('');
    }

    if (!chipsContainer || !inputEl) return;
    if (list.length === 0) {
      chipsContainer.style.display = 'none';
      chipsContainer.innerHTML = '';
      return;
    }

    chipsContainer.style.display = 'flex';
    chipsContainer.innerHTML = `
      <span class="quick-fill-label"><i class="fa-solid fa-clock-rotate-left"></i> Recientes:</span>
      ${list.slice(0, 4).map(name => `
        <button type="button" class="quick-fill-chip" data-val="${name.replace(/"/g, '&quot;')}" title="Completar con ${name.replace(/"/g, '&quot;')}">
          <i class="fa-solid fa-user-check"></i> ${name}
        </button>
      `).join('')}
    `;

    chipsContainer.querySelectorAll('.quick-fill-chip').forEach(chip => {
      chip.addEventListener('click', () => {
        inputEl.value = chip.getAttribute('data-val') || '';
        inputEl.dispatchEvent(new Event('input', { bubbles: true }));
        inputEl.focus();
      });
    });
  }

  function initRecentQuickFills() {
    renderQuickFillChips(RECENT_MEDICOS_KEY, 'recent-medicos-chips', 'recent-medicos-datalist', 'ingresar-medico');
    renderQuickFillChips(RECENT_QUIEN_KEY, 'recent-quien-chips', 'recent-quien-datalist', 'ingresar-quien');
  }
  initRecentQuickFills();

  function renderIngresarExams() {
    const listContainer = document.getElementById('ingresar-exam-list');
    const searchInput = document.getElementById('search-ingresar-exam');
    if (!listContainer) return;

    const query = searchInput ? searchInput.value.toLowerCase().trim() : '';

    let listToRender = [];
    if (query) {
      const all = [...EXAMS_COMUNES, ...EXAMS_PERFILES, ...EXAMS_CULTIVOS, ...EXAMS_TOXICOLOGIA, ...EXAMS_INDIVIDUALES];
      listToRender = [...new Set(all)].filter(name => name.toLowerCase().includes(query));
    } else {
      if (currentIngresarCat === 'COMUNES') listToRender = EXAMS_COMUNES;
      else if (currentIngresarCat === 'PERFILES') listToRender = EXAMS_PERFILES;
      else if (currentIngresarCat === 'CULTIVOS') listToRender = EXAMS_CULTIVOS;
      else if (currentIngresarCat === 'TOXICOLOGIA') listToRender = EXAMS_TOXICOLOGIA;
      else if (currentIngresarCat === 'INDIVIDUALES') listToRender = EXAMS_INDIVIDUALES;
    }

    if (listToRender.length === 0) {
      listContainer.innerHTML = `<p style="padding: 1rem; color: var(--text-dark); text-align: center; font-size: 0.82rem; margin: 0;">Ningún examen coincide con la búsqueda.</p>`;
      return;
    }

    listContainer.innerHTML = listToRender.map(examName => {
      const isChecked = selectedIngresarExams.has(examName);
      const info = findPortafolioExamInfo(examName);
      const priceTag = info && info.precio
        ? `<span style="font-size: 0.74rem; font-weight: 700; color: var(--color-accent); background: rgba(212, 175, 55, 0.1); border: 1px solid rgba(212, 175, 55, 0.25); padding: 2px 7px; border-radius: 5px; white-space: nowrap;">${formatCOP(info.precio)}</span>`
        : '';
      const tubeTag = info && info.recipiente ? getRecipientBadge(info.recipiente) : '';
      const metaRow = (priceTag || tubeTag)
        ? `<div style="display: flex; align-items: center; gap: 6px; flex-wrap: wrap; margin-top: 5px;">${priceTag}${tubeTag}</div>`
        : '';

      return `
        <label style="display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 10px 14px; background: ${isChecked ? 'rgba(14, 165, 233, 0.08)' : 'rgba(255,255,255,0.03)'}; border-radius: 8px; border: 1px solid ${isChecked ? 'rgba(14, 165, 233, 0.4)' : 'var(--border-light)'}; cursor: pointer; transition: all 0.2s;" class="ingresar-exam-row">
          <div style="flex: 1; min-width: 0;">
            <span style="font-size: 0.85rem; color: var(--text-main); font-weight: 500; display: block; line-height: 1.35;">${examName}</span>
            ${metaRow}
          </div>
          <input type="checkbox" class="ingresar-exam-cb" data-name="${examName.replace(/"/g, '&quot;')}" ${isChecked ? 'checked' : ''} style="width: 18px; height: 18px; cursor: pointer; flex-shrink: 0; accent-color: var(--color-primary);">
        </label>
      `;
    }).join('');

    listContainer.querySelectorAll('.ingresar-exam-cb').forEach(cb => {
      cb.addEventListener('change', () => {
        const name = cb.dataset.name;
        if (cb.checked) {
          selectedIngresarExams.add(name);
        } else {
          selectedIngresarExams.delete(name);
        }
        const row = cb.closest('.ingresar-exam-row');
        if (row) {
          row.style.background = cb.checked ? 'rgba(14, 165, 233, 0.08)' : 'rgba(255,255,255,0.03)';
          row.style.borderColor = cb.checked ? 'rgba(14, 165, 233, 0.4)' : 'var(--border-light)';
        }
        updateIngresarSelectedPills();
      });
    });
  }

  function getSelectedExamsPricingAndTubes() {
    let total = 0;
    let pricedCount = 0;
    const tubosSet = new Set();

    selectedIngresarExams.forEach(examName => {
      const info = findPortafolioExamInfo(examName);
      if (info) {
        if (info.precio) {
          total += Number(info.precio) || 0;
          pricedCount++;
        }
        if (info.recipiente && info.recipiente.trim()) {
          tubosSet.add(info.recipiente.trim());
        }
      }
    });

    return { total, pricedCount, tubos: [...tubosSet] };
  }

  function updateIngresarSelectedPills() {
    const container = document.getElementById('ingresar-selected-exams-pills');
    const countSpan = document.getElementById('ingresar-selected-count');
    const totalBadge = document.getElementById('ingresar-total-badge');
    const totalValEl = document.getElementById('ingresar-total-estimado');
    const tubosSummary = document.getElementById('ingresar-tubos-summary');
    const tubosBadges = document.getElementById('ingresar-tubos-badges');
    if (!container) return;

    if (countSpan) countSpan.innerText = selectedIngresarExams.size;

    if (selectedIngresarExams.size === 0) {
      container.innerHTML = `<span style="font-size: 0.8rem; color: var(--text-dark);">Ningún examen seleccionado. Agregue exámenes arriba.</span>`;
      if (totalBadge) totalBadge.style.display = 'none';
      if (tubosSummary) tubosSummary.style.display = 'none';
      if (typeof saveFormDraft === 'function') saveFormDraft();
      return;
    }

    container.innerHTML = [...selectedIngresarExams].map(examName => {
      const info = findPortafolioExamInfo(examName);
      const priceInline = info && info.precio ? ` <span style="opacity: 0.85; font-weight: 700;">(${formatCOP(info.precio)})</span>` : '';
      return `
        <span style="font-size: 0.76rem; font-weight: 600; color: var(--color-accent); background: rgba(14, 165, 233, 0.1); border: 1px solid rgba(14, 165, 233, 0.25); padding: 5px 12px; border-radius: 20px; display: inline-flex; align-items: center; gap: 6px;">
          <span>${examName}${priceInline}</span>
          <i class="fa-solid fa-circle-xmark" style="cursor: pointer; opacity: 0.75; flex-shrink: 0;" onclick="removeIngresarExam('${examName.replace(/'/g, "\\'")}')"></i>
        </span>
      `;
    }).join('');

    const { total, pricedCount, tubos } = getSelectedExamsPricingAndTubes();
    if (totalBadge && totalValEl) {
      if (pricedCount > 0) {
        totalValEl.innerText = formatCOP(total);
        totalBadge.style.display = 'inline-flex';
      } else {
        totalBadge.style.display = 'none';
      }
    }

    if (tubosSummary && tubosBadges) {
      if (tubos.length > 0) {
        tubosBadges.innerHTML = tubos.map(t => getRecipientBadge(t)).join('');
        tubosSummary.style.display = 'block';
      } else {
        tubosSummary.style.display = 'none';
      }
    }

    if (typeof saveFormDraft === 'function') saveFormDraft();
  }

  // ── ASISTENTE INTELIGENTE: RESUMEN DE CONFIRMACIÓN (PASO 3) ──
  function renderIngresarResumenConfirmacion() {
    const bodyEl = document.getElementById('ingresar-resumen-body');
    if (!bodyEl) return;

    const medico = document.getElementById('ingresar-medico')?.value.trim() || 'No indicado';
    const propietario = document.getElementById('ingresar-propietario')?.value.trim() || 'No indicado';
    const paciente = document.getElementById('ingresar-paciente-hc')?.value.trim() || 'No indicado';
    const especie = document.getElementById('ingresar-especie')?.value || '-';
    const raza = document.getElementById('ingresar-raza')?.value || '-';
    const edad = document.getElementById('ingresar-edad')?.value || '-';
    const sexo = document.getElementById('ingresar-sexo')?.value || '-';

    const muestras = Array.from(document.querySelectorAll('input[name="ingresar-muestra"]:checked')).map(cb => cb.value);
    const otros = document.getElementById('ingresar-otros')?.value.trim() || '';
    const obs = document.getElementById('ingresar-observaciones')?.value.trim() || '';
    const esHabitual = document.getElementById('ingresar-dir-habitual')?.checked;
    const direccion = esHabitual
      ? 'Dirección habitual registrada'
      : (document.getElementById('ingresar-direccion')?.value.trim() || 'Punto alterno sin especificar');
    const telefono = esHabitual
      ? 'Teléfono registrado'
      : (document.getElementById('ingresar-telefono')?.value.trim() || 'Sin teléfono alterno');
    const quien = document.getElementById('ingresar-quien')?.value.trim() || 'No indicado';

    const tipoEsp = document.getElementById('ingresar-datos-especiales-tipo')?.value || 'No';
    let especialHtml = '<span style="color: var(--text-muted);">No aplica</span>';
    if (tipoEsp === 'Biopsia') {
      const bm = document.getElementById('biopsia-tipo-muestra')?.value || '-';
      const ba = document.getElementById('biopsia-aspecto')?.value || '-';
      const bc = document.getElementById('biopsia-consistencia')?.value || '-';
      const bu = document.getElementById('biopsia-ubicacion')?.value.trim() || '-';
      const bt = document.getElementById('biopsia-tiempo')?.value.trim() || '-';
      especialHtml = `<strong>Biopsia / Citología:</strong> Muestra: ${bm} · Aspecto: ${ba} · Consistencia: ${bc} · Ubicación: ${bu} · Evolución: ${bt}`;
    } else if (tipoEsp === 'PCR') {
      const pt = document.getElementById('pcr-tipo')?.value || '-';
      const ps = document.getElementById('pcr-sintomatico')?.value || '-';
      const sintomas = Array.from(document.querySelectorAll('input[name="pcr-sintomas"]:checked')).map(c => c.value);
      especialHtml = `<strong>PCR:</strong> ${pt} · Estado: ${ps}${sintomas.length ? ' · Síntomas: ' + sintomas.join(', ') : ''}`;
    }

    const { total, pricedCount, tubos } = getSelectedExamsPricingAndTubes();
    const examsListHtml = selectedIngresarExams.size > 0
      ? [...selectedIngresarExams].map(name => {
          const info = findPortafolioExamInfo(name);
          const pStr = info && info.precio ? `<strong style="color: var(--color-accent); margin-left: 6px;">${formatCOP(info.precio)}</strong>` : '';
          return `<li style="margin-bottom: 4px;">${name}${pStr}</li>`;
        }).join('')
      : '<li style="color: var(--text-muted);">Solo exámenes escritos en "Otros"</li>';

    bodyEl.innerHTML = `
      <div class="intake-summary-grid" style="display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 10px;">
        <div class="intake-summary-box">
          <span class="intake-summary-label"><i class="fa-solid fa-paw"></i> Paciente y Propietario</span>
          <div><strong>${paciente}</strong> (${especie} · ${raza})</div>
          <div style="color: var(--text-muted); font-size: 0.78rem;">Edad: ${edad} · Sexo: ${sexo}</div>
          <div style="color: var(--text-muted); font-size: 0.78rem;">Propietario: <strong>${propietario}</strong></div>
          <div style="color: var(--text-muted); font-size: 0.78rem;">Médico: <strong>${medico}</strong></div>
        </div>
        <div class="intake-summary-box">
          <span class="intake-summary-label"><i class="fa-solid fa-truck-fast"></i> Muestras y Recolección</span>
          <div><strong>Muestras:</strong> ${muestras.length ? muestras.join(', ') : 'Ninguna'}</div>
          <div style="color: var(--text-muted); font-size: 0.78rem;">Recogida: ${direccion}</div>
          <div style="color: var(--text-muted); font-size: 0.78rem;">Contacto: ${telefono}</div>
          <div style="color: var(--text-muted); font-size: 0.78rem;">Diligencia: <strong>${quien}</strong></div>
        </div>
      </div>

      <div class="intake-summary-box">
        <span class="intake-summary-label"><i class="fa-solid fa-flask"></i> Exámenes Solicitados (${selectedIngresarExams.size})</span>
        <ul style="margin: 4px 0 0 1.15rem; padding: 0; line-height: 1.45;">
          ${examsListHtml}
        </ul>
        ${otros ? `<div style="margin-top: 6px; font-size: 0.8rem;"><strong>Otros exámenes:</strong> ${otros}</div>` : ''}
        ${obs ? `<div style="margin-top: 4px; font-size: 0.8rem; color: var(--text-muted);"><strong>Observaciones:</strong> ${obs}</div>` : ''}
      </div>

      ${tubos.length > 0 || pricedCount > 0 ? `
        <div class="intake-summary-box" style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 10px; border-color: rgba(212, 175, 55, 0.35); background: rgba(212, 175, 55, 0.05);">
          <div style="flex: 1; min-width: 180px;">
            <span class="intake-summary-label" style="color: var(--color-accent);"><i class="fa-solid fa-vial"></i> Tubos / Recipientes Sugeridos</span>
            <div style="display: flex; flex-wrap: wrap; gap: 5px; margin-top: 4px;">
              ${tubos.length > 0 ? tubos.map(t => getRecipientBadge(t)).join('') : '<span style="font-size: 0.78rem; color: var(--text-muted);">Consultar según muestra</span>'}
            </div>
          </div>
          ${pricedCount > 0 ? `
            <div style="text-align: right;">
              <div style="font-size: 0.72rem; color: var(--text-muted); font-weight: 600;">Total Estimado</div>
              <div style="font-size: 1.2rem; font-weight: 800; color: var(--color-accent);">${formatCOP(total)}</div>
            </div>
          ` : ''}
        </div>
      ` : ''}

      <div class="intake-summary-box">
        <span class="intake-summary-label"><i class="fa-solid fa-dna"></i> Histopatología / Citología / PCR</span>
        <div style="font-size: 0.8rem;">${especialHtml}</div>
      </div>
    `;
  }

  window.removeIngresarExam = (examName) => {
    selectedIngresarExams.delete(examName);
    updateIngresarSelectedPills();
    renderIngresarExams();
  };

  const catBtns = document.querySelectorAll('#ingresar-exam-cats button');
  catBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      catBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      currentIngresarCat = btn.dataset.cat;
      const searchInput = document.getElementById('search-ingresar-exam');
      if (searchInput) searchInput.value = '';
      renderIngresarExams();
    });
  });

  const searchInputIngresar = document.getElementById('search-ingresar-exam');
  if (searchInputIngresar) {
    searchInputIngresar.addEventListener('input', renderIngresarExams);
  }

  const datosEspecialesSelect = document.getElementById('ingresar-datos-especiales-tipo');
  const condicionalBiopsia = document.getElementById('condicional-biopsia');
  const condicionalPcr = document.getElementById('condicional-pcr');

  if (datosEspecialesSelect) {
    datosEspecialesSelect.addEventListener('change', () => {
      const val = datosEspecialesSelect.value;
      if (val === 'Biopsia') {
        condicionalBiopsia.style.display = 'block';
        condicionalPcr.style.display = 'none';
      } else if (val === 'PCR') {
        condicionalBiopsia.style.display = 'none';
        condicionalPcr.style.display = 'block';
      } else {
        condicionalBiopsia.style.display = 'none';
        condicionalPcr.style.display = 'none';
      }
    });
  }

  const dirHabitualCheckbox = document.getElementById('ingresar-dir-habitual');
  const customDeliveryGrid = document.getElementById('ingresar-custom-delivery-grid');
  if (dirHabitualCheckbox) {
    dirHabitualCheckbox.addEventListener('change', () => {
      customDeliveryGrid.style.display = dirHabitualCheckbox.checked ? 'none' : 'grid';
      if (dirHabitualCheckbox.checked) {
        document.getElementById('ingresar-direccion').value = '';
        document.getElementById('ingresar-telefono').value = '';
      }
    });
  }

  window.changeStep = (from, to) => {
    if (to > from) {
      if (from === 1) {
        const medico = document.getElementById('ingresar-medico');
        const propietario = document.getElementById('ingresar-propietario');
        const pacienteHc = document.getElementById('ingresar-paciente-hc');
        const especie = document.getElementById('ingresar-especie');
        const raza = document.getElementById('ingresar-raza');
        const edad = document.getElementById('ingresar-edad');
        const sexo = document.getElementById('ingresar-sexo');

        if (!medico.checkValidity() || !propietario.checkValidity() || !pacienteHc.checkValidity() || !especie.checkValidity() || !raza.checkValidity() || !edad.checkValidity() || !sexo.checkValidity()) {
          showGlobalAlert('Por favor complete todos los campos obligatorios del Paso 1.', 'error');
          document.getElementById('form-ingreso-paciente').reportValidity();
          return;
        }
      }

      if (from === 2) {
        const muestrasChecked = document.querySelectorAll('input[name="ingresar-muestra"]:checked');
        if (muestrasChecked.length === 0) {
          showGlobalAlert('Debe seleccionar al menos un tipo de muestra.', 'error');
          return;
        }

        const otros = document.getElementById('ingresar-otros').value.trim();
        if (selectedIngresarExams.size === 0 && otros === '') {
          showGlobalAlert('Debe seleccionar al menos un examen de la lista o indicar otro.', 'error');
          return;
        }

        const quien = document.getElementById('ingresar-quien');
        if (!quien.checkValidity()) {
          showGlobalAlert('Por favor, indique quién diligencia el formulario.', 'error');
          quien.focus();
          return;
        }
      }
    }

    document.querySelectorAll('.step-panel').forEach(p => p.style.display = 'none');
    document.getElementById(`step-panel-${to}`).style.display = 'block';

    document.querySelectorAll('.step-indicator').forEach(ind => {
      const step = parseInt(ind.getAttribute('data-step'));
      if (step === to) {
        ind.classList.add('active');
        ind.querySelector('.step-num').style.background = 'var(--color-accent)';
        ind.querySelector('.step-num').style.color = 'white';
        ind.querySelector('span').style.color = 'var(--text-main)';
      } else if (step < to) {
        ind.classList.remove('active');
        ind.querySelector('.step-num').style.background = 'var(--color-primary)';
        ind.querySelector('.step-num').style.color = 'white';
        ind.querySelector('span').style.color = 'var(--text-muted)';
      } else {
        ind.classList.remove('active');
        ind.querySelector('.step-num').style.background = 'var(--border-light)';
        ind.querySelector('.step-num').style.color = 'var(--text-muted)';
        ind.querySelector('span').style.color = 'var(--text-muted)';
      }
    });

    const progressLineFill = document.getElementById('progress-line-fill');
    if (progressLineFill) {
      const widthPercent = ((to - 1) / 2) * 100;
      progressLineFill.style.width = `${widthPercent}%`;
    }

    if (to === 3 && typeof renderIngresarResumenConfirmacion === 'function') {
      renderIngresarResumenConfirmacion();
    }
  };

  // Mantener el resumen del Paso 3 sincronizado cuando se cambian campos de Biopsia/PCR
  const stepPanel3 = document.getElementById('step-panel-3');
  if (stepPanel3) {
    stepPanel3.addEventListener('input', () => {
      if (typeof renderIngresarResumenConfirmacion === 'function') renderIngresarResumenConfirmacion();
    });
    stepPanel3.addEventListener('change', () => {
      if (typeof renderIngresarResumenConfirmacion === 'function') renderIngresarResumenConfirmacion();
    });
  }

  const btnSubmit = document.getElementById('btn-submit-ingreso');
  if (btnSubmit) {
    btnSubmit.addEventListener('click', async () => {
      const tipoEsp = document.getElementById('ingresar-datos-especiales-tipo').value;
      if (tipoEsp === 'Biopsia') {
        const muestra = document.getElementById('biopsia-tipo-muestra').value;
        const aspecto = document.getElementById('biopsia-aspecto').value;
        const consistencia = document.getElementById('biopsia-consistencia').value;
        const ubicacion = document.getElementById('biopsia-ubicacion').value.trim();
        const tiempo = document.getElementById('biopsia-tiempo').value.trim();

        if (!muestra || !aspecto || !consistencia || !ubicacion || !tiempo) {
          showGlobalAlert('Por favor complete todos los datos obligatorios para la Biopsia.', 'error');
          return;
        }
      } else if (tipoEsp === 'PCR') {
        const pcrTipo = document.getElementById('pcr-tipo').value;
        const pcrSintomatico = document.getElementById('pcr-sintomatico').value;
        if (!pcrTipo || !pcrSintomatico) {
          showGlobalAlert('Por favor complete el tipo de PCR y si el paciente es sintomático.', 'error');
          return;
        }
      }

      SirioAuth.showLoading('Enviando ingreso de paciente...');

      const muestrasChecked = [];
      document.querySelectorAll('input[name="ingresar-muestra"]:checked').forEach(cb => {
        muestrasChecked.push(cb.value);
      });

      let detalleEspecial = '';
      if (tipoEsp === 'Biopsia') {
        detalleEspecial = JSON.stringify({
          tipo_muestra: document.getElementById('biopsia-tipo-muestra').value,
          aspecto: document.getElementById('biopsia-aspecto').value,
          consistencia: document.getElementById('biopsia-consistencia').value,
          ubicacion: document.getElementById('biopsia-ubicacion').value.trim(),
          tiempo_evolucion: document.getElementById('biopsia-tiempo').value.trim(),
          detalles_adicionales: document.getElementById('biopsia-detalles-adicionales').value.trim()
        });
      } else if (tipoEsp === 'PCR') {
        const sintomas = [];
        document.querySelectorAll('input[name="pcr-sintomas"]:checked').forEach(cb => {
          sintomas.push(cb.value);
        });
        detalleEspecial = JSON.stringify({
          tipo_pcr: document.getElementById('pcr-tipo').value,
          estado_paciente: document.getElementById('pcr-sintomatico').value,
          sintomas: sintomas,
          observaciones_pcr: document.getElementById('pcr-observaciones').value.trim()
        });
      }

      const examenesComunes = [...selectedIngresarExams].filter(name => EXAMS_COMUNES.includes(name));
      const examenesIndividuales = [...selectedIngresarExams].filter(name => EXAMS_INDIVIDUALES.includes(name));
      const examenesCultivos = [...selectedIngresarExams].filter(name => EXAMS_CULTIVOS.includes(name));
      const examenesPerfiles = [...selectedIngresarExams].filter(name => EXAMS_PERFILES.includes(name));
      const examenesToxicologia = [...selectedIngresarExams].filter(name => EXAMS_TOXICOLOGIA.includes(name));

      const payload = {
        id_usuario: currentUser.id_usuario,
        email: currentUser.correo || currentUser.email || '',
        veterinaria: currentUser.nombre,
        medico: document.getElementById('ingresar-medico').value.trim(),
        propietario: document.getElementById('ingresar-propietario').value.trim(),
        paciente_nombre: document.getElementById('ingresar-paciente-hc').value.trim(),
        especie: document.getElementById('ingresar-especie').value,
        raza: document.getElementById('ingresar-raza').value,
        edad: document.getElementById('ingresar-edad').value,
        sexo: document.getElementById('ingresar-sexo').value,
        esterilizado: tipoEsp === 'PCR' ? (document.getElementById('ingresar-esterilizado') ? document.getElementById('ingresar-esterilizado').value : '') : '',
        es_control: tipoEsp === 'PCR' ? (document.getElementById('ingresar-es-control') ? document.getElementById('ingresar-es-control').value : '') : '',
        tipo_muestra: muestrasChecked.join(', '),
        examenes_solicitados: [...selectedIngresarExams].join(', '),
        examenes_comunes: examenesComunes.join(', '),
        examenes_individuales: examenesIndividuales.join(', '),
        examenes_cultivos: examenesCultivos.join(', '),
        examenes_perfiles: examenesPerfiles.join(', '),
        examenes_toxicologia: examenesToxicologia.join(', '),
        otros_examenes: document.getElementById('ingresar-otros').value.trim(),
        observaciones: document.getElementById('ingresar-observaciones').value.trim(),
        direccion_recoleccion: document.getElementById('ingresar-dir-habitual').checked ? 'DIRECCIÓN REGISTRADA' : document.getElementById('ingresar-direccion').value.trim(),
        contacto_recoleccion: document.getElementById('ingresar-dir-habitual').checked ? 'TELÉFONO REGISTRADO' : document.getElementById('ingresar-telefono').value.trim(),
        quien_diligencia: document.getElementById('ingresar-quien').value.trim(),
        datos_especiales_tipo: tipoEsp,
        datos_especiales_detalle: detalleEspecial
      };

      try {
        const res = await fetch(`${SirioAuth.API_BASE}/api/client/ingresar-paciente`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        const data = await res.json();
        SirioAuth.hideLoading();

        if (data.success) {
          // Recordar últimos nombres de Médico y Quién diligencia para autocompletado en 1 clic
          saveRecentName(RECENT_MEDICOS_KEY, payload.medico);
          saveRecentName(RECENT_QUIEN_KEY, payload.quien_diligencia);
          initRecentQuickFills();

          showGlobalAlert('Paciente ingresado con éxito y comprobante generado.', 'success');

          // Generar comprobante impreso
          const regData = {
            fecha: data.fecha || new Date().toLocaleString('es-CO'),
            codigo_registro: data.codigo_registro || "2180001",
            correo_centro: currentUser.correo || 'N/A',
            centro_veterinario: currentUser.nombre || 'N/A',
            medico: payload.medico,
            propietario: payload.propietario,
            paciente_nombre: payload.paciente_nombre,
            especie: payload.especie,
            raza: payload.raza,
            edad: payload.edad,
            sexo: payload.sexo,
            muestra: payload.tipo_muestra || 'Ninguna',
            examenes_solicitados: payload.examenes_solicitados || 'Ninguno',
            otros_examenes: payload.otros_examenes || '',
            observaciones: payload.observaciones || '',
            direccion_recoleccion: payload.direccion_recoleccion,
            contacto_recoleccion: payload.contacto_recoleccion,
            quien_diligencia: payload.quien_diligencia,
            datos_especiales_tipo: payload.datos_especiales_tipo,
            datos_especiales_detalle: payload.datos_especiales_detalle
          };

          if (typeof SirioComprobantes !== 'undefined') {
            SirioComprobantes.printIngresoPaciente(regData);
          }

          resetIngresarForm();
          changeStep(3, 1);
          const resultsTabBtn = document.querySelector('[data-tab="tab-client-results"]');
          if (resultsTabBtn) resultsTabBtn.click();
        } else {
          showGlobalAlert(data.message || 'Error al ingresar paciente.', 'error');
        }
      } catch (err) {
        SirioAuth.hideLoading();
        console.error('Error al enviar paciente:', err);
        showGlobalAlert('Error de red al intentar registrar paciente.', 'error');
      }
    });
  }

  function resetIngresarForm() {
    document.getElementById('form-ingreso-paciente').reset();
    selectedIngresarExams.clear();
    updateIngresarSelectedPills();
    renderIngresarExams();

    document.getElementById('condicional-biopsia').style.display = 'none';
    document.getElementById('condicional-pcr').style.display = 'none';
    document.getElementById('ingresar-custom-delivery-grid').style.display = 'none';

    if (ingresarVetInput && currentUser) {
      ingresarVetInput.value = currentUser.nombre;
    }

    // Limpiar borrador guardado en localStorage
    localStorage.removeItem(STORAGE_FORM_KEY);
  }

  const ingresarTabBtn = document.querySelector('[data-tab="tab-client-ingresar"]');
  if (ingresarTabBtn) {
    ingresarTabBtn.addEventListener('click', () => {
      renderIngresarExams();
    });
  }

  // Cargar portafolio INMEDIATAMENTE al iniciar (no esperar el click de tab)
  loadPortafolio();

  // También recargar si la tab se activa y está vacía (por si acaso)
  const portafolioTabBtn = document.querySelector('[data-tab="tab-client-portafolio"]');
  if (portafolioTabBtn) {
    portafolioTabBtn.addEventListener('click', () => {
      if (allExams.length === 0) loadPortafolio();
    });
  }

  // ── LOGICA DE BORRADOR DE FORMULARIO (Ingresar Paciente) ──────────
  const STORAGE_FORM_KEY = 'sirio_draft_ingreso_paciente';

  function saveFormDraft() {
    const muestrasChecked = [];
    document.querySelectorAll('input[name="ingresar-muestra"]:checked').forEach(cb => {
      muestrasChecked.push(cb.value);
    });

    const pcrSintomasChecked = [];
    document.querySelectorAll('input[name="pcr-sintomas"]:checked').forEach(cb => {
      pcrSintomasChecked.push(cb.value);
    });

    const draftData = {
      medico: document.getElementById('ingresar-medico')?.value || '',
      propietario: document.getElementById('ingresar-propietario')?.value || '',
      paciente_nombre: document.getElementById('ingresar-paciente-hc')?.value || '',
      especie: document.getElementById('ingresar-especie')?.value || '',
      raza: document.getElementById('ingresar-raza')?.value || '',
      edad: document.getElementById('ingresar-edad')?.value || '',
      sexo: document.getElementById('ingresar-sexo')?.value || '',
      muestras: muestrasChecked,
      examenes_solicitados: Array.from(selectedIngresarExams),
      otros_examenes: document.getElementById('ingresar-otros')?.value || '',
      observaciones: document.getElementById('ingresar-observaciones')?.value || '',
      dir_habitual: document.getElementById('ingresar-dir-habitual')?.checked || false,
      direccion: document.getElementById('ingresar-direccion')?.value || '',
      telefono: document.getElementById('ingresar-telefono')?.value || '',
      quien_diligencia: document.getElementById('ingresar-quien')?.value || '',
      datos_especiales_tipo: document.getElementById('ingresar-datos-especiales-tipo')?.value || '',
      biopsia_tipo_muestra: document.getElementById('biopsia-tipo-muestra')?.value || '',
      biopsia_aspecto: document.getElementById('biopsia-aspecto')?.value || '',
      biopsia_consistencia: document.getElementById('biopsia-consistencia')?.value || '',
      biopsia_ubicacion: document.getElementById('biopsia-ubicacion')?.value || '',
      biopsia_tiempo: document.getElementById('biopsia-tiempo')?.value || '',
      biopsia_detalles_adicionales: document.getElementById('biopsia-detalles-adicionales')?.value || '',
      pcr_tipo: document.getElementById('pcr-tipo')?.value || '',
      pcr_sintomatico: document.getElementById('pcr-sintomatico')?.value || '',
      pcr_sintomas: pcrSintomasChecked,
      pcr_observaciones: document.getElementById('pcr-observaciones')?.value || ''
    };

    localStorage.setItem(STORAGE_FORM_KEY, JSON.stringify(draftData));
  }

  function restoreFormDraft() {
    const saved = localStorage.getItem(STORAGE_FORM_KEY);
    if (!saved) return;

    try {
      const data = JSON.parse(saved);

      if (document.getElementById('ingresar-medico')) document.getElementById('ingresar-medico').value = data.medico || '';
      if (document.getElementById('ingresar-propietario')) document.getElementById('ingresar-propietario').value = data.propietario || '';
      if (document.getElementById('ingresar-paciente-hc')) document.getElementById('ingresar-paciente-hc').value = data.paciente_nombre || '';
      if (document.getElementById('ingresar-especie')) document.getElementById('ingresar-especie').value = data.especie || '';
      if (document.getElementById('ingresar-raza')) document.getElementById('ingresar-raza').value = data.raza || '';
      if (document.getElementById('ingresar-edad')) document.getElementById('ingresar-edad').value = data.edad || '';
      if (document.getElementById('ingresar-sexo')) document.getElementById('ingresar-sexo').value = data.sexo || '';
      if (document.getElementById('ingresar-otros')) document.getElementById('ingresar-otros').value = data.otros_examenes || '';
      if (document.getElementById('ingresar-observaciones')) document.getElementById('ingresar-observaciones').value = data.observaciones || '';
      if (document.getElementById('ingresar-direccion')) document.getElementById('ingresar-direccion').value = data.direccion || '';
      if (document.getElementById('ingresar-telefono')) document.getElementById('ingresar-telefono').value = data.telefono || '';
      if (document.getElementById('ingresar-quien')) document.getElementById('ingresar-quien').value = data.quien_diligencia || '';

      const dirHabitual = document.getElementById('ingresar-dir-habitual');
      if (dirHabitual) {
        dirHabitual.checked = data.dir_habitual || false;
        const customDeliveryGrid = document.getElementById('ingresar-custom-delivery-grid');
        if (customDeliveryGrid) {
          customDeliveryGrid.style.display = dirHabitual.checked ? 'none' : 'grid';
        }
      }

      if (data.muestras && Array.isArray(data.muestras)) {
        document.querySelectorAll('input[name="ingresar-muestra"]').forEach(cb => {
          cb.checked = data.muestras.includes(cb.value);
        });
      }

      if (data.examenes_solicitados && Array.isArray(data.examenes_solicitados)) {
        selectedIngresarExams = new Set(data.examenes_solicitados);
      }

      const datosEspecialesSelect = document.getElementById('ingresar-datos-especiales-tipo');
      if (datosEspecialesSelect) {
        datosEspecialesSelect.value = data.datos_especiales_tipo || '';
        const condicionalBiopsia = document.getElementById('condicional-biopsia');
        const condicionalPcr = document.getElementById('condicional-pcr');

        if (datosEspecialesSelect.value === 'Biopsia') {
          if (condicionalBiopsia) condicionalBiopsia.style.display = 'block';
          if (condicionalPcr) condicionalPcr.style.display = 'none';
        } else if (datosEspecialesSelect.value === 'PCR') {
          if (condicionalBiopsia) condicionalBiopsia.style.display = 'none';
          if (condicionalPcr) condicionalPcr.style.display = 'block';
        } else {
          if (condicionalBiopsia) condicionalBiopsia.style.display = 'none';
          if (condicionalPcr) condicionalPcr.style.display = 'none';
        }
      }

      if (document.getElementById('biopsia-tipo-muestra')) document.getElementById('biopsia-tipo-muestra').value = data.biopsia_tipo_muestra || '';
      if (document.getElementById('biopsia-aspecto')) document.getElementById('biopsia-aspecto').value = data.biopsia_aspecto || '';
      if (document.getElementById('biopsia-consistencia')) document.getElementById('biopsia-consistencia').value = data.biopsia_consistencia || '';
      if (document.getElementById('biopsia-ubicacion')) document.getElementById('biopsia-ubicacion').value = data.biopsia_ubicacion || '';
      if (document.getElementById('biopsia-tiempo')) document.getElementById('biopsia-tiempo').value = data.biopsia_tiempo || '';
      if (document.getElementById('biopsia-detalles-adicionales')) document.getElementById('biopsia-detalles-adicionales').value = data.biopsia_detalles_adicionales || '';

      if (document.getElementById('pcr-tipo')) document.getElementById('pcr-tipo').value = data.pcr_tipo || '';
      if (document.getElementById('pcr-sintomatico')) document.getElementById('pcr-sintomatico').value = data.pcr_sintomatico || '';
      if (data.pcr_sintomas && Array.isArray(data.pcr_sintomas)) {
        document.querySelectorAll('input[name="pcr-sintomas"]').forEach(cb => {
          cb.checked = data.pcr_sintomas.includes(cb.value);
        });
      }
      if (document.getElementById('pcr-observaciones')) document.getElementById('pcr-observaciones').value = data.pcr_observaciones || '';

      updateIngresarSelectedPills();
      renderIngresarExams();

    } catch (e) {
      console.error('Error al restaurar borrador de paciente:', e);
    }
  }

  // Escuchar cambios en el formulario para auto-guardar borrador
  const formIngreso = document.getElementById('form-ingreso-paciente');
  if (formIngreso) {
    formIngreso.addEventListener('input', saveFormDraft);
    formIngreso.addEventListener('change', saveFormDraft);
  }

  // Restaurar borrador al cargar
  restoreFormDraft();

  // ==========================================================================
  // ESTADO DE INHABILITACIÓN DE INGRESO DE PACIENTES
  // ==========================================================================
  async function checkIngresoPacientesStatus() {
    try {
      const response = await fetch(`${SirioAuth.API_BASE}/api/client/config`);
      if (!response.ok) return;
      const data = await response.json();
      if (data.success) {
        const maintenanceView = document.getElementById('ingreso-pacientes-maintenance-view');
        const mainContent = document.getElementById('ingreso-pacientes-main-content');
        
        if (data.ingreso_pacientes_visible === false) {
          if (maintenanceView) maintenanceView.style.display = 'block';
          if (mainContent) mainContent.style.display = 'none';
        } else {
          if (maintenanceView) maintenanceView.style.display = 'none';
          if (mainContent) mainContent.style.display = 'block';
        }
      }
    } catch (err) {
      console.error('Error al verificar estado de ingreso de pacientes:', err);
    }
  }

  // Verificar estado de ingreso de pacientes al cargar
  checkIngresoPacientesStatus();

  // ==========================================================================
  // MÓDULO DE SOPORTE TÉCNICO Y AYUDA
  // ==========================================================================
  const supportModal = document.getElementById('support-modal');
  const headerSupportBtn = document.getElementById('header-support-btn');
  const supportFloatBtn = document.getElementById('support-float-btn');
  const closeSupportModalBtn = document.getElementById('close-support-modal-btn');
  const cancelSupportBtn = document.getElementById('cancel-support-btn');
  const supportForm = document.getElementById('support-form');

  function openSupportModal() {
    if (!supportModal) return;
    supportModal.style.display = 'flex';
  }

  function closeSupportModal() {
    if (!supportModal) return;
    supportModal.style.display = 'none';
  }

  if (headerSupportBtn) headerSupportBtn.addEventListener('click', openSupportModal);
  if (supportFloatBtn) supportFloatBtn.addEventListener('click', openSupportModal);
  if (closeSupportModalBtn) closeSupportModalBtn.addEventListener('click', closeSupportModal);
  if (cancelSupportBtn) cancelSupportBtn.addEventListener('click', closeSupportModal);

  // Cerrar al hacer clic fuera del contenido del modal
  if (supportModal) {
    supportModal.addEventListener('click', (e) => {
      if (e.target === supportModal) closeSupportModal();
    });
  }

  if (supportForm) {
    supportForm.addEventListener('submit', async (e) => {
      e.preventDefault();

      const tipo = document.getElementById('support-tipo').value;
      const asunto = document.getElementById('support-asunto').value.trim();
      const mensaje = document.getElementById('support-mensaje').value.trim();
      const nombreInput = document.getElementById('support-nombre');
      const nombreContacto = nombreInput ? nombreInput.value.trim() : '';

      if (!asunto || !mensaje) {
        showGlobalAlert('Por favor complete el asunto y la descripción de su solicitud.', 'error');
        return;
      }

      SirioAuth.showLoading('Enviando mensaje de soporte...');

      try {
        const response = await fetch(`${SirioAuth.API_BASE}/api/client/soporte`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id_usuario: currentUser.id_usuario,
            nombre_cliente: currentUser.nombre,
            usuario: currentUser.usuario,
            nombre_contacto: nombreContacto || currentUser.nombre || '',
            tipo,
            asunto,
            mensaje
          })
        });

        const data = await response.json();
        SirioAuth.hideLoading();

        if (data.success) {
          closeSupportModal();
          supportForm.reset();
          showGlobalAlert('¡Tu solicitud de soporte ha sido enviada con éxito! El equipo del laboratorio la revisará a la brevedad.', 'success');
        } else {
          showGlobalAlert(data.message || 'Error al enviar la solicitud de soporte.', 'error');
        }
      } catch (err) {
        SirioAuth.hideLoading();
        console.error('Error enviando soporte:', err);
        showGlobalAlert('Error de conexión al enviar el reporte de soporte.', 'error');
      }
    });
  }

}); 

// ==========================================================================
// MÓDULO: NOTIFICACIONES/ALERTAS DEL LABORATORIO (CLIENTE)
// ==========================================================================

(function () {
  'use strict';

  // ── Mapa de tipos ─────────────────────────────────────────────────────────
  const TIPO_INFO = {
    informacion:    { label: 'Información General',      icon: 'fa-circle-info',       color: '#38bdf8' },
    actualizacion:  { label: 'Actualización de la App',  icon: 'fa-mobile-screen',     color: '#a78bfa' },
    mantenimiento:  { label: 'Mantenimiento Programado', icon: 'fa-screwdriver-wrench', color: '#fb923c' },
    cambio_servicio:{ label: 'Cambio en Servicios',      icon: 'fa-clipboard-list',    color: '#34d399' },
    personalizada:  { label: 'Personalizada',            icon: 'fa-tag',               color: '#f472b6' }
  };

  function getTipoInfo(tipo, tipoPersonalizado) {
    const base = TIPO_INFO[tipo] || TIPO_INFO.informacion;
    if (tipo === 'personalizada' && tipoPersonalizado) return { ...base, label: tipoPersonalizado };
    return base;
  }

  let todasLasAlertas = [];
  let alertasNuevas = [];
  let popupIndex = 0;

  // ── Cargar alertas del cliente ────────────────────────────────────────────
  async function loadAlertasCliente() {
    const currentUser = SirioAuth.getCurrentUser();
    if (!currentUser) return;
    try {
      const res = await fetch(`${SirioAuth.API_BASE}/api/client/alertas?id_usuario=${currentUser.id_usuario}`);
      const data = await res.json();
      if (!data.success) return;
      todasLasAlertas = data.alertas || [];
      alertasNuevas = todasLasAlertas.filter(a => a.es_nueva);

      actualizarBadgeCampana(alertasNuevas.length);
      renderHistorialAlertas(todasLasAlertas);

      // Mostrar popup automáticamente si hay alertas nuevas
      if (alertasNuevas.length > 0) {
        popupIndex = 0;
        mostrarPopupAlertas();
      }
    } catch (err) {
      console.error('[Alertas] Error al cargar alertas del cliente:', err);
    }
  }

  // ── Badge de notificaciones ───────────────────────────────────────────────
  function actualizarBadgeCampana(count) {
    const badgeNav = document.getElementById('alertas-badge-nav');
    const badgeDropdown = document.getElementById('alertas-badge-dropdown');
    if (badgeNav) {
      badgeNav.textContent = count > 9 ? '9+' : String(count);
      badgeNav.style.display = count > 0 ? 'inline-block' : 'none';
    }
    if (badgeDropdown) {
      badgeDropdown.textContent = count > 9 ? '9+' : String(count);
      badgeDropdown.style.display = count > 0 ? 'inline-block' : 'none';
    }
  }

  window.loadAlertasCliente = loadAlertasCliente;

  // ── Popup de alertas nuevas ────────────────────────────────────────────────
  function mostrarPopupAlertas() {
    if (!alertasNuevas || alertasNuevas.length === 0) return;
    const modal = document.getElementById('lab-alerta-modal');
    if (!modal) return;
    renderPopupAlerta(alertasNuevas[popupIndex], popupIndex, alertasNuevas.length);
    modal.style.display = 'flex';
  }

  function renderPopupAlerta(alerta, idx, total) {
    const info = getTipoInfo(alerta.tipo, alerta.tipo_personalizado);
    const fecha = new Date(alerta.fecha_creacion).toLocaleString('es-CO', {
      timeZone: 'America/Bogota', year: 'numeric', month: 'long',
      day: 'numeric', hour: '2-digit', minute: '2-digit'
    });

    // Actualizar icono y color del header
    const iconEl = document.getElementById('lab-alerta-modal-icon');
    const iconWrap = document.getElementById('lab-alerta-modal-icon-wrap');
    if (iconEl) { iconEl.className = `fa-solid ${info.icon}`; iconEl.style.color = info.color; }
    if (iconWrap) iconWrap.style.background = `${info.color}22`;

    const tipoEl = document.getElementById('lab-alerta-modal-tipo');
    if (tipoEl) tipoEl.textContent = info.label;

    const counterEl = document.getElementById('lab-alerta-modal-counter');
    if (counterEl) counterEl.textContent = total > 1 ? `${idx + 1} / ${total}` : '';

    const tituloEl = document.getElementById('lab-alerta-modal-titulo');
    if (tituloEl) tituloEl.textContent = alerta.titulo;

    const mensajeEl = document.getElementById('lab-alerta-modal-mensaje');
    if (mensajeEl) mensajeEl.textContent = alerta.mensaje;

    const fechaEl = document.querySelector('#lab-alerta-modal-fecha span');
    if (fechaEl) fechaEl.textContent = fecha;

    // Botones
    const nextBtn = document.getElementById('lab-alerta-modal-next-btn');
    const closeBtn = document.getElementById('lab-alerta-modal-close-btn');
    const esUltima = idx >= total - 1;
    if (nextBtn) nextBtn.style.display = esUltima ? 'none' : 'inline-flex';
    if (closeBtn) closeBtn.style.display = esUltima ? 'inline-flex' : 'none';
  }

  window.cerrarPopupAlertas = function () {
    const modal = document.getElementById('lab-alerta-modal');
    if (modal) modal.style.display = 'none';
    // Poner badge a 0 tras haber visto todas
    actualizarBadgeCampana(0);
  };

  // Botón "Siguiente"
  const nextBtn = document.getElementById('lab-alerta-modal-next-btn');
  if (nextBtn) {
    nextBtn.addEventListener('click', async () => {
      await registrarVista(alertasNuevas[popupIndex]);
      popupIndex++;
      if (popupIndex < alertasNuevas.length) {
        renderPopupAlerta(alertasNuevas[popupIndex], popupIndex, alertasNuevas.length);
      }
    });
  }

  // Botón "Entendido"
  const closeBtn = document.getElementById('lab-alerta-modal-close-btn');
  if (closeBtn) {
    closeBtn.addEventListener('click', async () => {
      await registrarVista(alertasNuevas[popupIndex]);
      cerrarPopupAlertas();
    });
  }

  // ── Registrar vista en el servidor ────────────────────────────────────────
  async function registrarVista(alerta) {
    if (!alerta || !alerta.es_nueva) return;
    const currentUser = SirioAuth.getCurrentUser();
    if (!currentUser) return;
    try {
      await fetch(`${SirioAuth.API_BASE}/api/client/alertas/vista`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id_alerta: alerta.id_alerta, id_usuario: currentUser.id_usuario })
      });
      alerta.es_nueva = false; // Marcar localmente
    } catch (err) {
      console.error('[Alertas] Error al registrar vista:', err);
    }
  }

  // ── Renderizar historial en la sección ────────────────────────────────────
  function renderHistorialAlertas(alertas) {
    const lista = document.getElementById('client-alertas-lista');
    const totalBadge = document.getElementById('alertas-total-badge');
    if (!lista) return;

    if (totalBadge) totalBadge.textContent = `${alertas.length} notificacion${alertas.length !== 1 ? 'es' : ''}`;

    if (!alertas || alertas.length === 0) {
      lista.innerHTML = `
        <div style="text-align:center; padding: 3rem 1rem; color:var(--text-dark);">
          <i class="fa-solid fa-bell-slash" style="font-size:2.5rem; opacity:0.25; display:block; margin-bottom:1rem;"></i>
          <p style="font-size:0.88rem;">No hay notificaciones del laboratorio aún.</p>
        </div>`;
      return;
    }

    lista.innerHTML = alertas.map(a => {
      const info = getTipoInfo(a.tipo, a.tipo_personalizado);
      const fecha = new Date(a.fecha_creacion).toLocaleString('es-CO', {
        timeZone: 'America/Bogota', year: 'numeric', month: 'short', day: 'numeric',
        hour: '2-digit', minute: '2-digit'
      });
      const esNueva = a.es_nueva;
      return `
        <div style="
          border: 1px solid ${esNueva ? info.color + '44' : 'var(--border-light)'};
          border-left: 3px solid ${info.color};
          border-radius: 10px;
          padding: 1rem 1.1rem;
          margin-bottom: 0.75rem;
          background: ${esNueva ? info.color + '0a' : 'rgba(255,255,255,0.02)'};
          transition: all 0.3s;
        ">
          <div style="display:flex; align-items:flex-start; gap:12px;">
            <div style="width:34px; height:34px; border-radius:50%; background:${info.color}18; display:flex; align-items:center; justify-content:center; flex-shrink:0; margin-top:2px;">
              <i class="fa-solid ${info.icon}" style="color:${info.color}; font-size:0.9rem;"></i>
            </div>
            <div style="flex:1; min-width:0;">
              <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap; margin-bottom:4px;">
                <strong style="font-size:0.9rem; color:var(--text-main); word-break:break-word;">${a.titulo}</strong>
                ${esNueva ? `<span style="background:${info.color}; color:#000; font-size:0.65rem; font-weight:800; padding:2px 7px; border-radius:20px; text-transform:uppercase;">Nuevo</span>` : ''}
              </div>
              <p style="font-size:0.83rem; color:var(--text-dark); margin:0 0 8px 0; line-height:1.5; word-break:break-word;">${a.mensaje}</p>
              <div style="display:flex; gap:10px; flex-wrap:wrap; font-size:0.73rem; color:var(--text-muted);">
                <span style="background:rgba(255,255,255,0.05); padding:2px 8px; border-radius:20px; border:1px solid var(--border-light);">
                  <i class="fa-solid ${info.icon}" style="color:${info.color};"></i> ${info.label}
                </span>
                <span><i class="fa-regular fa-clock"></i> ${fecha}</span>
              </div>
            </div>
          </div>
        </div>`;
    }).join('');
  }

  // ── Abrir sección de notificaciones ──────────────────────────────────────
  window.abrirSeccionNotificaciones = function () {
    const navBtn = document.querySelector('#client-nav .nav-tab[data-tab="tab-client-alertas"]');
    if (navBtn) {
      navBtn.click();
    } else {
      const tabEl = document.getElementById('tab-client-alertas');
      const allTabs = document.querySelectorAll('.tab-content');
      allTabs.forEach(t => t.style.display = 'none');
      if (tabEl) tabEl.style.display = 'block';

      const triggerText = document.getElementById('dropdown-trigger-text');
      if (triggerText) triggerText.innerText = 'Notificaciones del Laboratorio 🔔';

      document.querySelectorAll('.dropdown-item').forEach(item => {
        item.classList.toggle('active', item.getAttribute('data-value') === 'tab-client-alertas');
      });
      renderHistorialAlertas(todasLasAlertas);
    }
  };

  // ── Listener SSE para alertas en tiempo real ──────────────────────────────
  function connectSSE() {
    const currentUser = SirioAuth.getCurrentUser();
    if (!currentUser) return;
    const source = new EventSource(`${SirioAuth.API_BASE}/api/client/events?id_usuario=${currentUser.id_usuario}`);

    source.addEventListener('nueva_alerta', (e) => {
      try {
        const alertaData = JSON.parse(e.data);
        // Añadir a la lista de alertas nuevas
        const alertaConFlag = { ...alertaData, es_nueva: true };
        todasLasAlertas.unshift(alertaConFlag);
        alertasNuevas.unshift(alertaConFlag);

        actualizarBadgeCampana(alertasNuevas.filter(a => a.es_nueva).length);
        renderHistorialAlertas(todasLasAlertas);

        // Mostrar popup si el modal no está abierto
        const modal = document.getElementById('lab-alerta-modal');
        if (modal && modal.style.display !== 'flex') {
          popupIndex = 0;
          mostrarPopupAlertas();
        }
      } catch (err) {
        console.error('[Alertas SSE] Error procesando evento:', err);
      }
    });

    source.addEventListener('ping', () => {}); // Mantener viva la conexión
    source.onerror = () => {
      source.close();
      setTimeout(connectSSE, 10000); // Reconectar en 10s
    };
  }

  // ── Inicializar al cargar ─────────────────────────────────────────────────
  document.addEventListener('DOMContentLoaded', () => {
    const currentUser = SirioAuth.getCurrentUser();
    if (!currentUser || currentUser.rol !== 'cliente') return;
    loadAlertasCliente();
    connectSSE();
  });

  // Si DOMContentLoaded ya ocurrió (carga tardía del script)
  if (document.readyState === 'complete' || document.readyState === 'interactive') {
    const currentUser = SirioAuth.getCurrentUser();
    if (currentUser && currentUser.rol === 'cliente') {
      loadAlertasCliente();
      connectSSE();
    }
  }

}());

