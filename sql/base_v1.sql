-- ===== 1. CONFIGURAÇÃO =====
CREATE TABLE igreja (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  nome TEXT NOT NULL,
  morada TEXT, telefone TEXT, email TEXT,
  pastor_nome TEXT,
  indicativo_pais TEXT NOT NULL DEFAULT '351',
  telefone_anuncios TEXT,
  logotipo BLOB, assinatura BLOB
);

CREATE TABLE cargos (
  id TEXT PRIMARY KEY,
  nome TEXT NOT NULL UNIQUE COLLATE NOCASE,
  exige_departamento INTEGER NOT NULL DEFAULT 0 CHECK (exige_departamento IN (0,1)),
  ordem INTEGER NOT NULL DEFAULT 0,
  ativo INTEGER NOT NULL DEFAULT 1 CHECK (ativo IN (0,1))
);

CREATE TABLE departamentos (
  id TEXT PRIMARY KEY,
  nome TEXT NOT NULL UNIQUE COLLATE NOCASE,
  ordem INTEGER NOT NULL DEFAULT 0,
  ativo INTEGER NOT NULL DEFAULT 1 CHECK (ativo IN (0,1))
);

CREATE TABLE ministerios (
  id TEXT PRIMARY KEY,
  nome TEXT NOT NULL UNIQUE COLLATE NOCASE,
  ordem INTEGER NOT NULL DEFAULT 0,
  ativo INTEGER NOT NULL DEFAULT 1 CHECK (ativo IN (0,1))
);

CREATE TABLE grupos (
  id TEXT PRIMARY KEY,
  nome TEXT NOT NULL UNIQUE COLLATE NOCASE,
  ordem INTEGER NOT NULL DEFAULT 0,
  ativo INTEGER NOT NULL DEFAULT 1 CHECK (ativo IN (0,1))
);

CREATE TABLE categorias_agenda (
  id TEXT PRIMARY KEY,
  nome TEXT NOT NULL UNIQUE COLLATE NOCASE,
  cor TEXT,
  ordem INTEGER NOT NULL DEFAULT 0,
  ativo INTEGER NOT NULL DEFAULT 1 CHECK (ativo IN (0,1))
);

CREATE TABLE modelos_texto (
  id TEXT PRIMARY KEY,
  tipo TEXT NOT NULL CHECK (tipo IN ('carta_apresentacao','carta_mudanca','parabens','partilha_evento','anuncio_visitantes')),
  nome TEXT NOT NULL,
  corpo TEXT NOT NULL,
  padrao INTEGER NOT NULL DEFAULT 0 CHECK (padrao IN (0,1)),
  ativo INTEGER NOT NULL DEFAULT 1 CHECK (ativo IN (0,1))
);
CREATE UNIQUE INDEX ux_modelo_padrao ON modelos_texto(tipo) WHERE padrao = 1;

CREATE TABLE carteirinha_config (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  cor_primaria TEXT NOT NULL DEFAULT '#1F3A5F',
  cor_texto TEXT NOT NULL DEFAULT '#FFFFFF',
  mostrar_foto INTEGER NOT NULL DEFAULT 1 CHECK (mostrar_foto IN (0,1)),
  mostrar_batismo INTEGER NOT NULL DEFAULT 1 CHECK (mostrar_batismo IN (0,1)),
  mostrar_nascimento INTEGER NOT NULL DEFAULT 0 CHECK (mostrar_nascimento IN (0,1)),
  mostrar_morada INTEGER NOT NULL DEFAULT 0 CHECK (mostrar_morada IN (0,1)),
  validade_meses INTEGER
);

-- ===== PERFIS =====
CREATE TABLE utilizadores (
  id TEXT PRIMARY KEY,
  nome TEXT NOT NULL,
  perfil TEXT NOT NULL CHECK (perfil IN ('admin','lideranca','leitura')),
  pin_hash TEXT NOT NULL,
  pin_sal TEXT NOT NULL,
  ativo INTEGER NOT NULL DEFAULT 1 CHECK (ativo IN (0,1))
);

