// Ver index.html (013 T049, 015 T018).
(function () {
  try {
    var m = localStorage.getItem('licencias-modo-color');
    if (m === 'claro' || m === 'oscuro') {
      document.documentElement.setAttribute('data-coreui-theme', m === 'oscuro' ? 'dark' : 'light');
    }
  } catch (e) {}
})();
