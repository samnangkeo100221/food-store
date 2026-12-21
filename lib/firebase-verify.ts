import crypto from 'crypto';

const GOOGLE_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

interface CertCache {
  certs: Record<string, string>;
  expiresAt: number;
}

const cacheKey = '__chakMeyFirebaseCertCache__';

function getCertCache(): CertCache | null {
  const g = globalThis as unknown as Record<string, CertCache | undefined>;
  return g[cacheKey] || null;
}

function setCertCache(cache: CertCache) {
  const g = globalThis as unknown as Record<string, CertCache | undefined>;
  g[cacheKey] = cache;
}

async function fetchGoogleCerts(): Promise<Record<string, string>> {
  const cached = getCertCache();
  if (cached && cached.expiresAt > Date.now()) {
    return cached.certs;
  }

  const res = await fetch(GOOGLE_CERTS_URL, { cache: 'no-store' });
  if (!res.ok) {
    throw new Error('មិនអាចទាញយក Google public certificates បានទេ');
  }

  const certs = (await res.json()) as Record<string, string>;
  const cacheControl = res.headers.get('cache-control') || '';
  const match = cacheControl.match(/max-age=(\d+)/i);
  const maxAgeSec = match ? Math.min(Math.max(Number(match[1]), 300), 86400) : 3600;
  setCertCache({ certs, expiresAt: Date.now() + maxAgeSec * 1000 });
  return certs;
}

function decodeBase64UrlJson<T>(segment: string): T {
  const json = Buffer.from(segment, 'base64url').toString('utf8');
  return JSON.parse(json) as T;
}

export interface VerifiedFirebaseToken {
  uid: string;
  email: string;
  emailVerified: boolean;
  name?: string;
  projectId: string;
}

/**
 * Verifies a Firebase ID Token RS256 signature against Google's x509 certificates.
 * Validates alg, kid, exp, iat, iss, aud (when project env is configured), and email_verified.
 */
export async function verifyFirebaseIdToken(idToken: string): Promise<VerifiedFirebaseToken> {
  if (!idToken || typeof idToken !== 'string') {
    throw new Error('Firebase ID Token មិនត្រឹមត្រូវ');
  }

  const segments = idToken.trim().split('.');
  if (segments.length !== 3) {
    throw new Error('ទម្រង់ Firebase ID Token មិនត្រឹមត្រូវ');
  }

  const [headerB64, payloadB64, signatureB64] = segments;
  const header = decodeBase64UrlJson<{ alg?: string; kid?: string }>(headerB64);
  if (header.alg !== 'RS256' || !header.kid) {
    throw new Error('Algorithm ឬ Key ID របស់ Token មិនត្រឹមត្រូវ');
  }

  const certs = await fetchGoogleCerts();
  const certPem = certs[header.kid];
  if (!certPem) {
    throw new Error('រកមិនឃើញ Google Certificate សម្រាប់ Token នេះទេ');
  }

  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${headerB64}.${payloadB64}`);
  verifier.end();
  const signature = Buffer.from(signatureB64, 'base64url');
  const validSig = verifier.verify(certPem, signature);
  if (!validSig) {
    throw new Error('ហត្ថលេខា Firebase ID Token មិនត្រឹមត្រូវ');
  }

  const payload = decodeBase64UrlJson<{
    exp?: number;
    iat?: number;
    aud?: string;
    iss?: string;
    sub?: string;
    email?: string;
    email_verified?: boolean;
    name?: string;
  }>(payloadB64);

  const nowSec = Math.floor(Date.now() / 1000);
  if (!payload.exp || payload.exp <= nowSec) {
    throw new Error('Token ផុតកំណត់ហើយ សូមចូលម្តងទៀត');
  }
  if (!payload.iat || payload.iat > nowSec + 300) {
    throw new Error('ពេលវេលា Token មិនត្រឹមត្រូវ');
  }

  const configuredProject = (
    process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ||
    process.env.FIREBASE_PROJECT_ID ||
    ''
  ).trim();

  if (configuredProject) {
    if (payload.aud !== configuredProject) {
      throw new Error('Firebase project ID មិនត្រូវគ្នាទេ');
    }
    if (payload.iss !== `https://securetoken.google.com/${configuredProject}`) {
      throw new Error('Issuer របស់ Token មិនត្រឹមត្រូវ');
    }
  } else if (!payload.iss || !payload.iss.startsWith('https://securetoken.google.com/')) {
    throw new Error('Issuer របស់ Token មិនត្រឹមត្រូវ');
  }

  if (!payload.sub || !payload.email) {
    throw new Error('Token មិនមាន Gmail ទេ');
  }
  if (payload.email_verified !== true) {
    throw new Error('Gmail នេះមិនទាន់បានផ្ទៀងផ្ទាត់ទេ');
  }

  return {
    uid: payload.sub,
    email: payload.email.trim().toLowerCase(),
    emailVerified: true,
    name: payload.name,
    projectId: String(payload.aud || ''),
  };
}
