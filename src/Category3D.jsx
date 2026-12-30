import React, { useEffect, useRef } from "react";
import * as THREE from "three";

const CANVAS_SIZE = 280;

/* ---------------- Per-category relatable 3D builders ---------------- */

function buildSportsModel(c1, c2) {
  const root = new THREE.Group();
  const c1Col = new THREE.Color(c1);
  const c2Col = new THREE.Color(c2);

  const darkMat = new THREE.MeshStandardMaterial({
    color: 0x161b2e,
    metalness: 0.72,
    roughness: 0.28,
  });
  const silverMat = new THREE.MeshStandardMaterial({
    color: 0xe6eeff,
    emissive: c1Col,
    emissiveIntensity: 0.22,
    metalness: 0.88,
    roughness: 0.16,
    side: THREE.DoubleSide,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: c2Col,
    emissive: c2Col,
    emissiveIntensity: 0.42,
    metalness: 0.65,
    roughness: 0.22,
  });

  // Stepped championship pedestal
  const baseLower = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.5, 0.16, 8), darkMat);
  baseLower.position.y = -0.82;
  root.add(baseLower);

  const baseUpper = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.4, 0.13, 16), accentMat);
  baseUpper.position.y = -0.68;
  root.add(baseUpper);

  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.028, 10, 28), accentMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = -0.61;
  root.add(collar);

  // Fluted trophy chalice (Lathe profile bottom -> outer cup -> inner hollow bowl)
  const pts = [
    new THREE.Vector2(0.0, -0.61),
    new THREE.Vector2(0.22, -0.61),
    new THREE.Vector2(0.11, -0.45),
    new THREE.Vector2(0.085, -0.22),
    new THREE.Vector2(0.16, -0.06),
    new THREE.Vector2(0.38, 0.18),
    new THREE.Vector2(0.5, 0.46),
    new THREE.Vector2(0.53, 0.68),
    new THREE.Vector2(0.47, 0.68),
    new THREE.Vector2(0.41, 0.42),
    new THREE.Vector2(0.24, 0.16),
    new THREE.Vector2(0.0, 0.04),
  ];
  const cup = new THREE.Mesh(new THREE.LatheGeometry(pts, 30), silverMat);
  root.add(cup);

  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.03, 12, 32), accentMat);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.68;
  root.add(rim);

  // Twin winged trophy handles
  const handleGeo = new THREE.TorusGeometry(0.22, 0.042, 12, 24, Math.PI * 1.12);
  const handleR = new THREE.Mesh(handleGeo, silverMat);
  handleR.position.set(0.44, 0.36, 0);
  handleR.rotation.z = -Math.PI * 0.56;
  root.add(handleR);

  const handleL = new THREE.Mesh(handleGeo, silverMat);
  handleL.position.set(-0.44, 0.36, 0);
  handleL.rotation.z = Math.PI * 0.44;
  root.add(handleL);

  // Orbiting 3D geodesic football / volleyball
  const ballPivot = new THREE.Group();
  const ballGeo = new THREE.IcosahedronGeometry(0.23, 1);
  const ballMesh = new THREE.Mesh(
    ballGeo,
    new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      emissive: c1Col,
      emissiveIntensity: 0.15,
      metalness: 0.25,
      roughness: 0.35,
      flatShading: true,
    }),
  );
  const seamLines = new THREE.LineSegments(
    new THREE.EdgesGeometry(ballGeo),
    new THREE.LineBasicMaterial({ color: 0x3b336b }),
  );
  const ballGroup = new THREE.Group();
  ballGroup.add(ballMesh, seamLines);
  ballGroup.position.set(0.68, 0.48, 0.34);
  ballPivot.add(ballGroup);
  root.add(ballPivot);

  root.rotation.x = 0.18;

  return {
    root,
    animate(t, hover, nx, ny) {
      const spin = hover ? 0.85 : 0.45;
      root.rotation.y = t * spin + nx * 0.55;
      root.rotation.x = 0.22 + Math.sin(t * 0.8) * 0.08 - ny * 0.42;
      root.position.y = Math.sin(t * 1.4) * 0.04;
      ballPivot.rotation.y = t * 1.25;
      ballGroup.rotation.x = t * 1.8;
      ballGroup.rotation.z = t * 1.1;
    },
  };
}

