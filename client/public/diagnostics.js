// Shows a readable message instead of a blank white page if the app fails to start.
(function () {
  function show(msg) {
    var r = document.getElementById('root');
    if (!r || r.children.length) return;
    r.innerHTML = '<div style="font-family:system-ui,sans-serif;max-width:640px;margin:10vh auto;padding:0 1rem;color:#fdf3e6">' +
      '<h2>The page failed to load</h2><p>Please copy the message below and send it to your developer.</p>' +
      '<pre style="white-space:pre-wrap;background:#141414;color:#fdf3e6;padding:1rem;border-radius:8px"></pre></div>';
    r.querySelector('pre').textContent = msg;
  }
  window.addEventListener('error', function (e) { show((e.message || 'Error') + (e.filename ? '\n' + e.filename + ':' + e.lineno : '')); });
  window.addEventListener('unhandledrejection', function (e) { show('Unhandled error: ' + ((e.reason && e.reason.message) || e.reason)); });
  setTimeout(function () {
    show('Nothing appeared after 5 seconds.\n\n1) Press F12 and open the Console tab to see the error.\n2) Check the terminal running "npm run dev" for red error text.\n3) Make sure you opened http://localhost:5173');
  }, 5000);
})();
