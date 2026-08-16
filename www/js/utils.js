/* Utility Helpers for Changify v2 */

const showToast = (message, type = 'info') => {
  const container = document.getElementById('toast-container');
  if (!container) return;

  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  
  let icon = 'ℹ️';
  if (type === 'success') icon = '✅';
  if (type === 'error') icon = '❌';

  toast.innerHTML = `
    <span>${icon}</span>
    <span style="flex: 1;">${message}</span>
  `;

  container.appendChild(toast);

  // Auto remove after 3.5s
  setTimeout(() => {
    toast.classList.add('toast-exit');
    let removed = false;
    const removeFn = () => {
      if (!removed) {
        removed = true;
        toast.remove();
      }
    };
    toast.addEventListener('animationend', removeFn);
    setTimeout(removeFn, 400); // hard fallback
  }, 3500);
};

const escapeHTML = (str) => {
  if (!str) return '';
  return str.replace(/[&<>'"]/g, 
    tag => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      "'": '&#39;',
      '"': '&quot;'
    }[tag] || tag)
  );
};

const openModal = (modalId) => {
  const modal = document.getElementById(modalId);
  if (modal) {
    modal.classList.add('active');
    // Autofocus first input inside if present
    const firstInput = modal.querySelector('input');
    if (firstInput) firstInput.focus();
  }
};

const closeModal = (modalId) => {
  const modal = document.getElementById(modalId);
  if (modal) {
    modal.classList.remove('active');
    // Clear inputs inside
    const inputs = modal.querySelectorAll('input, textarea');
    inputs.forEach(i => i.value = '');
    const preview = modal.querySelector('[id$="-preview"]');
    if (preview) preview.style.display = 'none';
  }
};

// Global escape listener for modals
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    const activeModals = document.querySelectorAll('.modal-overlay.active');
    activeModals.forEach(m => closeModal(m.id));
  }
});
