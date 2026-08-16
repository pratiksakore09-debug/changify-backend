/* Notifications Center Module for Changify v2 */

const initNotificationsModule = () => {
  const notifHeaderBtn = document.getElementById('header-notif-btn');
  const closeNotifBtn = document.getElementById('close-notif-modal');
  const readAllBtn = document.getElementById('notif-read-all-btn');
  const clearBtn = document.getElementById('notif-clear-btn');

  if (notifHeaderBtn) {
    notifHeaderBtn.onclick = () => {
      openModal('notifications-modal');
      loadAndRenderNotifications();
    };
  }

  if (closeNotifBtn) {
    closeNotifBtn.onclick = () => closeModal('notifications-modal');
  }

  if (readAllBtn) {
    readAllBtn.onclick = async () => {
      try {
        await API.readAllNotifications();
        showToast('All notifications marked read.', 'success');
        await loadAndRenderNotifications();
      } catch (err) {
        showToast(err.message, 'error');
      }
    };
  }

  if (clearBtn) {
    clearBtn.onclick = async () => {
      if (confirm('Are you sure you want to clear all notifications?')) {
        try {
          await API.clearNotifications();
          showToast('Notifications cleared.', 'info');
          await loadAndRenderNotifications();
        } catch (err) {
          showToast(err.message, 'error');
        }
      }
    };
  }
  
  // Check unread count on startup
  checkUnreadNotificationsBadge();
};

const checkUnreadNotificationsBadge = async () => {
  const badge = document.getElementById('notif-badge');
  if (!badge) return;

  try {
    const data = await API.getNotifications();
    const unread = data.notifications.filter(n => n.is_read === 0).length;
    badge.style.display = unread > 0 ? 'block' : 'none';
  } catch (err) {
    // Fail silently on background check
  }
};

const loadAndRenderNotifications = async () => {
  const container = document.getElementById('notifications-list-container');
  if (!container) return;

  container.innerHTML = '<p class="text-secondary" style="text-align: center; padding: 20px 0;">Loading alerts...</p>';

  try {
    const data = await API.getNotifications();
    const list = data.notifications;

    // Update unread count badge in header
    const badge = document.getElementById('notif-badge');
    const unreadCount = list.filter(n => n.is_read === 0).length;
    if (badge) badge.style.display = unreadCount > 0 ? 'block' : 'none';

    if (list.length === 0) {
      container.innerHTML = '<p class="text-secondary" style="text-align: center; padding: 20px 0; font-size: 13px;">No notifications yet.</p>';
      return;
    }

    container.innerHTML = '';
    list.forEach(item => {
      const card = document.createElement('div');
      card.className = `card notif-card ${item.is_read === 0 ? 'unread' : ''}`;
      
      const dateFormatted = new Date(item.created_at).toLocaleString();

      card.innerHTML = `
        <div class="notif-title">${escapeHTML(item.title)}</div>
        <div class="notif-message">${escapeHTML(item.message)}</div>
        <div class="notif-time">${dateFormatted}</div>
      `;
      container.appendChild(card);
    });
  } catch (err) {
    container.innerHTML = `<p class="text-error" style="text-align: center; padding: 20px 0;">Failed to load: ${err.message}</p>`;
  }
};
