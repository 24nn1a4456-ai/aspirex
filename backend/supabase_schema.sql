-- ====================================================================
-- CAMPUS CATALYST – Production Supabase Database Schema
-- Multi-Student Architecture with Row Level Security (RLS)
-- ====================================================================

-- 1. Enable UUID Extension
create extension if not exists "uuid-ossp";

-- ====================================================================
-- 2. Profiles Table (Linked to Supabase Auth users)
-- ====================================================================
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text not null,
  college text default '',
  role text default 'student' check (role in ('student', 'admin')),
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- Index for fast user lookup
create index if not exists idx_profiles_role on public.profiles(role);

-- ====================================================================
-- 3. Security Definer Helper Functions (Admin Verification)
-- ====================================================================
-- Secure function to check whether the authenticated user is an administrator
create or replace function public.is_admin()
returns boolean
language sql
security definer
stable
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  );
$$;

-- Trigger to automatically create a profile when a new user signs up
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
as $$
begin
  insert into public.profiles (id, email, full_name, college, role)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)),
    coalesce(new.raw_user_meta_data->>'college', ''),
    'student' -- All signups are students by default. Admins must be promoted via DB/CLI.
  )
  on conflict (id) do update set
    email = excluded.email,
    updated_at = now();
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ====================================================================
-- 4. Course Enrollments Table
-- ====================================================================
create table if not exists public.enrollments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  course_id text,
  course_title text not null,
  enrolled_at timestamptz default now(),
  constraint unique_user_course unique (user_id, course_title)
);

-- Keep existing title-based rows while uniquely identifying new course enrollments.
alter table public.enrollments add column if not exists course_id text;
create unique index if not exists unique_user_course_id
  on public.enrollments(user_id, course_id)
  where course_id is not null;

create index if not exists idx_enrollments_user_id on public.enrollments(user_id);

-- ====================================================================
-- 5. Practice Progress Table (LeetCode & Coding Tracker)
-- ====================================================================
create table if not exists public.practice_progress (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  problem_slug text not null,
  solved boolean default true,
  solved_at timestamptz default now(),
  constraint unique_user_problem unique (user_id, problem_slug)
);

create index if not exists idx_practice_user_id on public.practice_progress(user_id);

-- ====================================================================
-- 6. Mock Test & AI Interview Results Table
-- ====================================================================
create table if not exists public.mock_test_results (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  category text not null,
  score numeric(5, 1) not null,
  total_questions integer not null,
  percentage integer,
  grade text,
  created_at timestamptz default now()
);

create index if not exists idx_test_results_user_id on public.mock_test_results(user_id);

