/**
 * Anime Cinema × Live 3D Single-Pass Compositor Shader.
 * Features:
 *   - Strong 2.5D depth-relief & dolly parallax on original Chinese anime key art
 *   - True foreground RGBA ink pine + flying cranes (uFgPine) & glowing golden ginkgo Qi ribbons (uFgPetals)
 *   - Live real-time Three.js 3D cut compositing (uLive3D) with matching Makoto Shinkai dawn halation
 *   - Calligraphic Ink-Splash Brush Wipes (泼墨飞白金边转场) & radial Qi bursts between cuts
 *   - Volumetric sunrise god-rays, drifting 3D-feel golden embers, interactive water/Qi ripples
 *   - Atmospheric dawn-kissed Xuanyue Gate emergence + live 3D framebuffer crossing + 2.39:1 cinema letterbox bars
 */

export const vertexShader = /* glsl */ `
  varying vec2 vScreen;
  void main() {
    vScreen = vec2(uv.x, 1.0 - uv.y);
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

export const fragmentShader = /* glsl */ `
  varying vec2 vScreen;
  uniform sampler2D uPhotoA, uPhotoB, uFieldA, uFieldB;
  uniform sampler2D uFlow, uGate, uWorld, uLive3D, uFgPine, uFgPetals;
  uniform vec4 uCropA, uCropB;
  uniform vec2 uCamera, uSunA, uSunB;
  uniform vec4 uGesture; // centre xy, age in seconds, strength
  uniform vec4 uArch;    // width, height, footing, density
  uniform float uTime, uAspect, uMix, uFrom, uTo, uUA, uUB, uExit, uReveal, uBars, uHasLive;

  float sat(float s) { return clamp(s, 0.0, 1.0); }
  float hash21(vec2 p) {
    vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.11369, 0.13787));
    q += dot(q, q.yzx + 19.19);
    return fract((q.x + q.y) * q.z);
  }

  // Dual-scale turbulent cloud & ink flow vector field from breath.webp
  vec3 vapour(vec2 p) {
    vec2 lane = p * vec2(0.65, 1.32);
    vec3 high = texture2D(uFlow, lane + vec2(0.011, -0.008) * uTime).rgb;
    vec2 curl = (high.gb - 0.5) * vec2(0.11, 0.18);
    vec3 low = texture2D(uFlow, lane * vec2(0.84, 1.52) + curl - vec2(0.017, 0.004) * uTime).rgb;
    return mix(high, low, 0.52);
  }

  // Makoto Shinkai / Ufotable radial dawn god-rays radiating from sun anchor
  float godRays(vec2 p, vec2 sun, vec3 cloud) {
    vec2 d = (p - sun) * vec2(uAspect * 0.72, 1.0);
    float dist = length(d);
    float ang = atan(d.y, d.x);
    float beams = pow(0.5 + 0.5 * sin(ang * 11.0 + uTime * 0.42 + cloud.g * 2.2), 3.0);
    float beams2 = pow(0.5 + 0.5 * cos(ang * 17.0 - uTime * 0.28 + cloud.r * 1.8), 4.0);
    float falloff = (1.0 - smoothstep(0.05, 1.05, dist)) * smoothstep(0.0, 0.14, dist);
    return (beams * 0.65 + beams2 * 0.45) * falloff;
  }

  // Procedural multi-depth drifting anime golden embers & sunlit dust motes
  float animeEmbers(vec2 p, float speedScale) {
    float acc = 0.0;
    for (int i = 0; i < 2; i++) {
      float fi = float(i);
      float scale = 9.0 + fi * 8.0;
      vec2 drift = vec2(-0.18 - fi * 0.11, -0.34 - fi * 0.16) * uTime * speedScale;
      vec2 gp = p * vec2(uAspect, 1.0) * scale + drift + vec2(fi * 7.3, fi * 3.1);
      vec2 id = floor(gp);
      vec2 f = fract(gp) - 0.5;
      float rnd = hash21(id + fi * 31.7);
      if (rnd > 0.74) {
        vec2 off = vec2(hash21(id * 1.3 + 4.1) - 0.5, hash21(id * 2.1 + 8.7) - 0.5) * 0.58;
        off.x += sin(uTime * (1.8 + rnd * 2.0) + rnd * 18.0) * 0.10;
        float r = length(f - off);
        float pulse = 0.55 + 0.45 * sin(uTime * 3.5 + rnd * 40.0);
        float size = 0.045 + (1.0 - fi) * 0.035;
        acc += (1.0 - smoothstep(0.0, size, r)) * pulse * (0.55 + 0.45 * (1.0 - fi));
      }
    }
    return sat(acc);
  }

  // Render one cinema cut: 0=Peaks, 1=Master, 2=Live3D Zixiao, 3=Summit Climax, 4=Mirror Lake
  vec3 expose(sampler2D photo, sampler2D field, vec4 crop, float shot, float uProg,
              vec2 sun, vec2 p, vec3 cloud, float trail) {
    // CUT 3 (shot == 2): Real-Time Live 3D Zixiao Imperial Plaza Fly-Through!
    if (shot > 1.5 && shot < 2.5 && uHasLive > 0.5) {
      vec2 uv3 = vec2(p.x, 1.0 - p.y);
      // Subtle anime lens breathing + edge chromatic polish
      vec2 rad = p - 0.5;
      float r2 = dot(rad, rad);
      vec3 col;
      col.r = texture2D(uLive3D, uv3 + rad * 0.0022 * r2).r;
      col.g = texture2D(uLive3D, uv3).g;
      col.b = texture2D(uLive3D, uv3 - rad * 0.0022 * r2).b;
      // Harmonize live 3D frame into unified anime-cinema dawn grade (deep ink shadow + warm golden halation)
      float lum = dot(col, vec3(0.299, 0.587, 0.114));
      col = mix(col * vec3(0.90, 0.96, 1.04), col * vec3(1.09, 1.02, 0.92), smoothstep(0.35, 0.85, lum));
      float rays = godRays(p, sun, cloud);
      col += vec3(1.0, 0.78, 0.44) * rays * 0.24;
      float halation = smoothstep(0.68, 1.0, lum);
      col += vec3(1.0, 0.74, 0.40) * halation * 0.14;
      col += vec3(1.0, 0.86, 0.56) * animeEmbers(p, 0.85) * 0.55;
      return col;
    }

    vec2 uv = crop.xy + p * crop.zw;

    // CUT 5 (shot == 4): Mirror Lake with live animated water ripples & golden reflections
    if (shot > 3.5) {
      float strait = smoothstep(0.595, 0.685, uv.y);
      vec2 wave = texture2D(uFlow, uv * vec2(0.95, 8.6) + vec2(0.024, 0.032) * uTime).gb - 0.5;
      uv += strait * vec2(wave.x * 0.015, (wave.x + wave.y) * 0.028);
      vec3 col = texture2D(photo, clamp(uv, 0.001, 0.999)).rgb;
      col += vec3(1.0, 0.85, 0.62) * strait * smoothstep(0.18, 0.38, wave.y) * 0.11;
      col += vec3(1.0, 0.82, 0.52) * godRays(p, sun, cloud) * 0.16;
      return col;
    }

    // CUTS 1, 2, 4: Strong 2.5D Depth-Relief + Optical Dolly Extrusion on Original Anime Key Art
    vec3 depth = texture2D(field, clamp(uv, 0.002, 0.998)).rgb;
    vec2 centerDelta = p - 0.5;
    // Near foreground (depth.r -> 1) expands noticeably faster outward during push-in -> genuine 3D parallax!
    vec2 dollyParallax = -centerDelta * (depth.r - 0.34) * (0.042 * uProg);
    vec2 camParallax = uCamera * (depth.r - 0.36) * crop.zw * 2.25;
    vec2 mistDrift = (cloud.gb - 0.5) * vec2(0.010, 0.004) * depth.g;
    vec2 sampleUv = clamp(uv + camParallax + dollyParallax + mistDrift, 0.001, 0.999);

    vec3 col = texture2D(photo, sampleUv).rgb;
    float ridge = depth.b * (1.0 - depth.g * 0.65);
    float lifting = smoothstep(0.30, 0.72, cloud.r + 0.34 * cloud.g);
    float opening = smoothstep(0.0, 0.45, trail);
    float rays = godRays(p, sun, cloud);

    if (shot < 0.5) {
      // Cut 1: Wudang Peaks Dawn — drifting valley turquoise mist + Makoto Shinkai diagonal sun rays + foreground ink pine & cranes!
      float sunDist = length((sampleUv - sun) * vec2(1.22, 1.0));
      float sunGlow = 1.0 - smoothstep(0.0, 0.64, sunDist);
      vec3 air = mix(vec3(0.54, 0.72, 0.78), vec3(1.0, 0.84, 0.58), sunGlow);
      float stream = smoothstep(0.24, 0.88, sampleUv.y + cloud.g * 0.18);
      float mist = (lifting * 0.30 + 0.18 * cloud.g) * depth.g * stream;
      col = mix(col, air, sat(mist * (1.0 - opening)));
      col += vec3(1.0, 0.76, 0.42) * (rays * (0.30 + 0.25 * depth.g) + sunGlow * (0.04 + 0.14 * cloud.b * cloud.b));
      col += vec3(0.95, 0.74, 0.40) * ridge * (0.14 + trail * 0.60);
      col += vec3(1.0, 0.88, 0.60) * animeEmbers(p, 0.70) * 0.52;

      // True Foreground Parallax Layer: Calligraphic Ink Pine Boughs & Flying Cranes sweeping past lens!
      float fgScale = mix(1.02, 1.24, uProg);
      vec2 fgUv = (p - 0.5) / fgScale + 0.5 + uCamera * 1.15 + vec2(-0.025 * uProg, 0.015 * uProg);
      float fgIn = step(0.0, fgUv.x) * step(fgUv.x, 1.0) * step(0.0, fgUv.y) * step(fgUv.y, 1.0);
      vec4 pine = texture2D(uFgPine, clamp(fgUv, 0.001, 0.999));
      // Warm dawn rim glow catching the silhouetted pine needle tips
      vec3 pineCol = pine.rgb + vec3(0.55, 0.40, 0.20) * sunGlow * 0.35;
      col = mix(col, pineCol, pine.a * fgIn * 0.94);
    } else if (shot < 1.5) {
      // Cut 2: Dynamic Anime Taiji Master — shimmering molten-gold Qi ribbon sweep + rushing backlit ginkgo leaves!
      float qiPulse = 0.55 + 0.45 * sin(uTime * 3.8 - p.x * 6.5 + cloud.r * 3.0);
      col += vec3(1.0, 0.78, 0.38) * depth.g * (0.16 * qiPulse + 0.14 * rays + 0.22 * trail);
      col += vec3(0.32, 0.82, 0.74) * depth.g * (1.0 - qiPulse) * 0.08;
      col += vec3(1.0, 0.82, 0.48) * ridge * (0.12 + 0.42 * trail);
      col += vec3(1.0, 0.86, 0.54) * animeEmbers(p, 1.45) * 0.68;

      // Foreground rushing backlit golden ginkgo leaves & Qi ribbons (screen/additive glow!)
      float pScale = mix(1.04, 1.26, uProg);
      vec2 petUv = (p - 0.5) / pScale + 0.5 + uCamera * 1.35 + vec2(-0.055 * uProg, -0.028 * uProg);
      float petIn = step(0.0, petUv.x) * step(petUv.x, 1.0) * step(0.0, petUv.y) * step(petUv.y, 1.0);
      vec3 pet = texture2D(uFgPetals, clamp(petUv, 0.001, 0.999)).rgb * petIn;
      col = 1.0 - (1.0 - col) * (1.0 - pet * 0.88);
    } else {
      // Cut 4: Tianzhu Golden Hall & Celestial Xuanwu Climax — crisp high-contrast drama + controlled god-rays!
      float pulse = 0.78 + 0.22 * sin(uTime * 4.5 + cloud.g * 4.0);
      float sunCore = 1.0 - smoothstep(0.0, 0.46, length((sampleUv - sun) * vec2(1.15, 1.0)));
      // Deepen indigo shadows slightly so the fiery Xuanwu cloud dragon & gilded eaves pop with anime movie contrast!
      float sLum = dot(col, vec3(0.299, 0.587, 0.114));
      col = mix(col * vec3(0.86, 0.90, 0.98), col * vec3(1.06, 1.02, 0.96), smoothstep(0.22, 0.72, sLum));
      col += vec3(1.0, 0.72, 0.34) * (rays * 0.21 * pulse + sunCore * depth.g * 0.10);
      float aura = smoothstep(0.58, 0.92, cloud.b) * depth.g * (0.4 + 0.6 * sin(uTime * 6.5));
      col += vec3(1.0, 0.86, 0.56) * aura * 0.12;
      col += vec3(1.0, 0.84, 0.48) * animeEmbers(p, 1.85) * 0.65;

      // Fast rushing golden ginkgo/ember bokeh streaks framing the summit climax
      float sScale = mix(1.08, 1.34, uProg);
      vec2 petUv = (p - 0.5) / sScale + 0.5 + uCamera * 1.45 + vec2(0.04 * uProg, -0.05 * uProg);
      float petIn = step(0.0, petUv.x) * step(petUv.x, 1.0) * step(0.0, petUv.y) * step(petUv.y, 1.0);
      vec3 pet = texture2D(uFgPetals, clamp(petUv, 0.001, 0.999)).rgb * petIn;
      col = 1.0 - (1.0 - col) * (1.0 - pet * 0.64);
    }
    return col;
  }

  // Atmospheric dawn-lit Xuanyue Stone Paifang emerging on Mirror Lake -> seamless live 3D archway crossing!
  vec3 revealGate(vec3 plate, vec2 p, vec3 cloud, float wave) {
    vec2 delta = p - vec2(0.5, uArch.z);
    float reflected = step(0.0, delta.y);
    vec2 uv = vec2(0.5 + delta.x / uArch.x, 1.0 - abs(delta.y) / uArch.y);
    vec2 wrinkles = texture2D(uFlow, p * vec2(1.7, 10.0) + vec2(-0.028, 0.023) * uTime).gb - 0.5;
    uv += reflected * vec2(0.032 * wrinkles.x, 0.044 * wrinkles.y + 0.032 * wave) * smoothstep(0.0, 0.085, delta.y);
    vec4 arch = texture2D(uGate, clamp(uv, 0.001, 0.999));
    float inBounds = step(0.0, uv.x) * step(uv.x, 1.0) * step(0.0, uv.y) * step(uv.y, 1.0);
    float foot = smoothstep(0.55, 0.986, uv.y);
    float smoke = (0.42 * cloud.r + 0.47 * cloud.g) * (0.29 + 0.71 * foot);
    // Warm golden sunrise atmospheric perspective lifts the dark stone so it harmonizes with the painted dawn lake!
    vec3 stone = arch.rgb * 1.18 + vec3(0.06, 0.08, 0.09);
    float rimLit = smoothstep(0.18, 0.72, cloud.b) * (1.0 - reflected);
    stone += rimLit * vec3(0.16, 0.12, 0.07) * (0.5 + arch.r);
    stone = mix(stone, vec3(0.46, 0.62, 0.66), reflected * (0.34 + 0.50 * smoothstep(0.0, 0.42, delta.y)));
    // Soft aerial haze into stone body so zero harsh cutout edge
    stone = mix(stone, vec3(0.76, 0.84, 0.84), (1.0 - uExit) * (0.24 + 0.14 * foot));
    float density = smoothstep(0.06, 0.82, arch.a) * uArch.w * inBounds * (1.0 - reflected * 0.36);
    float spread = length(vec2((uv.x - 0.5) * 2.55, (uv.y - 0.747) * 1.62));
    if (uExit > 0.0) {
      float iris = uExit * 2.05 + (cloud.g - 0.5) * 0.16 - spread;
      float mask = smoothstep(0.0, 0.40, iris) * smoothstep(0.0, 0.18, uExit);
      vec2 centre = p - vec2(0.5, 0.425);
      vec2 worldUV = centre * (1.0 - 0.12 * (1.0 - uExit)) + vec2(0.5, 0.425);
      vec3 world = texture2D(uWorld, vec2(worldUV.x, 1.0 - worldUV.y)).rgb;
      plate = mix(plate, world, mask);
      density *= 1.0 - smoothstep(0.62, 0.98, uExit);
    }
    vec3 col = mix(plate, stone, density);
    float edge = 1.0 - smoothstep(0.0, 0.09, abs(delta.y));
    float bank = (0.38 * smoke + 0.22 * edge * cloud.g) * uArch.w;
    col = mix(col, vec3(0.84, 0.89, 0.88), bank * (1.0 - uExit));
    return col;
  }

  void main() {
    vec2 p = vScreen;
    vec2 ratio = vec2(uAspect, 1.0);
    vec3 cloud = vapour((p - 0.5) * ratio + 0.5);

    // Interactive anime Qi / water ripple gesture
    vec2 dv = (p - uGesture.xy) * ratio;
    float age = uGesture.z;
    float radius = length(dv);
    float front = radius - 0.34 * age;
    float fade = (1.0 - smoothstep(0.12, 2.05, age)) * uGesture.w;
    float trail = (1.0 - smoothstep(0.0, 0.21 + 0.08 * age, radius)) * fade;
    float crest = (1.0 - smoothstep(0.0, 0.095, abs(front))) * fade;
    float wave = crest * sin(front * 124.0);
    p += dv / (0.001 + radius) * (0.0040 * wave + 0.011 * trail);

    vec3 col = expose(uPhotoA, uFieldA, uCropA, uFrom, uUA, uSunA, p, cloud, trail);
    float open = step(3.5, uFrom);

    // Calligraphic Ink-Splash Brush Wipe & Golden Flare transitions between cuts!
    if (uMix > 0.0) {
      vec3 incoming = expose(uPhotoB, uFieldB, uCropB, uTo, uUB, uSunB, p, cloud, trail);
      float inkNoise = (cloud.g - 0.5) * 0.56 + (cloud.r - 0.5) * 0.32 + (cloud.b - 0.5) * 0.16;
      float fieldLine = 0.68 * (1.0 - p.x) + 0.32 * p.y; // diagonal slash (Cut 1 -> 2)
      float feather = 0.18;
      if (uTo > 1.5 && uTo < 2.5) {
        // Cut 2 -> 3 (Master -> Live 3D Zixiao): sweeping radial Qi burst right from the fly-whisk!
        fieldLine = length((p - vec2(0.64, 0.42)) * vec2(0.85, 1.05)) * 0.85;
        feather = 0.20;
      } else if (uTo > 2.5 && uTo < 3.5) {
        // Cut 3 -> 4 (Live 3D Zixiao -> Golden Summit): dramatic upward sunrise burst!
        fieldLine = 1.0 - p.y * 0.78 - abs(p.x - 0.5) * 0.28;
        feather = 0.22;
      } else if (uTo > 3.5) {
        // Cut 4 -> 5 (Summit -> Mirror Lake): serene mist curtain settling from top down
        fieldLine = p.y * 0.72 + 0.14;
        feather = 0.34;
      }
      float sweep = uMix * 1.38 - 0.19 - (fieldLine + inkNoise * 0.62) * 0.76;
      float spread = smoothstep(-feather, feather, sweep);

      // Sumi-ink brush band + molten gold rim highlight right along the moving wipe frontier!
      float band = (1.0 - smoothstep(0.0, 0.24, abs(sweep))) * 4.0 * uMix * (1.0 - uMix);
      float inkMask = smoothstep(0.28, 0.74, cloud.r + 0.25 * cloud.g) * band;
      float goldRim = (1.0 - smoothstep(0.0, 0.08, abs(sweep - 0.05))) * 4.0 * uMix * (1.0 - uMix);

      col = mix(col, incoming, spread);
      if (uTo < 3.5) {
        // Dramatic Sumi-ink & gold-leaf brush wipe on action cuts (Cuts 1->2->3->4)
        col = mix(col, vec3(0.04, 0.08, 0.12), inkMask * 0.68);
        col += vec3(1.0, 0.78, 0.38) * goldRim * (uTo > 2.5 ? 0.65 : 0.42);
      } else {
        // Luminous dawn-cloud breath wash into Cut 5 Mirror Lake
        col = mix(col, vec3(0.90, 0.91, 0.86), band * 0.62);
      }
      open = step(3.5, uTo) * spread;
    }

    if (open > 0.0 && uArch.w > 0.0) {
      vec3 next = revealGate(col, p, cloud, wave);
      col = mix(col, next, open);
    }

    // Interactive golden Qi sheen + warm anime film halation + vignette + fine grain
    float horizon = smoothstep(0.56, 0.86, p.y) * open;
    float sheen = max(0.0, wave) * (0.14 + 0.24 * horizon) + trail * 0.11;
    col += vec3(1.0, 0.82, 0.46) * sheen;
    float vignette = smoothstep(0.18, 0.64, dot(p - 0.5, p - 0.5));
    col *= 1.0 - 0.18 * vignette * (1.0 - uExit);
    col += (hash21(gl_FragCoord.xy + floor(19.0 * uTime)) - 0.5) * 0.015 * (1.0 - uExit);

    // Subtle mist swell right on gate crossing
    if (uReveal > 0.0) col = mix(col, vec3(0.76, 0.84, 0.86), uReveal * (0.08 + 0.34 * cloud.g));

    // Crisp 2.39:1 Anamorphic Widescreen Cinema Letterbox Bars (smoothly retract during live 3D gate crossing!)
    if (uBars > 0.001) {
      float edgeDist = min(vScreen.y, 1.0 - vScreen.y);
      float barMask = 1.0 - smoothstep(uBars - 0.002, uBars + 0.002, edgeDist);
      // Hairline antique-gold inner film-gate glint along bar edge
      float glint = (1.0 - smoothstep(0.0, 0.003, abs(edgeDist - uBars))) * 0.26 * (1.0 - uExit);
      col = mix(col, vec3(0.02, 0.03, 0.045), barMask);
      col += vec3(0.95, 0.78, 0.48) * glint;
    }

    gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
  }
`;
