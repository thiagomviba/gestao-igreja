CREATE TABLE dispositivo (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  dispositivo_id TEXT NOT NULL,
  papel TEXT NOT NULL CHECK (papel IN ('secretaria','consulta','rececao')),
  versao_local INTEGER NOT NULL DEFAULT 0,
  data_hora_local TEXT,
  pasta_drive_id TEXT,
  alteracoes_por_publicar INTEGER NOT NULL DEFAULT 0 CHECK (alteracoes_por_publicar IN (0,1)),
  alteracoes_sem_backup INTEGER NOT NULL DEFAULT 0 CHECK (alteracoes_sem_backup IN (0,1)),
  base_ativa TEXT
);

CREATE TABLE registo_backups (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ficheiro TEXT NOT NULL,
  tipo TEXT NOT NULL CHECK (tipo IN ('manual','ao_sair','automatico','antes_de_restaurar','antes_de_atualizar','publicacao')),
  destino TEXT NOT NULL CHECK (destino IN ('pasta','descarga','drive')),
  versao INTEGER,
  criado_em TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Usada só no tablet da receção
CREATE TABLE visitantes_fila (
  id TEXT PRIMARY KEY,
  nome TEXT NOT NULL CHECK (length(trim(nome)) > 0),
  telefone TEXT NOT NULL CHECK (length(trim(telefone)) > 0),
  data_visita TEXT NOT NULL DEFAULT (date('now','localtime')),
  culto TEXT,
  convidado_por TEXT,
  observacoes TEXT,
  autoriza_anuncio INTEGER NOT NULL DEFAULT 0 CHECK (autoriza_anuncio IN (0,1)),
  lote_id TEXT,
  enviado_em TEXT,
  criado_em TEXT NOT NULL DEFAULT (datetime('now'))
);

PRAGMA user_version = 1;
