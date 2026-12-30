export type Model = {
	count: number
	groups: [number, number, number][]
	bounds: number[]
	buffer: string
}

export type View = {
	lift?: number
	yaw: number
	pitch: number
	zoom: number
	depth: number
	style: number
}

const vertex = `#version 300 es
layout(location=0) in vec3 position;
layout(location=1) in vec4 normalAO;
uniform vec2 angles, scale;
uniform float depth, stroke, lift;
out vec3 normal;
out float ao;
void main(){
	vec2 c=cos(angles), s=sin(angles);
	mat3 ry=mat3(c.x,0.,-s.x, 0.,1.,0., s.x,0.,c.x);
	mat3 rx=mat3(1.,0.,0., 0.,c.y,s.y, 0.,-s.y,c.y);
	vec3 stretch=vec3(1.,1.,depth);
	normal=rx*ry*normalize(normalAO.xyz/stretch);
	ao=normalAO.w;
	vec3 p=rx*ry*(position*stretch) + normal*stroke;
	gl_Position=vec4((p.xy+vec2(0.,lift))*scale,-p.z*.28,1.);
}`

// Analytic rectangular softboxes in view space. Reflections follow the surface
// when the model turns. Contact shadows are baked into the vertex buffer.
const fragment = `#version 300 es
precision highp float;
in vec3 normal;
in float ao;
uniform vec3 color;
uniform float stroke, gloss;
out vec4 outColor;
float boxLight(vec3 dir, vec3 src, vec2 size, float softness){
	vec3 z=normalize(src), x=normalize(cross(vec3(0,1,0),z)), y=cross(z,x);
	vec2 q=abs(vec2(dot(x,dir),dot(y,dir)) / max(.0001,dot(dir,z)))-size;
	return (1.-smoothstep(-softness,softness,length(max(q,0.))+min(0.,max(q.x,q.y))))*smoothstep(.0,.1,dot(dir,z));
}
void main(){
	if (stroke>0.){ outColor=vec4(.067,.067,.078,1.);return; }
	vec3 n=normalize(normal);
	vec3 l=normalize(vec3(-.48,.76,.62));
	float key=dot(l,n)*.5+.5;
	float rim=1.-clamp(n.z,0.,1.);
	vec3 refl=reflect(vec3(0.,0.,-1.),n);
	float spec=boxLight(refl,vec3(-.8,1.3,.28),vec2(.58,.17),.18)
		+.58*boxLight(refl,vec3(.98,.48,-.25),vec2(.085,.65),.21)
		+.58*boxLight(refl,vec3(-.50,-.62,-.90),vec2(.64,.085),.15);
	vec3 light=mix(vec3(.24,.31,.43),vec3(1.16,1.17,1.19),key*key);
	light+=.14*pow(rim,2.)+.085*max(-n.y,0.);
	vec3 result=color*light*ao*ao;
	result+=gloss*ao*vec3(.98,.99,1.)*(spec*.46+.14*pow(rim,3.)+.11*pow(key,5.));
	outColor=vec4(pow(clamp(result,.0,1.),vec3(.4545)),1.);
}`

const finishes = [
	[[0.89, 0.9, 0.925], [0.89, 0.9, 0.925], [0.012, 0.013, 0.018], 1, 0.86],
	[[0.83, 0.85, 0.89], [0.49, 0.53, 0.58], [0.09, 0.1, 0.13], 0, 0.44],
	[[0.89, 0.9, 0.92], [0.035, 0.04, 0.055], [0.01, 0.012, 0.014], 0.85, 0.78],
	[[0.035, 0.043, 0.065], [0.87, 0.88, 0.9], [0.83, 0.83, 0.84], 0.56, 0.64],
	[[0.9, 0.9, 0.92], [0.19, 0.63, 1], [0.012, 0.014, 0.017], 1, 0.8]
] as const