function buildEsportsModel(c1, c2) {
  const root = new THREE.Group();
  const c1Col = new THREE.Color(c1);
  const c2Col = new THREE.Color(c2);

  // Sculpted ergonomic dual-grip gamepad silhouette
  const padShape = new THREE.Shape();
  padShape.moveTo(0, 0.42);
  padShape.bezierCurveTo(0.36, 0.42, 0.62, 0.44, 0.78, 0.22);
  padShape.bezierCurveTo(0.95, 0.0, 0.94, -0.45, 0.74, -0.62);
  padShape.bezierCurveTo(0.56, -0.76, 0.42, -0.56, 0.34, -0.32);
  padShape.bezierCurveTo(0.24, -0.18, -0.24, -0.18, -0.34, -0.32);
  padShape.bezierCurveTo(-0.42, -0.56, -0.56, -0.76, -0.74, -0.62);
  padShape.bezierCurveTo(-0.94, -0.45, -0.95, 0.0, -0.78, 0.22);
  padShape.bezierCurveTo(-0.62, 0.44, -0.36, 0.42, 0, 0.42);

  const shellGeo = new THREE.ExtrudeGeometry(padShape, {
    depth: 0.2,
    bevelEnabled: true,
    bevelThickness: 0.09,
    bevelSize: 0.07,
    bevelSegments: 4,
    curveSegments: 20,
  });
  shellGeo.translate(0, 0, -0.1);

  const shellMat = new THREE.MeshStandardMaterial({
    color: 0x1a1d32,
    emissive: c2Col,
    emissiveIntensity: 0.14,
    metalness: 0.62,
    roughness: 0.26,
  });
  const shell = new THREE.Mesh(shellGeo, shellMat);
  root.add(shell);

  // Top L1 / R1 bumper triggers
  const triggerGeo = new THREE.BoxGeometry(0.32, 0.1, 0.22);
  const triggerMat = new THREE.MeshStandardMaterial({
    color: 0x2a2f4d,
    emissive: c1Col,
    emissiveIntensity: 0.25,
    metalness: 0.75,
    roughness: 0.22,
  });
  for (const sx of [-0.48, 0.48]) {
    const trig = new THREE.Mesh(triggerGeo, triggerMat);
    trig.position.set(sx, 0.44, -0.02);
    trig.rotation.z = sx > 0 ? -0.14 : 0.14;
    root.add(trig);
  }

  // Front face z offset = depth/2 + bevelThickness = 0.19
  const frontZ = 0.2;

  // Raised 3D D-Pad cross (left)
  const dpadMat = new THREE.MeshStandardMaterial({
    color: 0xe9d5ff,
    emissive: c2Col,
    emissiveIntensity: 0.35,
    metalness: 0.55,
    roughness: 0.25,
  });
  const dpadH = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.085, 0.08), dpadMat);
  dpadH.position.set(-0.46, 0.11, frontZ);
  const dpadV = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.26, 0.08), dpadMat);
  dpadV.position.set(-0.46, 0.11, frontZ);
  root.add(dpadH, dpadV);

  // 4 glowing 3D ABXY action buttons (right)
  const btnGeo = new THREE.CylinderGeometry(0.055, 0.058, 0.075, 16);
  const btnSpec = [
    [0, 0.12, 0x9bb4ff],
    [0.12, 0, 0xf2a6d0],
    [0, -0.12, 0x34d399],
    [-0.12, 0, 0xc4a3ff],
  ];
  for (const [bx, by, col] of btnSpec) {
    const b = new THREE.Mesh(
      btnGeo,
      new THREE.MeshStandardMaterial({
        color: col,
        emissive: col,
        emissiveIntensity: 0.65,
        metalness: 0.3,
        roughness: 0.22,
      }),
    );
    b.rotation.x = Math.PI / 2;
    b.position.set(0.46 + bx, 0.11 + by, frontZ);
    root.add(b);
  }

  // Dual sculpted 3D analog thumbsticks
  const stemGeo = new THREE.CylinderGeometry(0.045, 0.06, 0.1, 14);
  const capGeo = new THREE.CylinderGeometry(0.105, 0.09, 0.055, 20);
  const collarGeo = new THREE.TorusGeometry(0.11, 0.018, 8, 22);
  const stickMat = new THREE.MeshStandardMaterial({
    color: 0x2f3554,
    emissive: c1Col,
    emissiveIntensity: 0.25,
    metalness: 0.5,
    roughness: 0.35,
  });
  const ringMat = new THREE.MeshStandardMaterial({
    color: c1Col,
    emissive: c1Col,
    emissiveIntensity: 0.7,
  });

  for (const sx of [-0.23, 0.23]) {
    const collar = new THREE.Mesh(collarGeo, ringMat);
    collar.position.set(sx, -0.12, frontZ - 0.01);
    const stem = new THREE.Mesh(stemGeo, stickMat);
    stem.rotation.x = Math.PI / 2;
    stem.position.set(sx, -0.12, frontZ + 0.04);
    const cap = new THREE.Mesh(capGeo, stickMat);
    cap.rotation.x = Math.PI / 2;
    cap.position.set(sx, -0.12, frontZ + 0.095);
    root.add(collar, stem, cap);
  }

  // Center glowing Neon Core indicator
  const homeBtn = new THREE.Mesh(
    new THREE.CylinderGeometry(0.065, 0.065, 0.05, 16),
    new THREE.MeshStandardMaterial({
      color: c1Col,
      emissive: c1Col,
      emissiveIntensity: 0.95,
    }),
  );
  homeBtn.rotation.x = Math.PI / 2;
  homeBtn.position.set(0, 0.16, frontZ);
  root.add(homeBtn);

  // Subtle holographic frame halo around controller
  const halo = new THREE.Mesh(
    new THREE.TorusGeometry(0.95, 0.014, 8, 48),
    new THREE.MeshBasicMaterial({ color: c1Col, transparent: true, opacity: 0.35 }),
  );
  halo.rotation.x = 1.1;
  root.add(halo);

  return {
    root,
    animate(t, hover, nx, ny) {
      const amp = hover ? 0.62 : 0.44;
      root.rotation.y = Math.sin(t * 0.95) * amp + nx * 0.52;
      root.rotation.x = 0.26 + Math.cos(t * 0.75) * 0.12 - ny * 0.4;
      root.rotation.z = Math.sin(t * 0.65) * 0.08;
      root.position.y = Math.sin(t * 1.45) * 0.04;
      halo.rotation.z = t * 0.7;
    },
  };
}

