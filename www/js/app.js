/* Main Coordinator & Router for Changify v2 */

document.addEventListener('DOMContentLoaded', async () => {
  // Bind bottom navigation tabs
  const navItems = document.querySelectorAll('.nav-item');
  navItems.forEach(item => {
    item.addEventListener('click', (e) => {
      e.preventDefault();
      const targetView = item.getAttribute('data-view');
      
      // Update nav active class
      navItems.forEach(nav => nav.classList.remove('active'));
      item.classList.add('active');
      
      showView(targetView);
    });
  });

  // Check user session
  const token = API.getToken();
  if (token) {
    try {
      showToast('Restoring session...', 'info');
      const data = await API.getMe();
      handleSuccessfulLogin(token, data.user);
    } catch (err) {
      // Token expired or invalid
      API.clearToken();
      showView('auth-view');
    }
  } else {
    showView('auth-view');
  }

  // Initialize Auth listeners
  initAuthModule();
  
  // Initialize general modal closures
  const closeNotif = document.getElementById('close-notif-modal');
  if (closeNotif) {
    closeNotif.onclick = () => closeModal('notifications-modal');
  }

  const closeReset = document.getElementById('close-reset-modal');
  if (closeReset) {
    closeReset.onclick = () => closeModal('password-reset-modal');
  }
});

// Central Router View Switcher
const showView = (viewId) => {
  // Hide all views
  const allViews = document.querySelectorAll('.view');
  allViews.forEach(v => v.classList.remove('active'));

  // Show target view
  const target = document.getElementById(viewId);
  if (target) {
    target.classList.add('active');
    
    // Trigger module-specific updates when switching view
    if (viewId === 'tasks-view') {
      initTasksModule();
    } else if (viewId === 'rewards-view') {
      initRewardsModule();
    } else if (viewId === 'growth-view') {
      initGrowthModule();
    } else if (viewId === 'profile-view') {
      initProfileModule();
    } else if (viewId === 'admin-view') {
      initAdminModule();
    }
  }

  // Header/Nav Visibility Control
  const header = document.getElementById('app-header');
  const nav = document.getElementById('app-nav');
  
  if (viewId === 'auth-view') {
    if (header) header.style.display = 'none';
    if (nav) nav.style.display = 'none';
  } else if (viewId === 'admin-view') {
    if (header) header.style.display = 'flex';
    if (nav) nav.style.display = 'none'; // Admin panel doesn't use bottom nav
  } else {
    if (header) header.style.display = 'flex';
    if (nav) nav.style.display = 'flex';
    initNotificationsModule(); // Check notification badges on view change
  }
};
