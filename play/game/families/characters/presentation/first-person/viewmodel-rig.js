// Положення рук і хват зброї від першої особи. Форма руки визначена GLB, не цим скриптом.

// Оригінальний риг першої особи KUBUMIX. Зброя й пози обох рук мають спільну трансформацію, але цілі хвату незалежні від сітки.
const viewmodelRig = (() => {
  const profiles = Object.freeze({
    primary: Object.freeze({
      right: [0.4, -0.56, -0.22],
      left: [-0.53, -0.58, -0.22],
      rightAds: -0.1,
      leftAds: 0.04,
      depth: 0.83
    }),
    compact: Object.freeze({
      right: [0.49, -0.91, -0.22],
      left: [-0.5, -0.58, -0.22],
      rightAds: -0.1,
      leftAds: 0.04,
      depth: 0.83
    }),
    shotgun: Object.freeze({
      right: [0.46, -0.84, -0.22],
      left: [-0.53, -0.58, -0.22],
      rightAds: -0.37,
      leftAds: 0.04,
      depth: 0.83
    }),
    side: Object.freeze({
      right: [0.51, -0.78, -0.2],
      left: [-0.48, -0.82, -0.2],
      rightAds: -0.19,
      leftAds: -0.08,
      depth: 0.86
    })
  });
  function solve(model, type, partType, sc, axes, pt, ads, rp, motion) {
    const pistol = type === 'PISTOL',
      kind = pistol ? 'side' : 'primary',
      profile = profiles[/^EX/.test(type) ? 'shotgun' : /^MX/.test(type) ? 'compact' : kind];
    const contact = gripPoints(type, model, kind),
      grips = fpGripContacts(type, model, kind);
    const worldNormal = (n) => n.reduce((p, v, i) => vadd(p, vmul(axes[i], v)), [0, 0, 0]);
    const support = animatedSupportContact(model, partType, rp, grips.left.point, motion);
    const blend = rp.active ? clamp(rp.hand || 0, 0, 1) : 0;
    const leftNormal = vnorm(vadd(vmul(grips.left.normal, 1 - blend), vmul([0, 0, -1], blend)));
    function arm(right, target, normal) {
      const shoulder = (right ? profile.right : profile.left).slice();
      if (/^MX/.test(type)) {
        const base = right ? profiles.primary.right : profiles.primary.left;
        for (let i = 0; i < 3; i++) shoulder[i] += (base[i] - shoulder[i]) * ads;
      }
      shoulder[0] += (right ? profile.rightAds : profile.leftAds) * ads;
      // Рукав з боку приклада виходить за нижній правий край, рука лишається в точці контакту з моделлю.
      if (!pistol && right) {
        shoulder[0] += (/^MX/.test(type) ? 0.07 : 0.16) * (1 - ads);
        shoulder[1] += (Math.min(shoulder[1], -0.99) - shoulder[1]) * (1 - ads);
      }
      if (pistol) shoulder[1] += 0.28 * ads;
      const fixed = right ? contact.right : contact.left;
      return {
        shoulder,
        contact: pt(...target),
        localContact: target.slice(),
        right,
        kind: pistol ? (right ? 'pistolRight' : 'pistolLeft') : right ? 'trigger' : 'support',
        normal: worldNormal(normal),
        depth: profile.depth + sc * (fixed[0] - contact.right[0]),
        overlap: pistol ? 0.036 : right ? 0.04 : 0.024,
        blend: right ? 0 : blend,
        tuck358: !pistol && right ? 1 - ads : 0
      };
    }
    // Один локальний контакт на рукоятці для звичайної пози, ADS і перезарядки.
    const triggerPoint = pistol ? grips.right.point.slice() : fpTriggerGripPoint(grips.right);
    const poses = [arm(true, triggerPoint, grips.right.normal), arm(false, support, leftNormal)];
    // Пістолети: нижню рукоятку тримаємо з фіксованим локальним кадром зап'ястка. Обидві долоні мають сталий квадратний переріз при нахилі зброї.
    if (pistol) {
      const handle = grips.right.part;
      if (handle) {
        const upperGrip = pt(
          handle.x + handle.w * 0.48,
          handle.y + handle.h * 0.72,
          handle.z + handle.d * 0.5
        );
        const rightAxis = vnorm(worldNormal([0.9, 0.39, -0.19]));
        const side = vnorm(vsub(axes[2], vmul(rightAxis, vdot(axes[2], rightAxis))));
        // Рукавичка стріляючої руки охоплює верх рукоятки. Друга долоня підтримує її з іншого боку, нижче спуску.
        const rightPalm = vadd(vsub(upperGrip, vmul(rightAxis, 0.03)), vmul(side, 0.02));
        for (const pose of poses) {
          const right = pose.right;
          const resting = right ? rightPalm : vadd(rightPalm, worldNormal([0.035, -0.075, -0.16]));
          pose.palm = right ? resting : vadd(resting, vsub(pose.contact, pt(...grips.left.point)));
          // Зменшуємо нахил лівого рукава пістолета всередину без зсуву долоні. Плавно відновлюємо початковий кадр зап'ястка при повному ADS і зберігаємо перезаряджання.
          pose.axis = right
            ? rightAxis
            : vnorm(worldNormal([0.82 - 0.06 * ads, 0.38 - 0.05 * ads, 0.4 + 0.17 * ads]));
          pose.reference = axes[2];
          if (!right && blend > 0.001)
            pose.axis = vnorm(vadd(vmul(pose.axis, 1 - blend), vmul(worldNormal([0.8, 0.55, -0.12]), blend)));
        }
      }
    }
    return poses;
  }
  function render(pose, axes, palette, emit, viewOffset) {
    if (pose.palm) {
      const rear = [pose.shoulder[0], Math.min(pose.shoulder[1], -0.84), -0.2];
      const fit = firstPersonArmFit(pose.palm, 0.056);
      fit.viewCorrection = 1;
      fit.viewOffset = viewOffset;
      const distance = Math.max(
        0.48,
        Math.hypot(...vsub(pose.palm, rear)),
        (pose.palm[1] + 1.02) / Math.max(0.22, pose.axis[1])
      );
      const root = vsub(pose.palm, vmul(pose.axis, distance));
      return continuousVoxelArm(
        root,
        null,
        pose.palm,
        pose.reference,
        fit.width,
        palette.cloth,
        voxelHandColor(palette),
        emit,
        false,
        fit,
        palette.skinVariant
      );
    }
    return fpArm(
      pose.shoulder,
      pose.contact,
      axes,
      pose.kind,
      pose.right,
      palette,
      emit,
      { contactNormal292: pose.normal, overlap292: pose.overlap, viewOffset, tuck358: pose.tuck358 },
      pose.depth
    );
  }
  return Object.freeze({ solve, render });
})();
