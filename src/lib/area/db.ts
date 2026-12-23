import path from "node:path";
import { mkdirSync } from "node:fs";
import type { AreaEvent, AreaEventType, AreaJobRow, AreaSnapshot, FeedbackRatings } from "./types";

/**
 * Database dell'area clienti: un Postgres qualsiasi.
 *
 * - Online: `AREA_DATABASE_URL` (Supabase, Neon…). Si usa `prepare: false`
 *   perché i pooler in modalità transazione non tengono i prepared statement.
 * - In locale: `AREA_DEV_DATA_DIR` accende PGlite (Postgres dentro Node),
 *   così tutto si prova senza nessun servizio esterno.
 * - Senza nessuna delle due l'area è spenta: le pagine rispondono 404.
 */

type Row = Record<string, unknown>;
type Driver = { query: (text: string, params?: unknown[]) => Promise<Row[]> };

const SCHEMA = `
  create table if not exists area_jobs (
    job_code    text primary key,
    token_hash  text not null unique,
    status      text not null default 'published',
    lang        text not null default 'it',
    snapshot    jsonb not null,
    revision    integer not null default 1,
    created_at  timestamptz not null default now(),
    updated_at  timestamptz not null default now()
  );
  create table if not exists area_events (
    id          bigserial primary key,
    job_code    text not null,
    type        text not null,
    data        jsonb not null default '{}'::jsonb,
    created_at  timestamptz not null default now()
  );
  create index if not exists area_events_job_idx on area_events (job_code, id);
  create unique index if not exists area_feedback_once_idx
    on area_events (job_code) where type = 'private_feedback';
  create table if not exists area_stripe_events (
    id          text primary key,
    created_at  timestamptz not null default now()
  );
  create table if not exists area_contract_codes (
    id               bigserial primary key,
    job_code         text not null,
    contract_version text not null,
    email            text not null,
    code_hash        text not null,
    expires_at       timestamptz not null,
    used_at          timestamptz,
    attempts         integer not null default 0,
    created_at       timestamptz not null default now()
  );
  create index if not exists area_contract_codes_idx on area_contract_codes (job_code, email, id);
`;

const g = globalThis as unknown as { __areaDb?: Promise<Driver> };

export function areaEnabled(): boolean {
  return Boolean(process.env.AREA_DATABASE_URL || devDataDir());
}

export function devDataDir(): string | null {
  if (process.env.NODE_ENV === "production") return null;
  return process.env.AREA_DEV_DATA_DIR || null;
}

async function connect(): Promise<Driver> {
  const url = process.env.AREA_DATABASE_URL;
  let driver: Driver;
  if (url) {
    const { default: postgres } = await import("postgres");
    const local = /@(localhost|127\.0\.0\.1)[:/]/.test(url);
    const sql = postgres(url, {
      prepare: false,
      max: 3,
      idle_timeout: 20,
      connect_timeout: 10,
      ssl: local ? false : "require",
      onnotice: () => {},
    });
    driver = {
      query: async (text, params = []) =>
        (await sql.unsafe(text, params as never[])) as unknown as Row[],
    };
  } else {
    const dir = devDataDir();
    if (!dir) throw new Error("area-disabled");
    mkdirSync(dir, { recursive: true });
    // Nome in una variabile e commento di esclusione: PGlite serve solo in
    // locale e non deve finire nel pacchetto pubblicato.
    const name = "@electric-sql/pglite";
    const mod = await import(/* webpackIgnore: true */ /* turbopackIgnore: true */ name);
    const pg = new mod.PGlite(path.join(dir, "pg"));
    driver = {
      query: async (text, params = []) => (await pg.query(text, params)).rows as Row[],
    };
    // exec accetta più istruzioni in una volta, query no.
    await pg.exec(SCHEMA);
    return driver;
  }
  for (const statement of SCHEMA.split(";")) {
    if (statement.trim()) await driver.query(statement);
  }
  return driver;
}

function db(): Promise<Driver> {
  if (!g.__areaDb) {
    g.__areaDb = connect().catch((err) => {
      g.__areaDb = undefined;
      throw err;
    });
  }
  return g.__areaDb;
}

async function q(text: string, params: unknown[] = []): Promise<Row[]> {
  return (await db()).query(text, params);
}

// ─── Lavori ───────────────────────────────────────────────────────────────────

const JOB_COLUMNS = `job_code, token_hash, status, lang, snapshot, revision,
  to_char(updated_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as updated_at`;

function toJob(r: Row): AreaJobRow {
  return {
    jobCode: String(r.job_code),
    tokenHash: String(r.token_hash),
    status: r.status === "suspended" ? "suspended" : "published",
    lang: String(r.lang),
    snapshot: (typeof r.snapshot === "string" ? JSON.parse(r.snapshot) : r.snapshot) as AreaSnapshot,
    revision: Number(r.revision),
    updatedAt: String(r.updated_at),
  };
}

