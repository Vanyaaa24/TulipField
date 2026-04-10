README.txt
==========
Assignment 2 - WebGL Animated Scene
Course: CSC305

==========
SCENE DESCRIPTION
==========
A tulip field scene that transitions from a sunny day to a storm.
The scene features rows of colored tulips, a windmill, clouds, 
butterflies, and a dynamic storm system with rain and lightning.


HIERARCHICAL OBJECT:
- Tulip: 3+ levels of hierarchy
  Level 1 - tulip world position
  Level 2 - swaying motion matrix (whole tulip affected)
  Level 3 - stem (follows sway)
  Level 4 - flower head + petals + leaves (follow stem and sway)

- Windmill: 3 levels
  Level 1 - tower position
  Level 2 - rotating hub (speed increases in storm)
  Level 3 - 4 blades (follow hub rotation)

- Butterfly: 4 levels
  Level 1 - flying path position
  Level 2 - body (center)
  Level 3 - wings (flap animation, attached to body)
  Level 4 - antennas (attached to body top)


  
360 DEGREE CAMERA:
- Camera performs a single 360 degree flyaround at the start
- Uses lookAt() focused on scene center (0,0,1)
- After flyaround, camera stops as storm begins

REAL-TIME:
- Uses dt (delta time) for all animations
- dt = (timestamp - prevTime) / 1000
-dt capped at 0.05 to prevent slow motion
  during heavy rendering


TEXTURES:
1. Procedural Grass Texture - custom noise function (myNoise) 
   using sin-based hash to create natural variation in green tones
   Applied to field cube with meaningful UV mapping
   
2. Procedural Petal Texture - custom vein pattern using createVeins()
   sine wave function creates sharp vein lines, mixed with noise
   Applied to tulip petals using mix() with tulip color
   so each tulip keeps its color while showing petal detail

FRAGMENT SHADER (ADS):
- Moved Blinn-Phong lighting from vertex shader to fragment shader
- Per-pixel lighting gives smoother, more realistic result
- Uses halfway vector H = normalize(L + V) instead of reflection
  vector R for Blinn-Phong calculation

BLINN-PHONG:
- H = normalize(L + V) halfway vector used
- pow(dot(H, N), shininess) for specular highlight
- More efficient than Phong reflection vector

NOVEL SHADER EFFECT - SUN GLOW:
- Custom radial glow effect on sun sphere
- Uses UV distance from center + smoothstep for soft falloff
- Inner color (yellow) blends to outer color (orange) 
- sunFade uniform fades sun out as storm progresses
- Cloud shader also uses smoothstep for soft fluffy edges
- Lightning flash blends clouds to white during strike

STORM SYSTEM:
- stormProgress variable (0=sunny, 1=full storm)
- Sky color interpolates from blue to dark grey
- Clouds darken and become more opaque
- Sun fades out gradually
- Windmill blades speed up in storm
- Tulip sway increases in storm
- Rain falls as thin cylinders (stormProgress > 0.8)
- Lightning flashes randomly in heavy storm

ADDITIONAL FEATURES:
- Butterfly flies across field during sunny period
  (disappears before storm)
- Animated clouds with breathing effect and drift
- Tulip rows colored by position (yellow/red/purple)
- Leaves on tulip stems
- Mud strips between color sections for realistic
  tulip field appearance — bumpy uneven texture
  simulated using variable height cubes

==========
WHAT I OMITTED
==========
- Dew drop effect on petals (attempted but removed)
- Rain could be denser without performance impact

==========
SHADER EFFECT EXPLANATION
==========
The sun glow effect works by:
1. Computing UV distance from sphere center
2. Using smoothstep(0.0, 0.7, dist) for smooth falloff
3. Mixing yellow inner color with orange outer color
4. Multiplying alpha by sunFade to fade during storm
This creates a realistic glowing sun that gradually disappears
as storm clouds cover the sky.

The cloud soft edge effect uses the same smoothstep technique
on sphere UV coordinates to create fluffy transparent edges.
cloudFade uniform blends between white sunny clouds and dark
storm clouds as the storm develops.

==========
CONTROLS
==========
None - scene plays automatically

==========
NOTES FOR GRADER
==========
- Scene runs for ~30 seconds total
- First 25 seconds: sunny day with camera flyaround
- 25-35 seconds: storm develops
- 35+ seconds: full storm with rain and lightning