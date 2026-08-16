/* Rewards Module for Changify v2 */

const initRewardsModule = async () => {
  const withdrawUpiBtn = document.getElementById('withdraw-upi-btn');
  const closeWithdrawBtn = document.getElementById('close-withdraw-modal');
  const withdrawForm = document.getElementById('withdraw-form');

  if (window.CurrentUser) {
    document.getElementById('rewards-credit-balance').textContent = window.CurrentUser.credits || 0;
  }

  // Load and render rewards list
  await loadAndRenderRewards();

  // Bind Withdraw UPI Modal events
  if (withdrawUpiBtn) {
    withdrawUpiBtn.onclick = () => openModal('withdraw-modal');
  }

  if (closeWithdrawBtn) {
    closeWithdrawBtn.onclick = () => closeModal('withdraw-modal');
  }

  if (withdrawForm) {
    withdrawForm.onsubmit = async (e) => {
      e.preventDefault();
      const amount = parseInt(document.getElementById('withdraw-amount-input').value, 10);
      const upiId = document.getElementById('withdraw-upi-input').value.trim();

      if (!amount || amount < 500) {
        showToast('Minimum withdrawal is 500 credits.', 'error');
        return;
      }

      if (window.CurrentUser && window.CurrentUser.credits < amount) {
        showToast('Insufficient credits available.', 'error');
        return;
      }

      try {
        const data = await API.withdrawUPI({ amount, upiId });
        showToast('Withdrawal request submitted!', 'success');
        
        window.CurrentUser = data.user;
        document.getElementById('rewards-credit-balance').textContent = data.user.credits || 0;
        
        closeModal('withdraw-modal');
      } catch (err) {
        showToast(err.message, 'error');
      }
    };
  }
};

const loadAndRenderRewards = async () => {
  const container = document.getElementById('rewards-grid-container');
  if (!container) return;

  container.innerHTML = '<p class="text-secondary" style="grid-column: 1/-1; text-align: center; padding: 24px 0;">Loading rewards...</p>';

  try {
    const data = await API.getRewards();
    const rewards = data.rewards;

    if (rewards.length === 0) {
      container.innerHTML = '<p class="text-secondary" style="grid-column: 1/-1; text-align: center; padding: 24px 0;">No active store rewards.</p>';
      return;
    }

    container.innerHTML = '';
    rewards.forEach(reward => {
      const card = document.createElement('div');
      card.className = 'card reward-card';
      
      card.innerHTML = `
        <span class="reward-icon">${reward.icon || '🎁'}</span>
        <div class="reward-title">${escapeHTML(reward.title)}</div>
        <div class="reward-cost">🪙 ${reward.cost_credits} cr</div>
        <p class="text-secondary text-xs" style="margin-top: 6px; line-height: 1.3;">${escapeHTML(reward.description || '')}</p>
      `;

      card.addEventListener('click', () => {
        handleRewardRedemption(reward);
      });

      container.appendChild(card);
    });
  } catch (err) {
    container.innerHTML = `<p class="text-error" style="grid-column: 1/-1; text-align: center; padding: 24px 0;">Failed to load rewards: ${err.message}</p>`;
  }
};

const handleRewardRedemption = async (reward) => {
  if (window.CurrentUser && window.CurrentUser.credits < reward.cost_credits) {
    showToast('Insufficient credits available to purchase this reward.', 'error');
    return;
  }

  if (confirm(`Do you want to purchase "${reward.title}" for ${reward.cost_credits} credits?`)) {
    try {
      const data = await API.purchaseReward(reward.id);
      showToast(`Successfully purchased ${reward.title}!`, 'success');
      
      window.CurrentUser = data.user;
      document.getElementById('rewards-credit-balance').textContent = data.user.credits || 0;
    } catch (err) {
      showToast(err.message, 'error');
    }
  }
};