-- ====================================================================
-- 7. Notes Table (Only Handwritten Notes; Admin managed)
-- ====================================================================
create table if not exists public.notes (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  subject text not null,
  type text not null default 'Handwritten' check (type = 'Handwritten'),
  file_url text not null,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create index if not exists idx_notes_type on public.notes(type);
create index if not exists idx_notes_subject on public.notes(subject);

-- ====================================================================
-- 8. Seed Default Verified Handwritten Notes
-- ====================================================================
insert into public.notes (title, subject, type, file_url) values
  ('DSA: Arrays & Hashing Master Notes', 'DSA', 'Handwritten', 'https://campuscatalyst.in/notes/dsa-arrays.pdf'),
  ('OS Scheduling & Process Synchronization', 'CS Fundamentals', 'Handwritten', 'https://campuscatalyst.in/notes/os-scheduling.pdf'),
  ('Java Core & OOP Concepts Handwritten Guide', 'Java', 'Handwritten', 'https://campuscatalyst.in/notes/java-oop.pdf'),
  ('DBMS Normalization & Relational Algebra', 'CS Fundamentals', 'Handwritten', 'https://campuscatalyst.in/notes/dbms-normalization.pdf'),
  ('System Design & Microservices Architecture', 'System Design', 'Handwritten', 'https://campuscatalyst.in/notes/system-design.pdf'),
  ('Computer Networks OSI & TCP/IP Deep Dive', 'CS Fundamentals', 'Handwritten', 'https://campuscatalyst.in/notes/cn-osi-layers.pdf')
on conflict do nothing;

-- ====================================================================
-- 9. Storage Bucket Configuration for Handwritten Notes
-- ====================================================================
insert into storage.buckets (id, name, public)
values ('handwritten-notes', 'handwritten-notes', true)
on conflict (id) do update set public = true;

-- Storage Policies
drop policy if exists "Public and Students can view and download handwritten notes" on storage.objects;
create policy "Public and Students can view and download handwritten notes"
  on storage.objects for select
  using (bucket_id = 'handwritten-notes');

drop policy if exists "Only administrators can upload handwritten notes" on storage.objects;
create policy "Only administrators can upload handwritten notes"
  on storage.objects for insert
  with check (bucket_id = 'handwritten-notes' and public.is_admin());

drop policy if exists "Only administrators can delete handwritten notes" on storage.objects;
create policy "Only administrators can delete handwritten notes"
  on storage.objects for delete
  using (bucket_id = 'handwritten-notes' and public.is_admin());

-- ====================================================================
-- 10. ROW LEVEL SECURITY (RLS) POLICIES
-- ====================================================================

-- Enable RLS on all tables
alter table public.profiles enable row level security;
alter table public.enrollments enable row level security;
alter table public.practice_progress enable row level security;
alter table public.mock_test_results enable row level security;
alter table public.notes enable row level security;

-- PROFILES Policies
create policy "Students can view their own profile"
  on public.profiles for select
  using (auth.uid() = id or public.is_admin());

create policy "Students can update their own profile details"
  on public.profiles for update
  using (auth.uid() = id)
  with check (
    auth.uid() = id 
    and role = (select role from public.profiles where id = auth.uid()) -- Prevents self-promotion to admin
  );

-- ENROLLMENTS Policies (Strict per-student isolation)
create policy "Students can view only their own course enrollments"
  on public.enrollments for select
  using (auth.uid() = user_id or public.is_admin());

create policy "Students can enroll themselves into courses"
  on public.enrollments for insert
  with check (auth.uid() = user_id);

create policy "Students can unenroll themselves from courses"
  on public.enrollments for delete
  using (auth.uid() = user_id or public.is_admin());

-- PRACTICE PROGRESS Policies (Strict per-student isolation)
create policy "Students can view only their own problem progress"
  on public.practice_progress for select
  using (auth.uid() = user_id or public.is_admin());

create policy "Students can track and update their problem progress"
  on public.practice_progress for insert
  with check (auth.uid() = user_id);

create policy "Students can modify their problem progress"
  on public.practice_progress for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Students can remove problem progress"
  on public.practice_progress for delete
  using (auth.uid() = user_id);

-- MOCK TEST & INTERVIEW RESULTS Policies (Strict per-student isolation)
create policy "Students can view only their own test/interview results"
  on public.mock_test_results for select
  using (auth.uid() = user_id or public.is_admin());

create policy "Students can save their own test/interview results"
  on public.mock_test_results for insert
  with check (auth.uid() = user_id);

-- ====================================================================
-- 6b. AI Mock Interview Attempts Table (Strict per-student isolation)
-- ====================================================================
create table if not exists public.ai_interview_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  track text not null,
  role text not null,
  company text default '',
  experience text default '',
  difficulty text default '',
  mode text default 'Text',
  language text default '',
  overall_score numeric(4, 1) not null check (overall_score >= 0 and overall_score <= 10),
  percentage integer not null check (percentage >= 0 and percentage <= 100),
  technical_score numeric(4, 1),
  communication_score numeric(4, 1),
  problem_solving_score numeric(4, 1),
  relevance_score numeric(4, 1),
  clarity_score numeric(4, 1),
  grade text,
  questions_count integer not null default 0,
  evaluated_count integer not null check (evaluated_count >= 1),
  evaluation_source text default 'gemini',
  details jsonb default '[]'::jsonb,
  created_at timestamptz default now()
);

