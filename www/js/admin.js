/* Admin Module for Changify v2 */

const initAdminModule = async () => {
  const adminLogoutBtn = document.getElementById('admin-logout-btn');
  if (adminLogoutBtn) {
    adminLogoutBtn.onclick = () => {
      if (confirm('Log out of admin session?')) {
        handleLogout();
      }
    };
  }

  // Refresh admin layouts
  await loadAndRenderAdminStats();
  await loadAndRenderAdminProofs();
  await loadAndRenderAdminUsers();
};

const loadAndRenderAdminStats = async () => {
  try {
    const stats = await API.adminGetStats();
    document.getElementById('admin-stats-users').textContent = stats.userCount;
    document.getElementById('admin-stats-tasks').textContent = stats.taskCount;
    document.getElementById('admin-stats-completions').textContent = stats.completionCount;
  } catch (err) {
    showToast('Failed to load system stats.', 'error');
  }
};

const loadAndRenderAdminProofs = async () => {
  const container = document.getElementById('admin-proofs-container');
  if (!container) return;

  container.innerHTML = '<p class="text-secondary" style="text-align: center; padding: 16px 0;">Loading proofs...</p>';

  try {
    const data = await API.adminGetPendingProofs();
    const list = data.pendingProofs;

    if (list.length === 0) {
      container.innerHTML = `
        <div class="empty-state" style="padding: 20px 0;">
          <span class="empty-state-icon">🎉</span>
          <h4 class="empty-state-title">No pending reviews</h4>
          <p class="empty-state-desc">All user task submissions are verified!</p>
        </div>
      `;
      return;
    }

    container.innerHTML = '';
    list.forEach(proof => {
      const card = document.createElement('div');
      card.className = 'card';
      card.style.padding = '16px';
      card.style.marginBottom = '8px';

      card.innerHTML = `
        <div style="display: flex; justify-content: space-between; align-items: start; margin-bottom: 8px;">
          <div>
            <h4 style="font-size: 14px; font-weight: 700;">${escapeHTML(proof.task_title)}</h4>
            <span style="font-size: 11px; color: var(--text-secondary);">User: ${escapeHTML(proof.user_email)}</span>
          </div>
          <div class="chip chip-accent" style="font-size: 11px;">+${proof.reward_credits || 50} cr</div>
        </div>
        
        ${proof.proof_url ? `
          <div style="width: 100%; height: 180px; border-radius: var(--radius-md); overflow: hidden; margin: 10px 0; border: 1px solid var(--glass-border);">
            <img src="${proof.proof_url}" style="width: 100%; height: 100%; object-fit: cover;">
          </div>
        ` : ''}
        
        <div style="display: flex; gap: 8px; margin-top: 12px;">
          <button class="btn btn-primary btn-sm approve-btn" style="flex: 1; background: var(--success);">Approve ✓</button>
          <button class="btn btn-danger btn-sm reject-btn" style="flex: 1;">Reject ✗</button>
        </div>
      `;

      card.querySelector('.approve-btn').onclick = async () => {
        try {
          await API.adminApproveProof(proof.id);
          showToast('Proof submission approved!', 'success');
          await loadAndRenderAdminProofs();
          await loadAndRenderAdminStats();
        } catch (err) {
          showToast(err.message, 'error');
        }
      };

      card.querySelector('.reject-btn').onclick = async () => {
        try {
          await API.adminRejectProof(proof.id);
          showToast('Proof submission rejected.', 'info');
          await loadAndRenderAdminProofs();
          await loadAndRenderAdminStats();
        } catch (err) {
          showToast(err.message, 'error');
        }
      };

      container.appendChild(card);
    });
  } catch (err) {
    container.innerHTML = `<p class="text-error" style="text-align: center; padding: 16px 0;">Failed to load: ${err.message}</p>`;
  }
};

const loadAndRenderAdminUsers = async () => {
  const container = document.getElementById('admin-users-container');
  if (!container) return;

  container.innerHTML = '<p class="text-secondary" style="text-align: center; padding: 16px 0;">Loading directory...</p>';

  try {
    const data = await API.adminGetUsers();
    const users = data.users;

    if (users.length === 0) {
      container.innerHTML = '<p class="text-secondary" style="text-align: center; padding: 16px 0;">No registered users.</p>';
      return;
    }

    container.innerHTML = '';
    users.forEach(user => {
      const card = document.createElement('div');
      card.className = 'card';
      card.style.padding = '16px';
      card.style.marginBottom = '8px';
      card.style.display = 'flex';
      card.style.justifyContent = 'space-between';
      card.style.alignItems = 'center';

      card.innerHTML = `
        <div>
          <div style="font-weight: 700; font-size: 14px;">${escapeHTML(user.name)}</div>
          <div style="font-size: 11px; color: var(--text-secondary); margin-top: 2px;">📧 ${escapeHTML(user.email)}</div>
          <div style="font-size: 11px; color: var(--text-secondary); margin-top: 4px;">
            <span>💰 Credits: <strong>${user.credits}</strong></span> • 
            <span>🔥 Streak: <strong>${user.streak}</strong></span>
          </div>
        </div>
        <div style="display: flex; flex-direction: column; gap: 4px;">
          <button class="btn btn-secondary btn-sm add-cr-btn" style="padding: 4px 10px; font-size: 11px; color: var(--success);">+100 Cr</button>
          <button class="btn btn-danger btn-sm del-user-btn" style="padding: 4px 10px; font-size: 11px;">Delete</button>
        </div>
      `;

      card.querySelector('.add-cr-btn').onclick = async () => {
        try {
          await API.adminAddCredits(user.id, 100);
          showToast(`Added 100 credits to ${user.name}!`, 'success');
          await loadAndRenderAdminUsers();
        } catch (err) {
          showToast(err.message, 'error');
        }
      };

      card.querySelector('.del-user-btn').onclick = async () => {
        if (confirm(`Are you sure you want to permanently delete user "${user.name}"?`)) {
          try {
            await API.adminDeleteUser(user.id);
            showToast(`Deleted user ${user.name}`, 'info');
            await loadAndRenderAdminUsers();
            await loadAndRenderAdminStats();
          } catch (err) {
            showToast(err.message, 'error');
          }
        }
      };

      container.appendChild(card);
    });
  } catch (err) {
    container.innerHTML = `<p class="text-error" style="text-align: center; padding: 16px 0;">Failed to load users: ${err.message}</p>`;
  }
};
