-- =====================================================================
-- Wishlist: схема базы данных (Supabase / Postgres)
-- Запускать ЦЕЛИКОМ в Supabase → SQL Editor, один раз.
--
-- Главная идея: владелица НЕ может узнать о бронях.
--   * таблица reservations закрыта для всех (ни одного правила чтения);
--   * гости работают с ней только через функции;
--   * список приходит из get_wishlist(), у владелицы там всегда "available".
-- =====================================================================

-- ---------- 1. Таблицы ----------

-- Одна строка: кто владелица. Заполняется вручную (см. конец файла).
create table public.owner (
  user_id uuid primary key references auth.users (id) on delete cascade
);

create table public.items (
  id         uuid primary key default gen_random_uuid(),
  title      text not null check (char_length(title) between 1 and 200),
  url        text check (url is null or char_length(url) <= 2000),
  image_url  text check (image_url is null or char_length(image_url) <= 2000),
  price      text check (price is null or char_length(price) <= 40),
  comment    text check (comment is null or char_length(comment) <= 300),
  priority   boolean not null default false,
  gifted_at  timestamptz,                       -- не null = уже подарили
  created_at timestamptz not null default now()
);

-- item_id — первичный ключ, значит одну вещь можно забронировать
-- только один раз. Это защищает от двойной брони даже при одновременных кликах.
create table public.reservations (
  item_id    uuid primary key references public.items (id) on delete cascade,
  user_id    uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

-- ---------- 2. Включаем защиту строк (RLS) ----------

alter table public.owner        enable row level security;
alter table public.items        enable row level security;
alter table public.reservations enable row level security;

-- ---------- 3. Права на таблицы ----------
-- Supabase по умолчанию выдаёт ролям лишнее, поэтому сначала забираем всё.

revoke all on public.owner        from anon, authenticated;
revoke all on public.reservations from anon, authenticated;   -- закрыта полностью
revoke all on public.items        from anon, authenticated;

grant select                         on public.items to anon, authenticated;
grant insert, update, delete         on public.items to authenticated; -- дальше режет RLS

-- ---------- 4. Функции ----------

-- Владелица ли текущий пользователь? (Для не вошедших — false.)
create function public.is_owner()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.owner where user_id = (select auth.uid())
  );
$$;

-- Список вещей со статусом для текущего пользователя:
--   gifted    — уже подарили (видно всем)
--   available — свободна (владелице всегда так, даже если забронирована)
--   mine      — забронировали вы
--   taken     — забронировал кто-то другой (кто именно — не сообщается)
create function public.get_wishlist()
returns table (
  id uuid, title text, url text, image_url text, price text,
  comment text, priority boolean, gifted_at timestamptz,
  created_at timestamptz, status text
)
language sql stable security definer set search_path = ''
as $$
  select
    i.id, i.title, i.url, i.image_url, i.price,
    i.comment, i.priority, i.gifted_at, i.created_at,
    case
      when i.gifted_at is not null            then 'gifted'
      when public.is_owner()                  then 'available'
      when r.user_id = (select auth.uid())    then 'mine'
      when r.item_id is not null              then 'taken'
      else 'available'
    end as status
  from public.items i
  left join public.reservations r on r.item_id = i.id
  order by (i.gifted_at is not null), i.gifted_at desc nulls last, i.created_at desc;
$$;

-- Забронировать. Важно: владелице отказываем ДО любых проверок брони,
-- иначе по тексту ошибки "уже занято" она смогла бы вычислить чужую бронь.
create function public.reserve_item(p_item_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
begin
  if uid is null then
    raise exception 'not_authenticated';
  end if;
  if public.is_owner() then
    raise exception 'forbidden';
  end if;
  if not exists (
    select 1 from public.items where id = p_item_id and gifted_at is null
  ) then
    raise exception 'not_available';
  end if;
  begin
    insert into public.reservations (item_id, user_id) values (p_item_id, uid);
  exception when unique_violation then
    raise exception 'already_taken';
  end;
end;
$$;

-- Отменить СВОЮ бронь (чужую удалить нельзя: условие user_id = вы).
create function public.cancel_reservation(p_item_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  delete from public.reservations
  where item_id = p_item_id and user_id = (select auth.uid());
end;
$$;

-- Кто может вызывать функции. По умолчанию Postgres разрешает всем (PUBLIC),
-- поэтому сначала отзываем, потом выдаём точечно.
revoke all on function public.is_owner()            from public;
revoke all on function public.get_wishlist()        from public;
revoke all on function public.reserve_item(uuid)    from public;
revoke all on function public.cancel_reservation(uuid) from public;

grant execute on function public.is_owner()            to anon, authenticated;
grant execute on function public.get_wishlist()        to anon, authenticated;
grant execute on function public.reserve_item(uuid)    to authenticated;
grant execute on function public.cancel_reservation(uuid) to authenticated;

-- ---------- 5. Правила RLS для items ----------
-- Читать вещи могут все (брони в этой таблице не хранятся).
-- Менять — только владелица.

create policy "items: read for everyone"
  on public.items for select
  to anon, authenticated
  using (true);

create policy "items: owner inserts"
  on public.items for insert
  to authenticated
  with check ((select public.is_owner()));

create policy "items: owner updates"
  on public.items for update
  to authenticated
  using ((select public.is_owner()))
  with check ((select public.is_owner()));

create policy "items: owner deletes"
  on public.items for delete
  to authenticated
  using ((select public.is_owner()));

-- У owner и reservations правил нет специально: напрямую их не прочитать.

-- ---------- 6. Хранилище фото ----------

-- Только картинки до 5 МБ
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('item-images', 'item-images', true, 5242880,
        array['image/jpeg', 'image/png', 'image/webp', 'image/gif'])
on conflict (id) do update
  set file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Картинки по публичной ссылке видны всем (бакет публичный). Через API
-- читать список файлов, а значит и удалять их, может только владелица.
create policy "images: owner reads"
  on storage.objects for select
  to authenticated
  using (bucket_id = 'item-images' and (select public.is_owner()));

-- Загружать и менять — только владелица.
create policy "images: owner uploads"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'item-images' and (select public.is_owner()));

create policy "images: owner updates"
  on storage.objects for update
  to authenticated
  using (bucket_id = 'item-images' and (select public.is_owner()));

create policy "images: owner deletes"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'item-images' and (select public.is_owner()));

-- ---------- 7. После запуска файла: назначить владелицу ----------
-- 1) Authentication → Users → Add user: её почта и пароль.
-- 2) Скопируйте её User UID и выполните (подставьте свой UID):
--
--    insert into public.owner (user_id) values ('ВСТАВЬТЕ-UID-СЮДА');
