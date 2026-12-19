ALTER TABLE public.settings ALTER COLUMN daily_cap SET DEFAULT 3;
UPDATE public.settings SET daily_cap = 3 WHERE daily_cap = 10;