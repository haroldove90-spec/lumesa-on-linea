import type { IncomingMessage, ServerResponse } from 'node:http';
import crypto from 'node:crypto';

type ServerAdminRole = 'super_admin' | 'admin_tienda' | 'admin_web';

interface AuthenticatedAdminUser {
  id: string;
  username: string;
  name: string;
  email: string;
  role: ServerAdminRole;
  roleLabel: string;
}

interface AdminLoginResult {
  ok: boolean;
  statusCode: number;
  user?: AuthenticatedAdminUser;
  token?: string;
  error?: string;
  code?: string;
}

const DEFAULT_SUPABASE_URL = 'https://mzxmiwvesflacxxerlxl.supabase.co';
const DEFAULT_SUPABASE_ANON_KEY = 'sb_publishable_pvTWBDSQh30B6D-yBxUlnQ_RBEymjgM';
const SESSION_TTL_MS = 8 * 60 * 60 * 1000; // 8 hours

function getSessionSecret(): string {
  const configured = (process.env.ADMIN_SESSION_SECRET || '').trim();
  if (configured.length >= 16) return configured;

  const envMaterial = [
    process.env.SUPABASE_SERVICE_ROLE_KEY || '',
    process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || DEFAULT_SUPABASE_URL,
    process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || DEFAULT_SUPABASE_ANON_KEY,
    'lumesa-admin-session-v1'
  ].join('|');

  return crypto.createHash('sha256').update(envMaterial).digest('hex');
}

function getSupabaseServerConfig(): { url: string; key: string } {
  const url = (
    process.env.SUPABASE_URL ||
    process.env.VITE_SUPABASE_URL ||
    DEFAULT_SUPABASE_URL
  ).trim();
  const key = (
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY ||
    DEFAULT_SUPABASE_ANON_KEY
  ).trim();
  return { url, key };
}

function normalizeRole(rawRole: unknown): ServerAdminRole {
  if (rawRole === 'admin_tienda' || rawRole === 'admin_web' || rawRole === 'super_admin') {
    return rawRole;
  }
  return 'super_admin';
}

function defaultRoleLabel(role: ServerAdminRole): string {
  if (role === 'admin_tienda') return 'Admin Tienda en Línea';
  if (role === 'admin_web') return 'Admin Página Web';
  return 'Super Administrador';
}