create index if not exists idx_ai_interviews_user_id on public.ai_interview_attempts(user_id);

alter table public.ai_interview_attempts enable row level security;

create policy "Students can view only their own AI interview history"
  on public.ai_interview_attempts for select
  using (auth.uid() = user_id or public.is_admin());

create policy "Students can save only their own AI interview attempts"
  on public.ai_interview_attempts for insert
  with check (auth.uid() = user_id);

create policy "Students can delete only their own AI interview attempts"
  on public.ai_interview_attempts for delete
  using (auth.uid() = user_id);

-- ====================================================================
-- 6c. Normalized AI Interview Preparation Tables (Strict RLS)
-- ====================================================================
create table if not exists public.interview_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  interview_type text not null check (interview_type in ('HR', 'Technical', 'Coding', 'Behavioral', 'Mixed')),
  track text not null,
  role text not null,
  technology text default '',
  experience_level text default '',
  difficulty text default 'Medium' check (difficulty in ('Easy', 'Medium', 'Hard')),
  adaptive_difficulty text default 'Medium' check (adaptive_difficulty in ('Easy', 'Medium', 'Hard')),
  duration_minutes integer not null default 15,
  duration_seconds integer not null default 900,
  remaining_seconds integer not null default 900,
  avatar_gender text not null default 'female' check (avatar_gender in ('male', 'female')),
  interviewer_name text not null default 'Jordan Lee',
  interviewer_personality text not null default 'professional',
  status text not null default 'active' check (status in ('active', 'paused', 'ended')),
  phase text not null default 'greeting' check (phase in ('greeting', 'questioning', 'ended')),
  transcript jsonb default '[]'::jsonb,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  ended_at timestamptz
);

create index if not exists idx_interview_sessions_user_id on public.interview_sessions(user_id);

