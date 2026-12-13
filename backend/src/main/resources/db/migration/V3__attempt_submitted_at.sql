-- Momento em que a tentativa passou a 'submitted', para o painel de atividade.
-- Tentativas enviadas antes desta migration ficam NULL: não inventamos o horário do envio.
ALTER TABLE exercise_attempt ADD COLUMN submitted_at timestamptz;
