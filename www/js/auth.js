/* Authentication Module for Changify v2 */

const initAuthModule = () => {
  const modeToggle = document.getElementById('auth-mode-toggle');
  const authModeInput = document.getElementById('auth-mode');
  const authSubmitBtn = document.getElementById('auth-submit-btn');
  const authTitle = document.getElementById('auth-view-title');
  const authSubtitle = document.getElementById('auth-view-subtitle');
  const togglePassword = document.getElementById('toggle-password');
  const passwordInput = document.getElementById('auth-password');
  const forgotPasswordLink = document.getElementById('forgot-password-link');
  const closeResetBtn = document.getElementById('close-reset-modal');
  const resetForm = document.getElementById('reset-pwd-form');

  // Toggle Password Visibility
  if (togglePassword && passwordInput) {
    togglePassword.addEventListener('click', () => {
      const isPwd = passwordInput.type === 'password';
      passwordInput.type = isPwd ? 'text' : 'password';
      togglePassword.textContent = isPwd ? '🙈' : '👁️';
    });
  }

  // Toggle Auth Mode (Sign In / Sign Up)
  if (modeToggle) {
    modeToggle.addEventListener('click', () => {
      const isSignIn = authModeInput.value === 'signin';
      authModeInput.value = isSignIn ? 'signup' : 'signin';
      
      const signupFields = document.querySelectorAll('.signup-only');
      signupFields.forEach(el => el.style.display = isSignIn ? 'block' : 'none');
      
      authSubmitBtn.textContent = isSignIn ? 'Create Account' : 'Sign In';
      authTitle.textContent = isSignIn ? 'Create Account' : 'Welcome back';
      authSubtitle.textContent = isSignIn ? 'Join us to start building healthy habits' : 'Log in to continue your growth journey';
      
      modeToggle.textContent = isSignIn ? 'Sign In' : 'Sign Up';
      document.getElementById('auth-toggle-container').firstChild.textContent = isSignIn ? 'Already have an account?' : 'New to Changify?';
    });
  }

  // Forgot Password
  if (forgotPasswordLink) {
    forgotPasswordLink.addEventListener('click', (e) => {
      e.preventDefault();
      openModal('password-reset-modal');
    });
  }

  if (closeResetBtn) {
    closeResetBtn.addEventListener('click', () => closeModal('password-reset-modal'));
  }

  if (resetForm) {
    resetForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const email = document.getElementById('reset-email-input').value.trim();
      const newPassword = document.getElementById('reset-new-password').value;

      try {
        await API.resetPassword({ email, newPassword });
        showToast('Password reset successful! You can login now.', 'success');
        closeModal('password-reset-modal');
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  }

  // Auth Form Submit
  const authForm = document.getElementById('auth-form');
  if (authForm) {
    authForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const mode = authModeInput.value;
      const email = document.getElementById('auth-email').value.trim();
      const password = passwordInput.value;
      const role = document.getElementById('auth-role').value;

      // Prevent duplicate submissions
      if (authSubmitBtn.disabled) return;
      authSubmitBtn.disabled = true;
      const originalText = authSubmitBtn.textContent;
      authSubmitBtn.textContent = mode === 'signup' ? 'Registering...' : 'Signing In...';

      try {
        if (mode === 'signup') {
          const name = document.getElementById('auth-name').value.trim();
          const mobile = document.getElementById('auth-mobile').value.trim();
          const ageGroup = document.getElementById('auth-age-group').value;

          const data = await API.register({ email, name, password, ageGroup, mobile });
          showToast('Account registered successfully!', 'success');
          handleSuccessfulLogin(data.token, data.user);
        } else {
          const data = await API.login({ email, password });
          showToast('Signed in successfully!', 'success');
          // If login requested admin role but user is not admin, handle error
          if (role === 'admin' && data.user.role !== 'admin') {
            showToast('Authorization denied. User is not an administrator.', 'error');
            authSubmitBtn.disabled = false;
            authSubmitBtn.textContent = originalText;
            return;
          }
          
          // Force set role in session if admin logs in
          if (role === 'admin') {
            data.user.role = 'admin';
          }
          
          handleSuccessfulLogin(data.token, data.user);
        }
      } catch (err) {
        showToast(err.message, 'error');
        authSubmitBtn.disabled = false;
        authSubmitBtn.textContent = originalText;
      }
    });
  }
};

const handleSuccessfulLogin = (token, user) => {
  API.setToken(token);
  window.CurrentUser = user;
  
  // Hide Auth view, show header & app nav
  document.getElementById('auth-view').classList.remove('active');
  document.getElementById('app-header').style.display = 'flex';
  
  if (user.role === 'admin') {
    document.getElementById('app-nav').style.display = 'none';
    showView('admin-view');
    initAdminModule();
  } else {
    document.getElementById('app-nav').style.display = 'flex';
    document.getElementById('header-streak-count').textContent = user.streak || 0;
    
    // Apply theme
    applyThemeStyle(user.theme || 'dark');
    
    showView('tasks-view');
    initTasksModule();
  }
};

const handleLogout = () => {
  API.clearToken();
  window.CurrentUser = null;
  
  // Reset navigation states
  document.querySelectorAll('.nav-item').forEach(item => item.classList.remove('active'));
  document.querySelector('.nav-item[data-view="tasks-view"]').classList.add('active');
  
  // Clear forms
  const authForm = document.getElementById('auth-form');
  if (authForm) authForm.reset();

  document.getElementById('app-header').style.display = 'none';
  document.getElementById('app-nav').style.display = 'none';
  
  // Show auth view
  document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
  document.getElementById('auth-view').classList.add('active');
  showToast('Logged out successfully.', 'info');
};

const applyThemeStyle = (theme) => {
  if (theme === 'light') {
    document.body.classList.add('light-theme');
  } else {
    document.body.classList.remove('light-theme');
  }
};
