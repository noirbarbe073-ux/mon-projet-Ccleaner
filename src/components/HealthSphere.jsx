import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';

function getColor(score) {
  if (score >= 80) {
    return 0x22c55e;
  }
  if (score >= 60) {
    return 0xf59e0b;
  }
  return 0xef4444;
}

function getQualityLabel(score) {
  if (score >= 80) {
    return 'EXCELLENT';
  }
  if (score >= 60) {
    return 'CORRECT';
  }
  return 'ATTENTION';
}

export default function HealthSphere(props) {
  const { score = 72, isWorking = false } = props;
  const mountRef = useRef(null);
  const sceneRef = useRef(null);
  const rafRef = useRef(null);
  const speedRef = useRef(1);
  const colorRef = useRef(getColor(score));
  const label = useMemo(() => getQualityLabel(score), [score]);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) {
      return undefined;
    }

    const rect = mount.getBoundingClientRect();
    const width = Math.max(220, rect.width || 320);
    const height = Math.max(220, rect.height || 320);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(60, width / height, 0.1, 100);
    camera.position.z = 2.5;

    const renderer = new THREE.WebGLRenderer({
      alpha: true,
      antialias: true,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(width, height);
    mount.appendChild(renderer.domElement);

    const geometry = new THREE.SphereGeometry(1, 48, 48);
    const basePosition = geometry.attributes.position.array.slice();
    const material = new THREE.MeshPhongMaterial({
      color: new THREE.Color(colorRef.current),
      emissive: new THREE.Color(colorRef.current),
      emissiveIntensity: 0.3,
      shininess: 90,
      transparent: true,
      opacity: 0.85,
      flatShading: false,
    });
    const sphere = new THREE.Mesh(geometry, material);
    scene.add(sphere);

    const wireframe = new THREE.Mesh(
      new THREE.SphereGeometry(1.01, 24, 24),
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(colorRef.current),
        wireframe: true,
        transparent: true,
        opacity: 0.12,
      }),
    );
    scene.add(wireframe);

    const ambient = new THREE.AmbientLight(0xffffff, 0.45);
    scene.add(ambient);

    const point = new THREE.PointLight(new THREE.Color(colorRef.current), 1.5, 10);
    point.position.set(2, 2, 2);
    scene.add(point);

    const point2 = new THREE.PointLight(0xffffff, 0.6, 10);
    point2.position.set(-2, -1, -2);
    scene.add(point2);

    const onResize = () => {
      const nextRect = mount.getBoundingClientRect();
      const nextWidth = Math.max(220, nextRect.width || 320);
      const nextHeight = Math.max(220, nextRect.height || 320);
      renderer.setSize(nextWidth, nextHeight);
      camera.aspect = nextWidth / nextHeight;
      camera.updateProjectionMatrix();
    };

    const resizeObserver = new ResizeObserver(onResize);
    resizeObserver.observe(mount);
    onResize();

    let t = 0;
    const animate = () => {
      t += 0.016 * speedRef.current;

      const position = geometry.attributes.position;
      for (let i = 0; i < position.count; i += 1) {
        const ix = i * 3;
        const ox = basePosition[ix];
        const oy = basePosition[ix + 1];
        const oz = basePosition[ix + 2];

        const wave =
          Math.sin(ox * 2.5 + t * 1.2) * 0.04 +
          Math.sin(oy * 3.0 + t * 0.9) * 0.04 +
          Math.sin(oz * 2.0 + t * 1.5) * 0.03;

        position.array[ix] = ox + ox * wave;
        position.array[ix + 1] = oy + oy * wave;
        position.array[ix + 2] = oz + oz * wave;
      }
      position.needsUpdate = true;
      geometry.computeVertexNormals();

      sphere.rotation.y += 0.003 * speedRef.current;
      sphere.rotation.x += 0.001 * speedRef.current;
      wireframe.rotation.y -= 0.0015 * speedRef.current;

      renderer.render(scene, camera);
      rafRef.current = window.requestAnimationFrame(animate);
    };

    rafRef.current = window.requestAnimationFrame(animate);
    sceneRef.current = {
      scene,
      renderer,
      material,
      wireframe,
      light: point,
      resizeObserver,
      mount,
      geometry,
    };

    return () => {
      if (rafRef.current) {
        window.cancelAnimationFrame(rafRef.current);
      }
      resizeObserver.disconnect();
      geometry.dispose();
      material.dispose();
      wireframe.geometry.dispose();
      wireframe.material.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === mount) {
        mount.removeChild(renderer.domElement);
      }
      sceneRef.current = null;
    };
  }, []);

  useEffect(() => {
    speedRef.current = isWorking ? 4 : 1;
    const state = sceneRef.current;
    if (!state) {
      return;
    }
    const color = new THREE.Color(getColor(score));
    colorRef.current = getColor(score);
    state.material.color = color;
    state.material.emissive = color;
    state.wireframe.material.color = color;
    state.light.color = color;
  }, [isWorking, score]);

  return (
    <div className="relative h-72 w-72">
      <div ref={mountRef} className="absolute inset-0 rounded-full" />
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
        <div className="text-7xl font-black text-white">{Math.round(score)}%</div>
        <div className="mt-2 text-[11px] font-bold uppercase tracking-[0.3em] text-electric-blue">
          SANTE SYSTEME
        </div>
        <div className="mt-1 text-[10px] uppercase tracking-[0.2em] text-slate-300">{label}</div>
      </div>
    </div>
  );
}