function buildGearGeometry(teeth = 10, outerR = 0.48, rootR = 0.37, holeR = 0.16, depth = 0.1) {
  const shape = new THREE.Shape();
  const step = (Math.PI * 2) / teeth;
  for (let i = 0; i < teeth; i++) {
    const a0 = i * step;
    const a1 = a0 + step * 0.18;
    const a2 = a0 + step * 0.32;
    const a3 = a0 + step * 0.52;
    const a4 = a0 + step * 0.66;
    if (i === 0) shape.moveTo(Math.cos(a0) * rootR, Math.sin(a0) * rootR);
    else shape.lineTo(Math.cos(a0) * rootR, Math.sin(a0) * rootR);
    shape.lineTo(Math.cos(a1) * rootR, Math.sin(a1) * rootR);
    shape.lineTo(Math.cos(a2) * outerR, Math.sin(a2) * outerR);
    shape.lineTo(Math.cos(a3) * outerR, Math.sin(a3) * outerR);
    shape.lineTo(Math.cos(a4) * rootR, Math.sin(a4) * rootR);
  }
  shape.closePath();

  const hole = new THREE.Path();
  hole.absarc(0, 0, holeR, 0, Math.PI * 2, true);
  shape.holes.push(hole);

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.02,
    bevelSegments: 2,
  });
  geom.translate(0, 0, -depth / 2);
  return geom;
}

