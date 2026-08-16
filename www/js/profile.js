/* Profile & Settings Module for Changify v2 */

const initProfileModule = () => {
  const themeToggle = document.getElementById('setting-theme-toggle');
  const exportDataBtn = document.getElementById('setting-export-data');
  const changePasswordBtn = document.getElementById('setting-change-password');
  const deleteAccountBtn = document.getElementById('setting-delete-account');
  const logoutBtn = document.getElementById('logout-btn');
  const avatarUploadFile = document.getElementById('avatar-upload-file');

  // Load user profile details
  if (window.CurrentUser) {
    document.getElementById('profile-display-name').textContent = window.CurrentUser.name;
    document.getElementById('profile-display-email').textContent = window.CurrentUser.email;
    if (window.CurrentUser.avatar) {
      document.getElementById('profile-avatar-img').src = window.CurrentUser.avatar;
      document.getElementById('user-avatar-img').src = window.CurrentUser.avatar;
    }
  }

  // Theme preference toggle
  if (themeToggle) {
    themeToggle.onclick = async () => {
      const isCurrentlyLight = document.body.classList.contains('light-theme');
      const targetTheme = isCurrentlyLight ? 'dark' : 'light';
      
      try {
        await API.updateTheme(targetTheme);
        applyThemeStyle(targetTheme);
        if (window.CurrentUser) window.CurrentUser.theme = targetTheme;
        showToast(`Theme switched to ${targetTheme} mode!`, 'success');
      } catch (err) {
        showToast(err.message, 'error');
      }
    };
  }

  // Export User data
  if (exportDataBtn) {
    exportDataBtn.onclick = async () => {
      try {
        const data = await API.exportUserData();
        const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(data, null, 2));
        const downloadAnchor = document.createElement('a');
        downloadAnchor.setAttribute("href", dataStr);
        downloadAnchor.setAttribute("download", `changify_v2_backup_${window.CurrentUser.id}.json`);
        document.body.appendChild(downloadAnchor);
        downloadAnchor.click();
        downloadAnchor.remove();
        showToast('JSON backup download started!', 'success');
      } catch (err) {
        showToast(err.message, 'error');
      }
    };
  }

  // Change Password
  if (changePasswordBtn) {
    changePasswordBtn.onclick = () => openModal('change-pwd-modal');
  }

  const closeChangePwdBtn = document.getElementById('close-change-pwd-modal');
  if (closeChangePwdBtn) closeChangePwdBtn.onclick = () => closeModal('change-pwd-modal');

  const changePwdForm = document.getElementById('change-pwd-form');
  if (changePwdForm) {
    changePwdForm.onsubmit = async (e) => {
      e.preventDefault();
      const oldPassword = document.getElementById('old-pwd-input').value;
      const newPassword = document.getElementById('new-pwd-input').value;

      try {
        await API.changePassword({ oldPassword, newPassword });
        showToast('Password changed successfully!', 'success');
        closeModal('change-pwd-modal');
      } catch (err) {
        showToast(err.message, 'error');
      }
    };
  }

  // Delete Account
  if (deleteAccountBtn) {
    deleteAccountBtn.onclick = () => openModal('delete-account-modal');
  }

  const closeDeleteBtn = document.getElementById('close-delete-modal');
  if (closeDeleteBtn) closeDeleteBtn.onclick = () => closeModal('delete-account-modal');

  const deleteAccountForm = document.getElementById('delete-account-form');
  if (deleteAccountForm) {
    deleteAccountForm.onsubmit = async (e) => {
      e.preventDefault();
      const password = document.getElementById('delete-pwd-input').value;

      if (confirm('CRITICAL WARNING: Are you absolutely sure you want to permanently delete your account? This cannot be undone!')) {
        try {
          await API.deleteAccount(password);
          showToast('Account permanently deleted.', 'info');
          closeModal('delete-account-modal');
          handleLogout();
        } catch (err) {
          showToast(err.message, 'error');
        }
      }
    };
  }

  // Avatar Upload
  if (avatarUploadFile) {
    avatarUploadFile.onchange = (e) => {
      const file = e.target.files[0];
      if (!file) return;

      const reader = new FileReader();
      reader.onload = async (event) => {
        const base64Data = event.target.result;
        try {
          const data = await API.updateAvatar(base64Data);
          showToast('Profile photo updated!', 'success');
          
          window.CurrentUser = data.user;
          document.getElementById('profile-avatar-img').src = base64Data;
          document.getElementById('user-avatar-img').src = base64Data;
        } catch (err) {
          showToast(err.message, 'error');
        }
      };
      reader.readAsDataURL(file);
    };
  }

  // Logout session
  if (logoutBtn) {
    logoutBtn.onclick = () => {
      if (confirm('Log out of this session?')) {
        handleLogout();
      }
    };
  }
};
