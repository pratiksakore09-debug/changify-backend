/* Tasks Module for Changify v2 */

const initTasksModule = async () => {
  const fab = document.getElementById('add-task-fab');
  const closeBtn = document.getElementById('close-add-task-modal');
  const cancelBtn = document.getElementById('cancel-add-task-btn');
  const addForm = document.getElementById('add-task-form');
  const proofCloseBtn = document.getElementById('close-proof-modal');
  const proofForm = document.getElementById('proof-form');
  const proofPhotoBtn = document.getElementById('proof-photo-btn');
  const proofPhotoFile = document.getElementById('proof-photo-file');
  const proofPreview = document.getElementById('proof-photo-preview');

  // Load welcome header details
  if (window.CurrentUser) {
    document.getElementById('welcome-name').textContent = `Hello, ${window.CurrentUser.name}!`;
    const options = { weekday: 'long', month: 'short', day: 'numeric' };
    document.getElementById('welcome-date').textContent = `Today is ${new Date().toLocaleDateString('en-US', options)}`;
    
    // Update Stats Display
    updateDashboardStats(window.CurrentUser);
  }

  // Fetch and render habits
  await loadAndRenderTasks();

  // Bind Create Task Dialog Triggers
  if (fab) fab.onclick = () => openModal('add-task-modal');
  if (closeBtn) closeBtn.onclick = () => closeModal('add-task-modal');
  if (cancelBtn) cancelBtn.onclick = () => closeModal('add-task-modal');

  if (addForm) {
    addForm.onsubmit = async (e) => {
      e.preventDefault();
      const title = document.getElementById('task-title-input').value.trim();
      const category = document.getElementById('task-category-select').value;
      const scheduleTime = document.getElementById('task-time-input').value;
      const durationMinutes = parseInt(document.getElementById('task-duration-input').value, 10);
      const requiresProof = document.getElementById('task-proof-select').value === '1';

      try {
        await API.createTask({
          title, category, scheduleTime, durationMinutes, requiresProof
        });
        showToast('Habit created successfully!', 'success');
        closeModal('add-task-modal');
        await loadAndRenderTasks();
      } catch (err) {
        showToast(err.message, 'error');
      }
    };
  }

  // Bind Proof Dialog Triggers
  if (proofCloseBtn) proofCloseBtn.onclick = () => closeModal('proof-modal');

  if (proofPhotoBtn && proofPhotoFile) {
    proofPhotoBtn.onclick = () => proofPhotoFile.click();
    proofPhotoFile.onchange = (e) => {
      const file = e.target.files[0];
      if (!file) return;

      const reader = new FileReader();
      reader.onload = (event) => {
        const base64Data = event.target.result;
        proofPreview.querySelector('img').src = base64Data;
        proofPreview.style.display = 'block';
      };
      reader.readAsDataURL(file);
    };
  }

  if (proofForm) {
    proofForm.onsubmit = async (e) => {
      e.preventDefault();
      const taskId = document.getElementById('proof-task-id').value;
      const imgPreview = proofPreview.querySelector('img').src;

      if (!imgPreview) {
        showToast('Please capture/choose a photo first.', 'error');
        return;
      }

      try {
        const data = await API.completeTask(taskId, {
          proofUrl: imgPreview,
          proofType: 'photo'
        });
        showToast('Proof submitted for review!', 'success');
        closeModal('proof-modal');
        await loadAndRenderTasks();
      } catch (err) {
        showToast(err.message, 'error');
      }
    };
  }
};

const updateDashboardStats = (user) => {
  document.getElementById('stats-credits').textContent = user.credits || 0;
  document.getElementById('stats-level').textContent = user.level || 1;
  document.getElementById('stats-xp').textContent = user.xp || 0;
  
  // Level Progress calculations
  const currentLevel = user.level || 1;
  const currentXp = user.xp || 0;
  const xpNeeded = currentLevel * 200;
  const progressPercent = Math.min((currentXp / xpNeeded) * 100, 100);

  document.getElementById('progress-current-level').textContent = currentLevel;
  document.getElementById('progress-xp-text').textContent = `${currentXp} / ${xpNeeded} XP`;
  document.getElementById('level-progress-fill').style.width = `${progressPercent}%`;
};

