CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

DROP TABLE IF EXISTS public.notifications CASCADE;
DROP TABLE IF EXISTS public.growth_logs CASCADE;
DROP TABLE IF EXISTS public.transactions CASCADE;
DROP TABLE IF EXISTS public.rewards CASCADE;
DROP TABLE IF EXISTS public.user_badges CASCADE;
DROP TABLE IF EXISTS public.badges CASCADE;
DROP TABLE IF EXISTS public.task_completions CASCADE;
DROP TABLE IF EXISTS public.tasks CASCADE;
DROP TABLE IF EXISTS public.users CASCADE;
CREATE TABLE public.users (
  id SERIAL PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  avatar TEXT DEFAULT '',
  mobile TEXT DEFAULT '',
  age_group TEXT DEFAULT '18-30',
  level INTEGER DEFAULT 1,
  xp INTEGER DEFAULT 0,
  credits INTEGER DEFAULT 0,
  streak INTEGER DEFAULT 0,
  longest_streak INTEGER DEFAULT 0,
  role TEXT DEFAULT 'user',
  theme TEXT DEFAULT 'dark',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE TABLE public.tasks (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  category TEXT DEFAULT 'General',
  description TEXT DEFAULT '',
  reward_credits INTEGER DEFAULT 50,
  reward_xp INTEGER DEFAULT 25,
  schedule_time TEXT DEFAULT '09:00',
  duration_minutes INTEGER DEFAULT 15,
  requires_proof BOOLEAN DEFAULT false,
  is_recurring BOOLEAN DEFAULT true,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE TABLE public.task_completions (
  id SERIAL PRIMARY KEY,
  task_id INTEGER NOT NULL REFERENCES public.tasks(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  completed_date DATE NOT NULL,
  proof_url TEXT DEFAULT '',
  proof_type TEXT DEFAULT '',
  status TEXT DEFAULT 'approved',
  completed_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
  UNIQUE(task_id, completed_date)
);

CREATE TABLE public.badges (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT,
  icon TEXT DEFAULT '🏆',
  requirement_type TEXT NOT NULL,
  requirement_value INTEGER DEFAULT 1,
  category TEXT DEFAULT 'general'
);

CREATE TABLE public.user_badges (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  badge_id INTEGER NOT NULL REFERENCES public.badges(id) ON DELETE CASCADE,
  earned_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
  UNIQUE(user_id, badge_id)
);

CREATE TABLE public.rewards (
  id SERIAL PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT DEFAULT '',
  category TEXT DEFAULT 'coupon',
  cost_credits INTEGER NOT NULL,
  icon TEXT DEFAULT '🎁',
  is_active BOOLEAN DEFAULT true
);

CREATE TABLE public.transactions (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  amount INTEGER NOT NULL,
  description TEXT DEFAULT '',
  reference_id TEXT DEFAULT '',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE TABLE public.growth_logs (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  entry_date DATE NOT NULL,
  mood TEXT DEFAULT '😊',
  note TEXT DEFAULT '',
  photo_url TEXT DEFAULT '',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE TABLE public.notifications (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  message TEXT DEFAULT '',
  type TEXT DEFAULT 'system',
  is_read BOOLEAN DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

INSERT INTO public.badges (name, description, icon, requirement_type, requirement_value, category) VALUES
('🔥 First Flame', 'Complete 1 task', '🔥', 'tasks', 1, 'general'),
('⚡ Week Warrior', 'Achieve a 7-day streak', '⚡', 'streak', 7, 'general'),
('💪 Month Master', 'Achieve a 30-day streak', '💪', 'streak', 30, 'general'),
('🌟 Century Star', 'Complete 100 tasks', '🌟', 'tasks', 100, 'general'),
('📚 Knowledge Seeker', 'Complete 10 Learning tasks', '📚', 'category_learning', 10, 'Learning'),
('🏃 Fitness Fanatic', 'Complete 10 Fitness tasks', '🏃', 'category_fitness', 10, 'Fitness'),
('❤️ Health Hero', 'Complete 10 Health tasks', '❤️', 'category_health', 10, 'Health'),
('🎨 Creative Soul', 'Complete 10 Creativity tasks', '🎨', 'category_creativity', 10, 'Creativity');

INSERT INTO public.rewards (title, description, category, cost_credits, icon) VALUES
('☕ Coffee Coupon', 'Redeem a free coffee at partner cafes', 'coupon', 500, '☕'),
('🎬 Movie Ticket', 'Get a discounted movie ticket', 'coupon', 1000, '🎬'),
('💰 ₹50 Cashback', 'Direct cashback to your UPI', 'cashback', 2000, '💰'),
('💰 ₹100 Cashback', 'Direct cashback to your UPI', 'cashback', 3500, '💰'),
('⭐ Premium Week', 'Unlock premium features for 7 days', 'premium', 1500, '⭐'),
('🎯 Double XP Day', 'Earn 2x XP for 24 hours', 'premium', 800, '🎯');

INSERT INTO public.users (email, name, password_hash, role) 
VALUES ('admin@changify.com', 'System Admin', '$2a$10$wT0XkO2.YlH/wT0XkO2.YlH/wT0XkO2.YlH/wT0XkO2.YlH/wT0XkO', 'admin');

