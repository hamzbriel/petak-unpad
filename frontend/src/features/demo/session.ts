export type DemoRole = 'USER' | 'SARPRAS_ADMIN';
export const demoUserName = 'Username Demo';

const roleKey = 'petak.demo.role';
export const dataKey = 'petak.demo.v1';

function readRole(): DemoRole | null {
  try {
    const role = sessionStorage.getItem(roleKey);
    return role === 'USER' || role === 'SARPRAS_ADMIN' ? role : null;
  } catch {
    return null;
  }
}

// Fix the transport for the lifetime of this document, even during logout.
export const demoRole = readRole();

export function enterDemo(role: DemoRole) {
  if (!demoRole) sessionStorage.removeItem(dataKey);
  sessionStorage.setItem(roleKey, role);
  window.location.replace(role === 'SARPRAS_ADMIN' ? '/admin' : demoRole ? '/app/bookings' : '/app');
}

export function exitDemo() {
  sessionStorage.removeItem(dataKey);
  sessionStorage.removeItem(roleKey);
  window.location.replace('/');
}

if (typeof window !== 'undefined') {
  window.addEventListener('pageshow', event => {
    if (event.persisted && (demoRole || readRole())) window.location.reload();
  });
}
