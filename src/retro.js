// Pipeline retro: renderer en resolución interna baja (480x270) + bloom neón.
// Toggle T: con retro ON se usa el EffectComposer (bloom), con OFF render directo.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

export class Retro {
  constructor(canvas, width, height) {
    this.w = width;
    this.h = height;
    this.retroOn = true;
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: false,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(width, height, false);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.scene = null;
    this.camera = null;
    this.composer = null;
    this.bloom = null;
  }

  attach(scene, camera) {
    this.scene = scene;
    this.camera = camera;
    this.composer = new EffectComposer(this.renderer);
    this.composer.setPixelRatio(1);
    this.composer.setSize(this.w, this.h);
    this.composer.addPass(new RenderPass(scene, camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(this.w, this.h), 0.85, 0.55, 0.62);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
  }

  toggleRetro() {
    this.retroOn = !this.retroOn;
    return this.retroOn;
  }

  render() {
    if (this.retroOn && this.composer) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }
}