-- ===== 2. CADASTRO =====
CREATE TABLE membros (
  id TEXT PRIMARY KEY,
  matricula INTEGER NOT NULL UNIQUE,
  nome TEXT NOT NULL CHECK (length(trim(nome)) > 0),
  data_nascimento TEXT NOT NULL CHECK (date(data_nascimento) IS NOT NULL),
  morada TEXT,
  telefone TEXT NOT NULL CHECK (length(trim(telefone)) > 0),
  email TEXT,
  batismo_aguas INTEGER NOT NULL DEFAULT 0 CHECK (batismo_aguas IN (0,1)),
  data_batismo TEXT CHECK (data_batismo IS NULL OR date(data_batismo) IS NOT NULL),
  status TEXT NOT NULL DEFAULT 'ativo' CHECK (status IN ('ativo','visitante','inativo','transferido')),
  grupo_id TEXT REFERENCES grupos(id) ON DELETE RESTRICT,
  data_consentimento TEXT,
  data_cadastro TEXT NOT NULL DEFAULT (date('now','localtime')),
  criado_em TEXT NOT NULL DEFAULT (datetime('now')),
  atualizado_em TEXT NOT NULL DEFAULT (datetime('now')),
  CHECK (batismo_aguas = 1 OR data_batismo IS NULL)
);
CREATE INDEX ix_membros_nome ON membros(nome COLLATE NOCASE);
CREATE INDEX ix_membros_status ON membros(status);
CREATE INDEX ix_membros_cadastro ON membros(data_cadastro);
CREATE INDEX ix_membros_batismo ON membros(data_batismo);
CREATE INDEX ix_membros_aniversario ON membros(strftime('%m-%d', data_nascimento));

CREATE TABLE membro_fotos (
  membro_id TEXT PRIMARY KEY REFERENCES membros(id) ON DELETE CASCADE,
  imagem BLOB NOT NULL
);

CREATE TABLE membro_cargos (
  membro_id TEXT NOT NULL REFERENCES membros(id) ON DELETE CASCADE,
  cargo_id TEXT NOT NULL REFERENCES cargos(id) ON DELETE RESTRICT,
  principal INTEGER NOT NULL DEFAULT 0 CHECK (principal IN (0,1)),
  PRIMARY KEY (membro_id, cargo_id)
);
CREATE UNIQUE INDEX ux_cargo_principal ON membro_cargos(membro_id) WHERE principal = 1;

CREATE TABLE membro_departamentos (
  membro_id TEXT NOT NULL REFERENCES membros(id) ON DELETE CASCADE,
  departamento_id TEXT NOT NULL REFERENCES departamentos(id) ON DELETE RESTRICT,
  PRIMARY KEY (membro_id, departamento_id)
);

CREATE TABLE membro_ministerios (
  membro_id TEXT NOT NULL REFERENCES membros(id) ON DELETE CASCADE,
  ministerio_id TEXT NOT NULL REFERENCES ministerios(id) ON DELETE RESTRICT,
  PRIMARY KEY (membro_id, ministerio_id)
);

CREATE TABLE membro_campos_extras (
  id TEXT PRIMARY KEY,
  membro_id TEXT NOT NULL REFERENCES membros(id) ON DELETE CASCADE,
  rotulo TEXT NOT NULL COLLATE NOCASE,
  valor TEXT NOT NULL,
  UNIQUE (membro_id, rotulo)
);

