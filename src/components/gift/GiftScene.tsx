"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Environment, Lightformer, ContactShadows } from "@react-three/drei";
import * as THREE from "three";
import gsap from "gsap";
import { createDiamondGeometry } from "./diamondGeometry";
import { createGift, giftMaterials, type CreatedGift } from "./openSourceGift";

export type GiftPhase = "box" | "opening" | "diamond";

// Lid hover pose once open (adapted from NoelGreetings' HOVER, scaled to this
// box so lid + bow stay inside the desktop frame).
const LID_OPEN = { x: 0.55, y: 0.9, z: -0.55, rx: -0.35, rz: -0.42 };
const BOX_H = 1.5;

function disposeGift(g: CreatedGift) {
  g.group.traverse((o) => {
    if (o instanceof THREE.Mesh) o.geometry.dispose();
  });
  g.mats.box.dispose();
  g.mats.ribbon.dispose();
}

export interface GiftColors {
  gift: string;
  ribbon: string;
  gold: string;
}

interface SceneProps {
  phase: GiftPhase;
  colors: GiftColors;
  reduced: boolean;
  onOpened: () => void;
}

function Diamond({
  visible,
  ref,
}: {
  visible: boolean;
  ref?: React.Ref<THREE.Group>;
}) {
  const [geo] = useState<THREE.BufferGeometry>(() => createDiamondGeometry());

  return (
    <group ref={ref} name="diamond" visible={visible} scale={0.001}>
      <mesh geometry={geo} castShadow={false}>
        <meshPhysicalMaterial
          color="#4C8DFF"
          metalness={0}
          roughness={0.03}
          transmission={1}
          thickness={1.25}
          ior={2.42}
          specularIntensity={1}
          envMapIntensity={2.6}
          clearcoat={1}
          clearcoatRoughness={0.05}
          iridescence={0.4}
          iridescenceIOR={1.6}
          attenuationColor="#1D4ED8"
          attenuationDistance={1.9}
          flatShading
        />
      </mesh>
      {/* inner core adds sparkle where refraction goes dark */}
      <mesh scale={0.55}>
        <octahedronGeometry args={[1, 0]} />
        <meshBasicMaterial color="#BFDBFE" transparent opacity={0.4} />
      </mesh>
    </group>
  );
}

