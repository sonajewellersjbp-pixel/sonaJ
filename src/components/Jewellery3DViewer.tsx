"use client";

import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { RotateCw, ZoomIn, ZoomOut, Sparkles } from "lucide-react";
import { Model3DType } from "@/types";

interface Jewellery3DViewerProps {
  modelType: Model3DType;
  title?: string;
  availableFinishes?: string[];
  heightClass?: string;
}

type FinishKey = "gold" | "rose" | "silver";

const FINISH_MAP: Record<FinishKey, { label: string; hex: number; swatch: string }> = {
  gold: { label: "22K Antique Gold", hex: 0xd9a441, swatch: "#D9A441" },
  rose: { label: "Warm Rose Gold", hex: 0xd98a7c, swatch: "#D98A7C" },
  silver: { label: "Platinum Rhodium", hex: 0xdcdde2, swatch: "#DCDDE2" },
};

export function Jewellery3DViewer({
  modelType,
  title = "Interactive 3D Atelier Preview",
  availableFinishes,
  heightClass = "h-[360px] sm:h-[420px]",
}: Jewellery3DViewerProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [finish, setFinish] = useState<FinishKey>("gold");
  const [autoRotate, setAutoRotate] = useState(true);
  const [zoomScale, setZoomScale] = useState(1);

  const autoRotateRef = useRef(autoRotate);
  const zoomRef = useRef(zoomScale);
  const metalMatRef = useRef<THREE.MeshStandardMaterial | null>(null);

  useEffect(() => {
    autoRotateRef.current = autoRotate;
  }, [autoRotate]);

  useEffect(() => {
    zoomRef.current = zoomScale;
  }, [zoomScale]);

  useEffect(() => {
    if (metalMatRef.current) {
      metalMatRef.current.color.setHex(FINISH_MAP[finish].hex);
    }
  }, [finish]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || 420;
    const height = container.clientHeight || 360;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xfbeae3);

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 100);
    camera.position.set(0, 0.6, 5.2);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.25;
    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    // Luxury warm studio lighting
    const ambient = new THREE.AmbientLight(0xfff5ee, 1.4);
    scene.add(ambient);

    const keyLight = new THREE.DirectionalLight(0xfff0dd, 2.4);
    keyLight.position.set(4, 6, 5);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xf7c7d2, 1.3);
    rimLight.position.set(-5, 3, -3);
    scene.add(rimLight);

    const sparkleLight = new THREE.PointLight(0xffffff, 2.2, 14);
    sparkleLight.position.set(1.5, 2.2, 3.5);
    scene.add(sparkleLight);

    // Materials
    const metalMat = new THREE.MeshStandardMaterial({
      color: FINISH_MAP[finish].hex,
      metalness: 0.88,
      roughness: 0.18,
    });
    metalMatRef.current = metalMat;

    const rubyMat = new THREE.MeshPhysicalMaterial({
      color: 0xb52b4b,
      metalness: 0.1,
      roughness: 0.08,
      clearcoat: 1,
      clearcoatRoughness: 0.06,
      ior: 1.77,
    });

    const polkiMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      metalness: 0.05,
      roughness: 0.04,
      clearcoat: 1,
      ior: 2.1,
      emissive: 0xfff8f0,
      emissiveIntensity: 0.18,
    });

    const pearlMat = new THREE.MeshStandardMaterial({
      color: 0xfbf4ec,
      metalness: 0.15,
      roughness: 0.25,
    });

    const group = new THREE.Group();

    const addGemStone = (
      x: number,
      y: number,
      z: number,
      radius: number,
      mat: THREE.Material
    ) => {
      const bezel = new THREE.Mesh(
        new THREE.CylinderGeometry(radius * 1.25, radius * 1.35, 0.08, 12),
        metalMat
      );
      bezel.position.set(x, y, z);
      bezel.rotation.x = Math.PI / 2;
      group.add(bezel);

      const gem = new THREE.Mesh(
        new THREE.OctahedronGeometry(radius, 1),
        mat
      );
      gem.position.set(x, y, z + 0.04);
      gem.scale.set(1, 1, 0.65);
      group.add(gem);
    };

    if (modelType === "ring") {
      // Sculpted Ring Band
      const band = new THREE.Mesh(
        new THREE.TorusGeometry(0.95, 0.11, 24, 64),
        metalMat
      );
      band.rotation.x = Math.PI / 2.6;
      group.add(band);

      // Center Crimson Garnet Cushion
      const crownBase = new THREE.Mesh(
        new THREE.CylinderGeometry(0.46, 0.36, 0.2, 8),
        metalMat
      );
      crownBase.position.set(0, 0.92, 0.38);
      crownBase.rotation.x = -0.35;
      group.add(crownBase);

      const ruby = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.32, 0),
        rubyMat
      );
      ruby.position.set(0, 1.02, 0.43);
      ruby.scale.set(1.1, 0.85, 0.65);
      ruby.rotation.x = -0.35;
      group.add(ruby);

      // Halo of 10 Polki Diamonds
      for (let i = 0; i < 10; i++) {
        const angle = (i / 10) * Math.PI * 2;
        const px = Math.cos(angle) * 0.44;
        const py = 0.96 + Math.sin(angle) * 0.34;
        const pz = 0.4 + Math.sin(angle) * 0.12;
        const diamond = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.09, 0),
          polkiMat
        );
        diamond.position.set(px, py, pz);
        group.add(diamond);
      }
      group.position.y = -0.25;
    } else if (modelType === "bangle") {
      // Twin Royal Meenakari & Kundan Kadas
      for (let b = -1; b <= 1; b += 2) {
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(1.15, 0.16, 28, 72),
          metalMat
        );
        ring.position.y = b * 0.26;
        ring.rotation.x = Math.PI / 2.2;
        group.add(ring);

        const enamel = new THREE.Mesh(
          new THREE.TorusGeometry(1.15, 0.165, 16, 72),
          rubyMat
        );
        enamel.position.y = b * 0.26;
        enamel.rotation.x = Math.PI / 2.2;
        enamel.scale.set(1, 1, 0.35);
        group.add(enamel);

        for (let i = 0; i < 14; i++) {
          const angle = (i / 14) * Math.PI * 2;
          const x = Math.cos(angle) * 1.28;
          const z = Math.sin(angle) * 1.28;
          const gem = new THREE.Mesh(
            new THREE.OctahedronGeometry(0.08, 0),
            polkiMat
          );
          gem.position.set(x, b * 0.26 + Math.sin(angle) * 0.15, z * 0.9);
          group.add(gem);
        }
      }
      group.rotation.x = 0.25;
    } else if (modelType === "earring") {
      // Ornate Jhumka Pair
      for (let side = -1; side <= 1; side += 2) {
        const ear = new THREE.Group();
        ear.position.x = side * 0.85;

        // Top Crescent Stud
        addGemStone(0, 1.0, 0, 0.2, rubyMat);

        // Bell Dome
        const dome = new THREE.Mesh(
          new THREE.SphereGeometry(0.46, 24, 16, 0, Math.PI * 2, 0, Math.PI / 1.8),
          metalMat
        );
        dome.position.y = 0.35;
        ear.add(dome);

        // Crimson Meenakari Rim
        const rim = new THREE.Mesh(
          new THREE.TorusGeometry(0.46, 0.055, 16, 36),
          rubyMat
        );
        rim.rotation.x = Math.PI / 2;
        rim.position.y = 0.28;
        ear.add(rim);

        // Pearl Tassels
        for (let p = 0; p < 10; p++) {
          const ang = (p / 10) * Math.PI * 2;
          const px = Math.cos(ang) * 0.42;
          const pz = Math.sin(ang) * 0.42;
          const pearl = new THREE.Mesh(
            new THREE.SphereGeometry(0.065, 12, 12),
            pearlMat
          );
          pearl.position.set(px, 0.12, pz);
          ear.add(pearl);
        }

        // Center Drop
        const drop = new THREE.Mesh(
          new THREE.SphereGeometry(0.11, 16, 16),
          pearlMat
        );
        drop.position.y = -0.05;
        ear.add(drop);

        group.add(ear);
      }
      group.position.y = -0.35;
    } else if (modelType === "tikka") {
      // Crescent Chandbali Maang Tikka
      const chainPoints = 8;
      for (let i = 0; i < chainPoints; i++) {
        const pearl = new THREE.Mesh(
          new THREE.SphereGeometry(0.055, 12, 12),
          pearlMat
        );
        pearl.position.set(0, 1.4 - i * 0.16, 0);
        group.add(pearl);
      }
      const crescent = new THREE.Mesh(
        new THREE.TorusGeometry(0.55, 0.11, 18, 42, Math.PI * 1.35),
        metalMat
      );
      crescent.rotation.z = Math.PI * 0.82;
      crescent.position.y = -0.32;
      group.add(crescent);

      addGemStone(0, -0.35, 0.05, 0.22, rubyMat);
      for (let i = -3; i <= 3; i++) {
        const ang = i * 0.35 - Math.PI / 2;
        const pearl = new THREE.Mesh(
          new THREE.SphereGeometry(0.065, 12, 12),
          pearlMat
        );
        pearl.position.set(
          Math.cos(ang) * 0.68,
          -0.32 + Math.sin(ang) * 0.68,
          0
        );
        group.add(pearl);
      }
    } else {
      // Necklace / Choker / Payal Curved Kundan & Pearl Collar
      const isChoker = modelType === "choker";
      const radius = isChoker ? 1.25 : 1.38;
      const collar = new THREE.Mesh(
        new THREE.TorusGeometry(radius, 0.085, 20, 64, Math.PI * 1.35),
        metalMat
      );
      collar.rotation.z = Math.PI * 0.82;
      collar.position.y = 0.45;
      group.add(collar);

      const stoneCount = 11;
      for (let i = 0; i < stoneCount; i++) {
        const t = i / (stoneCount - 1);
        const angle = Math.PI * 0.85 + t * Math.PI * 1.3;
        const x = Math.cos(angle) * radius;
        const y = 0.45 + Math.sin(angle) * radius;
        const isCenter = i === Math.floor(stoneCount / 2);

        addGemStone(
          x,
          y,
          0.08,
          isCenter ? 0.21 : 0.13,
          isCenter || i % 2 === 0 ? rubyMat : polkiMat
        );

        const pearl = new THREE.Mesh(
          new THREE.SphereGeometry(isCenter ? 0.095 : 0.065, 14, 14),
          pearlMat
        );
        pearl.position.set(x * 1.13, y - 0.18, 0.06);
        group.add(pearl);
      }

      if (!isChoker) {
        // Extra Royal Rani Haar Lower Tier
        const lowerArc = new THREE.Mesh(
          new THREE.TorusGeometry(1.55, 0.045, 14, 56, Math.PI * 1.05),
          metalMat
        );
        lowerArc.rotation.z = Math.PI * 0.98;
        lowerArc.position.y = 0.15;
        group.add(lowerArc);

        addGemStone(0, -1.42, 0.08, 0.23, rubyMat);
      }
    }

    scene.add(group);

    // Pointer drag interaction
    let isDragging = false;
    let prevX = 0;
    let prevY = 0;

    const onPointerDown = (e: PointerEvent) => {
      isDragging = true;
      prevX = e.clientX;
      prevY = e.clientY;
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!isDragging) return;
      const dx = e.clientX - prevX;
      const dy = e.clientY - prevY;
      group.rotation.y += dx * 0.01;
      group.rotation.x = Math.max(
        -0.7,
        Math.min(0.7, group.rotation.x + dy * 0.008)
      );
      prevX = e.clientX;
      prevY = e.clientY;
    };
    const onPointerUp = () => {
      isDragging = false;
    };

    const domElem = renderer.domElement;
    domElem.style.touchAction = "none";
    domElem.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || 420;
      const h = container.clientHeight || 360;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener("resize", handleResize);

    let animId = 0;
    const animate = () => {
      animId = requestAnimationFrame(animate);
      if (autoRotateRef.current && !isDragging) {
        group.rotation.y += 0.007;
      }
      const targetScale = zoomRef.current;
      group.scale.lerp(
        new THREE.Vector3(targetScale, targetScale, targetScale),
        0.12
      );
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(animId);
      domElem.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("resize", handleResize);
      renderer.dispose();
    };
  }, [modelType]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="rounded-2xl border border-[#E6D5CF] overflow-hidden bg-[#FBEAE3]">
      <div className="flex items-center justify-between px-4 py-2.5 bg-white/80 border-b border-[#E6D5CF]">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-[#B52B4B]" strokeWidth={1.5} />
          <span className="text-xs font-semibold uppercase tracking-wider text-[#2A181D]">
            {title}
          </span>
        </div>
        <span className="text-[11px] text-[#6E4D55] hidden sm:inline">
          Drag to rotate 360°
        </span>
      </div>

      <div className={`relative w-full ${heightClass}`}>
        <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

        {/* Interactive Controls Overlay */}
        <div className="absolute bottom-3 left-3 right-3 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
          <div className="flex items-center gap-1.5 bg-white/90 backdrop-blur px-2.5 py-1.5 rounded-full border border-[#E6D5CF] pointer-events-auto shadow-sm">
            {(Object.keys(FINISH_MAP) as FinishKey[]).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => setFinish(key)}
                title={FINISH_MAP[key].label}
                className={`flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-medium transition ${
                  finish === key
                    ? "bg-[#B52B4B] text-white"
                    : "text-[#4A2E35] hover:bg-[#FBEAE3]"
                }`}
              >
                <span
                  className="w-2.5 h-2.5 rounded-full border border-black/15"
                  style={{ backgroundColor: FINISH_MAP[key].swatch }}
                />
                <span className="hidden sm:inline">
                  {key === "gold" ? "22K Gold" : key === "rose" ? "Rose" : "Silver"}
                </span>
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5 bg-white/90 backdrop-blur px-2 py-1 rounded-full border border-[#E6D5CF] pointer-events-auto shadow-sm">
            <button
              type="button"
              onClick={() => setZoomScale((z) => Math.max(0.75, z - 0.15))}
              aria-label="Zoom out 3D jewellery"
              className="p-1.5 rounded-full hover:bg-[#FBEAE3] text-[#2A181D]"
            >
              <ZoomOut className="w-3.5 h-3.5" strokeWidth={1.6} />
            </button>
            <button
              type="button"
              onClick={() => setZoomScale((z) => Math.min(1.5, z + 0.15))}
              aria-label="Zoom in 3D jewellery"
              className="p-1.5 rounded-full hover:bg-[#FBEAE3] text-[#2A181D]"
            >
              <ZoomIn className="w-3.5 h-3.5" strokeWidth={1.6} />
            </button>
            <button
              type="button"
              onClick={() => setAutoRotate((r) => !r)}
              aria-label="Toggle auto rotation"
              className={`p-1.5 rounded-full transition ${
                autoRotate
                  ? "bg-[#B52B4B] text-white"
                  : "hover:bg-[#FBEAE3] text-[#2A181D]"
              }`}
            >
              <RotateCw className="w-3.5 h-3.5" strokeWidth={1.6} />
            </button>
          </div>
        </div>
      </div>

      {availableFinishes && availableFinishes.length > 0 && (
        <div className="px-4 py-2 bg-[#FBEAE3] text-[11px] text-[#5D3D44] flex items-center justify-between border-t border-[#E6D5CF]">
          <span>Craft Finish: {FINISH_MAP[finish].label}</span>
          <span>Real-Time WebGL 3D</span>
        </div>
      )}
    </div>
  );
}
