/* R24-B: arranque clásico (corre antes del module). Registra el SW y, si app.js no llega a arrancar
   (esm.sh caído, módulo que no carga, error antes de pintar), saca al usuario del 'Cargando…' en ≤15 s */
(function () {
  // R25-III: el aviso de instalación de Android llega antes que app.js: se guarda para el botón 'Instalar'
  addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); window.__bip = e; dispatchEvent(new Event('ponent-bip')); });
  addEventListener('appinstalled', function () { try { localStorage.setItem('ponent_instalada', '1'); } catch (e) {} });
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(function () {});
  var fallo = function () {
    var app = document.getElementById('app');
    if (!app || !app.querySelector('.splash')) return; // app.js ya pintó algo: no se toca
    app.innerHTML = '<div class="gate"><p class="kick">RUGBY CLUB PONENT</p><h1>No pudimos conectar</h1><p>Revisá tu conexión y probá de nuevo.</p><button class="btn" type="button">Reintentar</button></div>';
    app.querySelector('button').addEventListener('click', function () { location.reload(); });
  };
  document.addEventListener('error', function (e) { if (e.target && e.target.id === 'app-js') fallo(); }, true);
  setTimeout(function () { if (window.__ponentVivo !== true) fallo(); }, 15000);
})();