function GiftRig({ phase, colors, reduced, onOpened }: SceneProps) {
  const boxGroup = useRef<THREE.Group>(null);
  const diamondGroup = useRef<THREE.Group>(null);
  const glowLight = useRef<THREE.PointLight>(null);
  const glowDisc = useRef<THREE.Mesh>(null);
  const sparkGroup = useRef<THREE.Group>(null);
  const phaseRef = useRef<GiftPhase>(phase);
  const tlRef = useRef<gsap.core.Timeline | null>(null);
  const openedRef = useRef(false);

  const gift = useMemo<CreatedGift>(
    () =>
      createGift({
        w: 2.4,
        h: BOX_H,
        lidH: 0.42,
        over: 0.1, // lid half-width = 1.3, same as the fit constants assume
        band: 0.31,
        mats: giftMaterials({ box: colors.gift, ribbon: colors.ribbon }),
      }),
    [colors.gift, colors.ribbon],
  );
  // Dispose the previous box when the palette changes (StrictMode-safe: never
  // disposes the instance currently in use).
  const prevGift = useRef<CreatedGift | null>(null);
  useEffect(() => {
    if (prevGift.current && prevGift.current !== gift) disposeGift(prevGift.current);
    prevGift.current = gift;
  }, [gift]);

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  const setFinalState = () => {
    if (gift.lid) {
      gift.lid.position.set(LID_OPEN.x, BOX_H + LID_OPEN.y, LID_OPEN.z);
      gift.lid.rotation.set(LID_OPEN.rx, 0, LID_OPEN.rz);
    }
    if (glowLight.current) glowLight.current.intensity = 4.5;
    if (glowDisc.current) {
      const m = glowDisc.current.material as THREE.MeshBasicMaterial;
      m.opacity = 0.5;
    }
    if (diamondGroup.current) {
      diamondGroup.current.visible = true;
      diamondGroup.current.position.y = 1.75;
      diamondGroup.current.scale.setScalar(0.8);
    }
    openedRef.current = true;
  };

  // Phase-driven choreography (shake → glow → lid → diamond rise).
  useEffect(() => {
    if (phase === "box") {
      openedRef.current = false;
      gsap.set(gift.lid.position, { x: 0, y: BOX_H, z: 0 });
      gsap.set(gift.lid.rotation, { x: 0, y: 0, z: 0 });
      return;
    }

    if (phase === "diamond") {
      if (!openedRef.current) setFinalState();
      return;
    }

    // phase === "opening"
    if (reduced) {
      const t = setTimeout(() => {
        setFinalState();
        onOpened();
      }, 350);
      return () => clearTimeout(t);
    }

    const tl = gsap.timeline({
      onComplete: () => {
        openedRef.current = true;
        onOpened();
      },
    });
    tlRef.current = tl;

    const glowMat = glowDisc.current
      ? (glowDisc.current.material as THREE.MeshBasicMaterial)
      : null;

    // 1) gentle shake — the wrapping loosens before the lid gives way
    if (boxGroup.current) {
      tl.to(boxGroup.current.rotation, {
        z: 0.05,
        x: -0.02,
        duration: 0.11,
        yoyo: true,
        repeat: 5,
        ease: "sine.inOut",
      });
    }
    // 2) golden light blooms from inside
    if (glowLight.current) {
      tl.to(glowLight.current, { intensity: 10, duration: 0.8, ease: "power2.out" }, 0.35);
    }
    if (glowMat) {
      tl.to(glowMat, { opacity: 0.9, duration: 0.8, ease: "power2.out" }, 0.35);
    }
    // 3) lid lifts and tilts, bow riding along with it
    tl.to(
      gift.lid.position,
      {
        x: LID_OPEN.x,
        y: BOX_H + LID_OPEN.y,
        z: LID_OPEN.z,
        duration: 1.15,
        ease: "power2.inOut",
      },
      0.65,
    );
    tl.to(
      gift.lid.rotation,
      { x: LID_OPEN.rx, z: LID_OPEN.rz, duration: 1.15, ease: "power2.inOut" },
      0.65,
    );
    // 4) diamond rises out of the box
    if (diamondGroup.current) {
      const d = diamondGroup.current;
      d.visible = true;
      tl.fromTo(
        d.scale,
        { x: 0.001, y: 0.001, z: 0.001 },
        { x: 0.8, y: 0.8, z: 0.8, duration: 0.7, ease: "back.out(1.8)" },
        1.25,
      );
      tl.fromTo(
        d.position,
        { y: 0.35 },
        { y: 1.75, duration: 1.0, ease: "power2.out" },
        1.3,
      );
    }
    if (glowLight.current) {
      tl.to(glowLight.current, { intensity: 4.5, duration: 0.8 }, 2.0);
    }

    return () => {
      tl.kill();
    };
  }, [phase, reduced, onOpened, gift]);

  useEffect(() => {
    return () => {
      tlRef.current?.kill();
    };
  }, []);

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime;

    // idle float of the whole box (only while waiting to be opened)
    if (phaseRef.current === "box" && boxGroup.current) {
      boxGroup.current.position.y = Math.sin(t * 1.15) * 0.06;
      boxGroup.current.rotation.y = Math.sin(t * 0.45) * 0.1;
    }

    // lid keeps a slow float once open (bob + sway, as in the source scene)
    if (phaseRef.current === "diamond" && gift.lid) {
      gift.lid.position.y = BOX_H + LID_OPEN.y + Math.sin(t * 1.9) * 0.05;
      gift.lid.rotation.x = LID_OPEN.rx + Math.sin(t * 1.3) * 0.03;
      gift.lid.rotation.z = LID_OPEN.rz + Math.sin(t * 1.1) * 0.04;
    }

    // diamond float + spin once revealed
    if (phaseRef.current === "diamond" && diamondGroup.current) {
      const d = diamondGroup.current;
      d.rotation.y += delta * 0.75;
      d.rotation.z = Math.sin(t * 0.9) * 0.1;
      d.position.y = 1.75 + Math.sin(t * 1.5) * 0.12;
    }

    // orbiting sparkles
    if (sparkGroup.current) {
      sparkGroup.current.visible = phaseRef.current === "diamond";
      sparkGroup.current.rotation.y += delta * 0.5;
      sparkGroup.current.position.y =
        (phaseRef.current === "diamond" ? 1.75 : 0) + Math.sin(t * 1.5) * 0.12;
    }
  });

  return (
    <group>
      <ambientLight intensity={0.5} />
      <directionalLight position={[4, 7, 4]} intensity={1.15} color="#FFF6EE" />
      <directionalLight position={[-5, 3, -4]} intensity={0.5} color="#FCECEF" />
      <pointLight
        ref={glowLight}
        position={[0, 0.55, 0]}
        intensity={0}
        distance={7}
        color="#FFD98A"
      />

      <Environment resolution={128} frames={1}>
        <Lightformer intensity={4} position={[0, 6, -8]} scale={[12, 8, 1]} color="#FFFFFF" />
        <Lightformer intensity={2.4} position={[-6, 2, -2]} scale={[8, 8, 1]} color="#FFE9DA" />
        <Lightformer intensity={2.4} position={[6, 3, 2]} scale={[8, 8, 1]} color="#FFF7F0" />
        <Lightformer form="ring" intensity={3} position={[0, 5, 2]} scale={6} color="#FFFFFF" />
      </Environment>

      <group ref={boxGroup}>
        {/* open-source gift box: hollow rounded body, full cross ribbon,
            separate lid with bow — see openSourceGift.ts for attribution */}
        <primitive object={gift.group} />

        {/* inner golden glow, hovering at the rim so it reads through the opening */}
        <mesh ref={glowDisc} position={[0, 1.42, 0]} rotation-x={-Math.PI / 2}>
          <circleGeometry args={[0.95, 40]} />
          <meshBasicMaterial
            color="#FFD98A"
            transparent
            opacity={0}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </mesh>

        <Diamond visible ref={diamondGroup} />
      </group>

      {/* orbiting sparkle shards */}
      <group ref={sparkGroup} visible={false}>
        {Array.from({ length: 14 }, (_, i) => {
          const a = (i / 14) * Math.PI * 2;
          const r = 1.7 + (i % 3) * 0.35;
          return (
            <mesh
              key={i}
              position={[Math.cos(a) * r, ((i % 5) - 2) * 0.3, Math.sin(a) * r]}
              rotation={[a, a * 1.7, 0]}
              scale={0.09 + (i % 4) * 0.03}
            >
              <octahedronGeometry args={[1, 0]} />
              <meshStandardMaterial
                color="#FFE9B8"
                emissive="#D9B875"
                emissiveIntensity={0.9}
                metalness={0.9}
                roughness={0.2}
              />
            </mesh>
          );
        })}
      </group>

      <ContactShadows
        position={[0, -0.03, 0]}
        opacity={0.32}
        scale={9}
        blur={2.8}
        far={2.4}
        resolution={256}
        color="#7A3340"
        frames={1}
      />
    </group>
  );
}

