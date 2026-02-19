-- AptIQ Database Schema
-- Run: psql -U postgres -f schema.sql

DROP DATABASE IF EXISTS aptiq;
CREATE DATABASE aptiq;
\c aptiq;

-- Extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================
-- USERS
-- ============================================
CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name VARCHAR(100) NOT NULL,
  email VARCHAR(255) UNIQUE NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role VARCHAR(20) NOT NULL DEFAULT 'student' CHECK (role IN ('student', 'instructor', 'admin')),
  avatar VARCHAR(500) DEFAULT '/avatars/default.png',
  streak INTEGER DEFAULT 0,
  last_login_date DATE,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),
  is_banned BOOLEAN DEFAULT FALSE
);

-- ============================================
-- COURSES
-- ============================================
CREATE TABLE courses (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  title VARCHAR(255) NOT NULL,
  category VARCHAR(100) NOT NULL CHECK (category IN ('quantitative', 'logical_reasoning', 'verbal', 'data_interpretation')),
  description TEXT,
  thumbnail VARCHAR(500) DEFAULT '/thumbnails/default.png',
  instructor_id UUID REFERENCES users(id) ON DELETE SET NULL,
  difficulty VARCHAR(20) DEFAULT 'beginner' CHECK (difficulty IN ('beginner', 'intermediate', 'advanced')),
  is_published BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- ============================================
-- CHAPTERS
-- ============================================
CREATE TABLE chapters (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  course_id UUID NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  title VARCHAR(255) NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMP DEFAULT NOW()
);

-- ============================================
-- LESSONS
-- ============================================
CREATE TABLE lessons (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  chapter_id UUID NOT NULL REFERENCES chapters(id) ON DELETE CASCADE,
  title VARCHAR(255) NOT NULL,
  content TEXT,
  type VARCHAR(30) NOT NULL DEFAULT 'text' CHECK (type IN ('text', 'video', 'quiz', 'interactive')),
  video_url VARCHAR(500),
  sort_order INTEGER NOT NULL DEFAULT 0,
  duration_minutes INTEGER DEFAULT 10,
  created_at TIMESTAMP DEFAULT NOW()
);

-- ============================================
-- TESTS
-- ============================================
CREATE TABLE tests (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  title VARCHAR(255) NOT NULL,
  description TEXT,
  course_id UUID REFERENCES courses(id) ON DELETE SET NULL,
  instructor_id UUID REFERENCES users(id) ON DELETE SET NULL,
  time_limit_minutes INTEGER NOT NULL DEFAULT 30,
  negative_marking DECIMAL(3,2) DEFAULT 0.00,
  randomize_questions BOOLEAN DEFAULT TRUE,
  randomize_options BOOLEAN DEFAULT TRUE,
  sections JSONB DEFAULT '[]',
  total_marks DECIMAL(6,2) DEFAULT 0,
  pass_percentage DECIMAL(5,2) DEFAULT 40.00,
  is_published BOOLEAN DEFAULT TRUE,
  webcam_required BOOLEAN DEFAULT FALSE,
  max_warnings INTEGER DEFAULT 3,
  timer_type VARCHAR(20) DEFAULT 'full' CHECK (timer_type IN ('full', 'per_question')),
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- ============================================
-- QUESTIONS
-- ============================================
CREATE TABLE questions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  test_id UUID NOT NULL REFERENCES tests(id) ON DELETE CASCADE,
  section VARCHAR(100) DEFAULT 'general',
  question_text TEXT NOT NULL,
  question_type VARCHAR(30) DEFAULT 'mcq' CHECK (question_type IN ('mcq', 'msq', 'numerical', 'true_false')),
  options JSONB NOT NULL DEFAULT '[]',
  correct_answer JSONB NOT NULL,
  explanation TEXT,
  difficulty VARCHAR(20) DEFAULT 'medium' CHECK (difficulty IN ('easy', 'medium', 'hard')),
  marks DECIMAL(4,2) DEFAULT 1.00,
  sort_order INTEGER DEFAULT 0,
  created_at TIMESTAMP DEFAULT NOW()
);

-- ============================================
-- TEST ATTEMPTS
-- ============================================
CREATE TABLE test_attempts (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  test_id UUID NOT NULL REFERENCES tests(id) ON DELETE CASCADE,
  score DECIMAL(6,2) DEFAULT 0,
  total_marks DECIMAL(6,2) DEFAULT 0,
  percentage DECIMAL(5,2) DEFAULT 0,
  started_at TIMESTAMP DEFAULT NOW(),
  submitted_at TIMESTAMP,
  time_taken_seconds INTEGER DEFAULT 0,
  answers JSONB DEFAULT '{}',
  question_order JSONB DEFAULT '[]',
  warnings INTEGER DEFAULT 0,
  warning_log JSONB DEFAULT '[]',
  status VARCHAR(20) DEFAULT 'in_progress' CHECK (status IN ('in_progress', 'submitted', 'auto_submitted', 'abandoned')),
  device_fingerprint VARCHAR(500),
  created_at TIMESTAMP DEFAULT NOW()
);

-- ============================================
-- LEADERBOARD (materialized view-like table)
-- ============================================
CREATE TABLE leaderboard (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  test_id UUID REFERENCES tests(id) ON DELETE CASCADE,
  course_id UUID REFERENCES courses(id) ON DELETE CASCADE,
  score DECIMAL(6,2) NOT NULL DEFAULT 0,
  percentage DECIMAL(5,2) DEFAULT 0,
  rank INTEGER,
  percentile DECIMAL(5,2),
  period VARCHAR(20) DEFAULT 'alltime' CHECK (period IN ('weekly', 'monthly', 'alltime')),
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- ============================================
-- USER PROGRESS
-- ============================================
CREATE TABLE user_progress (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  lesson_id UUID NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
  completed BOOLEAN DEFAULT FALSE,
  completed_at TIMESTAMP,
  notes TEXT,
  bookmarked BOOLEAN DEFAULT FALSE,
  last_accessed TIMESTAMP DEFAULT NOW(),
  UNIQUE(user_id, lesson_id)
);

-- ============================================
-- BADGES
-- ============================================
CREATE TABLE badges (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name VARCHAR(100) NOT NULL,
  description TEXT,
  icon VARCHAR(100) NOT NULL,
  criteria VARCHAR(100) NOT NULL,
  threshold INTEGER DEFAULT 1
);

CREATE TABLE user_badges (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  badge_id UUID NOT NULL REFERENCES badges(id) ON DELETE CASCADE,
  earned_at TIMESTAMP DEFAULT NOW(),
  UNIQUE(user_id, badge_id)
);

-- ============================================
-- ANNOUNCEMENTS
-- ============================================
CREATE TABLE announcements (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  title VARCHAR(255) NOT NULL,
  message TEXT NOT NULL,
  author_id UUID REFERENCES users(id) ON DELETE SET NULL,
  target_role VARCHAR(20) DEFAULT 'all',
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP DEFAULT NOW()
);

-- ============================================
-- NOTIFICATIONS
-- ============================================
CREATE TABLE notifications (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title VARCHAR(255) NOT NULL,
  message TEXT,
  type VARCHAR(50) DEFAULT 'info',
  is_read BOOLEAN DEFAULT FALSE,
  link VARCHAR(500),
  created_at TIMESTAMP DEFAULT NOW()
);

-- ============================================
-- INDEXES
-- ============================================
CREATE INDEX idx_courses_category ON courses(category);
CREATE INDEX idx_courses_instructor ON courses(instructor_id);
CREATE INDEX idx_chapters_course ON chapters(course_id);
CREATE INDEX idx_lessons_chapter ON lessons(chapter_id);
CREATE INDEX idx_questions_test ON questions(test_id);
CREATE INDEX idx_test_attempts_user ON test_attempts(user_id);
CREATE INDEX idx_test_attempts_test ON test_attempts(test_id);
CREATE INDEX idx_leaderboard_user ON leaderboard(user_id);
CREATE INDEX idx_leaderboard_test ON leaderboard(test_id);
CREATE INDEX idx_user_progress_user ON user_progress(user_id);
CREATE INDEX idx_notifications_user ON notifications(user_id);

-- ============================================
-- SEED DATA
-- ============================================

-- Password: password123 (bcrypt hash)
INSERT INTO users (id, name, email, password_hash, role, streak) VALUES
  ('a0000000-0000-0000-0000-000000000001', 'Admin User', 'admin@aptiq.com', '$2a$10$8KzaNdKIMyOkASCCFLdm0eOPAChKjlcfno7S7RNlhZdKnGkCq2HPe', 'admin', 15),
  ('a0000000-0000-0000-0000-000000000002', 'Prof. Sarah Chen', 'instructor@aptiq.com', '$2a$10$8KzaNdKIMyOkASCCFLdm0eOPAChKjlcfno7S7RNlhZdKnGkCq2HPe', 'instructor', 30),
  ('a0000000-0000-0000-0000-000000000003', 'Alex Student', 'student@aptiq.com', '$2a$10$8KzaNdKIMyOkASCCFLdm0eOPAChKjlcfno7S7RNlhZdKnGkCq2HPe', 'student', 7),
  ('a0000000-0000-0000-0000-000000000004', 'Maya Wilson', 'maya@aptiq.com', '$2a$10$8KzaNdKIMyOkASCCFLdm0eOPAChKjlcfno7S7RNlhZdKnGkCq2HPe', 'student', 12),
  ('a0000000-0000-0000-0000-000000000005', 'James Lee', 'james@aptiq.com', '$2a$10$8KzaNdKIMyOkASCCFLdm0eOPAChKjlcfno7S7RNlhZdKnGkCq2HPe', 'student', 3);

-- Courses
INSERT INTO courses (id, title, category, description, instructor_id, difficulty) VALUES
  ('b0000000-0000-0000-0000-000000000001', 'Quantitative Aptitude Mastery', 'quantitative', 'Master number systems, percentages, profit & loss, time & work, algebra and more. Build a strong foundation for competitive exams.', 'a0000000-0000-0000-0000-000000000002', 'beginner'),
  ('b0000000-0000-0000-0000-000000000002', 'Logical Reasoning Pro', 'logical_reasoning', 'Develop critical thinking with puzzles, seating arrangements, blood relations, coding-decoding, syllogisms and more.', 'a0000000-0000-0000-0000-000000000002', 'intermediate'),
  ('b0000000-0000-0000-0000-000000000003', 'Verbal Ability Complete', 'verbal', 'Enhance reading comprehension, vocabulary, grammar, sentence correction, and para jumbles skills.', 'a0000000-0000-0000-0000-000000000002', 'beginner'),
  ('b0000000-0000-0000-0000-000000000004', 'Data Interpretation Advanced', 'data_interpretation', 'Learn to analyze tables, bar charts, pie charts, line graphs, and caselets with speed and accuracy.', 'a0000000-0000-0000-0000-000000000002', 'advanced');

-- Chapters
INSERT INTO chapters (id, course_id, title, sort_order) VALUES
  ('c0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000001', 'Number Systems', 1),
  ('c0000000-0000-0000-0000-000000000002', 'b0000000-0000-0000-0000-000000000001', 'Percentages & Profit-Loss', 2),
  ('c0000000-0000-0000-0000-000000000003', 'b0000000-0000-0000-0000-000000000001', 'Time, Speed & Distance', 3),
  ('c0000000-0000-0000-0000-000000000004', 'b0000000-0000-0000-0000-000000000002', 'Puzzles & Arrangements', 1),
  ('c0000000-0000-0000-0000-000000000005', 'b0000000-0000-0000-0000-000000000002', 'Syllogisms', 2),
  ('c0000000-0000-0000-0000-000000000006', 'b0000000-0000-0000-0000-000000000003', 'Reading Comprehension', 1),
  ('c0000000-0000-0000-0000-000000000007', 'b0000000-0000-0000-0000-000000000003', 'Vocabulary Building', 2),
  ('c0000000-0000-0000-0000-000000000008', 'b0000000-0000-0000-0000-000000000004', 'Tables & Bar Charts', 1);

-- Lessons
INSERT INTO lessons (id, chapter_id, title, content, type, sort_order, duration_minutes) VALUES
  ('d0000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000001', 'Introduction to Number Systems', '<h2>What are Number Systems?</h2><p>A number system is a way of expressing numbers using a consistent set of symbols. In aptitude tests, we primarily work with:</p><ul><li><strong>Natural Numbers (N)</strong>: 1, 2, 3, 4, ...</li><li><strong>Whole Numbers (W)</strong>: 0, 1, 2, 3, ...</li><li><strong>Integers (Z)</strong>: ..., -2, -1, 0, 1, 2, ...</li><li><strong>Rational Numbers (Q)</strong>: Numbers that can be expressed as p/q</li></ul><h3>Key Concepts</h3><p>Understanding divisibility rules is crucial for competitive exams. A number is divisible by:</p><ul><li><strong>2</strong>: If the last digit is even</li><li><strong>3</strong>: If the sum of digits is divisible by 3</li><li><strong>4</strong>: If the last two digits form a number divisible by 4</li><li><strong>5</strong>: If the last digit is 0 or 5</li></ul><h3>Practice Tip</h3><p>Always start by understanding the properties of numbers before jumping into problem-solving. This builds a strong foundation.</p>', 'text', 1, 15),
  ('d0000000-0000-0000-0000-000000000002', 'c0000000-0000-0000-0000-000000000001', 'HCF and LCM', '<h2>Highest Common Factor & Least Common Multiple</h2><p>HCF (GCD) and LCM are fundamental concepts in number theory.</p><h3>HCF (Highest Common Factor)</h3><p>The greatest number that divides two or more numbers exactly.</p><p><strong>Method 1: Prime Factorization</strong></p><p>Find HCF of 12 and 18:<br/>12 = 2² × 3<br/>18 = 2 × 3²<br/>HCF = 2 × 3 = 6</p><h3>LCM (Least Common Multiple)</h3><p>The smallest number that is divisible by two or more numbers.</p><p><strong>Important Formula:</strong> HCF × LCM = Product of two numbers</p><p>LCM of 12 and 18:<br/>LCM = (12 × 18) / HCF = 216 / 6 = 36</p>', 'text', 2, 20),
  ('d0000000-0000-0000-0000-000000000003', 'c0000000-0000-0000-0000-000000000001', 'Number System Practice Quiz', '<h2>Test Your Knowledge</h2><p>Answer the following questions to check your understanding of number systems.</p>', 'quiz', 3, 10),
  ('d0000000-0000-0000-0000-000000000004', 'c0000000-0000-0000-0000-000000000002', 'Percentage Basics', '<h2>Understanding Percentages</h2><p>Percentage means "per hundred" and is denoted by the symbol %.</p><h3>Core Formula</h3><p>Percentage = (Value / Total) × 100</p><h3>Key Shortcuts</h3><ul><li>x% of y = y% of x (Commutative property)</li><li>If A is x% more than B, then B is (x×100)/(100+x)% less than A</li><li>Successive percentage change: a + b + (ab/100)%</li></ul><h3>Example</h3><p>If a shirt costs $80 and is discounted by 15%, the sale price = 80 × (1 - 0.15) = $68</p>', 'text', 1, 15),
  ('d0000000-0000-0000-0000-000000000005', 'c0000000-0000-0000-0000-000000000004', 'Linear Arrangements', '<h2>Seating Arrangement - Linear</h2><p>In linear arrangement problems, people sit in a row facing a direction.</p><h3>Key Points</h3><ul><li>Identify who sits at the ends</li><li>Use "left of" and "right of" relative to the person, not the viewer</li><li>Draw a diagram and fill clues one by one</li></ul><h3>Example</h3><p>Five friends A, B, C, D, E sit in a row facing north. C is immediate right of A. B is at one end. D is not adjacent to B. E is immediate left of C.</p><p><strong>Solution:</strong> B - A - E - C - D</p>', 'text', 1, 20),
  ('d0000000-0000-0000-0000-000000000006', 'c0000000-0000-0000-0000-000000000006', 'RC Strategies', '<h2>Reading Comprehension Strategies</h2><p>RC is one of the most important sections in competitive exams. Here are proven strategies:</p><h3>1. Skim First</h3><p>Read the passage quickly to get the main idea. Don''t focus on details in the first read.</p><h3>2. Identify Paragraph Themes</h3><p>Each paragraph usually has one central idea. Note it mentally.</p><h3>3. Types of Questions</h3><ul><li><strong>Main Idea</strong>: What is the passage about?</li><li><strong>Detail</strong>: Specific facts from the passage</li><li><strong>Inference</strong>: What can be concluded?</li><li><strong>Tone</strong>: Author''s attitude</li><li><strong>Vocabulary</strong>: Meaning in context</li></ul>', 'text', 1, 25),
  ('d0000000-0000-0000-0000-000000000007', 'c0000000-0000-0000-0000-000000000008', 'Reading Bar Charts', '<h2>Bar Chart Analysis</h2><p>Bar charts represent data using rectangular bars. The length of each bar is proportional to the value.</p><h3>Steps to Analyze</h3><ol><li>Read the title and axis labels</li><li>Identify the scale and units</li><li>Compare bar heights for relative analysis</li><li>Calculate percentage changes when asked</li></ol><h3>Common Question Types</h3><ul><li>Which category has the highest/lowest value?</li><li>What is the percentage increase/decrease?</li><li>What is the average across all categories?</li><li>What is the ratio between two categories?</li></ul>', 'text', 1, 15);

-- Tests
INSERT INTO tests (id, title, description, course_id, instructor_id, time_limit_minutes, negative_marking, randomize_questions, sections, total_marks) VALUES
  ('e0000000-0000-0000-0000-000000000001', 'Quantitative Aptitude - Mock Test 1', 'Comprehensive test covering number systems, percentages, and time-speed-distance. 20 questions in 30 minutes.', 'b0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000002', 30, 0.25, true, '["Arithmetic", "Algebra"]', 20.00),
  ('e0000000-0000-0000-0000-000000000002', 'Logical Reasoning Challenge', 'Test your logical thinking with puzzles, syllogisms, and coding-decoding. 15 questions in 25 minutes.', 'b0000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000002', 25, 0.00, true, '["Puzzles", "Reasoning"]', 15.00),
  ('e0000000-0000-0000-0000-000000000003', 'Full Mock Test - All Sections', 'Complete aptitude test with Quant, Verbal, and Logical sections. 45 questions in 60 minutes.', NULL, 'a0000000-0000-0000-0000-000000000002', 60, 0.25, true, '["Quantitative", "Verbal", "Logical"]', 45.00);

-- Questions for Test 1 (Quantitative)
INSERT INTO questions (id, test_id, section, question_text, options, correct_answer, explanation, difficulty, marks, sort_order) VALUES
  ('f0000000-0000-0000-0000-000000000001', 'e0000000-0000-0000-0000-000000000001', 'Arithmetic', 'What is the HCF of 24 and 36?', '["6", "8", "12", "4"]', '"12"', 'Prime factorization: 24 = 2³×3, 36 = 2²×3². HCF = 2²×3 = 12', 'easy', 1.00, 1),
  ('f0000000-0000-0000-0000-000000000002', 'e0000000-0000-0000-0000-000000000001', 'Arithmetic', 'If the cost price of an article is ₹500 and the selling price is ₹600, what is the profit percentage?', '["10%", "15%", "20%", "25%"]', '"20%"', 'Profit = 600-500 = 100. Profit% = (100/500)×100 = 20%', 'easy', 1.00, 2),
  ('f0000000-0000-0000-0000-000000000003', 'e0000000-0000-0000-0000-000000000001', 'Arithmetic', 'A train 120m long passes a pole in 12 seconds. What is its speed in km/h?', '["36 km/h", "40 km/h", "32 km/h", "28 km/h"]', '"36 km/h"', 'Speed = 120/12 = 10 m/s = 10 × 18/5 = 36 km/h', 'medium', 1.00, 3),
  ('f0000000-0000-0000-0000-000000000004', 'e0000000-0000-0000-0000-000000000001', 'Arithmetic', 'A sum of money doubles in 5 years at simple interest. What is the rate of interest?', '["10%", "15%", "20%", "25%"]', '"20%"', 'If P doubles, SI = P. Rate = (P×100)/(P×5) = 20%', 'medium', 1.00, 4),
  ('f0000000-0000-0000-0000-000000000005', 'e0000000-0000-0000-0000-000000000001', 'Arithmetic', 'The ratio of two numbers is 3:5. If their sum is 80, find the smaller number.', '["25", "30", "35", "20"]', '"30"', 'Let numbers be 3x and 5x. 3x+5x=80, x=10. Smaller = 30', 'easy', 1.00, 5),
  ('f0000000-0000-0000-0000-000000000006', 'e0000000-0000-0000-0000-000000000001', 'Algebra', 'If 2x + 3y = 12 and x - y = 1, find the value of x.', '["2", "3", "4", "5"]', '"3"', 'From x-y=1: x=y+1. Substituting: 2(y+1)+3y=12 → 5y=10 → y=2, x=3', 'medium', 1.00, 6),
  ('f0000000-0000-0000-0000-000000000007', 'e0000000-0000-0000-0000-000000000001', 'Algebra', 'What is the next number in the series: 2, 6, 12, 20, 30, ?', '["40", "42", "36", "38"]', '"42"', 'Differences: 4,6,8,10,12. Next = 30+12 = 42', 'medium', 1.00, 7),
  ('f0000000-0000-0000-0000-000000000008', 'e0000000-0000-0000-0000-000000000001', 'Algebra', 'If 15% of x = 20% of y, then x:y = ?', '["3:4", "4:3", "5:3", "3:5"]', '"4:3"', '15x/100 = 20y/100 → 15x = 20y → x/y = 20/15 = 4/3', 'easy', 1.00, 8),
  ('f0000000-0000-0000-0000-000000000009', 'e0000000-0000-0000-0000-000000000001', 'Arithmetic', 'Pipe A fills a tank in 6 hours and Pipe B in 8 hours. Both together fill it in?', '["3.42 hrs", "2.5 hrs", "4 hrs", "3 hrs"]', '"3.42 hrs"', 'Combined rate = 1/6+1/8 = 7/24. Time = 24/7 ≈ 3.42 hours', 'hard', 1.00, 9),
  ('f0000000-0000-0000-0000-000000000010', 'e0000000-0000-0000-0000-000000000001', 'Algebra', 'The average of 5 numbers is 20. If one number is removed, the average becomes 15. What was the removed number?', '["30", "35", "40", "25"]', '"40"', 'Sum of 5 = 100. Sum of 4 = 60. Removed = 100-60 = 40', 'medium', 1.00, 10);

-- Questions for Test 2 (Logical Reasoning)
INSERT INTO questions (id, test_id, section, question_text, options, correct_answer, explanation, difficulty, marks, sort_order) VALUES
  ('f0000000-0000-0000-0000-000000000011', 'e0000000-0000-0000-0000-000000000002', 'Reasoning', 'If APPLE is coded as ELPPA, how is MANGO coded?', '["OGNAM", "ONAGM", "OGMAN", "OMANG"]', '"OGNAM"', 'The word is reversed. MANGO → OGNAM', 'easy', 1.00, 1),
  ('f0000000-0000-0000-0000-000000000012', 'e0000000-0000-0000-0000-000000000002', 'Reasoning', 'Find the odd one out: 3, 5, 11, 14, 17, 21', '["21", "14", "3", "__(none)__"]', '"14"', '3,5,11,17 are primes. 14 and 21 are not; but 14 is the only even non-prime.', 'medium', 1.00, 2),
  ('f0000000-0000-0000-0000-000000000013', 'e0000000-0000-0000-0000-000000000002', 'Puzzles', 'A is taller than B. C is shorter than D. D is shorter than B. Who is the shortest?', '["A", "B", "C", "D"]', '"C"', 'Order: A > B > D > C. C is shortest.', 'easy', 1.00, 3),
  ('f0000000-0000-0000-0000-000000000014', 'e0000000-0000-0000-0000-000000000002', 'Reasoning', 'Statement: All dogs are animals. All animals are living beings. Conclusion: All dogs are living beings.', '["True", "False", "Cannot be determined", "Partially true"]', '"True"', 'This is a valid syllogism. If All A→B and All B→C, then All A→C.', 'easy', 1.00, 4),
  ('f0000000-0000-0000-0000-000000000015', 'e0000000-0000-0000-0000-000000000002', 'Puzzles', 'In a row of 40 students, M is 13th from the left and N is 18th from the right. How many students are between them?', '["7", "8", "9", "10"]', '"9"', 'M is at position 13. N is at position 40-18+1=23. Between = 23-13-1 = 9', 'medium', 1.00, 5);

-- Sample test attempts (for leaderboard)
INSERT INTO test_attempts (user_id, test_id, score, total_marks, percentage, submitted_at, status, time_taken_seconds) VALUES
  ('a0000000-0000-0000-0000-000000000003', 'e0000000-0000-0000-0000-000000000001', 8.00, 10.00, 80.00, NOW() - INTERVAL '2 days', 'submitted', 1200),
  ('a0000000-0000-0000-0000-000000000004', 'e0000000-0000-0000-0000-000000000001', 9.00, 10.00, 90.00, NOW() - INTERVAL '1 day', 'submitted', 1100),
  ('a0000000-0000-0000-0000-000000000005', 'e0000000-0000-0000-0000-000000000001', 6.50, 10.00, 65.00, NOW() - INTERVAL '3 days', 'submitted', 1500),
  ('a0000000-0000-0000-0000-000000000003', 'e0000000-0000-0000-0000-000000000002', 4.00, 5.00, 80.00, NOW() - INTERVAL '1 day', 'submitted', 900),
  ('a0000000-0000-0000-0000-000000000004', 'e0000000-0000-0000-0000-000000000002', 3.00, 5.00, 60.00, NOW() - INTERVAL '2 days', 'submitted', 1000);

-- Leaderboard entries
INSERT INTO leaderboard (user_id, test_id, score, percentage, rank, percentile, period) VALUES
  ('a0000000-0000-0000-0000-000000000004', 'e0000000-0000-0000-0000-000000000001', 9.00, 90.00, 1, 100.00, 'alltime'),
  ('a0000000-0000-0000-0000-000000000003', 'e0000000-0000-0000-0000-000000000001', 8.00, 80.00, 2, 66.67, 'alltime'),
  ('a0000000-0000-0000-0000-000000000005', 'e0000000-0000-0000-0000-000000000001', 6.50, 65.00, 3, 33.33, 'alltime');

-- User progress
INSERT INTO user_progress (user_id, lesson_id, completed, completed_at, bookmarked) VALUES
  ('a0000000-0000-0000-0000-000000000003', 'd0000000-0000-0000-0000-000000000001', true, NOW() - INTERVAL '5 days', false),
  ('a0000000-0000-0000-0000-000000000003', 'd0000000-0000-0000-0000-000000000002', true, NOW() - INTERVAL '4 days', true),
  ('a0000000-0000-0000-0000-000000000003', 'd0000000-0000-0000-0000-000000000004', true, NOW() - INTERVAL '3 days', false),
  ('a0000000-0000-0000-0000-000000000004', 'd0000000-0000-0000-0000-000000000001', true, NOW() - INTERVAL '3 days', false),
  ('a0000000-0000-0000-0000-000000000004', 'd0000000-0000-0000-0000-000000000002', false, NULL, true);

-- Badges
INSERT INTO badges (id, name, description, icon, criteria, threshold) VALUES
  ('10000000-0000-0000-0000-000000000001', 'First Steps', 'Complete your first lesson', '🎯', 'lessons_completed', 1),
  ('10000000-0000-0000-0000-000000000002', 'Quiz Whiz', 'Complete your first test', '📝', 'tests_completed', 1),
  ('10000000-0000-0000-0000-000000000003', 'Perfect Score', 'Score 100% on any test', '⭐', 'perfect_score', 1),
  ('10000000-0000-0000-0000-000000000004', 'Streak Master', 'Maintain a 7-day streak', '🔥', 'streak', 7),
  ('10000000-0000-0000-0000-000000000005', 'Bookworm', 'Complete 10 lessons', '📚', 'lessons_completed', 10),
  ('10000000-0000-0000-0000-000000000006', 'Top 3', 'Finish in top 3 on any leaderboard', '🏆', 'top_rank', 3),
  ('10000000-0000-0000-0000-000000000007', 'Speed Demon', 'Complete a test in under half the time limit', '⚡', 'speed_complete', 1),
  ('10000000-0000-0000-0000-000000000008', 'Scholar', 'Complete all lessons in a course', '🎓', 'course_completed', 1);

-- User badges
INSERT INTO user_badges (user_id, badge_id) VALUES
  ('a0000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000001'),
  ('a0000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000002'),
  ('a0000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000004'),
  ('a0000000-0000-0000-0000-000000000004', '10000000-0000-0000-0000-000000000001'),
  ('a0000000-0000-0000-0000-000000000004', '10000000-0000-0000-0000-000000000002'),
  ('a0000000-0000-0000-0000-000000000004', '10000000-0000-0000-0000-000000000006');

-- Announcements
INSERT INTO announcements (title, message, author_id, target_role) VALUES
  ('Welcome to AptIQ!', 'We are excited to launch AptIQ - your one-stop platform for aptitude preparation. Explore courses, take tests, and climb the leaderboard!', 'a0000000-0000-0000-0000-000000000001', 'all'),
  ('New Mock Test Available', 'The Full Mock Test covering all sections is now live. Test your skills across Quantitative, Verbal, and Logical Reasoning!', 'a0000000-0000-0000-0000-000000000002', 'student');

SELECT 'AptIQ database initialized successfully!' AS status;
