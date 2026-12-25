import { validateDoctorSpecialization } from '../constants/specializations.js';

// Native Axios sends a bearer token without a browser Origin. Explicit opt-in
// also lets Expo web use mobile response formats without changing web defaults.
export const isMobile = req => req.get('X-MediRaksha-Client') === 'mobile' ||
  (!req.get('Origin') && req.get('Authorization')?.startsWith('Bearer '));

export function nativeOnly(req, res, next) {
  next(isMobile(req) ? undefined : 'route');
}

export function normalizeMobileProfile(req, res, next) {
  if (!isMobile(req) && (req.get('Origin') || req.user || !/okhttp|CFNetwork|Expo/i.test(req.get('User-Agent') || ''))) return next();
  const body = req.body ?? {};
  if (body.speciality) {
    const spec = validateDoctorSpecialization(body.speciality);
    if (!spec.isValid) return res.status(400).json({ success: false, message: 'Choose an approved medical specialty.' });
    body.speciality = spec.canonicalName;
  }
  for (const field of ['name', 'number', 'hospital']) {
    if (body[field] != null) body[field] = String(body[field]).trim();
  }
  if (body.gender) {
    const gender = String(body.gender).trim().toLowerCase();
    body.gender = ['male','female','other'].includes(gender) ? gender : 'other';
  }
  if (body.age != null && !(Number(body.age) > 0)) delete body.age;
  next();
}
