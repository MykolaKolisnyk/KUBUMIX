// Перевірка видимості для радару і класових здібностей.
'use strict';
function visible(a, b) {
  let dx = b.x - a.x,
    dz = b.z - a.z,
    eye = a.y + 1.4 - 0.44 * (a.crouchAmount || 0),
    dy = b.y + 1.15 - 0.4 * (b.crouchAmount || 0) - eye,
    l = hypot(dx, dy, dz);
  if (l < 0.001) return true;
  return ray(a.x, eye, a.z, dx / l, dy / l, dz / l, l).t >= l - 0.15;
}
