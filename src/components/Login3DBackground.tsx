import React, { useEffect, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Float, MeshDistortMaterial } from '@react-three/drei';
import * as THREE from 'three';

class CanvasErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  componentDidCatch() {
    // Fallback cleanly to authoritative navy hero background when WebGL fails
  }
  render() {
    if (this.state.hasError) return null;
    return this.props.children;
  }
}

function detectWebGLSupport(): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext('webgl2') ||
          canvas.getContext('webgl') ||
          canvas.getContext('experimental-webgl'))
    );
  } catch {
    return false;
  }
}

function RotatingGeometry() {
  const meshRef = useRef<THREE.Mesh>(null);
  const torusRef = useRef<THREE.Mesh>(null);
  const ringRef = useRef<THREE.Mesh>(null);

  useFrame((_state, delta) => {
    if (meshRef.current) {
      meshRef.current.rotation.x += delta * 0.15;
      meshRef.current.rotation.y += delta * 0.2;
    }
    if (torusRef.current) {
      torusRef.current.rotation.x -= delta * 0.1;
      torusRef.current.rotation.z += delta * 0.15;
    }
    if (ringRef.current) {
      ringRef.current.rotation.y += delta * 0.08;
    }
  });

  return (
    <group position={[3.2, 0.5, -1]}>
      {/* Slow non-distracting procedural floating sphere with subtle distortion */}
      <Float speed={1.8} rotationIntensity={0.6} floatIntensity={1.2}>
        <mesh ref={meshRef} scale={1.8}>
          <icosahedronGeometry args={[1, 4]} />
          <MeshDistortMaterial
            color="#D9823B"
            attach="material"
            distort={0.25}
            speed={1.5}
            roughness={0.3}
            metalness={0.7}
            wireframe
          />
        </mesh>
      </Float>

      {/* Outer subtle orbital torus */}
      <Float speed={1.2} rotationIntensity={0.4} floatIntensity={0.8}>
        <mesh ref={torusRef} scale={2.6}>
          <torusGeometry args={[1, 0.04, 16, 64]} />
          <meshStandardMaterial color="#38BDF8" roughness={0.2} metalness={0.8} />
        </mesh>
      </Float>

      {/* Floating accent ring */}
      <mesh ref={ringRef} scale={3.4} rotation={[Math.PI / 3, 0, 0]}>
        <ringGeometry args={[0.96, 1, 64]} />
        <meshBasicMaterial color="#1B6B46" side={THREE.DoubleSide} transparent opacity={0.35} />
      </mesh>
    </group>
  );
}

function SubtleBackgroundGrid() {
  const pointsRef = useRef<THREE.Points>(null);

  useFrame((_state, delta) => {
    if (pointsRef.current) {
      pointsRef.current.rotation.y += delta * 0.03;
    }
  });

  const [positions] = React.useState(() => {
    const coords: number[] = [];
    for (let i = 0; i < 400; i++) {
      coords.push(
        (Math.random() - 0.5) * 20,
        (Math.random() - 0.5) * 14,
        (Math.random() - 0.5) * 10
      );
    }
    return new Float32Array(coords);
  });

  return (
    <points ref={pointsRef}>
      <bufferGeometry>
        <bufferAttribute
          attach="attributes-position"
          args={[positions, 3]}
        />
      </bufferGeometry>
      <pointsMaterial
        size={0.06}
        color="#7DD3FC"
        transparent
        opacity={0.45}
        sizeAttenuation
      />
    </points>
  );
}

export const Login3DBackground: React.FC = () => {
  const [webglReady, setWebglReady] = useState(false);

  useEffect(() => {
    setWebglReady(detectWebGLSupport());
  }, []);

  if (!webglReady) {
    return null;
  }

  return (
    <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden opacity-60">
      <CanvasErrorBoundary>
        <Canvas
          camera={{ position: [0, 0, 7], fov: 45 }}
          gl={{ antialias: true, alpha: true }}
        >
          <ambientLight intensity={1.2} />
          <directionalLight position={[10, 10, 5]} intensity={1.5} color="#FAF8F3" />
          <pointLight position={[-6, -4, 2]} intensity={2} color="#D9823B" />
          <RotatingGeometry />
          <SubtleBackgroundGrid />
        </Canvas>
      </CanvasErrorBoundary>
    </div>
  );
};
