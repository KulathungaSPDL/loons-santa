import { useState } from 'react';

function detect(): boolean {
  try {
    const canvas = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (canvas.getContext('webgl2') || canvas.getContext('webgl')));
  } catch {
    return false;
  }
}

export function useWebGLSupport() {
  const [supported] = useState(detect);
  return supported;
}
