import * as THREE from 'three';

export const fadeShaderMaterial = new THREE.ShaderMaterial({
    transparent: true,
    uniforms: {
        uTime: { value: 0 },
        uFadeDuration: { value: 30.0 }
    },
    vertexShader: `
        attribute float aTimestamp;
        varying float vAlpha;
        uniform float uTime;
        uniform float uFadeDuration;

        void main() {
            float age = uTime - aTimestamp;
            vAlpha = 1.0 - (age / uFadeDuration);
            
            // If the point is too old, hide it
            if (vAlpha < 0.0) {
                vAlpha = 0.0;
            } else {
                vAlpha = exp(-3.0 * (age / uFadeDuration));
            }

            vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
            gl_PointSize = 2.0; 
            gl_Position = projectionMatrix * mvPosition;
        }
    `,
    fragmentShader: `
        varying float vAlpha;
        void main() {
            if (vAlpha <= 0.0) discard;
            gl_FragColor = vec4(0.0, 1.0, 0.0, vAlpha);
        }
    `
});