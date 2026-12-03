import { SignJWT, jwtVerify } from "jose";

export const COOKIE_SESION = "siresa_session";
export const DURACION_SESION_HORAS = 8;

function clave(): Uint8Array {
  const secreto = process.env.SESSION_SECRET;
  if (!secreto || secreto.length < 32) {
    throw new Error("SESSION_SECRET no está configurado (mínimo 32 caracteres).");
  }
  return new TextEncoder().encode(secreto);
}

export async function firmarSesion(userId: number): Promise<string> {
  return new SignJWT({})
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(String(userId))
    .setIssuedAt()
    .setExpirationTime(`${DURACION_SESION_HORAS}h`)
    .sign(clave());
}

/** Verifica firma y vencimiento. No consulta la BD (apto para proxy.ts). */
export async function verificarSesion(token: string | undefined | null): Promise<{ userId: number } | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, clave(), { algorithms: ["HS256"] });
    const userId = Number(payload.sub);
    return Number.isInteger(userId) && userId > 0 ? { userId } : null;
  } catch {
    return null;
  }
}

export function opcionesCookie() {
  // En intranet sin HTTPS, definir COOKIE_SECURE=false.
  const segura = process.env.COOKIE_SECURE ? process.env.COOKIE_SECURE === "true" : process.env.NODE_ENV === "production";
  return {
    httpOnly: true,
    secure: segura,
    sameSite: "lax" as const,
    path: "/",
    maxAge: DURACION_SESION_HORAS * 3600,
  };
}
