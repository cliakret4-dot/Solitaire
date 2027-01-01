/* La peinture entiere est une seule image : on la fait onduler par endroits. */
const VS = 'attribute vec2 p;varying vec2 v;void main(){v=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0.,1.);}';
class Peinture {
  constructor(c, imgs, fs) {
    const g = this.g = c.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false }); if (!g) throw new Error('webgl');
    const pr = this.pr = g.createProgram();
    [[g.VERTEX_SHADER, VS], [g.FRAGMENT_SHADER, 'precision highp float;varying vec2 v;\n' + fs]].forEach(([k, s]) => { const o = g.createShader(k); g.shaderSource(o, s); g.compileShader(o); if (!g.getShaderParameter(o, g.COMPILE_STATUS)) throw new Error(g.getShaderInfoLog(o)); g.attachShader(pr, o); });
    g.linkProgram(pr); g.useProgram(pr);
    g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), g.STATIC_DRAW);
    const a = g.getAttribLocation(pr, 'p'); g.enableVertexAttribArray(a); g.vertexAttribPointer(a, 2, g.FLOAT, false, 0, 0);
    imgs.forEach((im, i) => { g.activeTexture(g.TEXTURE0 + i); g.bindTexture(g.TEXTURE_2D, g.createTexture()); g.pixelStorei(g.UNPACK_COLORSPACE_CONVERSION_WEBGL, g.NONE); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, im); [[g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE], [g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR]].forEach(([k, x]) => g.texParameteri(g.TEXTURE_2D, k, x)); g.uniform1i(g.getUniformLocation(pr, 'T' + i), i); });
  }
  dessiner(u) { const g = this.g; const W = g.canvas.width, H = g.canvas.height, z = this.zone; g.viewport(0, 0, W, H); if (z) { g.enable(g.SCISSOR_TEST); g.scissor(z[0] * W | 0, (1 - z[1] - z[3]) * H | 0, Math.ceil(z[2] * W), Math.ceil(z[3] * H)); } for (const k in u) g.uniform1f(g.getUniformLocation(this.pr, k), u[k]); g.drawArrays(g.TRIANGLE_STRIP, 0, 4); }
}
