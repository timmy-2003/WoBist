import { MercatorCoordinate, type CustomLayerInterface, type Map as MapLibreMap } from 'maplibre-gl';

interface MeshLayerOptions {
  id: string;
  center: readonly [number, number];
  mesh: Float32Array;
  minZoom?: number;
}

export function createMeshLayer({ id, center, mesh, minZoom = 14 }: MeshLayerOptions): CustomLayerInterface {
  const origin = MercatorCoordinate.fromLngLat([center[0], center[1]], 0);
  const scale = origin.meterInMercatorCoordinateUnits();
  let program: WebGLProgram | null = null;
  let buffer: WebGLBuffer | null = null;
  let vao: WebGLVertexArrayObject | null = null;
  let matrixLocation: WebGLUniformLocation | null = null;
  let map: MapLibreMap | null = null;

  return {
    id, type: 'custom', renderingMode: '3d',
    onAdd(currentMap, gl) {
      map = currentMap;
      function shader(type: number, code: string): WebGLShader {
        const result = gl.createShader(type);
        if (!result) throw new Error('Low-Poly-Shader konnte nicht erstellt werden.');
        gl.shaderSource(result, code);
        gl.compileShader(result);
        if (!gl.getShaderParameter(result, gl.COMPILE_STATUS)) {
          const message = gl.getShaderInfoLog(result);
          gl.deleteShader(result);
          throw new Error(`Low-Poly-Shader: ${message}`);
        }
        return result;
      }
      const vertex = shader(gl.VERTEX_SHADER, `#version 300 es
        uniform mat4 u_matrix;
        in vec3 a_position;
        in vec3 a_color;
        out vec3 v_color;
        void main() { v_color = a_color; gl_Position = u_matrix * vec4(a_position, 1.0); }
      `);
      const fragment = shader(gl.FRAGMENT_SHADER, `#version 300 es
        precision mediump float;
        in vec3 v_color;
        out vec4 fragColor;
        void main() { fragColor = vec4(v_color, 1.0); }
      `);
      program = gl.createProgram();
      if (!program) throw new Error('Low-Poly-Programm konnte nicht erstellt werden.');
      gl.attachShader(program, vertex);
      gl.attachShader(program, fragment);
      gl.linkProgram(program);
      gl.deleteShader(vertex);
      gl.deleteShader(fragment);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error('Low-Poly-Shader konnte nicht verbunden werden.');
      matrixLocation = gl.getUniformLocation(program, 'u_matrix');
      buffer = gl.createBuffer();
      vao = gl.createVertexArray();
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, mesh, gl.STATIC_DRAW);
      for (const [attribute, offset] of [['a_position', 0], ['a_color', 12]] as const) {
        const location = gl.getAttribLocation(program, attribute);
        gl.enableVertexAttribArray(location);
        gl.vertexAttribPointer(location, 3, gl.FLOAT, false, 24, offset);
      }
      gl.bindVertexArray(null);
    },
    render(gl, { defaultProjectionData }) {
      if (!program || !vao || !map || map.getZoom() < minZoom) return;
      const projection = defaultProjectionData.mainMatrix;
      const matrix = new Float32Array(16);
      // Multiply in JS double precision before uploading: global mercator
      // coordinates in a float vertex buffer would visibly jitter at this zoom.
      for (let row = 0; row < 4; row++) {
        matrix[row] = projection[row] * scale;
        matrix[4 + row] = -projection[4 + row] * scale;
        matrix[8 + row] = projection[8 + row] * scale;
        matrix[12 + row] = projection[row] * origin.x + projection[4 + row] * origin.y + projection[8 + row] * origin.z + projection[12 + row];
      }
      gl.useProgram(program);
      gl.uniformMatrix4fv(matrixLocation, false, matrix);
      gl.bindVertexArray(vao);
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
      gl.depthMask(true);
      gl.disable(gl.CULL_FACE);
      gl.drawArrays(gl.TRIANGLES, 0, mesh.length / 6);
      gl.bindVertexArray(null);
    },
    onRemove(_map, gl) {
      gl.deleteVertexArray(vao);
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
    },
  };
}