const loadAndRenderTasks = async () => {
  const container = document.getElementById('task-list-container');
  if (!container) return;

  container.innerHTML = '<p class="text-secondary" style="text-align: center; margin-top: 24px;">Loading habits...</p>';

  try {
    const data = await API.getTasks();
    const tasks = data.tasks;

    if (tasks.length === 0) {
      container.innerHTML = `
        <div class="empty-state">
          <span class="empty-state-icon">📝</span>
          <h3 class="empty-state-title">No habits created yet</h3>
          <p class="empty-state-desc">Tap the + button below to create your first habit tracker.</p>
        </div>
      `;
      return;
    }

    container.innerHTML = '';
    tasks.forEach(task => {
      const card = document.createElement('div');
      
      const isCompleted = task.completed_date !== null;
      card.className = `task-card ${isCompleted ? 'completed' : ''}`;
      
      // Determine category symbol
      let iconSymbol = '🌱';
      let catClass = 'cat-health';
      switch (task.category) {
        case 'Health': iconSymbol = '❤️'; catClass = 'cat-health'; break;
        case 'Fitness': iconSymbol = '🏃'; catClass = 'cat-fitness'; break;
        case 'Learning': iconSymbol = '📚'; catClass = 'cat-learning'; break;
        case 'Work': iconSymbol = '💼'; catClass = 'cat-work'; break;
        case 'Creativity': iconSymbol = '🎨'; catClass = 'cat-creativity'; break;
        case 'Social': iconSymbol = '👥'; catClass = 'cat-social'; break;
      }

      const isPendingVerification = task.completion_status === 'pending';

      card.innerHTML = `
        <div class="task-icon ${catClass}">${iconSymbol}</div>
        <div class="task-info">
          <div class="task-title">${escapeHTML(task.title)}</div>
          <div class="task-meta">
            <span>⏰ ${task.schedule_time}</span>
            <span>⏱️ ${task.duration_minutes}m</span>
            ${task.requires_proof ? '<span>📸 Proof Required</span>' : ''}
          </div>
        </div>
        <div class="task-reward">+${task.reward_credits} cr</div>
        <div class="task-checkbox ${isCompleted ? 'checked' : ''} ${isPendingVerification ? 'pending' : ''}">
          ${isPendingVerification ? '⏳' : (isCompleted ? '✓' : '')}
        </div>
      `;

      // Handle Task completion interaction
      const checkbox = card.querySelector('.task-checkbox');
      checkbox.addEventListener('click', (e) => {
        e.stopPropagation();
        if (isCompleted || isPendingVerification) return;
        handleTaskCompletion(task);
      });

      // Handle Task deletion / edit trigger
      card.addEventListener('click', () => {
        if (confirm(`Do you want to delete the habit "${task.title}"?`)) {
          handleTaskDeletion(task.id);
        }
      });

      container.appendChild(card);
    });
  } catch (err) {
    container.innerHTML = `<p class="text-error" style="text-align: center; margin-top: 24px;">Failed to load tasks: ${err.message}</p>`;
  }
};

const handleTaskCompletion = async (task) => {
  if (task.requires_proof) {
    document.getElementById('proof-task-id').value = task.id;
    openModal('proof-modal');
  } else {
    try {
      const data = await API.completeTask(task.id);
      showToast('Habit completed! XP and Credits earned.', 'success');
      
      // Update session stats
      window.CurrentUser = data.user;
      updateDashboardStats(data.user);
      document.getElementById('header-streak-count').textContent = data.user.streak || 0;

      // Spawn celebratory particles
      spawnParticles();
      
      await loadAndRenderTasks();
    } catch (err) {
      showToast(err.message, 'error');
    }
  }
};

const handleTaskDeletion = async (id) => {
  try {
    await API.deleteTask(id);
    showToast('Habit deleted.', 'info');
    await loadAndRenderTasks();
  } catch (err) {
    showToast(err.message, 'error');
  }
};

// Spawn gorgeous particle celebration effects!
const spawnParticles = () => {
  for (let i = 0; i < 20; i++) {
    const particle = document.createElement('div');
    particle.style.position = 'fixed';
    particle.style.left = '50%';
    particle.style.top = '50%';
    particle.style.fontSize = '24px';
    particle.style.pointerEvents = 'none';
    particle.style.zIndex = '99999';
    particle.textContent = ['🎉', '✨', '⚡', '🔥', '🏆', '⭐'][Math.floor(Math.random() * 6)];
    
    const angle = Math.random() * Math.PI * 2;
    const distance = 50 + Math.random() * 150;
    const x = Math.cos(angle) * distance;
    const y = Math.sin(angle) * distance;

    particle.animate([
      { transform: 'translate(0, 0) scale(0)', opacity: 1 },
      { transform: `translate(${x}px, ${y}px) scale(1.2)`, opacity: 0.8 },
      { transform: `translate(${x}px, ${y + 50}px) scale(0)`, opacity: 0 }
    ], {
      duration: 800 + Math.random() * 400,
      easing: 'cubic-bezier(0.25, 1, 0.5, 1)',
      fill: 'forwards'
    });

    document.body.appendChild(particle);
    setTimeout(() => particle.remove(), 1200);
  }
};
