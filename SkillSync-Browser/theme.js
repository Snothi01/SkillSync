// Applies the saved theme before first paint to avoid a flash. Kept as a file so the CSP can forbid inline scripts.
try { const t = localStorage.getItem('ss-theme'); if (t) document.documentElement.dataset.theme = t; } catch (e) { /* storage unavailable */ }
