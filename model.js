/**
 * 3D Workbench Model — Rotor
 * A multi-dimensional 3x3x3 data-cube notebook resting in a sculpted brass
 * gimbal cradle, whose orthogonal dimensional slices smoothly rotate 90°
 * like a precision mechanical Rubik-style knowledge rotor.
 */
export default function createModel(THREE, opts = {}) {
  const accent = opts.accent ?? 0xf59e0b;
  const group = new THREE.Group();
  group.name = 'RotorModel';

  const baseMat = new THREE.MeshStandardMaterial({
    color: 0x1d2332,
    metalness: 0.68,
    roughness: 0.32,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd9a74a,
    metalness: 0.86,
    roughness: 0.22,
  });

  // Pedestal base & angled gimbal cradle
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.4, 0.1, 28), baseMat);
  base.position.y = 0.05;
  group.add(base);

  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, 0.22, 16), brassMat);
  stem.position.y = 0.18;
  group.add(stem);

  const cradleRing = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.018, 10, 36), brassMat);
  cradleRing.position.set(0, 0.6, 0);
  cradleRing.rotation.x = Math.PI * 0.35;
  group.add(cradleRing);

  // Tilted 3x3x3 dimensional cube assembly
  const cubeHolder = new THREE.Group();
  cubeHolder.position.set(0, 0.6, 0);
  cubeHolder.rotation.set(0.42, 0.55, 0.2);
  group.add(cubeHolder);

  const sliceBottom = new THREE.Group();
  const sliceMiddle = new THREE.Group();
  const sliceTop = new THREE.Group();
  cubeHolder.add(sliceBottom, sliceMiddle, sliceTop);

  const slices = [sliceBottom, sliceMiddle, sliceTop];
  const cubieGeo = new THREE.BoxGeometry(0.155, 0.155, 0.155);

  const tileMats = [
    new THREE.MeshStandardMaterial({ color: 0x263147, metalness: 0.45, roughness: 0.35 }),
    new THREE.MeshStandardMaterial({
      color: accent,
      emissive: accent,
      emissiveIntensity: 0.42,
      metalness: 0.35,
      roughness: 0.26,
    }),
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.38,
      metalness: 0.35,
      roughness: 0.26,
    }),
    new THREE.MeshStandardMaterial({
      color: 0xa78bfa,
      emissive: 0xa78bfa,
      emissiveIntensity: 0.36,
      metalness: 0.35,
      roughness: 0.26,
    }),
  ];

  const step = 0.178;
  for (let iy = 0; iy < 3; iy++) {
    for (let ix = -1; ix <= 1; ix++) {
      for (let iz = -1; iz <= 1; iz++) {
        // Highlight key dimensional intersection cells
        let matIdx = 0;
        if (iy === 2 && ix === 0 && iz === 0) matIdx = 1;
        else if (iy === 1 && (ix === 1 || iz === 1)) matIdx = 2;
        else if (iy === 0 && ix === -1 && iz === 1) matIdx = 3;
        else if ((ix + iy + iz + 10) % 4 === 0) matIdx = 1;

        const cubie = new THREE.Mesh(cubieGeo, tileMats[matIdx]);
        cubie.position.set(ix * step, (iy - 1) * step, iz * step);
        slices[iy].add(cubie);
      }
    }
  }

  return {
    group,
    animate(t, _dt, state = {}) {
      const speed = state.hovered || state.selected ? 2.0 : 0.8;
      cubeHolder.rotation.y = 0.55 + t * 0.45 * speed;
      cradleRing.rotation.z = -t * 0.35 * speed;

      // Smooth stepped 90-degree dimensional slice turns
      const cycle = t * 0.55 * speed;
      const phase = cycle % 3;
      const easeStep = (u) => {
        const c = Math.max(0, Math.min(1, u));
        return c * c * (3 - 2 * c);
      };

      const stepAngle = Math.PI * 0.5;
      sliceTop.rotation.y =
        Math.floor(cycle / 3) * stepAngle + (phase < 1 ? easeStep(phase) * stepAngle : stepAngle);
      sliceMiddle.rotation.y =
        -Math.floor(cycle / 3) * stepAngle -
        (phase >= 1 && phase < 2
          ? easeStep(phase - 1) * stepAngle
          : phase >= 2
            ? stepAngle
            : 0);
    },
  };
}
