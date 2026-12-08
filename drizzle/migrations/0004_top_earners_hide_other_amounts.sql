CREATE OR REPLACE FUNCTION public.get_top_earners(_since date DEFAULT NULL::date)
 RETURNS TABLE(user_id uuid, nickname text, avatar_url text, total_value numeric, order_count bigint, completed_count bigint)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  with s as (select reporting_currency rc, exchange_rates x from public.organisation_settings where id = 1),
  t as (
    select p.id, p.nickname, p.avatar_url,
      round(sum(o.amount * case when o.currency = s.rc then 1 else coalesce((s.x->>o.currency)::numeric, 1) end), 2) as v,
      count(*) as c, count(*) filter (where o.status = 'completed') as cc
    from public.orders o join public.profiles p on p.id = o.user_id cross join s
    where o.payment_status <> 'refunded' and (_since is null or o.order_date >= _since) and auth.uid() is not null
    group by p.id, p.nickname, p.avatar_url
  )
  select t.id, t.nickname, t.avatar_url,
    case when public.can_view(auth.uid(), t.id, 'orders') then t.v end,
    case when public.can_view(auth.uid(), t.id, 'orders') then t.c end,
    case when public.can_view(auth.uid(), t.id, 'orders') then t.cc end
  from t order by t.v desc, t.c desc limit 100
$function$;