import { Component, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type { Category, DesignElement, PrintArea, Side } from '../../../../shared/types';
import { SILHOUETTES, VIEWBOX } from '../../../../shared/reference/silhouettes';
import { renderDesignCanvas } from './renderDesignCanvas';
import { shade } from '../../../utils/design';

export type Lighting = 'bright' | 'normal' | 'dim';

export const LIGHTING: Record<Lighting, { label: string; ambient: number; key: number; fill: number; bg: string }> = {
  bright: { label: 'Bright (daylight)', ambient: 1.6, key: 2.6, fill: 1.2, bg: '#ffffff' },
  normal: { label: 'Normal (indoor)', ambient: 1.05, key: 1.9, fill: 0.7, bg: '#eeeeee' },
  dim: { label: 'Dim (evening)', ambient: 0.35, key: 0.8, fill: 0.25, bg: '#2f3131' },
};

const SCALE = 1 / 50; // 100 units wide → 2 world units
const toWorld = ([x, y]: [number, number]) => new THREE.Vector2((x - VIEWBOX.w / 2) * SCALE, -(y - VIEWBOX.h / 2) * SCALE);

function buildGeometries(category: Category) {
  const shape = new THREE.Shape(SILHOUETTES[category].map(toWorld));
  const depth = 0.18;
  const bevel = 0.12;
  const body = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: 0.05, bevelSegments: 8, curveSegments: 4 });
  body.translate(0, 0, -depth / 2);
  const face = new THREE.ShapeGeometry(shape, 4);
  // UVs over the full viewBox so the texture lines up with 2D coordinates
  const pos = face.attributes.position;
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    uv[i * 2] = (pos.getX(i) / SCALE + VIEWBOX.w / 2) / VIEWBOX.w;
    uv[i * 2 + 1] = 1 - (VIEWBOX.h / 2 - pos.getY(i) / SCALE) / VIEWBOX.h;
  }
  face.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return { body, face, faceZ: depth / 2 + bevel + 0.003 };
}

function useSideTexture(category: Category, colourHex: string, side: Side, elements: DesignElement[], area: PrintArea, onError: () => void) {
  const [tex, setTex] = useState<THREE.CanvasTexture | null>(null);
  useEffect(() => {
    let alive = true;
    renderDesignCanvas(category, colourHex, side, elements, area)
      .then((canvas) => {
        if (!alive) return;
        const t = new THREE.CanvasTexture(canvas);
        t.colorSpace = THREE.SRGBColorSpace;
        t.anisotropy = 8;
        setTex((old) => {
          old?.dispose();
          return t;
        });
      })
      .catch(() => alive && onError());
    return () => {
      alive = false;
    };
  }, [category, colourHex, side, elements, area, onError]);
  return tex;
}

function CameraRig({ zoom }: { zoom: number }) {
  const { camera } = useThree();
  useEffect(() => {
    camera.position.set(0, 0, 6.2 / zoom);
    camera.lookAt(0, 0, 0);
  }, [zoom, camera]);
  return null;
}

interface Props {
  category: Category;
  colourHex: string;
  elements: DesignElement[];
  printAreas: Record<Side, PrintArea>;
  rotation: number; // degrees 0-360
  tilt: number; // degrees 0-45
  zoom: number; // 1-3
  lighting: Lighting;
  onError: () => void;
}

function Scene({ category, colourHex, elements, printAreas, rotation, tilt, zoom, lighting, onError }: Props) {
  const geo = useMemo(() => buildGeometries(category), [category]);
  const front = useSideTexture(category, colourHex, 'front', elements, printAreas.front, onError);
  const back = useSideTexture(category, colourHex, 'back', elements, printAreas.back, onError);
  const L = LIGHTING[lighting];
  useEffect(() => () => {
    geo.body.dispose();
    geo.face.dispose();
  }, [geo]);
  return (
    <>
      <CameraRig zoom={zoom} />
      <color attach="background" args={[L.bg]} />
      <ambientLight intensity={L.ambient} />
      <directionalLight position={[3, 4, 5]} intensity={L.key} />
      <directionalLight position={[-4, 1, -3]} intensity={L.fill} />
      <group rotation={[THREE.MathUtils.degToRad(tilt), THREE.MathUtils.degToRad(rotation), 0]}>
        <mesh geometry={geo.body}>
          <meshStandardMaterial color={shade(colourHex, -0.04)} roughness={0.92} />
        </mesh>
        {front && (
          <mesh geometry={geo.face} position={[0, 0, geo.faceZ]}>
            <meshStandardMaterial map={front} roughness={0.9} transparent alphaTest={0.01} />
          </mesh>
        )}
        {back && (
          <mesh geometry={geo.face} position={[0, 0, -geo.faceZ]} rotation={[0, Math.PI, 0]}>
            <meshStandardMaterial map={back} roughness={0.9} transparent alphaTest={0.01} />
          </mesh>
        )}
      </group>
    </>
  );
}

class Boundary extends Component<{ onError: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.onError();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

export function webglAvailable(): boolean {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
  } catch {
    return false;
  }
}

export function Garment3D(props: Props) {
  return (
    <Boundary onError={props.onError}>
      <Canvas camera={{ fov: 32, position: [0, 0, 6.2] }} dpr={[1, 2]} gl={{ antialias: true, preserveDrawingBuffer: false }} aria-hidden>
        <Scene {...props} />
      </Canvas>
    </Boundary>
  );
}
