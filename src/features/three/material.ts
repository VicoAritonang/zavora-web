import { useEffect } from "react";
import type { Material } from "three";

/**
 * Material shader dibuat sendiri dengan `useMemo(() => new ShaderMaterial(…))`,
 * dipasang lewat `<primitive attach="material">`, dan dibuang di sini.
 *
 * Jangan memakai `<shaderMaterial uniforms={…}>` untuk uniform yang berubah:
 * React Three Fiber menyalin isinya ke material (supaya HMR aman), jadi
 * mengubah objek asalnya di `useFrame` tidak pernah sampai ke GPU. Waktu
 * berhenti di 0 tanpa galat apa pun.
 */
export function useBuang(mat: Material) {
  useEffect(() => () => mat.dispose(), [mat]);
}