CREATE TABLE historico_status (
  id TEXT PRIMARY KEY,
  membro_id TEXT NOT NULL REFERENCES membros(id) ON DELETE CASCADE,
  status_anterior TEXT,
  status_novo TEXT NOT NULL,
  motivo TEXT,
  alterado_em TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE lotes_visitantes (
  id TEXT PRIMARY KEY,
  dispositivo_id TEXT NOT NULL,
  ficheiro TEXT NOT NULL UNIQUE,
  total INTEGER NOT NULL DEFAULT 0,
  recebido_em TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE visitantes (
  id TEXT PRIMARY KEY,
  nome TEXT NOT NULL CHECK (length(trim(nome)) > 0),
  telefone TEXT NOT NULL CHECK (length(trim(telefone)) > 0),
  data_visita TEXT NOT NULL DEFAULT (date('now','localtime')),
  culto TEXT,
  convidado_por TEXT,
  observacoes TEXT,
  autoriza_anuncio INTEGER NOT NULL DEFAULT 0 CHECK (autoriza_anuncio IN (0,1)),
  lote_id TEXT REFERENCES lotes_visitantes(id) ON DELETE SET NULL,
  criado_em TEXT NOT NULL DEFAULT (datetime('now')),
  membro_id TEXT REFERENCES membros(id) ON DELETE SET NULL,
  convertido_em TEXT
);

CREATE INDEX ix_visitantes_data ON visitantes(data_visita);

CREATE TABLE importacoes (
  id TEXT PRIMARY KEY,
  ficheiro TEXT NOT NULL,
  importado_em TEXT NOT NULL DEFAULT (datetime('now')),
  total_linhas INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE cadastros_pendentes (
  id TEXT PRIMARY KEY,
  importacao_id TEXT NOT NULL REFERENCES importacoes(id) ON DELETE CASCADE,
  hash_linha TEXT NOT NULL UNIQUE,
  nome TEXT, telefone TEXT, email TEXT, morada TEXT,
  data_nascimento TEXT, batismo_aguas INTEGER, data_batismo TEXT,
  dados_originais TEXT NOT NULL,
  estado TEXT NOT NULL DEFAULT 'pendente' CHECK (estado IN ('pendente','aprovado','rejeitado')),
  possivel_duplicado_id TEXT REFERENCES membros(id) ON DELETE SET NULL,
  membro_id TEXT REFERENCES membros(id) ON DELETE SET NULL,
  revisto_em TEXT
);
CREATE INDEX ix_pendentes_estado ON cadastros_pendentes(estado);

-- ===== 3. DOCUMENTOS =====
CREATE TABLE documentos (
  id TEXT PRIMARY KEY,
  numero INTEGER NOT NULL,
  ano INTEGER NOT NULL,
  tipo TEXT NOT NULL CHECK (tipo IN ('carta_apresentacao','carta_mudanca')),
  membro_id TEXT NOT NULL REFERENCES membros(id) ON DELETE CASCADE,
  congregacao_destino TEXT NOT NULL,
  data_emissao TEXT NOT NULL DEFAULT (date('now','localtime')),
  data_validade TEXT,
  assinado_por TEXT NOT NULL,
  texto_final TEXT NOT NULL,
  estado TEXT NOT NULL DEFAULT 'emitido' CHECK (estado IN ('emitido','confirmado','anulado')),
  confirmado_em TEXT,
  UNIQUE (ano, numero)
);

-- ===== 6. AGENDA =====
CREATE TABLE eventos (
  id TEXT PRIMARY KEY,
  titulo TEXT NOT NULL CHECK (length(trim(titulo)) > 0),
  categoria_id TEXT NOT NULL REFERENCES categorias_agenda(id) ON DELETE RESTRICT,
  departamento_id TEXT REFERENCES departamentos(id) ON DELETE RESTRICT,
  publico_alvo TEXT,
  data_inicio TEXT NOT NULL CHECK (date(data_inicio) IS NOT NULL),
  data_fim TEXT,
  hora_inicio TEXT, hora_fim TEXT,
  local TEXT,
  status TEXT NOT NULL DEFAULT 'planeada' CHECK (status IN ('planeada','confirmada')),
  observacoes TEXT,
  alerta_tipo TEXT NOT NULL DEFAULT 'sem_alerta' CHECK (alerta_tipo IN ('sem_alerta','na_semana','dias_antes')),
  alerta_dias INTEGER,
  publico INTEGER NOT NULL DEFAULT 0 CHECK (publico IN (0,1)),
  atualizado_em TEXT NOT NULL DEFAULT (datetime('now')),
  CHECK (data_fim IS NULL OR data_fim >= data_inicio),
  CHECK ((alerta_tipo = 'dias_antes') = (alerta_dias IS NOT NULL)),
  CHECK (alerta_dias IS NULL OR alerta_dias > 0)
);
CREATE INDEX ix_eventos_inicio ON eventos(data_inicio);

-- ===== REGRAS AUTOMÁTICAS =====
CREATE TRIGGER tr_membro_novo AFTER INSERT ON membros BEGIN
  INSERT INTO historico_status(id, membro_id, status_novo)
  VALUES (lower(hex(randomblob(16))), NEW.id, NEW.status);
END;

CREATE TRIGGER tr_membro_status AFTER UPDATE OF status ON membros
WHEN OLD.status <> NEW.status BEGIN
  INSERT INTO historico_status(id, membro_id, status_anterior, status_novo)
  VALUES (lower(hex(randomblob(16))), NEW.id, OLD.status, NEW.status);
END;

CREATE TRIGGER tr_mudanca_confirmada AFTER UPDATE OF estado ON documentos
WHEN NEW.tipo = 'carta_mudanca' AND NEW.estado = 'confirmado' AND OLD.estado <> 'confirmado' BEGIN
  UPDATE membros SET status = 'transferido', atualizado_em = datetime('now') WHERE id = NEW.membro_id;
END;

PRAGMA user_version = 1;
