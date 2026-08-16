/* Growth Journal Module for Changify v2 */

const initGrowthModule = async () => {
  const saveBtn = document.getElementById('save-journal-btn');
  const moodOptions = document.querySelectorAll('.mood-option');
  const noteInput = document.getElementById('journal-note-input');
  const photoInput = document.getElementById('journal-photo-input');
  const photoBtn = document.getElementById('journal-photo-btn');
  const photoPreview = document.getElementById('journal-photo-preview');
  const removePhotoBtn = document.getElementById('remove-journal-photo');

  let selectedMood = '😊';

  // Load and render history
  await loadAndRenderGrowthLogs();

  // Bind Mood Selection
  moodOptions.forEach(opt => {
    opt.onclick = () => {
      moodOptions.forEach(o => o.classList.remove('selected'));
      opt.classList.add('selected');
      selectedMood = opt.getAttribute('data-mood');
    };
  });

  // Bind Photo Actions
  if (photoBtn && photoInput) {
    photoBtn.onclick = () => photoInput.click();
    photoInput.onchange = (e) => {
      const file = e.target.files[0];
      if (!file) return;

      const reader = new FileReader();
      reader.onload = (event) => {
        const base64Data = event.target.result;
        photoPreview.querySelector('img').src = base64Data;
        photoPreview.style.display = 'block';
        photoBtn.textContent = '📸 Change Photo';
      };
      reader.readAsDataURL(file);
    };
  }

  if (removePhotoBtn) {
    removePhotoBtn.onclick = () => {
      photoInput.value = '';
      photoPreview.querySelector('img').src = '';
      photoPreview.style.display = 'none';
      photoBtn.textContent = '📸 Add Progress Photo';
    };
  }

  // Bind Submission
  if (saveBtn) {
    saveBtn.onclick = async () => {
      const note = noteInput.value.trim();
      const photoUrl = photoPreview.querySelector('img').src || '';
      const entryDate = new Date().toISOString().split('T')[0];

      if (!note && !photoUrl) {
        showToast('Please add a note or a photo for your growth log.', 'error');
        return;
      }

      try {
        await API.createGrowthLog({
          entryDate,
          mood: selectedMood,
          note,
          photoUrl
        });

        showToast('Growth log saved!', 'success');
        
        // Reset Inputs
        noteInput.value = '';
        if (removePhotoBtn) removePhotoBtn.click();
        moodOptions.forEach(o => o.classList.remove('selected'));
        document.querySelector('.mood-option[data-mood="😊"]').classList.add('selected');
        selectedMood = '😊';

        await loadAndRenderGrowthLogs();
      } catch (err) {
        showToast(err.message, 'error');
      }
    };
  }
};

const loadAndRenderGrowthLogs = async () => {
  const container = document.getElementById('journal-list-container');
  if (!container) return;

  container.innerHTML = '<p class="text-secondary" style="text-align: center; padding: 24px 0;">Loading journal...</p>';

  try {
    const data = await API.getGrowthLogs();
    const logs = data.logs;

    if (logs.length === 0) {
      container.innerHTML = `
        <div class="empty-state">
          <span class="empty-state-icon">📓</span>
          <h3 class="empty-state-title">Your journal is empty</h3>
          <p class="empty-state-desc">Reflect on your achievements and habits by saving your first entry today.</p>
        </div>
      `;
      return;
    }

    container.innerHTML = '';
    logs.forEach(log => {
      const card = document.createElement('div');
      card.className = 'card journal-card';
      
      const dateFormatted = new Date(log.entry_date).toLocaleDateString('en-US', {
        weekday: 'short', month: 'short', day: 'numeric', year: 'numeric'
      });

      card.innerHTML = `
        <div class="journal-header">
          <span class="journal-mood">${log.mood || '😊'}</span>
          <span class="journal-date">${dateFormatted}</span>
        </div>
        ${log.note ? `<p class="journal-note">${escapeHTML(log.note)}</p>` : ''}
        ${log.photo_url ? `<img class="journal-photo" src="${log.photo_url}">` : ''}
        <div style="display: flex; justify-content: flex-end; margin-top: 12px;">
          <button class="btn btn-ghost btn-sm delete-log-btn" style="color: var(--error); padding: 4px 8px;">Delete Entry</button>
        </div>
      `;

      card.querySelector('.delete-log-btn').onclick = async () => {
        if (confirm('Are you sure you want to delete this journal entry?')) {
          try {
            await API.deleteGrowthLog(log.id);
            showToast('Journal entry deleted.', 'info');
            await loadAndRenderGrowthLogs();
          } catch (err) {
            showToast(err.message, 'error');
          }
        }
      };

      container.appendChild(card);
    });
  } catch (err) {
    container.innerHTML = `<p class="text-error" style="text-align: center; padding: 24px 0;">Failed to load logs: ${err.message}</p>`;
  }
};