function roundedRectShape(w, h, r) {
  const s = new THREE.Shape();
  const x = -w / 2;
  const y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

function buildTechnicalModel(c1, c2) {
  const root = new THREE.Group();
  const c1Col = new THREE.Color(c1);
  const c2Col = new THREE.Color(c2);

  // Bot head assembly (offset slightly forward-right)
  const bot = new THREE.Group();
  bot.position.set(0.1, 0.14, 0.08);

  const headGeo = new THREE.ExtrudeGeometry(roundedRectShape(0.86, 0.68, 0.16), {
    depth: 0.42,
    bevelEnabled: true,
    bevelThickness: 0.07,
    bevelSize: 0.06,
    bevelSegments: 3,
  });
  headGeo.translate(0, 0, -0.21);

  const headMat = new THREE.MeshStandardMaterial({
    color: 0x26324d,
    emissive: c2Col,
    emissiveIntensity: 0.14,
    metalness: 0.78,
    roughness: 0.22,
  });
  bot.add(new THREE.Mesh(headGeo, headMat));

  // Glossy dark recessed face visor
  const visorGeo = new THREE.ExtrudeGeometry(roundedRectShape(0.68, 0.42, 0.1), {
    depth: 0.05,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.02,
    bevelSegments: 2,
  });
  const visor = new THREE.Mesh(
    visorGeo,
    new THREE.MeshStandardMaterial({
      color: 0x0a0e1a,
      metalness: 0.9,
      roughness: 0.12,
    }),
  );
  visor.position.set(0, 0.02, 0.26);
  bot.add(visor);

  // Twin glowing cyan cyber visor eyes
  const eyeGeo = new THREE.CapsuleGeometry(0.055, 0.07, 6, 12);
  const eyeMat = new THREE.MeshStandardMaterial({
    color: c1Col,
    emissive: c1Col,
    emissiveIntensity: 1.1,
  });
  for (const ex of [-0.17, 0.17]) {
    const eye = new THREE.Mesh(eyeGeo, eyeMat);
    eye.position.set(ex, 0.03, 0.32);
    bot.add(eye);
  }

  // Ear sensor pods & twin top antennas
  const earGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.1, 14);
  const podMat = new THREE.MeshStandardMaterial({
    color: c2Col,
    emissive: c2Col,
    emissiveIntensity: 0.35,
    metalness: 0.7,
    roughness: 0.25,
  });
  for (const ex of [-0.51, 0.51]) {
    const ear = new THREE.Mesh(earGeo, podMat);
    ear.rotation.z = Math.PI / 2;
    ear.position.set(ex, 0, 0);
    bot.add(ear);
  }

  const antStemGeo = new THREE.CylinderGeometry(0.022, 0.03, 0.26, 10);
  const antTipGeo = new THREE.SphereGeometry(0.06, 12, 12);
  for (const ax of [-0.22, 0.22]) {
    const ant = new THREE.Group();
    ant.position.set(ax, 0.4, 0);
    ant.rotation.z = ax > 0 ? -0.22 : 0.22;
    const stem = new THREE.Mesh(antStemGeo, headMat);
    stem.position.y = 0.12;
    const tip = new THREE.Mesh(antTipGeo, eyeMat);
    tip.position.y = 0.26;
    ant.add(stem, tip);
    bot.add(ant);
  }

  root.add(bot);

  // Precision 3D rotating toothed cogwheel gear behind/below
  const gear = new THREE.Mesh(
    buildGearGeometry(10, 0.46, 0.35, 0.15, 0.09),
    new THREE.MeshStandardMaterial({
      color: c1Col,
      emissive: c1Col,
      emissiveIntensity: 0.35,
      metalness: 0.85,
      roughness: 0.2,
    }),
  );
  gear.position.set(-0.42, -0.34, -0.26);
  gear.rotation.x = 0.24;
  gear.rotation.y = 0.28;
  root.add(gear);

  return {
    root,
    animate(t, hover, nx, ny) {
      const sway = hover ? 0.65 : 0.48;
      root.rotation.y = Math.sin(t * 0.9) * sway + nx * 0.55;
      root.rotation.x = 0.14 + Math.cos(t * 0.7) * 0.08 - ny * 0.4;
      bot.position.y = 0.14 + Math.sin(t * 1.6) * 0.045;
      gear.rotation.z = t * (hover ? 1.8 : 1.0);
    },
  };
}