export async function getJobByTokenHash(tokenHash: string): Promise<AreaJobRow | null> {
  const rows = await q(`select ${JOB_COLUMNS} from area_jobs where token_hash = $1`, [tokenHash]);
  return rows[0] ? toJob(rows[0]) : null;
}

export async function getJobByCode(jobCode: string): Promise<AreaJobRow | null> {
  const rows = await q(`select ${JOB_COLUMNS} from area_jobs where job_code = $1`, [jobCode]);
  return rows[0] ? toJob(rows[0]) : null;
}

export async function upsertJob(input: {
  jobCode: string;
  tokenHash: string;
  status: "published" | "suspended";
  lang: string;
  snapshot: AreaSnapshot;
}): Promise<number> {
  const rows = await q(
    `insert into area_jobs (job_code, token_hash, status, lang, snapshot)
     values ($1, $2, $3, $4, $5::jsonb)
     on conflict (job_code) do update set
       token_hash = excluded.token_hash,
       status     = excluded.status,
       lang       = excluded.lang,
       snapshot   = excluded.snapshot,
       revision   = area_jobs.revision + 1,
       updated_at = now()
     returning revision`,
    [input.jobCode, input.tokenHash, input.status, input.lang, JSON.stringify(input.snapshot)]
  );
  return Number(rows[0]?.revision ?? 1);
}

/**
 * Toglie il lavoro e tutto quello che i visitatori hanno lasciato (visite,
 * conferme, osservazioni, con nomi e indirizzi IP). Il gestionale ha già la
 * sua copia: online non deve restare niente.
 */
export async function deleteJob(jobCode: string): Promise<void> {
  await q(`delete from area_contract_codes where job_code = $1`, [jobCode]);
  await q(`delete from area_events where job_code = $1`, [jobCode]);
  await q(`delete from area_jobs where job_code = $1`, [jobCode]);
}

// ─── Eventi ───────────────────────────────────────────────────────────────────

// Attenzione: «id» qui esce come testo. Un «order by id» userebbe questo testo
// («10» prima di «9»): negli ordinamenti si scrive sempre «area_events.id».
const EVENT_META = `id::text as id, job_code, type,
  to_char(created_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as created_at`;
const EVENT_COLUMNS = `${EVENT_META}, data`;

function toEvent(r: Row): AreaEvent {
  return {
    id: String(r.id),
    jobCode: String(r.job_code),
    type: String(r.type) as AreaEventType,
    data: (typeof r.data === "string" ? JSON.parse(r.data) : r.data) as Record<string, unknown>,
    createdAt: String(r.created_at),
  };
}

export async function addEvent(
  jobCode: string,
  type: AreaEventType,
  data: Record<string, unknown> = {}
): Promise<AreaEvent> {
  const rows = await q(
    `insert into area_events (job_code, type, data) values ($1, $2, $3::jsonb)
     returning ${EVENT_COLUMNS}`,
    [jobCode, type, JSON.stringify(data)]
  );
  return toEvent(rows[0]);
}

/** L'indice parziale garantisce un solo invio anche da due dispositivi insieme. */
export async function saveFeedback(jobCode: string, data: { text: string; ratings: FeedbackRatings }) {
  await q(
    `insert into area_events (job_code, type, data) values ($1, 'private_feedback', $2::jsonb)
     on conflict (job_code) where type = 'private_feedback' do nothing`,
    [jobCode, JSON.stringify(data)]
  );
}

/** Per l'area basta la ricevuta. Solo il sync (eventsAfter) legge il contenuto. */
export async function eventsForJob(jobCode: string): Promise<AreaEvent[]> {
  const rows = await q(
    `select ${EVENT_META}, case when type = 'private_feedback' then '{}'::jsonb else data end as data
     from area_events where job_code = $1 order by area_events.id`,
    [jobCode]
  );
  return rows.map(toEvent);
}

export async function eventsAfter(after: string, limit: number): Promise<AreaEvent[]> {
  const rows = await q(
    `select ${EVENT_COLUMNS} from area_events where id > $1::bigint order by area_events.id limit $2::int`,
    [after, limit]
  );
  return rows.map(toEvent);
}

// Gli elenchi di tipi viaggiano come testo «a,b,c»: così non dipendono da come
// ogni driver (postgres.js, PGlite) scrive i parametri di tipo elenco.

/** Id dell'ultimo evento di un lavoro tra i tipi indicati, o "0". */
export async function latestEventId(jobCode: string, types: string[]): Promise<string> {
  const rows = await q(
    `select coalesce(max(id), 0)::text as id from area_events
     where job_code = $1 and type = any(string_to_array($2::text, ','))`,
    [jobCode, types.join(",")]
  );
  return String(rows[0]?.id ?? "0");
}

