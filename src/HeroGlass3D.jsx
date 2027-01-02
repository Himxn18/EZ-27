import React, { useEffect, useRef } from "react";
import * as THREE from "three";

/* Interactive Three.js 3D Glass Card stage responding smoothly to cursor movement
   while rendering ESPLENDIDEZ '27 Dusk / Deep Violet / Orange brand lighting & faceted crystal. */

function roundedCardShape(w, h, r) {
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

export default function HeroGlass3D({ pointerRef, paused = false, className = "" }) {
  const hostRef = useRef(null);
  const pausedRef = useRef(paused);

  useEffect(() => {
    pausedRef.current = Boolean(paused);
  }, [paused]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return undefined;

    let renderer = null;
    try {
      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: true,
        powerPreference: "high-performance",
      });
    } catch {
      return undefined;
    }

    const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
    renderer.setPixelRatio(dpr);
    renderer.setClearColor(0x000000, 0);
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    renderer.domElement.style.display = "block";
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 30);
    camera.position.set(0, 0, 5.4);

    // 60% Dusk Sky ambient, 30% Deep Violet key, 10% Warm Orange cursor-tracked rim highlight
    const ambient = new THREE.AmbientLight(0x9bb4ff, 0.9);
    const violetKey = new THREE.PointLight(0x7c3aed, 6.5, 16);
    violetKey.position.set(-2.6, 2.2, 3.0);
    const orangeRim = new THREE.PointLight(0xff6b2b, 5.8, 16);
    orangeRim.position.set(2.4, -1.6, 2.6);
    const cursorLight = new THREE.PointLight(0xc4a3ff, 5.0, 14);
    cursorLight.position.set(0, 0, 3.2);
    scene.add(ambient, violetKey, orangeRim, cursorLight);

    const cardGroup = new THREE.Group();

    // Sculpted 3D Beveled Frosted Glass Slab
    const cardGeo = new THREE.ExtrudeGeometry(roundedCardShape(3.55, 2.2, 0.24), {
      depth: 0.09,
      bevelEnabled: true,
      bevelThickness: 0.045,
      bevelSize: 0.045,
      bevelSegments: 4,
    });
    cardGeo.translate(0, 0, -0.045);

    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0x161f47,
      emissive: 0x1d1145,
      emissiveIntensity: 0.45,
      metalness: 0.14,
      roughness: 0.1,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      transparent: true,
      opacity: 0.34,
    });
    const glassSlab = new THREE.Mesh(cardGeo, glassMat);
    cardGroup.add(glassSlab);

    // Glowing Violet & Orange Glass Edge Frame
    const edgeWire = new THREE.LineSegments(
      new THREE.EdgesGeometry(cardGeo, 28),
      new THREE.LineBasicMaterial({ color: 0xc4a3ff, transparent: true, opacity: 0.52 }),
    );
    cardGroup.add(edgeWire);

    // Recessed inner dusk reticle border
    const innerGeo = new THREE.EdgesGeometry(
      new THREE.BoxGeometry(3.25, 1.9, 0.02),
    );
    const innerFrame = new THREE.LineSegments(
      innerGeo,
      new THREE.LineBasicMaterial({ color: 0xff8e42, transparent: true, opacity: 0.28 }),
    );
    innerFrame.position.z = 0.095;
    cardGroup.add(innerFrame);

    // Brand motif: Faceted 3D Phoenix Diamond Crystal + Orbital Rings
    const crystalPivot = new THREE.Group();
    crystalPivot.position.set(-1.38, 0.78, 0.22);

    const gemGeo = new THREE.OctahedronGeometry(0.24, 0);
    gemGeo.scale(0.82, 1.35, 0.82);
    const gemMesh = new THREE.Mesh(
      gemGeo,
      new THREE.MeshStandardMaterial({
        color: 0xe9d5ff,
        emissive: 0x7c3aed,
        emissiveIntensity: 0.75,
        metalness: 0.75,
        roughness: 0.15,
        flatShading: true,
      }),
    );
    const gemRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.36, 0.012, 8, 36),
      new THREE.MeshBasicMaterial({ color: 0xff8e42, transparent: true, opacity: 0.7 }),
    );
    gemRing.rotation.x = 1.15;
    gemRing.rotation.y = 0.35;
    crystalPivot.add(gemMesh, gemRing);
    cardGroup.add(crystalPivot);

    // Corner floating orange accent prism opposite crystal
    const accentOct = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.13, 0),
      new THREE.MeshStandardMaterial({
        color: 0xff8e42,
        emissive: 0xff6b2b,
        emissiveIntensity: 0.85,
        metalness: 0.6,
        roughness: 0.2,
      }),
    );
    accentOct.position.set(1.42, -0.78, 0.22);
    cardGroup.add(accentOct);

    scene.add(cardGroup);

    const updateSize = () => {
      const w = host.clientWidth || 1;
      const h = host.clientHeight || 1;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    };
    updateSize();

    let ro = null;
    if (typeof ResizeObserver !== "undefined") {
      ro = new ResizeObserver(updateSize);
      ro.observe(host);
    }

    let inView = true;
    let rafId = 0;
    let sx = 0;
    let sy = 0;
    const t0 = performance.now();

    let io = null;
    if (typeof IntersectionObserver !== "undefined") {
      io = new IntersectionObserver(
        ([entry]) => {
          inView = Boolean(entry?.isIntersecting);
          if (inView && !rafId) rafId = requestAnimationFrame(tick);
        },
        { rootMargin: "120px" },
      );
      io.observe(host);
    }

    const tick = (now) => {
      rafId = 0;
      if (!inView || document.hidden) return;

      const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
      const t = (now - t0) / 1000;
      const ptr = pointerRef?.current || { nx: 0, ny: 0 };
      const tx = reduced ? 0 : ptr.nx || 0;
      const ty = reduced ? 0 : ptr.ny || 0;

      sx += (tx - sx) * 0.085;
      sy += (ty - sy) * 0.085;

      if (!pausedRef.current) {
        const idleX = reduced ? 0 : Math.sin(t * 0.65) * 0.04;
        const idleY = reduced ? 0 : Math.cos(t * 0.55) * 0.05;

        cardGroup.rotation.y = sx * 0.28 + idleY;
        cardGroup.rotation.x = -sy * 0.2 + idleX;
        cardGroup.position.y = reduced ? 0 : Math.sin(t * 1.1) * 0.04;

        cursorLight.position.x = sx * 3.4;
        cursorLight.position.y = -sy * 2.2;
        orangeRim.position.x = 2.2 - sx * 1.4;

        gemMesh.rotation.y = t * 0.9 + sx * 0.8;
        gemRing.rotation.z = -t * 0.65;
        accentOct.rotation.x = t * 0.8;
        accentOct.rotation.y = t * 1.1;

        renderer.render(scene, camera);
      }

      if (!reduced) {
        rafId = requestAnimationFrame(tick);
      }
    };

    const onVis = () => {
      if (!document.hidden && inView && !rafId) {
        rafId = requestAnimationFrame(tick);
      }
    };
    document.addEventListener("visibilitychange", onVis);
    rafId = requestAnimationFrame(tick);

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      if (ro) ro.disconnect();
      if (io) io.disconnect();
      document.removeEventListener("visibilitychange", onVis);
      cardGeo.dispose();
      glassMat.dispose();
      gemGeo.dispose();
      innerGeo.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === host) {
        host.removeChild(renderer.domElement);
      }
    };
  }, [pointerRef]);

  return <div ref={hostRef} aria-hidden="true" className={className} />;
}