create table if not exists public.interview_questions (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.interview_sessions(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  order_index integer not null default 1,
  interview_type text not null,
  topic text not null,
  difficulty text not null default 'Medium',
  question_text text not null,
  is_follow_up boolean default false,
  parent_question_id uuid references public.interview_questions(id) on delete set null,
  follow_up_depth integer default 0,
  is_coding boolean default false,
  starter_code text,
  keywords jsonb default '[]'::jsonb,
  model_answer text default '',
  asked_at timestamptz default now()
);

create index if not exists idx_interview_questions_session_id on public.interview_questions(session_id);

create table if not exists public.candidate_responses (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.interview_sessions(id) on delete cascade,
  question_id uuid references public.interview_questions(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  transcript_text text not null default '',
  code_text text default '',
  input_mode text default 'Live Voice Conversation',
  word_count integer default 0,
  created_at timestamptz default now()
);

create index if not exists idx_candidate_responses_session_id on public.candidate_responses(session_id);

create table if not exists public.evaluation_scores (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.interview_sessions(id) on delete cascade,
  question_id uuid references public.interview_questions(id) on delete cascade,
  response_id uuid references public.candidate_responses(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  technical_correctness numeric(4, 1) not null,
  conceptual_understanding numeric(4, 1) not null,
  communication_clarity numeric(4, 1) not null,
  relevance numeric(4, 1) not null,
  problem_solving_ability numeric(4, 1) not null,
  completeness numeric(4, 1) not null,
  overall_score10 numeric(4, 1) not null,
  score100 integer not null check (score100 >= 0 and score100 <= 100),
  verdict text not null check (verdict in ('correct', 'partially_correct', 'incorrect')),
  strengths jsonb default '[]'::jsonb,
  weaknesses jsonb default '[]'::jsonb,
  suggested_improved_answer text default '',
  explanation text default '',
  recommended_topics jsonb default '[]'::jsonb,
  evaluation_source text default 'local-adaptive',
  created_at timestamptz default now()
);

create index if not exists idx_evaluation_scores_session_id on public.evaluation_scores(session_id);

create table if not exists public.interview_reports (
  id uuid primary key default gen_random_uuid(),
  session_id uuid unique not null references public.interview_sessions(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  overall_score100 integer not null check (overall_score100 >= 0 and overall_score100 <= 100),
  overall_score10 numeric(4, 1) not null,
  grade text not null,
  category_wise_performance jsonb default '{}'::jsonb,
  topic_wise_performance jsonb default '[]'::jsonb,
  question_evaluations jsonb default '[]'::jsonb,
  strengths jsonb default '[]'::jsonb,
  weaknesses jsonb default '[]'::jsonb,
  suggested_improved_answers jsonb default '[]'::jsonb,
  recommended_learning_topics jsonb default '[]'::jsonb,
  practice_roadmap jsonb default '{}'::jsonb,
  duration_used_sec integer default 0,
  generated_at timestamptz default now()
);

create index if not exists idx_interview_reports_user_id on public.interview_reports(user_id);

create table if not exists public.interview_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  session_id uuid references public.interview_sessions(id) on delete set null,
  report_id uuid references public.interview_reports(id) on delete set null,
  interview_type text not null,
  role text not null,
  technology text default '',
  experience_level text default '',
  difficulty text default 'Medium',
  overall_score100 integer not null check (overall_score100 >= 0 and overall_score100 <= 100),
  grade text default '',
  evaluated_count integer default 0,
  duration_used_sec integer default 0,
  created_at timestamptz default now()
);

create index if not exists idx_interview_history_user_id on public.interview_history(user_id);

alter table public.interview_sessions enable row level security;
alter table public.interview_questions enable row level security;
alter table public.candidate_responses enable row level security;
alter table public.evaluation_scores enable row level security;
alter table public.interview_reports enable row level security;
alter table public.interview_history enable row level security;

create policy "Students manage own interview sessions"
  on public.interview_sessions for all
  using (auth.uid() = user_id or public.is_admin())
  with check (auth.uid() = user_id);

create policy "Students manage own interview questions"
  on public.interview_questions for all
  using (auth.uid() = user_id or public.is_admin())
  with check (auth.uid() = user_id);

create policy "Students manage own candidate responses"
  on public.candidate_responses for all
  using (auth.uid() = user_id or public.is_admin())
  with check (auth.uid() = user_id);

create policy "Students manage own evaluation scores"
  on public.evaluation_scores for all
  using (auth.uid() = user_id or public.is_admin())
  with check (auth.uid() = user_id);

create policy "Students manage own interview reports"
  on public.interview_reports for all
  using (auth.uid() = user_id or public.is_admin())
  with check (auth.uid() = user_id);

create policy "Students manage own interview history"
  on public.interview_history for all
  using (auth.uid() = user_id or public.is_admin())
  with check (auth.uid() = user_id);

-- NOTES Policies
-- Anyone (students, visitors) can view and download handwritten notes
create policy "Students and visitors can view handwritten notes"
  on public.notes for select
  using (type = 'Handwritten');

-- Only authorized administrators can add new handwritten notes
create policy "Only administrators can add handwritten notes"
  on public.notes for insert
  with check (public.is_admin() and type = 'Handwritten');

-- Only authorized administrators can update handwritten notes
create policy "Only administrators can update handwritten notes"
  on public.notes for update
  using (public.is_admin())
  with check (public.is_admin() and type = 'Handwritten');

-- Only authorized administrators can delete handwritten notes
create policy "Only administrators can delete handwritten notes"
  on public.notes for delete
  using (public.is_admin());

-- ====================================================================
-- 11. Helper to grant Admin status to an authorized email
-- Run in Supabase SQL editor:
-- select public.grant_admin_role('admin@campuscatalyst.in');
-- ====================================================================
create or replace function public.grant_admin_role(target_email text)
returns text
language plpgsql
security definer
as $$
declare
  v_user_id uuid;
begin
  select id into v_user_id from public.profiles where email = target_email;
  if v_user_id is null then
    return 'User with email ' || target_email || ' not found. Please have them register first.';
  end if;
  update public.profiles set role = 'admin' where id = v_user_id;
  return 'Success: ' || target_email || ' has been granted administrator privileges.';
end;
$$;
