const express = require('express');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('./db');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = 'changify_v2_jwt_secret_2026';

app.use(cors());
app.use(express.json({ limit: '10mb' }));

// Serve frontend build if present
app.use(express.static(path.join(__dirname, '../www')));

// --- Authentication Middleware ---
const authenticateToken = async (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];
  
  if (!token) return res.status(401).json({ error: 'Access token missing' });

  jwt.verify(token, JWT_SECRET, (err, decoded) => {
    if (err) return res.status(403).json({ error: 'Invalid or expired token' });
    req.user = decoded;
    next();
  });
};

// --- Helper: Check and Award Level-up & Badges ---
const checkBadgeAccomplishment = async (userId) => {
  try {
    const user = await db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
    if (!user) return;

    const badges = await db.prepare('SELECT * FROM badges').all();
    const earnedBadgeIds = (await db.prepare('SELECT badge_id FROM user_badges WHERE user_id = ?').all(userId)).map(b => b.badge_id);

    const taskCount = (await db.prepare('SELECT COUNT(*) as count FROM task_completions WHERE user_id = ?').get(userId)).count;

    for (const badge of badges) {
      if (earnedBadgeIds.includes(badge.id)) continue;

      let meetsRequirement = false;

      if (badge.requirement_type === 'tasks' && taskCount >= badge.requirement_value) {
        meetsRequirement = true;
      } else if (badge.requirement_type === 'streak' && user.streak >= badge.requirement_value) {
        meetsRequirement = true;
      } else if (badge.requirement_type.startsWith('category_')) {
        const category = badge.category;
        const count = db.prepare(`
          SELECT COUNT(*) as count FROM task_completions tc
          JOIN tasks t ON tc.task_id = t.id
          WHERE tc.user_id = ? AND t.category = ?
        `).get(userId, category).count;
        if (count >= badge.requirement_value) {
          meetsRequirement = true;
        }
      }

      if (meetsRequirement) {
        db.prepare('INSERT OR IGNORE INTO user_badges (user_id, badge_id) VALUES (?, ?)').run(userId, badge.id);
        db.prepare('INSERT INTO notifications (user_id, title, message, type) VALUES (?, ?, ?, ?)')
          .run(userId, '🏆 Badge Unlocked!', `You earned the "${badge.name}" badge!`, 'achievement');
      }
    }
  } catch (err) {
    console.error('Error awarding badges:', err);
  }
};