export function createScene(canvas: HTMLCanvasElement) {
	const gl = canvas.getContext('webgl2', {
		alpha: true,
		antialias: true,
		stencil: true,
		preserveDrawingBuffer: true
	})
	if (!gl)
		throw Error(
			'Для просмотра моделей нужен WebGL 2. Проверьте аппаратное ускорение в Chrome.'
		)
	const program = gl.createProgram()!
	function add(type: number, code: string) {
		const shader = gl!.createShader(type)!
		gl!.shaderSource(shader, code)
		gl!.compileShader(shader)
		if (!gl!.getShaderParameter(shader, gl!.COMPILE_STATUS))
			throw Error(gl!.getShaderInfoLog(shader)!)
		gl!.attachShader(program, shader)
		gl!.deleteShader(shader)
	}
	add(gl.VERTEX_SHADER, vertex)
	add(gl.FRAGMENT_SHADER, fragment)
	gl.linkProgram(program)
	if (!gl.getProgramParameter(program, gl.LINK_STATUS))
		throw Error(gl.getProgramInfoLog(program)!)
	gl.useProgram(program)
	gl.enable(gl.DEPTH_TEST)
	gl.enable(gl.CULL_FACE)
	gl.enable(gl.STENCIL_TEST)
	const data = gl.createBuffer()
	const indices = gl.createBuffer()
	gl.bindBuffer(gl.ARRAY_BUFFER, data)
	gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indices)
	gl.enableVertexAttribArray(0)
	gl.enableVertexAttribArray(1)
	const uniform = (name: string) => gl.getUniformLocation(program, name)
	const color = uniform('color'),
		gloss = uniform('gloss'),
		stroke = uniform('stroke')
	const lift = uniform('lift')
	const depth = uniform('depth'),
		scale = uniform('scale'),
		angles = uniform('angles')
	const cache = new Map<Model, ArrayBuffer>()
	let active: Model | undefined
	let ticket = 0
	return {
		async load(model: Model) {
			const id = ++ticket
			let raw = cache.get(model)
			if (!raw) {
				const bytes = Uint8Array.from(atob(model.buffer), c => c.charCodeAt(0))
				const stream = new Blob([bytes])
					.stream()
					.pipeThrough(new DecompressionStream('gzip'))
				raw = await new Response(stream).arrayBuffer()
				cache.set(model, raw)
			}
			if (id !== ticket) return
			const offset = model.count * 10
			gl.bufferData(
				gl.ARRAY_BUFFER,
				new Uint8Array(raw, 0, offset),
				gl.STATIC_DRAW
			)
			gl.vertexAttribPointer(0, 3, gl.SHORT, true, 0, 0)
			gl.vertexAttribPointer(1, 4, gl.BYTE, true, 0, model.count * 6)
			gl.bufferData(
				gl.ELEMENT_ARRAY_BUFFER,
				new Uint8Array(raw, offset),
				gl.STATIC_DRAW
			)
			active = model
		},
		draw(view: View) {
			if (!active) return
			const w = canvas.width,
				h = canvas.height
			gl.viewport(0, 0, w, h)
			gl.clear(
				gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT
			)
			const m = finishes[view.style]
			const wide = active.count >= 65535
			const fit = Math.min(w, h) * 0.79 * view.zoom
			gl.uniform2f(scale, fit / w, fit / h)
			gl.uniform2f(
				angles,
				(view.yaw * Math.PI) / 180,
				(view.pitch * Math.PI) / 180
			)
			gl.uniform1f(lift, view.lift ?? 0)
			gl.uniform1f(depth, view.depth / 100)
			for (const edge of [false, true]) {
				if (edge && !m[3]) continue
				gl.cullFace(edge ? gl.FRONT : gl.BACK)
				// Do not draw the back of a bevel through its own concave corners.
				gl.stencilOp(gl.KEEP, gl.KEEP, edge ? gl.KEEP : gl.REPLACE)
				let start = 0,
					part = 0
				for (const [count, material, width] of active.groups) {
					part++
					if (!edge || width) {
						gl.stencilFunc(edge ? gl.NOTEQUAL : gl.ALWAYS, part, 255)
						const rgb = m[material as 0 | 1 | 2]
						gl.uniform3f(color, rgb[0], rgb[1], rgb[2])
						gl.uniform1f(gloss, m[4] * (material === 2 ? 0.18 : 1))
						gl.uniform1f(stroke, edge ? width * m[3] : 0)
						gl.drawElements(
							gl.TRIANGLES,
							count,
							wide ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT,
							start * (wide ? 4 : 2)
						)
					}
					start += count
				}
			}
		},
		dispose() {
			ticket++
			gl.deleteBuffer(data)
			gl.deleteBuffer(indices)
			gl.deleteProgram(program)
		}
	}
}