function buildCulturalModel(c1, c2) {
  const root = new THREE.Group();
  const c1Col = new THREE.Color(c1);
  const c2Col = new THREE.Color(c2);

  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xe9e6ff,
    emissive: c1Col,
    emissiveIntensity: 0.18,
    metalness: 0.9,
    roughness: 0.14,
  });
  const darkGrillMat = new THREE.MeshStandardMaterial({
    color: 0x1d1833,
    metalness: 0.65,
    roughness: 0.38,
  });
  const noteMat = new THREE.MeshStandardMaterial({
    color: c2Col,
    emissive: c2Col,
    emissiveIntensity: 0.55,
    metalness: 0.45,
    roughness: 0.22,
  });

  // Retro chrome stage microphone assembly
  const mic = new THREE.Group();
  mic.position.set(-0.18, 0.0, 0);

  // Pill capsule acoustic grille head
  const capTop = new THREE.Mesh(new THREE.SphereGeometry(0.28, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), chromeMat);
  capTop.position.y = 0.44;
  const capBot = new THREE.Mesh(
    new THREE.SphereGeometry(0.28, 20, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2),
    chromeMat,
  );
  capBot.position.y = 0.2;
  const core = new THREE.Mesh(new THREE.CylinderGeometry(0.275, 0.275, 0.24, 20), darkGrillMat);
  core.position.y = 0.32;
  mic.add(capTop, capBot, core);

  // Signature chrome grille bands
  for (const ry of [0.22, 0.32, 0.42]) {
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.29, 0.018, 8, 28), chromeMat);
    band.rotation.x = Math.PI / 2;
    band.position.y = ry;
    mic.add(band);
  }
  const rib = new THREE.Mesh(new THREE.TorusGeometry(0.292, 0.016, 8, 28), chromeMat);
  rib.position.y = 0.32;
  mic.add(rib);

  // Swivel U-yoke cradle & stage desk stand
  const yoke = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.028, 10, 24, Math.PI), chromeMat);
  yoke.rotation.z = Math.PI;
  yoke.position.y = 0.32;
  mic.add(yoke);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.075, 0.62, 16), chromeMat);
  neck.position.y = -0.34;
  const standBase = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 0.09, 24), darkGrillMat);
  standBase.position.y = -0.68;
  const standRim = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.02, 8, 28), noteMat);
  standRim.rotation.x = Math.PI / 2;
  standRim.position.y = -0.65;
  mic.add(neck, standBase, standRim);
  root.add(mic);

  // Floating 3D beamed double music note (double-eighth note silhouette)
  const noteGroup = new THREE.Group();
  noteGroup.position.set(0.55, 0.25, 0.22);

  const headSphere = new THREE.SphereGeometry(0.11, 14, 12);
  const n1 = new THREE.Mesh(headSphere, noteMat);
  n1.scale.set(1.25, 0.88, 0.72);
  n1.rotation.z = 0.32;
  n1.position.set(-0.14, -0.22, 0);

  const n2 = new THREE.Mesh(headSphere, noteMat);
  n2.scale.set(1.25, 0.88, 0.72);
  n2.rotation.z = 0.32;
  n2.position.set(0.2, -0.14, 0);

  const stemGeo = new THREE.CylinderGeometry(0.028, 0.028, 0.52, 10);
  const s1 = new THREE.Mesh(stemGeo, noteMat);
  s1.position.set(-0.04, 0.04, 0);
  const s2 = new THREE.Mesh(stemGeo, noteMat);
  s2.position.set(0.3, 0.12, 0);

  const beam = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.085, 0.075), noteMat);
  beam.position.set(0.13, 0.32, 0);
  beam.rotation.z = 0.22;

  noteGroup.add(n1, n2, s1, s2, beam);
  root.add(noteGroup);

  return {
    root,
    animate(t, hover, nx, ny) {
      const spin = hover ? 0.75 : 0.42;
      root.rotation.y = Math.sin(t * 0.85) * 0.52 + t * spin * 0.15 + nx * 0.52;
      root.rotation.x = 0.16 + Math.sin(t * 0.7) * 0.08 - ny * 0.38;
      noteGroup.position.y = 0.26 + Math.sin(t * 2.1) * 0.09;
      noteGroup.rotation.y = t * 1.1;
      noteGroup.rotation.z = Math.sin(t * 1.6) * 0.12;
    },
  };
}

