/**
 * main.js — SubWise client-side utilities
 * - Sidebar mobile toggle
 * - Toast notifications
 * - Global helpers
 */

(function () {
  'use strict';

  // ── Sidebar toggle ───────────────────────────────────────────────────────
  const sidebar  = document.getElementById('sidebar');
  const overlay  = document.getElementById('sidebarOverlay');
  // Toggle button is inside the topbar
  const toggleBtn = document.getElementById('sidebarToggle');

  function openSidebar() {
    if (!sidebar) return;
    sidebar.classList.add('mobile-open');
    if (overlay) overlay.classList.add('active');
    document.body.style.overflow = 'hidden';
  }

  function closeSidebar() {
    if (!sidebar) return;
    sidebar.classList.remove('mobile-open');
    if (overlay) overlay.classList.remove('active');
    document.body.style.overflow = '';
  }

  if (toggleBtn) {
    toggleBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      sidebar && sidebar.classList.contains('mobile-open') ? closeSidebar() : openSidebar();
    });
  }

  if (overlay) {
    overlay.addEventListener('click', closeSidebar);
  }

  // Close sidebar when a nav link is clicked (mobile)
  if (sidebar) {
    sidebar.querySelectorAll('a').forEach(link => {
      link.addEventListener('click', () => {
        if (window.innerWidth <= 768) closeSidebar();
      });
    });
  }

  // ── Toast notifications ──────────────────────────────────────────────────
  const TOAST_ICONS = {
    success: 'fa-check-circle',
    error:   'fa-exclamation-circle',
    warning: 'fa-exclamation-triangle',
    info:    'fa-info-circle',
  };

  window.showToast = function (message, type = 'success', duration = 3500) {
    // Remove any existing toast
    document.querySelectorAll('.toast-notification').forEach(t => t.remove());

    const toast = document.createElement('div');
    toast.className = 'toast-notification toast--' + type;
    toast.innerHTML = '<i class="fas ' + (TOAST_ICONS[type] || TOAST_ICONS.info) + '"></i> ' + message;
    document.body.appendChild(toast);

    setTimeout(() => {
      toast.style.transition = 'opacity 0.4s ease, transform 0.4s ease';
      toast.style.opacity    = '0';
      toast.style.transform  = 'translateY(12px)';
      setTimeout(() => toast.remove(), 400);
    }, duration);
  };

})();
