-- Kosher Music uploads from Studio are saved with category = 'kosher'.
alter table public.songs add column if not exists category text;
create index if not exists songs_category_idx on public.songs (category) where category is not null;