function buildLiteraryModel(c1, c2) {
  const root = new THREE.Group();
  const c1Col = new THREE.Color(c1);
  const c2Col = new THREE.Color(c2);

  // Open hardcover book angled toward viewer
  const book = new THREE.Group();
  book.position.set(-0.06, -0.18, 0);
  book.rotation.x = 0.48;

  const coverMat = new THREE.MeshStandardMaterial({
    color: 0x211e42,
    emissive: c2Col,
    emissiveIntensity: 0.2,
    metalness: 0.55,
    roughness: 0.32,
  });
  const pageMat = new THREE.MeshStandardMaterial({
    color: 0xf1f5ff,
    emissive: c1Col,
    emissiveIntensity: 0.12,
    metalness: 0.12,
    roughness: 0.42,
  });

  // Left & Right arched open page blocks
  const halfPageShape = (dir) => {
    const s = new THREE.Shape();
    s.moveTo(0, 0.02);
    s.bezierCurveTo(dir * 0.24, 0.19, dir * 0.48, 0.16, dir * 0.68, 0.08);
    s.lineTo(dir * 0.68, -0.03);
    s.bezierCurveTo(dir * 0.48, 0.04, dir * 0.24, 0.06, 0, -0.06);
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, {
      depth: 0.84,
      bevelEnabled: true,
      bevelThickness: 0.015,
      bevelSize: 0.015,
      bevelSegments: 2,
    });
    g.translate(0, 0, -0.42);
    return g;
  };

  book.add(new THREE.Mesh(halfPageShape(1), pageMat));
  book.add(new THREE.Mesh(halfPageShape(-1), pageMat));

  // Hardcover boards & center spine nestled cleanly beneath arched pages
  const boardGeo = new THREE.BoxGeometry(0.76, 0.045, 0.94);
  const coverL = new THREE.Mesh(boardGeo, coverMat);
  coverL.position.set(-0.37, -0.115, 0);
  coverL.rotation.z = -0.16;

  const coverR = new THREE.Mesh(boardGeo, coverMat);
  coverR.position.set(0.37, -0.115, 0);
  coverR.rotation.z = 0.16;

  const spine = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.94, 12), coverMat);
  spine.rotation.x = Math.PI / 2;
  spine.position.set(0, -0.155, 0);
  book.add(coverL, coverR, spine);

  // Subtle ribbon bookmark trailing from spine
  const bookmark = new THREE.Mesh(
    new THREE.BoxGeometry(0.06, 0.02, 0.28),
    new THREE.MeshStandardMaterial({ color: c1Col, emissive: c1Col, emissiveIntensity: 0.65 }),
  );
  bookmark.position.set(0.06, -0.13, 0.48);
  bookmark.rotation.x = 0.28;
  book.add(bookmark);
  root.add(book);

  // Floating 3D Metallic Fountain Quill Pen gliding above the open pages
  const quill = new THREE.Group();
  quill.position.set(0.24, 0.36, 0.22);
  quill.rotation.z = -0.58;
  quill.rotation.x = 0.2;

  const nibMat = new THREE.MeshStandardMaterial({
    color: c1Col,
    emissive: c1Col,
    emissiveIntensity: 0.65,
    metalness: 0.88,
    roughness: 0.14,
  });
  const barrelMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8ff,
    emissive: c2Col,
    emissiveIntensity: 0.28,
    metalness: 0.72,
    roughness: 0.2,
  });

  const nib = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.24, 4), nibMat);
  nib.rotation.x = Math.PI;
  nib.position.y = -0.34;

  const collarRing = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.016, 8, 18), nibMat);
  collarRing.rotation.x = Math.PI / 2;
  collarRing.position.y = -0.21;

  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.075, 0.54, 14), barrelMat);
  barrel.position.y = 0.06;

  // Stylized quill plume fin on top of pen
  const plumeShape = new THREE.Shape();
  plumeShape.moveTo(0, 0);
  plumeShape.bezierCurveTo(0.18, 0.18, 0.16, 0.42, 0.02, 0.58);
  plumeShape.bezierCurveTo(-0.1, 0.4, -0.08, 0.16, 0, 0);
  const plumeGeo = new THREE.ExtrudeGeometry(plumeShape, {
    depth: 0.03,
    bevelEnabled: true,
    bevelThickness: 0.01,
    bevelSize: 0.01,
  });
  plumeGeo.translate(0, 0, -0.015);
  const plume = new THREE.Mesh(plumeGeo, nibMat);
  plume.position.y = 0.18;

  quill.add(nib, collarRing, barrel, plume);
  root.add(quill);

  return {
    root,
    animate(t, hover, nx, ny) {
      const amp = hover ? 0.58 : 0.42;
      root.rotation.y = Math.sin(t * 0.85) * amp + nx * 0.52;
      root.rotation.x = 0.1 + Math.cos(t * 0.65) * 0.08 - ny * 0.38;
      quill.position.y = 0.36 + Math.sin(t * 1.9) * 0.065;
      quill.position.x = 0.24 + Math.cos(t * 1.4) * 0.05;
      quill.rotation.z = -0.58 + Math.sin(t * 1.9) * 0.08;
    },
  };
}