function signSessionToken(user: AuthenticatedAdminUser): string {
  const payloadObj = {
    sub: user.id,
    username: user.username,
    email: user.email,
    name: user.name,
    role: user.role,
    roleLabel: user.roleLabel,
    exp: Date.now() + SESSION_TTL_MS
  };
  const payloadB64 = Buffer.from(JSON.stringify(payloadObj), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(payloadB64)
    .digest('base64url');
  return `${payloadB64}.${sig}`;
}

function buildSupabaseHeaders(key: string): Record<string, string> {
  const headers: Record<string, string> = {
    apikey: key,
    'Content-Type': 'application/json'
  };
  // Only send Authorization: Bearer for legacy JWT keys; sb_secret_/sb_publishable_ use apikey
  if (key.startsWith('eyJ')) {
    headers.Authorization = `Bearer ${key}`;
  }
  return headers;
}

async function callVerifyAdminRpc(
  url: string,
  key: string,
  identifier: string,
  password: string
): Promise<Response> {
  return fetch(`${url}/rest/v1/rpc/verify_admin_login`, {
    method: 'POST',
    headers: buildSupabaseHeaders(key),
    body: JSON.stringify({
      p_identifier: identifier,
      p_password: password
    })
  });
}

async function authenticateAdminUser(input: {
  identifier?: unknown;
  password?: unknown;
  requestedRole?: unknown;
}): Promise<AdminLoginResult> {
  const identifier = typeof input.identifier === 'string' ? input.identifier.trim() : '';
  const password = typeof input.password === 'string' ? input.password : '';

  if (identifier.length < 2 || identifier.length > 120) {
    return {
      ok: false,
      statusCode: 400,
      error: 'Ingresa un usuario o correo electrónico válido.'
    };
  }

  if (password.length < 4 || password.length > 128) {
    return {
      ok: false,
      statusCode: 400,
      error: 'Ingresa tu contraseña de acceso administrativo.'
    };
  }

  const primary = getSupabaseServerConfig();

  try {
    let response = await callVerifyAdminRpc(primary.url, primary.key, identifier, password);

    if (
      !response.ok &&
      (primary.url !== DEFAULT_SUPABASE_URL || primary.key !== DEFAULT_SUPABASE_ANON_KEY)
    ) {
      const fallbackRes = await callVerifyAdminRpc(
        DEFAULT_SUPABASE_URL,
        DEFAULT_SUPABASE_ANON_KEY,
        identifier,
        password
      );
      if (fallbackRes.ok) {
        response = fallbackRes;
      }
    }

    if (!response.ok) {
      const errText = await response.text().catch(() => '');
      if (
        response.status === 404 ||
        errText.includes('PGRST202') ||
        errText.includes('verify_admin_login')
      ) {
        return {
          ok: false,
          statusCode: 503,
          code: 'ADMIN_SQL_PENDING',
          error:
            'Aún falta ejecutar el script SQL de credenciales (tabla admin_users) en Supabase SQL Editor.'
        };
      }
      return {
        ok: false,
        statusCode: 502,
        error: 'No se pudo validar el acceso con Supabase. Intenta nuevamente.'
      };
    }

    const rows = (await response.json()) as Array<{
      id: string;
      username: string;
      email?: string | null;
      full_name?: string | null;
      role?: string | null;
      role_label?: string | null;
    }>;

    if (!Array.isArray(rows) || rows.length === 0) {
      return {
        ok: false,
        statusCode: 401,
        error: 'Usuario o contraseña incorrectos. Verifica tus credenciales administrativas.'
      };
    }

    const row = rows[0];
    const dbRole = normalizeRole(row.role);
    const requestedRole =
      typeof input.requestedRole === 'string' ? normalizeRole(input.requestedRole) : undefined;

    const effectiveRole: ServerAdminRole =
      dbRole === 'super_admin' && requestedRole ? requestedRole : dbRole;

    const user: AuthenticatedAdminUser = {
      id: String(row.id),
      username: String(row.username),
      name: String(row.full_name || row.username),
      email: String(row.email || row.username),
      role: effectiveRole,
      roleLabel:
        effectiveRole === dbRole && row.role_label
          ? String(row.role_label)
          : defaultRoleLabel(effectiveRole)
    };

    const token = signSessionToken(user);

    return {
      ok: true,
      statusCode: 200,
      user,
      token
    };
  } catch {
    return {
      ok: false,
      statusCode: 502,
      error: 'Error de red al conectar con el servicio de autenticación.'
    };
  }
}

async function readJsonBody(req: IncomingMessage & { body?: unknown }): Promise<Record<string, unknown>> {
  if (req.body && typeof req.body === 'object') {
    return req.body as Record<string, unknown>;
  }
  if (typeof req.body === 'string') {
    try {
      const parsed = JSON.parse(req.body);
      return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {};
    } catch {
      return {};
    }
  }
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  const raw = Buffer.concat(chunks).toString('utf8');
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

export default async function handler(
  req: IncomingMessage & { method?: string; body?: unknown },
  res: ServerResponse
) {
  res.setHeader('Content-Type', 'application/json');

  if (req.method !== 'POST') {
    res.statusCode = 405;
    res.end(JSON.stringify({ ok: false, error: 'Method not allowed' }));
    return;
  }

  try {
    const body = await readJsonBody(req);
    const result = await authenticateAdminUser({
      identifier: body?.identifier,
      password: body?.password,
      requestedRole: body?.requestedRole
    });

    res.statusCode = result.statusCode;
    res.end(JSON.stringify(result));
  } catch {
    res.statusCode = 500;
    res.end(
      JSON.stringify({
        ok: false,
        error: 'Error interno al procesar el inicio de sesión.'
      })
    );
  }
}
