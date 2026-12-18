
(function(){try{
  var t=localStorage.getItem('snbld_theme')||'dark';
  var d=t==='dark'||(t==='auto'&&window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.setAttribute('data-theme',d?'dark':'light');
}catch(e){}})();