const BUILDERS = {
  Sports: buildSportsModel,
  Esports: buildEsportsModel,
  Technical: buildTechnicalModel,
  Cultural: buildCulturalModel,
  Literary: buildLiteraryModel,
};

/* ---------------- Single Shared Offscreen WebGL Manager ---------------- */

let sharedMgr = null;

function getSharedManager() {
  if (sharedMgr) return sharedMgr;
  try {
    const renderer = new THREE.WebGLRenderer({
      alpha: true,
      antialias: true,
      powerPreference: "high-performance",
    });
    renderer.setPixelRatio(1);
    renderer.setSize(CANVAS_SIZE, CANVAS_SIZE, false);
    renderer.setClearColor(0x000000, 0);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 20);
    camera.position.set(0, 0.18, 4.35);
    camera.lookAt(0, -0.02, 0);

    const ambient = new THREE.AmbientLight(0xffffff, 0.72);
    const hemi = new THREE.HemisphereLight(0xe0ecff, 0x1e1b4b, 0.75);
    const key = new THREE.DirectionalLight(0xffffff, 2.2);
    key.position.set(3, 4.2, 5);
    const accentKey = new THREE.PointLight(0xffffff, 3.8, 12);
    accentKey.position.set(2.4, 1.8, 2.4);
    const rimBack = new THREE.PointLight(0xffffff, 3.2, 12);
    rimBack.position.set(-2.4, -1.4, -2.0);
    scene.add(ambient, hemi, key, accentKey, rimBack);

    const models = new Map();
    const subscribers = new Set();
    let rafId = 0;
    const t0 = performance.now();

    const ensureModel = (cat, c1, c2) => {
      if (models.has(cat)) return models.get(cat);
      const make = BUILDERS[cat];
      if (!make) return null;
      const built = make(c1, c2);
      built.root.visible = false;
      scene.add(built.root);
      models.set(cat, built);
      return built;
    };

    const renderEntry = (entry, elapsedSec) => {
      const m = ensureModel(entry.cat, entry.c1, entry.c2);
      if (!m) return;
      const ctx = entry.canvas.getContext("2d");
      if (!ctx) return;
      accentKey.color.set(entry.c1);
      rimBack.color.set(entry.c2);
      const p = entry.pointerRef?.current || { hover: false, nx: 0, ny: 0 };
      const tx = p.hover ? p.nx || 0 : 0;
      const ty = p.hover ? p.ny || 0 : 0;
      entry.sx += (tx - entry.sx) * 0.12;
      entry.sy += (ty - entry.sy) * 0.12;
      m.animate(elapsedSec, Boolean(p.hover), entry.sx, entry.sy);
      m.root.visible = true;
      renderer.render(scene, camera);
      m.root.visible = false;
      ctx.clearRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
      ctx.drawImage(renderer.domElement, 0, 0, CANVAS_SIZE, CANVAS_SIZE);
      if (!entry.notified && entry.onReady) {
        entry.notified = true;
        entry.onReady();
      }
    };

    const step = (now) => {
      rafId = 0;
      if (document.hidden) return;
      const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
      const elapsedSec = reduced ? 0.45 : (now - t0) / 1000;
      let anyVisible = false;
      for (const entry of subscribers) {
        if (!entry.visible || entry.paused) continue;
        anyVisible = true;
        renderEntry(entry, elapsedSec);
      }
      if (anyVisible && !reduced) {
        rafId = requestAnimationFrame(step);
      }
    };

    const kick = () => {
      if (rafId || document.hidden) return;
      for (const entry of subscribers) {
        if (entry.visible && !entry.paused) {
          rafId = requestAnimationFrame(step);
          break;
        }
      }
    };

    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) kick();
    });

    sharedMgr = {
      subscribe(entry) {
        subscribers.add(entry);
        kick();
        return () => {
          subscribers.delete(entry);
        };
      },
      kick,
    };
    return sharedMgr;
  } catch {
    return null;
  }
}

