-- Already done once: the secret was made inside Supabase's vault and never leaves it.
-- select vault.create_secret(encode(extensions.gen_random_bytes(32),'hex'),'moon_timer');
-- Run after the site is online, with its address in place of YOUR_ADDRESS.
select cron.schedule('full-moon', '*/5 * * * *', $$
  select net.http_post(url := 'https://YOUR_ADDRESS/api/tick', headers := jsonb_build_object('content-type','application/json','authorization','Bearer '||(select decrypted_secret from vault.decrypted_secrets where name='moon_timer')), body := '{}'::jsonb, timeout_milliseconds := 25000) $$);
