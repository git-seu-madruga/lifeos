import { AppError, authorizeLive, checkOrigin, failure, json } from '../../../../../lib/server/auth';
import { redis } from '../../../../../lib/server/coordination';
import { NAV } from '../../../../../lib/nav';

const names = ['habit-order', 'tab-order', 'hidden-tabs'];
const tabIds = NAV.map(tab => tab.id);

async function preferenceKey(user, params) {
  const { preference } = await params;
  if (!names.includes(preference)) throw new AppError('Preferência desconhecida.', 404);
  return { preference, key: `lifeos:preference:v1:${preference}:${user.id}` };
}

async function readPreference(key) {
  const saved = await redis(['GET', key]);
  return saved === null ? null : JSON.parse(saved);
}

export async function GET(request, { params }) {
  try {
    const user = await authorizeLive(request);
    const { key } = await preferenceKey(user, params);
    return json({ value: await readPreference(key) });
  } catch (error) {
    return failure(error);
  }
}

export async function PUT(request, { params }) {
  try {
    checkOrigin(request);
    const user = await authorizeLive(request);
    const { preference, key } = await preferenceKey(user, params);
    const { value, initialize = false } = (await request.json().catch(() => null)) ?? {};
    const isHabitOrder = preference === 'habit-order';
    if (typeof initialize !== 'boolean' || !Array.isArray(value) ||
      value.length > (isHabitOrder ? 5000 : tabIds.length) || new Set(value).size !== value.length ||
      value.some(id => isHabitOrder ? typeof id !== 'string' || !id.trim() || id.length > 200 : !tabIds.includes(id)) ||
      (preference === 'hidden-tabs' && value.length === tabIds.length)) {
      throw new AppError('Preferência inválida.', 422);
    }
    const result = await redis(['SET', key, JSON.stringify(value), ...(initialize ? ['NX'] : [])]);
    return json({ value: initialize && result !== 'OK' ? await readPreference(key) : value });
  } catch (error) {
    return failure(error);
  }
}
