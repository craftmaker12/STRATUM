import * as THREE from 'three';

export interface ProceduralTextures {
  stoneAlbedo: THREE.CanvasTexture;
  stoneBump: THREE.CanvasTexture;
  brassAlbedo: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  skyGradient: THREE.CanvasTexture;
  dispose: () => void;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextures {
  // 1. Carved Travertine Stone Albedo
  const stoneCanvas = document.createElement('canvas');
  stoneCanvas.width = 256;
  stoneCanvas.height = 256;
  const sCtx = stoneCanvas.getContext('2d')!;
  sCtx.fillStyle = '#c8bca6';
  sCtx.fillRect(0, 0, 256, 256);

  // Subtle ashlar masonry courses
  for (let row = 0; row < 4; row++) {
    const y = row * 64;
    const offset = (row % 2) * 64;
    sCtx.strokeStyle = 'rgba(72, 62, 50, 0.28)';
    sCtx.lineWidth = 3;
    sCtx.beginPath();
    sCtx.moveTo(0, y);
    sCtx.lineTo(256, y);
    sCtx.stroke();

    for (let col = 0; col < 3; col++) {
      const x = (col * 128 + offset) % 256;
      sCtx.beginPath();
      sCtx.moveTo(x, y);
      sCtx.lineTo(x, y + 64);
      sCtx.stroke();
    }
  }

  // Mineral grain speckles
  for (let i = 0; i < 1600; i++) {
    const gx = Math.random() * 256;
    const gy = Math.random() * 256;
    const light = Math.random() > 0.5;
    sCtx.fillStyle = light ? 'rgba(255,248,235,0.12)' : 'rgba(65,55,44,0.12)';
    sCtx.fillRect(gx, gy, 2, 2);
  }

  const stoneAlbedo = new THREE.CanvasTexture(stoneCanvas);
  stoneAlbedo.colorSpace = THREE.SRGBColorSpace;
  stoneAlbedo.wrapS = THREE.RepeatWrapping;
  stoneAlbedo.wrapT = THREE.RepeatWrapping;
  stoneAlbedo.anisotropy = maxAnisotropy;

  // 2. Stone Bump Map (linear space)
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = 256;
  bumpCanvas.height = 256;
  const bCtx = bumpCanvas.getContext('2d')!;
  bCtx.fillStyle = '#9a9a9a';
  bCtx.fillRect(0, 0, 256, 256);
  for (let row = 0; row < 4; row++) {
    const y = row * 64;
    const offset = (row % 2) * 64;
    bCtx.strokeStyle = '#303030';
    bCtx.lineWidth = 4;
    bCtx.beginPath();
    bCtx.moveTo(0, y);
    bCtx.lineTo(256, y);
    bCtx.stroke();
    for (let col = 0; col < 3; col++) {
      const x = (col * 128 + offset) % 256;
      bCtx.beginPath();
      bCtx.moveTo(x, y);
      bCtx.lineTo(x, y + 64);
      bCtx.stroke();
    }
  }
  const stoneBump = new THREE.CanvasTexture(bumpCanvas);
  stoneBump.wrapS = THREE.RepeatWrapping;
  stoneBump.wrapT = THREE.RepeatWrapping;
  stoneBump.anisotropy = maxAnisotropy;

  // 3. Brushed Brass Albedo
  const brassCanvas = document.createElement('canvas');
  brassCanvas.width = 256;
  brassCanvas.height = 256;
  const brCtx = brassCanvas.getContext('2d')!;
  const brGrad = brCtx.createLinearGradient(0, 0, 256, 256);
  brGrad.addColorStop(0, '#d8a956');
  brGrad.addColorStop(0.5, '#c08c39');
  brGrad.addColorStop(1, '#e1b868');
  brCtx.fillStyle = brGrad;
  brCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 2) {
    brCtx.fillStyle = y % 4 === 0 ? 'rgba(255,245,215,0.08)' : 'rgba(50,30,10,0.08)';
    brCtx.fillRect(0, y, 256, 1);
  }
  const brassAlbedo = new THREE.CanvasTexture(brassCanvas);
  brassAlbedo.colorSpace = THREE.SRGBColorSpace;
  brassAlbedo.wrapS = THREE.RepeatWrapping;
  brassAlbedo.wrapT = THREE.RepeatWrapping;
  brassAlbedo.anisotropy = maxAnisotropy;

  // 4. Soft Radial Contact Shadow
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = 128;
  shadowCanvas.height = 128;
  const shCtx = shadowCanvas.getContext('2d')!;
  const shGrad = shCtx.createRadialGradient(64, 64, 6, 64, 64, 62);
  shGrad.addColorStop(0, 'rgba(10, 14, 22, 0.72)');
  shGrad.addColorStop(0.55, 'rgba(10, 14, 22, 0.34)');
  shGrad.addColorStop(1, 'rgba(10, 14, 22, 0.0)');
  shCtx.fillStyle = shGrad;
  shCtx.fillRect(0, 0, 128, 128);
  const contactShadow = new THREE.CanvasTexture(shadowCanvas);
  contactShadow.colorSpace = THREE.SRGBColorSpace;

  // 5. Sky Backdrop Gradient
  const skyCanvas = document.createElement('canvas');
  skyCanvas.width = 32;
  skyCanvas.height = 512;
  const skCtx = skyCanvas.getContext('2d')!;
  const skGrad = skCtx.createLinearGradient(0, 0, 0, 512);
  skGrad.addColorStop(0, '#18334e');
  skGrad.addColorStop(0.45, '#3b6c88');
  skGrad.addColorStop(0.78, '#c59c78');
  skGrad.addColorStop(1, '#ecd3ae');
  skCtx.fillStyle = skGrad;
  skCtx.fillRect(0, 0, 32, 512);
  const skyGradient = new THREE.CanvasTexture(skyCanvas);
  skyGradient.colorSpace = THREE.SRGBColorSpace;

  return {
    stoneAlbedo,
    stoneBump,
    brassAlbedo,
    contactShadow,
    skyGradient,
    dispose: () => {
      stoneAlbedo.dispose();
      stoneBump.dispose();
      brassAlbedo.dispose();
      contactShadow.dispose();
      skyGradient.dispose();
    },
  };
}
