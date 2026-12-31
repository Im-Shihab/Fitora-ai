import { Suspense, useCallback, useEffect, useMemo, useRef, useState, type MutableRefObject } from "react";
import { Canvas, useLoader, useThree } from "@react-three/fiber";
import { Box3, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RotateCcw, ZoomIn, ZoomOut } from "lucide-react";

type Actions = { rotate: () => void; zoom: (factor: number) => void; reset: () => void };

function WebGLFallback({ onFailure }: { onFailure: () => void }) {
  useEffect(() => { onFailure(); }, [onFailure]);
  return null;
}

function Scene({ src, onReady, onFailure, actions }: {
  src: string; onReady: () => void; onFailure: () => void; actions: MutableRefObject<Actions | null>;
}) {
  const gltf = useLoader(GLTFLoader, src);
  const { camera, gl, invalidate } = useThree();
  const model = useMemo(() => {
    const scene = gltf.scene.clone(true);
    const bounds = new Box3().setFromObject(scene);
    const size = bounds.getSize(new Vector3());
    const extent = Math.max(size.x, size.y, size.z);
    if (!Number.isFinite(extent) || extent <= 0) throw new Error("Model has no visible bounds");
    return { scene, center: bounds.getCenter(new Vector3()), scale: 2 / extent };
  }, [gltf]);
  useEffect(() => {
    const controls = new OrbitControls(camera, gl.domElement);
    controls.enableDamping = false;
    controls.enablePan = false;
    controls.minDistance = 1.5;
    controls.maxDistance = 9;
    const changed = () => invalidate();
    controls.addEventListener("change", changed);
    controls.update();
    const lost = (event: Event) => { event.preventDefault(); onFailure(); };
    gl.domElement.addEventListener("webglcontextlost", lost);
    actions.current = {
      rotate: () => {
        const offset = camera.position.clone().sub(controls.target).applyAxisAngle(new Vector3(0, 1, 0), Math.PI / 4);
        camera.position.copy(controls.target).add(offset);
        controls.update(); invalidate();
      },
      zoom: (factor) => {
        const offset = camera.position.clone().sub(controls.target);
        const distance = Math.min(controls.maxDistance, Math.max(controls.minDistance, offset.length() * factor));
        camera.position.copy(controls.target).add(offset.setLength(distance));
        controls.update(); invalidate();
      },
      reset: () => { controls.reset(); invalidate(); },
    };
    onReady();
    invalidate();
    return () => {
      actions.current = null;
      gl.domElement.removeEventListener("webglcontextlost", lost);
      controls.removeEventListener("change", changed);
      controls.dispose();
    };
  }, [camera, gl, invalidate, onFailure, onReady, actions]);
  return <group scale={model.scale}><group position={model.center.clone().multiplyScalar(-1)}>
    <primitive object={model.scene} />
  </group></group>;
}

export default function ModelViewer({ src, onFailure }: { src: string; onFailure: () => void }) {
  const [ready, setReady] = useState(false);
  const actions = useRef<Actions | null>(null);
  const onReady = useCallback(() => setReady(true), []);
  return <div className="model-viewer">
    <div className="model-canvas">
      <Canvas camera={{ position: [0, 0, 4], fov: 42 }} dpr={[1, 1.5]} frameloop="demand"
        fallback={<WebGLFallback onFailure={onFailure} />}>
        <ambientLight intensity={1.5} />
        <directionalLight position={[4, 6, 5]} intensity={2} />
        <directionalLight position={[-4, 2, -3]} intensity={1} />
        <Suspense fallback={null}><Scene src={src} onReady={onReady} onFailure={onFailure} actions={actions} /></Suspense>
      </Canvas>
      {!ready && <div className="model-loading" role="status">Loading 3D model…</div>}
    </div>
    <p className="model-hint">Drag to rotate. Scroll or pinch to zoom.</p>
    <div className="model-controls">
      <button type="button" disabled={!ready} onClick={() => actions.current?.rotate()}>Rotate</button>
      <button type="button" disabled={!ready} aria-label="Zoom in" onClick={() => actions.current?.zoom(0.8)}><ZoomIn size={18} /></button>
      <button type="button" disabled={!ready} aria-label="Zoom out" onClick={() => actions.current?.zoom(1.25)}><ZoomOut size={18} /></button>
      <button type="button" disabled={!ready} aria-label="Reset view" onClick={() => actions.current?.reset()}><RotateCcw size={18} /></button>
    </div>
  </div>;
}