// --- AUTH ENDPOINTS ---
app.post('/api/auth/register', async (req, res) => {
  const { email, name, password, ageGroup, mobile } = req.body;
  if (!email || !name || !password) {
    return res.status(400).json({ error: 'Email, Name and Password are required' });
  }

  try {
    const existing = await db.prepare('SELECT id FROM users WHERE email = ?').get(email.toLowerCase());
    if (existing) {
      return res.status(400).json({ error: 'Email already registered' });
    }

    const salt = bcrypt.genSaltSync(10);
    const hash = bcrypt.hashSync(password, salt);

    const info = db.prepare(`
      INSERT INTO users (email, name, password_hash, age_group, mobile)
      VALUES (?, ?, ?, ?, ?)
    `).run(email.toLowerCase(), name, hash, ageGroup || '18-30', mobile || '');

    const userId = info.lastInsertRowid;
    const token = jwt.sign({ id: userId, email: email.toLowerCase(), role: 'user' }, JWT_SECRET, { expiresIn: '30d' });

    // Seed default tasks for new user
    const insertTask = db.prepare(`
      INSERT INTO tasks (user_id, title, category, reward_credits, reward_xp, schedule_time, duration_minutes, requires_proof)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);

    insertTask.run(userId, 'Drink 8 glasses of water', 'Health', 50, 25, '08:00', 5, 0);
    insertTask.run(userId, 'Read 10 pages of a book', 'Learning', 100, 50, '09:00', 15, 0);
    insertTask.run(userId, 'Daily Walk/Exercise', 'Fitness', 150, 75, '17:00', 30, 1);

    const user = await db.prepare('SELECT id, email, name, age_group, mobile, level, xp, credits, streak, longest_streak, role, theme FROM users WHERE id = ?').get(userId);
    res.status(201).json({ token, user });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/auth/login', async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password required' });
  }

  try {
    const user = await db.prepare('SELECT * FROM users WHERE email = ?').get(email.toLowerCase());
    if (!user || !bcrypt.compareSync(password, user.password_hash)) {
      return res.status(400).json({ error: 'Invalid email or password' });
    }

    const token = jwt.sign({ id: user.id, email: user.email, role: user.role }, JWT_SECRET, { expiresIn: '30d' });
    
    // Remove password hash from response
    delete user.password_hash;
    res.json({ token, user });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/auth/reset-password', async (req, res) => {
  const { email, newPassword } = req.body;
  if (!email || !newPassword) {
    return res.status(400).json({ error: 'Email and new password required' });
  }

  try {
    const user = await db.prepare('SELECT id FROM users WHERE email = ?').get(email.toLowerCase());
    if (!user) {
      return res.status(404).json({ error: 'No account found with that email' });
    }

    const salt = bcrypt.genSaltSync(10);
    const hash = bcrypt.hashSync(newPassword, salt);

    await db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hash, user.id);
    res.json({ success: true, message: 'Password reset successful' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/auth/me', authenticateToken, async (req, res) => {
  try {
    const user = await db.prepare('SELECT id, email, name, age_group, mobile, level, xp, credits, streak, longest_streak, role, theme, avatar FROM users WHERE id = ?').get(req.user.id);
    if (!user) return res.status(404).json({ error: 'User not found' });
    res.json({ user });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// --- TASKS ENDPOINTS ---
app.get('/api/tasks', authenticateToken, async (req, res) => {
  const today = new Date().toISOString().split('T')[0];
  try {
    const tasks = await db.prepare(`
      SELECT t.*, tc.completed_date, tc.status as completion_status, tc.proof_url, tc.proof_type
      FROM tasks t
      LEFT JOIN task_completions tc ON t.id = tc.task_id AND tc.completed_date = ?
      WHERE t.user_id = ? AND t.is_active = true
    `).all(today, req.user.id);
    res.json({ tasks });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/tasks', authenticateToken, async (req, res) => {
  const { title, category, description, rewardCredits, rewardXp, scheduleTime, durationMinutes, requiresProof } = req.body;
  if (!title) return res.status(400).json({ error: 'Task title is required' });

  try {
    const info = db.prepare(`
      INSERT INTO tasks (user_id, title, category, description, reward_credits, reward_xp, schedule_time, duration_minutes, requires_proof)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      req.user.id, title, category || 'General', description || '',
      rewardCredits || 50, rewardXp || 25, scheduleTime || '09:00', durationMinutes || 15, !!requiresProof
    );
    const task = await db.prepare('SELECT * FROM tasks WHERE id = ?').get(info.lastInsertRowid);
    res.status(201).json({ task });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/tasks/:id', authenticateToken, async (req, res) => {
  const { title, category, description, rewardCredits, rewardXp, scheduleTime, durationMinutes, requiresProof } = req.body;

  try {
    const task = await db.prepare('SELECT id FROM tasks WHERE id = ? AND user_id = ?').get(req.params.id, req.user.id);
    if (!task) return res.status(404).json({ error: 'Task not found or unauthorized' });

    await db.prepare(`
      UPDATE tasks 
      SET title = ?, category = ?, description = ?, reward_credits = ?, reward_xp = ?, schedule_time = ?, duration_minutes = ?, requires_proof = ?
      WHERE id = ?
    `).run(
      title, category, description || '', rewardCredits || 50, rewardXp || 25, scheduleTime || '09:00', durationMinutes || 15, !!requiresProof,
      req.params.id
    );

    const updatedTask = await db.prepare('SELECT * FROM tasks WHERE id = ?').get(req.params.id);
    res.json({ task: updatedTask });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/tasks/:id', authenticateToken, async (req, res) => {
  try {
    const task = await db.prepare('SELECT id FROM tasks WHERE id = ? AND user_id = ?').get(req.params.id, req.user.id);
    if (!task) return res.status(404).json({ error: 'Task not found or unauthorized' });

    await db.prepare('DELETE FROM tasks WHERE id = ?').run(req.params.id);
    res.json({ success: true, message: 'Task deleted successfully' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/tasks/:id/complete', authenticateToken, async (req, res) => {
  const today = new Date().toISOString().split('T')[0];
  const { proofUrl, proofType } = req.body;

  try {
    const task = await db.prepare('SELECT * FROM tasks WHERE id = ? AND user_id = ?').get(req.params.id, req.user.id);
    if (!task) return res.status(404).json({ error: 'Task not found or unauthorized' });

    // Check if already completed today
    const existing = await db.prepare('SELECT id FROM task_completions WHERE task_id = ? AND completed_date = ?').get(task.id, today);
    if (existing) {
      return res.status(400).json({ error: 'Task already completed today' });
    }

    const requiresProof = task.requires_proof === true;
    const initialStatus = requiresProof ? 'pending' : 'approved';

    // Insert completion
    db.prepare(`
      INSERT INTO task_completions (task_id, user_id, completed_date, proof_url, proof_type, status)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(task.id, req.user.id, today, proofUrl || '', proofType || '', initialStatus);

    let updatedUser = await db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);

    if (initialStatus === 'approved') {
      // Award credits and XP immediately if no proof required
      const xpAwarded = task.reward_xp;
      const creditsAwarded = task.reward_credits;
      
      const newXp = (updatedUser.xp || 0) + xpAwarded;
      const xpNeededForNextLevel = updatedUser.level * 200;
      let newLevel = updatedUser.level;
      let levelUpOccurred = false;

      if (newXp >= xpNeededForNextLevel) {
        newLevel += 1;
        levelUpOccurred = true;
      }

      // Check streak status
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      const yesterdayStr = yesterday.toISOString().split('T')[0];

      const yesterdayCompletion = await db.prepare(`
        SELECT id FROM task_completions 
        WHERE user_id = ? AND completed_date = ? AND status = 'approved'
        LIMIT 1
      `).get(req.user.id, yesterdayStr);

      let newStreak = updatedUser.streak;
      if (newStreak === 0 || yesterdayCompletion) {
        newStreak += 1;
      } else {
        newStreak = 1; // reset streak if missed a day
      }

      const newLongestStreak = Math.max(updatedUser.longest_streak || 0, newStreak);

      await db.prepare(`
        UPDATE users 
        SET xp = ?, level = ?, credits = credits + ?, streak = ?, longest_streak = ?
        WHERE id = ?
      `).run(newXp, newLevel, creditsAwarded, newStreak, newLongestStreak, req.user.id);

      // Create ledger transaction
      db.prepare(`
        INSERT INTO transactions (user_id, type, amount, description, reference_id)
        VALUES (?, 'earned', ?, ?, ?)
      `).run(req.user.id, creditsAwarded, `Completed task: ${task.title}`, task.id.toString());

      if (levelUpOccurred) {
        db.prepare('INSERT INTO notifications (user_id, title, message, type) VALUES (?, ?, ?, ?)')
          .run(req.user.id, '🎉 Level Up!', `Congratulations! You reached level ${newLevel}!`, 'achievement');
      }

      checkBadgeAccomplishment(req.user.id);
      updatedUser = await db.prepare('SELECT id, email, name, age_group, mobile, level, xp, credits, streak, longest_streak, role, theme FROM users WHERE id = ?').get(req.user.id);
    }

    res.json({ success: true, status: initialStatus, user: updatedUser });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/tasks/history', authenticateToken, async (req, res) => {
  try {
    const history = await db.prepare(`
      SELECT tc.*, t.title, t.category, t.reward_credits
      FROM task_completions tc
      JOIN tasks t ON tc.task_id = t.id
      WHERE tc.user_id = ?
      ORDER BY tc.completed_date DESC
      LIMIT 30
    `).all(req.user.id);
    res.json({ history });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// --- REWARDS ENDPOINTS ---
app.get('/api/rewards', authenticateToken, async (req, res) => {
  try {
    const rewardsList = await db.prepare('SELECT * FROM rewards WHERE is_active = true').all();
    res.json({ rewards: rewardsList });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/rewards/:id/purchase', authenticateToken, async (req, res) => {
  try {
    const reward = await db.prepare('SELECT * FROM rewards WHERE id = ? AND is_active = true').get(req.params.id);
    if (!reward) return res.status(404).json({ error: 'Reward not found' });

    const user = await db.prepare('SELECT credits FROM users WHERE id = ?').get(req.user.id);
    if (user.credits < reward.cost_credits) {
      return res.status(400).json({ error: 'Sufficient credits not available' });
    }

    await db.prepare('UPDATE users SET credits = credits - ? WHERE id = ?').run(reward.cost_credits, req.user.id);
    
    db.prepare(`
      INSERT INTO transactions (user_id, type, amount, description, reference_id)
      VALUES (?, 'spent', ?, ?, ?)
    `).run(req.user.id, reward.cost_credits, `Purchased reward: ${reward.title}`, reward.id.toString());

    db.prepare(`
      INSERT INTO notifications (user_id, title, message, type)
      VALUES (?, 'Reward Redeemed 🎁', 'You purchased ${reward.title} for ${reward.cost_credits} credits.', 'system')
    `).run(req.user.id);

    const updatedUser = await db.prepare('SELECT id, email, name, age_group, mobile, level, xp, credits, streak, longest_streak, role, theme FROM users WHERE id = ?').get(req.user.id);
    res.json({ success: true, user: updatedUser });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/rewards/withdraw', authenticateToken, async (req, res) => {
  const { amount, upiId } = req.body;
  if (!amount || !upiId) return res.status(400).json({ error: 'Amount and UPI ID are required' });

  try {
    const user = await db.prepare('SELECT credits FROM users WHERE id = ?').get(req.user.id);
    if (user.credits < amount) {
      return res.status(400).json({ error: 'Sufficient credits not available' });
    }

    await db.prepare('UPDATE users SET credits = credits - ? WHERE id = ?').run(amount, req.user.id);

    db.prepare(`
      INSERT INTO transactions (user_id, type, amount, description, reference_id)
      VALUES (?, 'withdrawn', ?, ?, ?)
    `).run(req.user.id, amount, `UPI Cashout to ${upiId}`, 'upi');

    db.prepare(`
      INSERT INTO notifications (user_id, title, message, type)
      VALUES (?, 'UPI Cashout Requested 💳', 'Request for UPI cashout of ${amount} credits is processing.', 'system')
    `).run(req.user.id);

    const updatedUser = await db.prepare('SELECT id, email, name, age_group, mobile, level, xp, credits, streak, longest_streak, role, theme FROM users WHERE id = ?').get(req.user.id);
    res.json({ success: true, user: updatedUser });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/rewards/transactions', authenticateToken, async (req, res) => {
  try {
    const transactions = await db.prepare('SELECT * FROM transactions WHERE user_id = ? ORDER BY created_at DESC').all(req.user.id);
    res.json({ transactions });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// --- GROWTH JOURNAL ENDPOINTS ---
app.get('/api/growth', authenticateToken, async (req, res) => {
  try {
    const logs = await db.prepare('SELECT * FROM growth_logs WHERE user_id = ? ORDER BY entry_date DESC').all(req.user.id);
    res.json({ logs });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/growth', authenticateToken, async (req, res) => {
  const { entryDate, mood, note, photoUrl } = req.body;
  if (!entryDate) return res.status(400).json({ error: 'Date is required' });

  try {
    db.prepare(`
      INSERT INTO growth_logs (user_id, entry_date, mood, note, photo_url)
      VALUES (?, ?, ?, ?, ?)
    `).run(req.user.id, entryDate, mood || '😊', note || '', photoUrl || '');
    
    res.status(201).json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/growth/:id', authenticateToken, async (req, res) => {
  try {
    const log = await db.prepare('SELECT id FROM growth_logs WHERE id = ? AND user_id = ?').get(req.params.id, req.user.id);
    if (!log) return res.status(404).json({ error: 'Log entry not found or unauthorized' });

    await db.prepare('DELETE FROM growth_logs WHERE id = ?').run(req.params.id);
    res.json({ success: true, message: 'Journal entry deleted' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// --- NOTIFICATIONS ENDPOINTS ---
app.get('/api/notifications', authenticateToken, async (req, res) => {
  try {
    const notifications = await db.prepare('SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC').all(req.user.id);
    res.json({ notifications });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/notifications/read-all', authenticateToken, async (req, res) => {
  try {
    await db.prepare('UPDATE notifications SET is_read = true WHERE user_id = ?').run(req.user.id);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/notifications/clear', authenticateToken, async (req, res) => {
  try {
    await db.prepare('DELETE FROM notifications WHERE user_id = ?').run(req.user.id);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// --- PROFILE ENDPOINTS ---
app.put('/api/profile', authenticateToken, async (req, res) => {
  const { name, mobile, ageGroup } = req.body;
  if (!name) return res.status(400).json({ error: 'Name is required' });

  try {
    db.prepare('UPDATE users SET name = ?, mobile = ?, age_group = ? WHERE id = ?')
      .run(name, mobile || '', ageGroup || '18-30', req.user.id);

    const user = await db.prepare('SELECT id, email, name, age_group, mobile, level, xp, credits, streak, longest_streak, role, theme, avatar FROM users WHERE id = ?').get(req.user.id);
    res.json({ user });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/profile/avatar', authenticateToken, async (req, res) => {
  const { avatar } = req.body;
  try {
    await db.prepare('UPDATE users SET avatar = ? WHERE id = ?').run(avatar || '', req.user.id);
    const user = await db.prepare('SELECT id, email, name, age_group, mobile, level, xp, credits, streak, longest_streak, role, theme, avatar FROM users WHERE id = ?').get(req.user.id);
    res.json({ user });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/profile/password', authenticateToken, async (req, res) => {
  const { oldPassword, newPassword } = req.body;
  if (!oldPassword || !newPassword) return res.status(400).json({ error: 'Old and new passwords required' });

  try {
    const user = await db.prepare('SELECT password_hash FROM users WHERE id = ?').get(req.user.id);
    if (!bcrypt.compareSync(oldPassword, user.password_hash)) {
      return res.status(400).json({ error: 'Incorrect old password' });
    }

    const salt = bcrypt.genSaltSync(10);
    const hash = bcrypt.hashSync(newPassword, salt);

    await db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hash, req.user.id);
    res.json({ success: true, message: 'Password updated successfully' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/profile/theme', authenticateToken, async (req, res) => {
  const { theme } = req.body;
  try {
    await db.prepare('UPDATE users SET theme = ? WHERE id = ?').run(theme || 'dark', req.user.id);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/profile/stats', authenticateToken, async (req, res) => {
  try {
    const totalCompletions = db.prepare('SELECT COUNT(*) as count FROM task_completions WHERE user_id = ? AND status = "approved"').get(req.user.id).count;
    const totalBadges = db.prepare('SELECT COUNT(*) as count FROM user_badges WHERE user_id = ?').get(req.user.id).count;
    const earnedCredits = db.prepare('SELECT SUM(amount) as sum FROM transactions WHERE user_id = ? AND type = "earned"').get(req.user.id).sum || 0;
    
    res.json({ totalCompletions, totalBadges, earnedCredits });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/profile', authenticateToken, async (req, res) => {
  const { password } = req.body;
  if (!password) return res.status(400).json({ error: 'Password required to delete account' });

  try {
    const user = await db.prepare('SELECT password_hash FROM users WHERE id = ?').get(req.user.id);
    if (!bcrypt.compareSync(password, user.password_hash)) {
      return res.status(400).json({ error: 'Incorrect password verification' });
    }

    // SQLite cascade deletes will automatically purge related data
    await db.prepare('DELETE FROM users WHERE id = ?').run(req.user.id);
    res.json({ success: true, message: 'Account deleted' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/profile/export', authenticateToken, async (req, res) => {
  try {
    const profile = await db.prepare('SELECT id, email, name, age_group, mobile, level, xp, credits, streak, longest_streak, role, theme, created_at FROM users WHERE id = ?').get(req.user.id);
    const tasks = await db.prepare('SELECT * FROM tasks WHERE user_id = ?').all(req.user.id);
    const history = await db.prepare('SELECT * FROM task_completions WHERE user_id = ?').all(req.user.id);
    const logs = await db.prepare('SELECT * FROM growth_logs WHERE user_id = ?').all(req.user.id);
    const badges = await db.prepare('SELECT ub.*, b.name, b.icon FROM user_badges ub JOIN badges b ON ub.badge_id = b.id WHERE ub.user_id = ?').all(req.user.id);
    const transactions = await db.prepare('SELECT * FROM transactions WHERE user_id = ?').all(req.user.id);

    res.json({ profile, tasks, completions: history, logs, badges, transactions });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// --- ADMIN / VERIFIER ENDPOINTS ---
const verifyAdmin = async (req, res, next) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Admin authorization required' });
  }
  next();
};

app.get('/api/admin/users', authenticateToken, verifyAdmin, async (req, res) => {
  try {
    const users = await db.prepare('SELECT id, email, name, age_group, mobile, level, xp, credits, streak, longest_streak, role, created_at FROM users').all();
    res.json({ users });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/admin/users/:id/credits', authenticateToken, verifyAdmin, async (req, res) => {
  const { amount } = req.body;
  try {
    await db.prepare('UPDATE users SET credits = credits + ? WHERE id = ?').run(amount || 100, req.params.id);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/admin/users/:id', authenticateToken, verifyAdmin, async (req, res) => {
  try {
    await db.prepare('DELETE FROM users WHERE id = ?').run(req.params.id);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/admin/proofs', authenticateToken, verifyAdmin, async (req, res) => {
  try {
    const pending = await db.prepare(`
      SELECT tc.*, t.title as task_title, u.email as user_email, u.name as user_name
      FROM task_completions tc
      JOIN tasks t ON tc.task_id = t.id
      JOIN users u ON tc.user_id = u.id
      WHERE tc.status = 'pending'
      ORDER BY tc.completed_at ASC
    `).all();
    res.json({ pendingProofs: pending });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/admin/proofs/:id/approve', authenticateToken, verifyAdmin, async (req, res) => {
  try {
    const completion = await db.prepare('SELECT * FROM task_completions WHERE id = ?').get(req.params.id);
    if (!completion) return res.status(404).json({ error: 'Proof submission not found' });

    await db.prepare("UPDATE task_completions SET status = 'approved' WHERE id = ?").run(req.params.id);

    const task = await db.prepare('SELECT * FROM tasks WHERE id = ?').get(completion.task_id);
    const user = await db.prepare('SELECT * FROM users WHERE id = ?').get(completion.user_id);

    if (task && user) {
      const newXp = (user.xp || 0) + task.reward_xp;
      const xpNeededForNextLevel = user.level * 200;
      let newLevel = user.level;
      let levelUpOccurred = false;

      if (newXp >= xpNeededForNextLevel) {
        newLevel += 1;
        levelUpOccurred = true;
      }

      // Check streak
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      const yesterdayStr = yesterday.toISOString().split('T')[0];

      const yesterdayCompletion = await db.prepare(`
        SELECT id FROM task_completions 
        WHERE user_id = ? AND completed_date = ? AND status = 'approved'
        LIMIT 1
      `).get(user.id, yesterdayStr);

      let newStreak = user.streak;
      if (newStreak === 0 || yesterdayCompletion) {
        newStreak += 1;
      } else {
        newStreak = 1;
      }

      const newLongestStreak = Math.max(user.longest_streak || 0, newStreak);

      await db.prepare(`
        UPDATE users 
        SET xp = ?, level = ?, credits = credits + ?, streak = ?, longest_streak = ?
        WHERE id = ?
      `).run(newXp, newLevel, task.reward_credits, newStreak, newLongestStreak, user.id);

      db.prepare(`
        INSERT INTO transactions (user_id, type, amount, description, reference_id)
        VALUES (?, 'earned', ?, ?, ?)
      `).run(user.id, task.reward_credits, `Proof Approved: ${task.title}`, task.id.toString());

      db.prepare(`
        INSERT INTO notifications (user_id, title, message, type)
        VALUES (?, 'Proof Approved! ✅', 'Your proof for "${task.title}" has been approved. +${task.reward_credits} Credits!', 'achievement')
      `).run(user.id);

      if (levelUpOccurred) {
        db.prepare('INSERT INTO notifications (user_id, title, message, type) VALUES (?, ?, ?, ?)')
          .run(user.id, '🎉 Level Up!', `Congratulations! You reached level ${newLevel}!`, 'achievement');
      }

      checkBadgeAccomplishment(user.id);
    }

    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/admin/proofs/:id/reject', authenticateToken, verifyAdmin, async (req, res) => {
  try {
    const completion = await db.prepare('SELECT * FROM task_completions WHERE id = ?').get(req.params.id);
    if (!completion) return res.status(404).json({ error: 'Proof submission not found' });

    await db.prepare("UPDATE task_completions SET status = 'rejected' WHERE id = ?").run(req.params.id);

    const task = await db.prepare('SELECT title FROM tasks WHERE id = ?').get(completion.task_id);
    
    db.prepare(`
      INSERT INTO notifications (user_id, title, message, type)
      VALUES (?, 'Proof Rejected ❌', 'Your proof for "${task ? task.title : 'Task'}" was rejected. Please re-submit.', 'system')
    `).run(completion.user_id);

    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/admin/stats', authenticateToken, verifyAdmin, async (req, res) => {
  try {
    const userCount = db.prepare('SELECT COUNT(*) as count FROM users').get().count;
    const taskCount = db.prepare('SELECT COUNT(*) as count FROM tasks').get().count;
    const completionCount = db.prepare('SELECT COUNT(*) as count FROM task_completions').get().count;
    const pendingProofsCount = db.prepare("SELECT COUNT(*) as count FROM task_completions WHERE status = 'pending'").get().count;
    
    res.json({ userCount, taskCount, completionCount, pendingProofsCount });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Fallback for SPA routing: serve index.html
app.get('*', async (req, res) => {
  res.sendFile(path.join(__dirname, '../www/index.html'));
});

// Start Server
app.listen(PORT, () => {
  console.log(`=========================================`);
  console.log(`🚀 Changify v2 Backend API running on port ${PORT}`);
  console.log(`📁 Serving client from: ${path.join(__dirname, '../www')}`);
  console.log(`=========================================`);
});
