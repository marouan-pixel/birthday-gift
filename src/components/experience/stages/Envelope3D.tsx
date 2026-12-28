"use client";

import { Component, Suspense, useEffect, useMemo, type ReactNode } from "react";
import { Canvas } from "@react-three/fiber";
import { Environment, Lightformer, useGLTF } from "@react-three/drei";
import * as THREE from "three";

export interface Envelope3DApi {
  /** Pivot group hinged on the flap's top edge — tween `rotation.x` to open. */
  flapPivot: THREE.Group | null;
}

interface Envelope3DProps {
  colors: { envelope: string; envelopeDark: string };
  onReady: (api: Envelope3DApi) => void;
}

const MODEL_URL = "/models/envelope.glb";

const FOV = 32;
/**
 * The canvas covers the envelope box plus 70% extra height above it (so the
 * opened flap has room). With the box at 1.45:1 the canvas aspect is
 * 1.45 / 1.7 — sizing the visible model-space height so the 0.16-wide model
 * fills the canvas width puts the 0.11-tall envelope flush with the bottom
 * (aligned with the DOM seal / leaves / shadow positioned on the box).
 * Keep in sync with `-top-[70%] h-[170%]` on the wrapper below.
 */
const VIEW_H = (0.16 * 1.7) / 1.45;
const CAM_Y = VIEW_H / 2;
const CAM_Z = VIEW_H / 2 / Math.tan((FOV * Math.PI) / 360);
/** Model-space y of the flap's top hinge edge. */
const FLAP_HINGE_Y = 0.108;

useGLTF.preload(MODEL_URL);

/** Flat envelope-shaped plane shown while the GLB loads (or if it fails). */
function EnvelopePlaceholder({ colors }: { colors: Envelope3DProps["colors"] }) {
  return (
    <mesh position={[0, 0.055, 0]}>
      <planeGeometry args={[0.16, 0.11]} />
      <meshBasicMaterial color={colors.envelopeDark} transparent opacity={0.85} />
    </mesh>
  );
}

/** Keeps a failed model load from taking down the whole stage. */
class ModelBoundary extends Component<
  { onError: () => void; fallback: ReactNode; children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch() {
    this.props.onError();
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

function EnvelopeModel({ colors, onReady }: Envelope3DProps) {
  const { scene } = useGLTF(MODEL_URL);
  const { envelope, envelopeDark } = colors;

  const built = useMemo(() => {
    const root = scene.clone(true);
    const light = new THREE.Color(envelope);
    const dark = new THREE.Color(envelopeDark);
    const folds = light.clone().lerp(dark, 0.35);

    root.traverse((obj) => {
      if (!(obj as THREE.Mesh).isMesh) return;
      const name = obj.name;
      if (name === "Heart seal") {
        // The reference design calls for a circular wax seal with a white
        // heart — rendered as the DOM WaxSeal overlay at this same spot.
        obj.visible = false;
        return;
      }
      const color = name === "Flap" ? light : name === "Side folds" ? folds : dark;
      (obj as THREE.Mesh).material = new THREE.MeshStandardMaterial({
        color,
        roughness: 0.72,
        metalness: 0,
        side: THREE.DoubleSide,
      });
    });

    // Re-hinge the flap: pivot on its top edge, geometry offset to local origin.
    const flap = root.getObjectByName("Flap") as THREE.Mesh | undefined;
    let flapPivot: THREE.Group | null = null;
    if (flap) {
      flapPivot = new THREE.Group();
      flapPivot.position.set(0, FLAP_HINGE_Y, 0);
      flap.position.set(0, -FLAP_HINGE_Y, 0);
      flap.removeFromParent();
      flapPivot.add(flap);
      root.add(flapPivot);
    }

    return { root, flapPivot };
  }, [scene, envelope, envelopeDark]);

  useEffect(() => {
    onReady({ flapPivot: built.flapPivot });
  }, [built, onReady]);

  return <primitive object={built.root} />;
}

export default function Envelope3D({ colors, onReady }: Envelope3DProps) {
  return (
    <div className="pointer-events-none absolute -top-[70%] left-0 z-20 h-[170%] w-full">
      <Canvas
        dpr={[1, 1.75]}
        camera={{ fov: FOV, position: [0, CAM_Y, CAM_Z], near: 0.05, far: 2 }}
        gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
        style={{ touchAction: "pan-y" }}
        onCreated={({ camera }) => {
          // R3F's default camera looks at the origin, which would pitch this
          // camera down; the framing math assumes a straight-ahead horizontal view.
          camera.rotation.set(0, 0, 0);
        }}
      >
        <ambientLight intensity={0.5} />
        <directionalLight position={[-0.3, 0.6, 0.6]} intensity={1.1} color="#FFF6EE" />
        <directionalLight position={[0.5, -0.2, 0.4]} intensity={0.4} color="#FCECEF" />
        <Environment resolution={128} frames={1}>
          <Lightformer intensity={3.2} position={[0, 3, -4]} scale={[6, 4, 1]} color="#FFFFFF" />
          <Lightformer intensity={2} position={[-3, 0.5, -1.5]} scale={[4, 4, 1]} color="#FFE9DA" />
          <Lightformer intensity={2} position={[3, 1.5, 1.5]} scale={[4, 4, 1]} color="#FFF7F0" />
        </Environment>
        <ModelBoundary
          onError={() => onReady({ flapPivot: null })}
          fallback={<EnvelopePlaceholder colors={colors} />}
        >
          <Suspense fallback={<EnvelopePlaceholder colors={colors} />}>
            <EnvelopeModel colors={colors} onReady={onReady} />
          </Suspense>
        </ModelBoundary>
      </Canvas>
    </div>
  );
}
