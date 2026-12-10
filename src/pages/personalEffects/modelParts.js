import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

export const tau = Math.PI * 2;
export const surface = (color, metalness, roughness) => new THREE.MeshStandardMaterial({ color, metalness, roughness });
export const metal = () => new THREE.MeshPhysicalMaterial({color:0xd2d8dc, metalness:1, roughness:.235, anisotropy:.36});

export function part(parent, geometry, material, x = 0, y = 0, z = 0) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.castShadow = mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}
export function box(parent, w, h, d, radius, material, x, y, z) {
  return part(parent, new RoundedBoxGeometry(w, h, d, 3, radius), material, x, y, z);
}
export function barrel(parent, r, depth, material, x, y, z, sides = 64) {
  const geometry = new THREE.CylinderGeometry(r, r, depth, sides);
  geometry.rotateX(Math.PI / 2);
  return part(parent, geometry, material, x, y, z);
}
export function rim(parent, r, tube, material, x, y, z) {
  return part(parent, new THREE.TorusGeometry(r, tube, 12, 80), material, x, y, z);
}
export function texture(width, height, draw) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext("2d"), width, height);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}