/** Quanti eventi di un tipo ha un lavoro negli ultimi `minutes` minuti. */
export async function recentEventCount(
  jobCode: string,
  types: string[],
  minutes: number
): Promise<number> {
  const rows = await q(
    `select count(*)::int as n from area_events
     where job_code = $1 and type = any(string_to_array($2::text, ','))
       and created_at > now() - ($3::int * interval '1 minute')`,
    [jobCode, types.join(","), minutes]
  );
  return Number(rows[0]?.n ?? 0);
}

/** true se il messaggio di Stripe è nuovo; false se era già stato trattato. */
export async function claimStripeEvent(id: string): Promise<boolean> {
  const rows = await q(
    `insert into area_stripe_events (id) values ($1) on conflict (id) do nothing returning id`,
    [id]
  );
  return rows.length > 0;
}

export async function ping(): Promise<boolean> {
  const rows = await q(`select 1 as ok`);
  return rows.length === 1;
}

// ─── Codici di verifica email per la firma del contratto (OTP) ────────────────

export async function recentContractCodeCount(jobCode: string, minutes: number): Promise<number> {
  const rows = await q(
    `select count(*)::int as n from area_contract_codes
     where job_code = $1 and created_at > now() - ($2::int * interval '1 minute')`,
    [jobCode, minutes]
  );
  return Number(rows[0]?.n ?? 0);
}

export async function saveContractCode(input: {
  jobCode: string;
  contractVersion: string;
  email: string;
  codeHash: string;
  ttlMinutes: number;
}): Promise<void> {
  await q(
    `insert into area_contract_codes (job_code, contract_version, email, code_hash, expires_at)
     values ($1, $2, $3, $4, now() + ($5::int * interval '1 minute'))`,
    [input.jobCode, input.contractVersion, input.email.toLowerCase(), input.codeHash, input.ttlMinutes]
  );
}

/** Controlla che esista un codice valido (non scaduto e non già usato) per questa email. */
export async function checkContractCode(input: {
  jobCode: string;
  contractVersion: string;
  email: string;
  codeHash: string;
}): Promise<string | null> {
  const rows = await q(
    `select id::text as id from area_contract_codes
     where job_code = $1 and contract_version = $2 and email = $3 and code_hash = $4
       and used_at is null and expires_at > now() and attempts < $5
     order by area_contract_codes.id desc limit 1`,
    [input.jobCode, input.contractVersion, input.email.toLowerCase(), input.codeHash, MAX_CODE_ATTEMPTS]
  );
  return rows[0]?.id ? String(rows[0].id) : null;
}

/** Tentativi sbagliati ammessi su un codice: poi non vale più e se ne chiede uno nuovo. */
export const MAX_CODE_ATTEMPTS = 5;

/**
 * Codice sbagliato: conta un tentativo su tutti i codici ancora validi di
 * quell'email. Senza questo limite un codice di 6 cifre si indovina provando.
 */
export async function failContractCodes(input: {
  jobCode: string;
  contractVersion: string;
  email: string;
}): Promise<void> {
  await q(
    `update area_contract_codes set attempts = attempts + 1
     where job_code = $1 and contract_version = $2 and email = $3
       and used_at is null and expires_at > now()`,
    [input.jobCode, input.contractVersion, input.email.toLowerCase()]
  );
}

/**
 * Pulizia dei dati personali della firma, chiamata a ogni giro di FlowDesk.
 *
 * - Dall'evento `contract_signed` toglie la copia completa (residenza, codice
 *   fiscale, email, tratto della firma, IP) quando sono passati i giorni in
 *   cui il PDF si scarica dalla pagina. Solo se FlowDesk ha già registrato
 *   quella firma (la sua impronta è nella copia del lavoro): finché non l'ha
 *   letta, l'evento è l'unica copia e non si tocca.
 * - Cancella i codici di verifica scaduti da più di un giorno.
 *
 * Restano: chi ha firmato, quando, la proposta scelta e l'impronta.
 */
export async function purgeSignedContractRecords(days: number): Promise<number> {
  const rows = await q(
    `update area_events e
        set data = e.data - 'recordJson' - 'emails' - 'ip'
       from area_jobs j
      where j.job_code = e.job_code
        and e.type = 'contract_signed'
        and e.data->>'recordJson' is not null
        and e.created_at < now() - ($1::int * interval '1 day')
        and j.snapshot->'contract'->'signed'->>'recordHash' = e.data->>'recordHash'
      returning e.id::text as id`,
    [Math.max(0, Math.round(days))]
  );
  await q(`delete from area_contract_codes where expires_at < now() - interval '1 day'`);
  return rows.length;
}

/** Segna come usati i codici appena verificati (e ripulisce quelli vecchi del lavoro). */
export async function consumeContractCodes(jobCode: string, ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  await q(
    `update area_contract_codes set used_at = now()
     where job_code = $1 and id = any(string_to_array($2::text, ',')::bigint[])`,
    [jobCode, ids.join(",")]
  );
}