/* Authored camera rig (desktop look) — the fit logic only ever pulls the
   camera FURTHER back, so desktop keeps its authored distance at rest. */
const CAM_TARGET = new THREE.Vector3(0, 0.75, 0);
const CAM_OFFSET = new THREE.Vector3(0, 0.6, 7.2); // authored position − target
const CAM_DIST = CAM_OFFSET.length();
const BASE_PITCH = Math.atan2(CAM_OFFSET.y, Math.hypot(CAM_OFFSET.x, CAM_OFFSET.z));
const PITCH_BOOST = 0.3; // extra look-down while the box opens, to reveal the interior
const FIT_HALF_W = 1.45; // box half-width (1.3) + breathing room
const FIT_HALF_H = 1.65; // box vertical half-extent from the aim point
const FIT_FILL = 0.78; // fraction of the viewport the box may occupy
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/**
 * Camera rig: responsive dolly-back fit (never closer than the authored
 * desktop distance), a cinematic look-down while the box opens, subtle idle
 * sway + pointer parallax, and drag-to-orbit so the box can be inspected.
 */
function CameraRig({ phase, reduced }: { phase: GiftPhase; reduced: boolean }) {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const size = useThree((s) => s.size);
  const gl = useThree((s) => s.gl);

  const dist = useRef(CAM_DIST);
  const boost = useRef(0);
  const yawT = useRef(0); // drag targets
  const pitchT = useRef(0);
  const yawC = useRef(0); // smoothed drag
  const pitchC = useRef(0);
  const ptr = useRef({ x: 0, y: 0 }); // pointer parallax target
  const ptrC = useRef({ x: 0, y: 0 });
  const dragId = useRef<number | null>(null);
  const dragXY = useRef({ x: 0, y: 0 });

  // Fit: dolly back along the authored view direction until the box fits.
  useEffect(() => {
    const aspect = Math.max(size.width, 1) / Math.max(size.height, 1);
    const vTan = Math.tan(((camera.fov ?? 35) * Math.PI) / 360);
    const distW = FIT_HALF_W / (vTan * aspect * FIT_FILL);
    const distH = FIT_HALF_H / (vTan * FIT_FILL);
    dist.current = Math.max(CAM_DIST, distW, distH);
  }, [camera, size.width, size.height]);

  // Cinematic look-down once the box starts opening; drag offsets ease home
  // when the stage resets.
  useEffect(() => {
    const boostTarget = phase === "box" ? 0 : PITCH_BOOST;
    gsap.to(boost, {
      value: boostTarget,
      duration: reduced ? 0 : 1.3,
      ease: "power2.inOut",
      overwrite: "auto",
    });
    if (phase === "box") {
      gsap.to(yawT, { value: 0, duration: reduced ? 0 : 0.9, ease: "power2.out", overwrite: "auto" });
      gsap.to(pitchT, { value: 0, duration: reduced ? 0 : 0.9, ease: "power2.out", overwrite: "auto" });
    }
  }, [phase, reduced]);

  // Pointer parallax + drag-to-orbit on the canvas itself (overlay buttons
  // never start a drag, so their clicks stay clean).
  useEffect(() => {
    const el = gl.domElement;
    const onMove = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      ptr.current.x = ((e.clientX - r.left) / Math.max(r.width, 1)) * 2 - 1;
      ptr.current.y = ((e.clientY - r.top) / Math.max(r.height, 1)) * 2 - 1;
      if (dragId.current !== e.pointerId) return;
      const dx = e.clientX - dragXY.current.x;
      const dy = e.clientY - dragXY.current.y;
      dragXY.current.x = e.clientX;
      dragXY.current.y = e.clientY;
      yawT.current = clamp(yawT.current + dx * 0.005, -0.75, 0.75);
      pitchT.current = clamp(pitchT.current - dy * 0.004, -0.18, 0.18);
    };
    const onDown = (e: PointerEvent) => {
      dragId.current = e.pointerId;
      dragXY.current.x = e.clientX;
      dragXY.current.y = e.clientY;
      try {
        el.setPointerCapture(e.pointerId);
      } catch {
        /* pointer already gone */
      }
    };
    const onUp = (e: PointerEvent) => {
      if (dragId.current === e.pointerId) dragId.current = null;
    };
    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerdown", onDown);
    el.addEventListener("pointerup", onUp);
    el.addEventListener("pointercancel", onUp);
    return () => {
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerdown", onDown);
      el.removeEventListener("pointerup", onUp);
      el.removeEventListener("pointercancel", onUp);
    };
  }, [gl]);

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime;
    const kD = 1 - Math.exp(-delta * 7);
    const kP = 1 - Math.exp(-delta * 3.5);
    yawC.current += (yawT.current - yawC.current) * kD;
    pitchC.current += (pitchT.current - pitchC.current) * kD;
    ptrC.current.x += (ptr.current.x - ptrC.current.x) * kP;
    ptrC.current.y += (ptr.current.y - ptrC.current.y) * kP;

    const swayYaw = reduced ? 0 : Math.sin(t * 0.16) * 0.04;
    const swayPitch = reduced ? 0 : Math.sin(t * 0.22) * 0.02;
    const paraYaw = reduced ? 0 : ptrC.current.x * 0.05;
    const paraPitch = reduced ? 0 : ptrC.current.y * 0.03;

    const yaw = swayYaw + paraYaw + yawC.current;
    const pitch = BASE_PITCH + boost.current + swayPitch + paraPitch + pitchC.current;
    const d = dist.current;
    const cp = Math.cos(pitch);
    camera.position.set(
      CAM_TARGET.x + d * cp * Math.sin(yaw),
      CAM_TARGET.y + d * Math.sin(pitch),
      CAM_TARGET.z + d * cp * Math.cos(yaw),
    );
    camera.lookAt(CAM_TARGET);
  });

  return null;
}

/**
 * Full-screen R3F canvas for the gift experience.
 * Lazy-loaded by GiftFlow so Three.js never blocks earlier stages.
 */
export default function GiftScene(props: SceneProps) {
  return (
    <Canvas
      dpr={[1, 1.75]}
      camera={{ fov: 35, position: [0, 1.35, 7.2] }}
      gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
      style={{ touchAction: "pan-y" }}
      onCreated={({ camera }) => {
        camera.lookAt(0, 0.75, 0);
      }}
    >
      <CameraRig phase={props.phase} reduced={props.reduced} />
      <GiftRig {...props} />
    </Canvas>
  );
}
