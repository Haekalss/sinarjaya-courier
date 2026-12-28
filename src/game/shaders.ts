import * as THREE from 'three';

export interface RimUniforms {
  uRimColor: { value: THREE.Color };
  uRimStrength: { value: number };
  uRimPower: { value: number };
}

export interface SubsurfaceUniforms {
  uSssColor: { value: THREE.Color };
  uSssStrength: { value: number };
  uSssLightDir: { value: THREE.Vector3 };
}

export const sharedRimUniforms: RimUniforms = {
  uRimColor: { value: new THREE.Color('#6ca6e8') },
  uRimStrength: { value: 0.42 },
  uRimPower: { value: 2.6 },
};

export const sharedSssUniforms: SubsurfaceUniforms = {
  uSssColor: { value: new THREE.Color('#9cd66d') },
  uSssStrength: { value: 0.34 },
  uSssLightDir: { value: new THREE.Vector3(0.45, 0.78, 0.42).normalize() },
};

// Inject cool Fresnel rim lighting to separate characters and vehicles from dark dusk roads.
export function applyFresnelRim(material: THREE.MeshStandardMaterial): THREE.MeshStandardMaterial {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uRimColor = sharedRimUniforms.uRimColor;
    shader.uniforms.uRimStrength = sharedRimUniforms.uRimStrength;
    shader.uniforms.uRimPower = sharedRimUniforms.uRimPower;

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <common>',
      `#include <common>
      uniform vec3 uRimColor;
      uniform float uRimStrength;
      uniform float uRimPower;`
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <dithering_fragment>',
      `vec3 rimViewDir = normalize(vViewPosition);
      vec3 rimNormal = normalize(vNormal);
      float rimFactor = pow(1.0 - clamp(abs(dot(rimNormal, rimViewDir)), 0.0, 1.0), uRimPower);
      gl_FragColor.rgb += uRimColor * rimFactor * uRimStrength;
      #include <dithering_fragment>`
    );
  };
  material.customProgramCacheKey = () => 'bandung-fresnel-rim-v1';
  return material;
}

// Lightweight translucent backlit glow for Angsana tree canopies and umbrellas.
export function applySubsurfaceTint(
  material: THREE.MeshStandardMaterial,
  tintHex = '#9ed672'
): THREE.MeshStandardMaterial {
  const localTint = new THREE.Color(tintHex);
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uSssColor = { value: localTint };
    shader.uniforms.uSssStrength = sharedSssUniforms.uSssStrength;
    shader.uniforms.uSssLightDir = sharedSssUniforms.uSssLightDir;

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <common>',
      `#include <common>
      uniform vec3 uSssColor;
      uniform float uSssStrength;
      uniform vec3 uSssLightDir;`
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <dithering_fragment>',
      `vec3 sssNormal = normalize(vNormal);
      float wrapDot = clamp(dot(sssNormal, uSssLightDir) * 0.5 + 0.5, 0.0, 1.0);
      gl_FragColor.rgb += uSssColor * wrapDot * uSssStrength * 0.45;
      #include <dithering_fragment>`
    );
  };
  material.customProgramCacheKey = () => `bandung-sss-${tintHex}`;
  return material;
}