export default function Category3D({ cat, c1, c2, pointerRef, paused = false, onReady, className = "" }) {
  const canvasRef = useRef(null);
  const entryRef = useRef(null);
  const pausedRef = useRef(paused);

  useEffect(() => {
    pausedRef.current = Boolean(paused);
    if (entryRef.current) {
      entryRef.current.paused = Boolean(paused);
      if (!paused) getSharedManager()?.kick();
    }
  }, [paused]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const mgr = getSharedManager();
    if (!mgr) return undefined;

    const entry = {
      cat,
      c1,
      c2,
      canvas,
      pointerRef,
      onReady,
      paused: pausedRef.current,
      visible: true,
      notified: false,
      sx: 0,
      sy: 0,
    };
    entryRef.current = entry;

    let io = null;
    if (typeof IntersectionObserver !== "undefined") {
      io = new IntersectionObserver(
        ([obs]) => {
          entry.visible = Boolean(obs?.isIntersecting);
          if (entry.visible && !entry.paused) mgr.kick();
        },
        { rootMargin: "120px" },
      );
      io.observe(canvas);
    }

    const unsub = mgr.subscribe(entry);
    return () => {
      entryRef.current = null;
      if (io) io.disconnect();
      unsub();
    };
  }, [cat, c1, c2, pointerRef, onReady]);

  return (
    <canvas
      ref={canvasRef}
      width={CANVAS_SIZE}
      height={CANVAS_SIZE}
      aria-hidden="true"
      className={className}
    />
  );
}
