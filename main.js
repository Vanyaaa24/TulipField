
var canvas;
var gl;

var program;

var near = 0.1;  //camera  can see things from distance 1
var far = 100; // camera can see things up to distnace 100


var left = -6.0;
var right = 6.0;
var ytop =6.0;
var bottom = -6.0;


var lightPosition2 = vec4(100.0, 100.0, 100.0, 1.0 );
var lightPosition = vec4(0.0, 0.0, 100.0, 1.0 );

var lightAmbient = vec4(0.2, 0.2, 0.2, 1.0 );
var lightDiffuse = vec4( 1.0, 1.0, 1.0, 1.0 );
var lightSpecular = vec4( 1.0, 1.0, 1.0, 1.0 );

var materialAmbient = vec4( 1.0, 0.0, 1.0, 1.0 );
var materialDiffuse = vec4( 1.0, 0.8, 0.0, 1.0 );
var materialSpecular = vec4( 0.4, 0.4, 0.4, 1.0 );
var materialShininess = 30.0;

var ambientColor, diffuseColor, specularColor;


//modelmatrix is used to transform individual objs
//viewmatrix defines camera pos
// model * view combines
//how 3D gets flattened to 2D screen
//used for lightning calcs

var modelMatrix, viewMatrix, modelViewMatrix, projectionMatrix, normalMatrix;
var modelViewMatrixLoc, projectionMatrixLoc, normalMatrixLoc;
var eye;
var at = vec3(0.0, 0.0, 0.0);
//var up = vec3(0.0, 1.0, 0.0);
var up =vec3(0.0,0.0,1.0);

var RX = 0;
var RY = 0;
var RZ = 0;

var MS = []; // The modeling matrix stack
var TIME = 0.0; // Realtime
var dt = 0.0
var prevTime = 0.0;
var resetTimerFlag = true;

//=====================================
//MY CODE
//=====================================

var isSunloc;
var isCloudloc;
var tulipPositions =[];
var rainDrops = [] ;
var stormProgress = 0.0; // 0 = sunny, 1 = full storm
// These are used to store the current state of objects.
// In animation it is often useful to think of an object as having some DOF
// Then the animation is simply evolving those DOF over time.
var currentRotation = [0,0,0];

var useTextures = 1;

//==========================FIRST TEXTURING=========================

//making procedural texturing for grass, using noise function to create variation in the colour of the grass

var texSize = 128;   
//empty 2D array
var myTexture = []
for(var i =0;i<texSize;i++){
    myTexture[i] = new Array();
}

// This function creates some noise for the grass texture, 
// to make it more natural and less uniform
function myNoise(x,y){
    var n = Math.sin(x*127.1+y*300)*43579.5458;
    return n-Math.floor(n); //patchy effect for natural grass
}

// Now for each entry in the 2D array make 
// a 4 element array (RGBA! for colour)
for (var i=0;i<texSize;i++)
    for(var j=0;j<texSize;j++){
        var x = j/texSize;
        var y = i/texSize;

        var colVariation = myNoise(x, y);
        
        var r = 0.1;
        var g = 0.5+ colVariation*0.3;
        var b = 0.0;

        myTexture[i][j] = [r,g,b,1];
}
//Convert the image to uint8 rather than float, since WebGL needs that format for textures
var imageTexture = new Uint8Array(4*texSize*texSize);

//finally converting the 2D array of texture data 
// to a 1D array for WebGL
for (var i = 0; i < texSize; i++)
	for (var j = 0; j < texSize; j++)
	   for(var k =0; k<4; k++)
			imageTexture[4*texSize*i+4*j+k] = 255*myTexture[i][j][k];

//==========================SECOND TEXTURING=========================
//making a texture image procedurally for petals

var petalSize = 80;

//empty 2D array
var petTexData = []
for(var i =0;i<petalSize;i++){
    petTexData[i] = new Array();
}

// This function creates the veins of the petal using a sine wave pattern

function createVeins(x){
    var v = Math.sin(x*6*Math.PI);

    v = (v+1)/2;
    v = Math.pow(v,5);  //creating sharp peaks for thinner lines
    return v;
}

//Thsi function creates some noise for the petal texture, 
// to make it more natural and less uniform
function myNoisetwice(x,y){
    var n = Math.sin(x*127.1+y*300)*43579.5458;
    return n-Math.floor(n);
}

// Now for each entry in the 2D array make a 4 element array (RGBA! for colour)
// Now for each entry in the 2D array let's set the colour.

for (var i=0;i<petalSize;i++)
    for(var j=0;j<petalSize;j++){
        var x = j/petalSize;
        var y = i/petalSize;

        var colVariation = myNoisetwice(x, y);
        var vein = createVeins(x);
        var darkening = y*0.35;

       //adding vein texture and some noise to make it more natural
       //high brightness means  light veins, low brightness means dark veins
       //top of petal, darkening kicks in to make it more transparent and less bright
        var brightness = 0.5 + vein*0.5 + colVariation*0.1 - darkening*0.3;
        brightness = Math.min(1.0, Math.max(0.0, brightness)); //clamping values to be between 0 and 1
        
        petTexData[i][j] = [brightness,brightness,brightness,1];
}
//Convert the image to uint8 rather than float.
var petalImageTexture = new Uint8Array(4*petalSize*petalSize);

//finally converting the 2D array of petal texture 
// data to a 1D array for WebGL
for (var i = 0; i < petalSize; i++)
	for (var j = 0; j < petalSize; j++)
	   for(var k =0; k<4; k++)
			petalImageTexture[4*petalSize*i+4*j+k] = 255*petTexData[i][j][k];


// For this example we are going to store a few different textures here
var textureArray = [] ;

// Setting the colour which is needed during illumination of a surface
function setColor(c)
{
    ambientProduct = mult(lightAmbient, c);
    diffuseProduct = mult(lightDiffuse, c);
    specularProduct = mult(lightSpecular, materialSpecular);
    
    gl.uniform4fv( gl.getUniformLocation(program,
                                         "ambientProduct"),flatten(ambientProduct) );
    gl.uniform4fv( gl.getUniformLocation(program,
                                         "diffuseProduct"),flatten(diffuseProduct) );
    gl.uniform4fv( gl.getUniformLocation(program,
                                         "specularProduct"),flatten(specularProduct) );
    gl.uniform4fv( gl.getUniformLocation(program,
                                         "lightPosition"),flatten(lightPosition2) );
    gl.uniform1f( gl.getUniformLocation(program, 
                                        "shininess"),materialShininess );
}

// We are going to asynchronously load actual image files this will check if that call if an async call is complete
// You can use this for debugging
function isLoaded(im) {
    if (im.complete) {
        console.log("loaded") ;
        return true ;
    }
    else {
        console.log("still not loaded!!!!") ;
        return false ;
    }
}

// Helper function to load an actual file as a texture
// NOTE: The image is going to be loaded asyncronously (lazy) which could be
// after the program continues to the next functions. OUCH!
function loadFileTexture(tex, filename)
{
	//create and initalize a webgl texture object.
    tex.textureWebGL  = gl.createTexture();
    tex.image = new Image();
    tex.image.src = filename ;
    tex.isTextureReady = false ;
    tex.image.onload = function() { handleTextureLoaded(tex); }
}

// Once the above image file loaded with loadFileTexture is actually loaded,
// this funcion is the onload handler and will be called.
function handleTextureLoaded(textureObj) {
	//Binds a texture to a target. Target is then used in future calls.
		//Targets:
			// TEXTURE_2D           - A two-dimensional texture.
			// TEXTURE_CUBE_MAP     - A cube-mapped texture.
			// TEXTURE_3D           - A three-dimensional texture.
			// TEXTURE_2D_ARRAY     - A two-dimensional array texture.
    gl.bindTexture(gl.TEXTURE_2D, textureObj.textureWebGL);
	gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); // otherwise the image would be flipped upsdide down
	
	//texImage2D(Target, internalformat, width, height, border, format, type, ImageData source)
    //Internal Format: What type of format is the data in? We are using a vec4 with format [r,g,b,a].
        //Other formats: RGB, LUMINANCE_ALPHA, LUMINANCE, ALPHA
    //Border: Width of image border. Adds padding.
    //Format: Similar to Internal format. But this responds to the texel data, or what kind of data the shader gets.
    //Type: Data type of the texel data
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, textureObj.image);
	
	//Set texture parameters.
    //texParameteri(GLenum target, GLenum pname, GLint param);
    //pname: Texture parameter to set.
        // TEXTURE_MAG_FILTER : Texture Magnification Filter. What happens when you zoom into the texture
        // TEXTURE_MIN_FILTER : Texture minification filter. What happens when you zoom out of the texture
    //param: What to set it to.
        //For the Mag Filter: gl.LINEAR (default value), gl.NEAREST
        //For the Min Filter: 
            //gl.LINEAR, gl.NEAREST, gl.NEAREST_MIPMAP_NEAREST, gl.LINEAR_MIPMAP_NEAREST, gl.NEAREST_MIPMAP_LINEAR (default value), gl.LINEAR_MIPMAP_LINEAR.
    //Full list at: https://developer.mozilla.org/en-US/docs/Web/API/WebGLRenderingContext/texParameter
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST_MIPMAP_NEAREST);
	
	//Generates a set of mipmaps for the texture object.
        /*
            Mipmaps are used to create distance with objects. 
        A higher-resolution mipmap is used for objects that are closer, 
        and a lower-resolution mipmap is used for objects that are farther away. 
        It starts with the resolution of the texture image and halves the resolution 
        until a 1x1 dimension texture image is created.
        */
    gl.generateMipmap(gl.TEXTURE_2D);
	
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); //Prevents s-coordinate wrapping (repeating)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); //Prevents t-coordinate wrapping (repeating)
    gl.bindTexture(gl.TEXTURE_2D, null);
    console.log(textureObj.image.src) ;
    
    textureObj.isTextureReady = true ;
}

// Takes an array of textures and calls render if the textures are created/loaded
// This is useful if you have a bunch of textures, to ensure that those files are
// actually loaded from disk you can wait and delay the render function call
// Notice how we call this at the end of init instead of just calling requestAnimFrame like before
function waitForTextures(texs) {
    setTimeout(
		function() {
			   var n = 0 ;
               for ( var i = 0 ; i < texs.length ; i++ )
               {
                    console.log(texs[i].image.src) ;
                    n = n+texs[i].isTextureReady ;
               }
               wtime = (new Date()).getTime() ;
               if( n != texs.length )
               {
               		console.log(wtime + " not ready yet") ;
               		waitForTextures(texs) ;
               }
               else
               {
               		console.log("ready to render") ;
					render(0);
               }
		},
	5) ;
}

// This will use an array of existing image data to load and set parameters for a texture
// We'll use this function for procedural textures, since there is no async loading to deal with
function loadImageTexture(tex, image,size) {
	//create and initalize a webgl texture object.
    tex.textureWebGL  = gl.createTexture();
    tex.image = new Image();

	//Binds a texture to a target. Target is then used in future calls.
		//Targets:
			// TEXTURE_2D           - A two-dimensional texture.
			// TEXTURE_CUBE_MAP     - A cube-mapped texture.
			// TEXTURE_3D           - A three-dimensional texture.
			// TEXTURE_2D_ARRAY     - A two-dimensional array texture.
    gl.bindTexture(gl.TEXTURE_2D, tex.textureWebGL);

	//texImage2D(Target, internalformat, width, height, border, format, type, ImageData source)
    //Internal Format: What type of format is the data in? We are using a vec4 with format [r,g,b,a].
        //Other formats: RGB, LUMINANCE_ALPHA, LUMINANCE, ALPHA
    //Border: Width of image border. Adds padding.
    //Format: Similar to Internal format. But this responds to the texel data, or what kind of data the shader gets.
    //Type: Data type of the texel data
    //gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, texSize, texSize, 0, gl.RGBA, gl.UNSIGNED_BYTE, image);
    //changed the hardcoded value to varied size for different textures
	gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, size, size, 0, gl.RGBA, gl.UNSIGNED_BYTE, image);
	//Generates a set of mipmaps for the texture object.
        /*
            Mipmaps are used to create distance with objects. 
        A higher-resolution mipmap is used for objects that are closer, 
        and a lower-resolution mipmap is used for objects that are farther away. 
        It starts with the resolution of the texture image and halves the resolution 
        until a 1x1 dimension texture image is created.
        */
    gl.generateMipmap(gl.TEXTURE_2D);
	
	//Set texture parameters.
    //texParameteri(GLenum target, GLenum pname, GLint param);
    //pname: Texture parameter to set.
        // TEXTURE_MAG_FILTER : Texture Magnification Filter. What happens when you zoom into the texture
        // TEXTURE_MIN_FILTER : Texture minification filter. What happens when you zoom out of the texture
    //param: What to set it to.
        //For the Mag Filter: gl.LINEAR (default value), gl.NEAREST
        //For the Min Filter: 
            //gl.LINEAR, gl.NEAREST, gl.NEAREST_MIPMAP_NEAREST, gl.LINEAR_MIPMAP_NEAREST, gl.NEAREST_MIPMAP_LINEAR (default value), gl.LINEAR_MIPMAP_LINEAR.
    //Full list at: https://developer.mozilla.org/en-US/docs/Web/API/WebGLRenderingContext/texParameter
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
	
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); //Prevents s-coordinate wrapping (repeating)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); //Prevents t-coordinate wrapping (repeating)
    gl.bindTexture(gl.TEXTURE_2D, null);

    tex.isTextureReady = true;
}

// This just calls the appropriate texture loads for this example adn puts the textures in an array
function initTexturesForExample() {
    textureArray.push({}) ;
    // loadFileTexture(textureArray[textureArray.length-1],"box.png") ;
    loadImageTexture(textureArray[textureArray.length-1],imageTexture,texSize) ;

    textureArray.push({});
    loadImageTexture(textureArray[textureArray.length-1], petalImageTexture,petalSize);
    //textureArray.push({}) ;
    //loadImageTexture(textureArray[textureArray.length-1],imageCheckerboard) ;
}

// Changes which texture is active in the array of texture examples (see initTexturesForExample)
function toggleTextures() {
    useTextures = (useTextures + 1) % 2
	gl.uniform1i(gl.getUniformLocation(program, "useTextures"), useTextures);
}

window.onload = function init() {

    canvas = document.getElementById( "gl-canvas" );
    
    gl = WebGLUtils.setupWebGL( canvas );
    if ( !gl ) { alert( "WebGL isn't available" ); }

    gl.viewport( 0, 0, canvas.width, canvas.height );
    gl.clearColor( 0.53, 0.77, 0.98, 1.0 );
    
    gl.enable(gl.DEPTH_TEST);

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);

    //
    //  Load shaders and initialize attribute buffers
    //
    program = initShaders( gl, "vertex-shader", "fragment-shader" );
    gl.useProgram( program );
    

    setColor(materialDiffuse);
	
	// Initialize some shapes, note that the curved ones are procedural which allows you to parameterize how nice they look
	// Those number will correspond to how many sides are used to "estimate" a curved surface. More = smoother
    Cube.init(program);
    Cylinder.init(20,program);
    Cone.init(20,program);
    Sphere.init(36,program);

    // Matrix uniforms
    isSunloc = gl.getUniformLocation(program,"isSun")
    gl.uniform1i(isSunloc,0)//default off

    isCloudloc = gl.getUniformLocation(program,"isCloud")
    gl.uniform1i(isCloudloc,0) //default off

    modelViewMatrixLoc = gl.getUniformLocation( program, "modelViewMatrix" );
    normalMatrixLoc = gl.getUniformLocation( program, "normalMatrix" );
    projectionMatrixLoc = gl.getUniformLocation( program, "projectionMatrix" );
    
    // Lighting Uniforms
    gl.uniform4fv( gl.getUniformLocation(program, 
       "ambientProduct"),flatten(ambientProduct) );
    gl.uniform4fv( gl.getUniformLocation(program, 
       "diffuseProduct"),flatten(diffuseProduct) );
    gl.uniform4fv( gl.getUniformLocation(program, 
       "specularProduct"),flatten(specularProduct) );	
    gl.uniform4fv( gl.getUniformLocation(program, 
       "lightPosition"),flatten(lightPosition) );
    gl.uniform1f( gl.getUniformLocation(program, 
       "shininess"),materialShininess );
    
    // document.getElementById("textureToggleButton").onclick = function() {
    //     toggleTextures() ;
    //     window.requestAnimFrame(render);
    // };

	// Helper function just for this example to load the set of textures
    initTexturesForExample() ;

    initTulips();
    waitForTextures(textureArray);

    for (var i =0;i<65;i++){
        rainDrops.push([Math.random()*17-10, Math.random()*20-5, Math.random()*3+1]);
    }
}

// Sets the modelview and normal matrix in the shaders
function setMV() {
    modelViewMatrix = mult(viewMatrix,modelMatrix);
    gl.uniformMatrix4fv(modelViewMatrixLoc, false, flatten(modelViewMatrix) );
    normalMatrix = inverseTranspose(modelViewMatrix);
    gl.uniformMatrix4fv(normalMatrixLoc, false, flatten(normalMatrix) );
}

// Sets the projection, modelview and normal matrix in the shaders
function setAllMatrices() {
    gl.uniformMatrix4fv(projectionMatrixLoc, false, flatten(projectionMatrix) );
    setMV();   
}

//============FUNCTIONS TO DRAW OBJECTS IN THE SCENE========================

//==========================This function draws the rain as thin cylinders that fall from the sky,
//  with some randomization in their position and speed to make it look more natural==========================


// Draws rain as thin falling cylinders across the field
// Each drop falls at a random speed and resets to top when it hits ground
function drawRain(){
    for(var i =0; i< rainDrops.length;i++){
        gPush();
            //Position each raindrop at its current location
            gTranslate(rainDrops[i][0], rainDrops[i][1], rainDrops[i][2]);
            //Scale to elongate shape to look like rai
            gScale(0.02,0.02,0.4);
            drawCylinder();
        gPop();
        //move each drop downward 
        rainDrops[i][2] -= dt*5; // falling speed

        
        if(rainDrops[i][2] < -1){ // reset raindrop to top
            rainDrops[i][0] = Math.random()*17-10; // random x position
            rainDrops[i][1] = Math.random()*20-5 // random y position for depth
            rainDrops[i][2] = 3+1; // reset to top
        }   
    }
}

//=================This function draws the sun as a bright sphere that follows the camera, 
// so it always appears in the sky=================

// Draws sun sphere that follows camera position
// Sun stays in sky regardless of camera angle
function drawSun(){
    gPush();
        // Position sun relative to camera so it always appears in sky
        gTranslate(eye[0]*0.5, eye[1]*0.5 + 15, 4);
        gPush();
            gScale(0.9,0.9,0.9);
            //enable sun glow shader effect
            gl.uniform1i(isSunloc,1);
            drawSphere();
            // Disable sun glow shader after drawing
            gl.uniform1i(isSunloc,0);
        gPop();
    gPop();
}

//========================This function draws a cloud using multiple spheres, 
// with some animation to make it look like it's drifting and breathing========================

// Draws a cloud made of multiple spheres
// Cloud drifts across sky and breathes subtly
// Color changes from white to dark grey as storm develops
function drawCloud(offset){

    gPush();

        let drift = (TIME*0.3+offset)%20-10; // drift speed and looping
        gTranslate(drift,eye[1]*0.3+10,3.8); //cloud follows camera y position to stay in sky

        var breathe = Math.sin(TIME*offset)*0.05; // breathing effect for clouds

        //main cloud body - largest sphere
        gPush();
            gScale(1.5+breathe,0.8,0.8);
            drawSphere();
        gPop();

        //left side sphere
        gPush();
            gTranslate(-1,-0.2,-0.2);
            gScale(0.8,0.7,0.7);
            drawSphere();
        gPop();

        //right side sphere
        gPush();
            gTranslate(1.0,-0.1,-0.1);
            gScale(0.8,0.7,0.7);
            drawSphere();
        gPop();

        // top sphere for fluffiness effect
        gPush();
            gTranslate(0.3, 0, 0.5); // slightly up
            gScale(0.6, 0.6, 0.6);
            drawSphere();
        gPop();

        
    gPop();
}

//==========================This function draws the lightning as a bright white cylinder that flashes in the sky,
// Draws lightning bolt as stacked cylinders with random offsets
// Creates zigzag effect by randomly offsetting each segment
function drawLightning(){
    const xOffsetMax = 0.05;
    const yOffsetMax = 0.05;

    //starting point of lightning with some randomization for natural effect
    let x = eye[0]*0.5;
    let y = eye[1]*0.3+15;
    let z = 3.8;

    gPush();
    // Draw 5 segments stacked vertically with slight random offsets
    for(var i =0; i< 5; i++){

        gPush();
            // Random offset per segment creates zigzag lightning look
            let xOffset = (Math.random()*2-1)*xOffsetMax; // random x offset
            let yOffset = (Math.random()*2-1)*yOffsetMax; // random y offset
            // Stack segments downward using z-i*0.2
            gTranslate(x + xOffset, y + yOffset, z-i*0.2); // staggered z for lightning bolt segments
            gScale(0.05,0.05,1.5);
            setColor(vec4(1.0,1.0,1.0,1.0));
            drawCylinder();
        gPop();
    }
    gPop();
}

//========================This function draws the field as a large flat cube with a grass texture========================
// Draws grass field as flat cube with procedural grass texture
function drawField(){
    gPush();
        // Position field slightly below ground level
        gTranslate(0,0,-0.7);
        // Wide flat cube to cover scene
        gScale(12,9,0.6);
        setColor(vec4(0.2,0.6,0.1,1.0))
        drawCube();
    gPop();
}

//========================This function draws a tulip using a cylinder for the stem and multiple spheres for the petals==============
/*// Draws a complete tulip with hierarchical structure:
// Level 1 - world position (set in render loop)
// Level 2 - sway motion matrix (whole tulip)
// Level 3 - stem cylinder
// Level 4 - leaves + flower head
// Level 5 - petals (follow flower head) */
function drawTulip(petalColor){

    gPush();
    {
        // Sway speed and amount increase during storm for dramatic effect
        var swaySpeed  = 0.8 + stormProgress * 1.2;
        var swayAmount = 0.12 + stormProgress * 0.2;
        // Sin wave creates smooth back and forth sway motion
        var sway = Math.sin(TIME * swaySpeed) * swayAmount;
                
        var cosA = Math.cos(sway)
        var sinA = Math.sin(sway)

        // Y axis rotation matrix for left-right sway
        // Column-major format
        var swayingMotion = mat4(
            vec4(-cosA,0,sinA,0),
            vec4(0,1,0,0),
            vec4(sinA,0,cosA,0),
            vec4(0,0,0,1)

        )

    
        modelMatrix = mult(modelMatrix,swayingMotion)
       
        //STEM
        gl.uniform1i(gl.getUniformLocation(program,"useTextures"),0);

        gPush();
            gTranslate(0,0,0.5)
            gPush();
                setColor(vec4(0.2,0.6,0.1,1.0));
                gScale(0.15,0.15,1.0)
                drawCylinder();
            gPop();
        gPop();


        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, textureArray[1].textureWebGL);

        gl.uniform1i(gl.getUniformLocation(program,"useTextures"),1);

        //LEAVES

        gPush();
            //left leaf
            gPush();
                gTranslate(0.2,0,0.7);
                gRotate(-45,0,1,0);
                gRotate(-25,0,1,0);
                gScale(0.28,0.05,0.15);
                drawSphere();
            gPop();

            //right leaf
            gPush();
                gTranslate(-0.2,0,0.6);
                gRotate(200,0,1,0);
                gRotate(25,0,1,0);
                gScale(0.3,0.05,0.15);
                drawSphere();
            gPop();

        gPop();


        //flower head psoitioned at top of stem
        gPush();
    
            gTranslate(0,0,1.0)

            //center stamen sphere
            gPush();
                setColor(petalColor);
                gScale(0.09,0.09,0.13)
                drawSphere();
            gPop();

            //7 petals arranges in circle around center
            for(var i = 0; i<7;i++){
                gPush();
                    setColor(petalColor);
                    gRotate(i*60,0,0,1);  // Rotate each petal evenly around z axis
                    gTranslate(0.18,0,0.2);
                    gRotate(20,0,1,0); //tilt petal outwards
                    gPush();
                        gScale(0.08,0.12,0.21);
                        drawSphere();
                    gPop();

                gPop();
            }
    
        gPop();
    }
    gPop();
}


//=========================This function initializes the positions of the tulips in the field, 
// with some randomization to make it look more natural=========================
function initTulips(){
    var colors = [
        vec4(1.0,0.1,0.2,1.0),
        vec4(1.0,0.4,0.8,1.0),
        vec4(0.9,0.2,0.9,1.0),
        vec4(1.0,0.8,0.0,1.0)
    ];

    var positions = [

        //ROW 1 y = -5
        {x:-6,y:-5},{x:-5,y:-5},{x:-4,y:-5},{x:-3,y:-5},{x:-2,y:-5},{x:-1,y:-5},
        {x:0,y:-5},{x:1,y:-5},{x:2,y:-5},{x:3,y:-5},{x:4,y:-5},{x:5,y:-5},
        {x:6,y:-5},
        
        //ROW 2 - offset (y = -4)
        {x: -5.5,y: -4}, {x: -4.5,  y: -4}, {x:-6.5,y: -4},{x: -2.5,y: -4},
        {x: -1.5,  y: -4}, {x:  0.5,y: -4},{x:1.5,y:-4},{x:  2.5,  y: -4},
        {x:  3.5,y: -4}, {x:  4.5,  y: -4},
        {x:5.5,y:-4},

        // ROW 3 - back sparse (y = -3)
        {x:-6,y:-3},{x:-5,y:-3},{x:-4,y:-3},{x:-3,y:-3},{x:-2,y:-3},{x:-1,y:-3},
        {x:0,y:-3},{x:1,y:-3},{x:2,y:-3},{x:3,y:-3},{x:4,y:-3},{x:5,y:-3},
        {x:6,y:-3},

        // ROW 4 - front dense (y = -2)
        {x: -5.5,y: -2}, {x: -4.5,  y: -2}, {x: -3.5,y: -2},{x: -2.5,y: -2},
        {x: -1.5,  y: -2}, {x:-0.5,y: -2},{x:  1.5,  y: -2}, {x:2.5,  y: -2},
        {x:  3.5,y: -2},{x:4.5,y: -2},{x:5.5,  y: -2},
        
        // ROW 5 - front dense (y = -1)
        {x:-6,y:-1},{x:-5,y:-1},{x:-4,y:-1},{x:-3,y:-1},{x:-2,y:-1},{x:-1,y:-1},
        {x:0,y:-1},{x:1,y:-1},{x:2,y:-1},{x:3,y:-1},{x:4,y:-1},{x:5,y:-1},
        {x:6,y:-1},

        // ROW 6 - offset (y = 1)
        {x: -6,y:  1}, {x: -5,  y:  1},{x:-4,  y:  1}, {x: -3,y:  1},{x: -2,y:  1},
        {x: -1,  y:  1}, {x:  0,y:  1}, {x:1,y:  1},{x:  2,  y:  1},
        {x:  3,y:  1}, {x:  4,y:  1},{x:  5,  y:  1},
        {x:6,y:1},

        // ROW 7 - back sparse (y = 2)
        {x:-5.5,y:2},{x:-4.5,y:2},{x:-3.5,y:2},{x:-2.5,y:2},{x:-1.5,y:2},
        {x:-0.5,y:2},{x:0.5,y:2},{x:1.5,y:2},{x:2.5,y:2},
        {x:3.5,y:2},{x:4.5,y:2},{x:5.5,y:2},
    
        // ROW 8 - front dense (y = 3)
        {x:-6,y:3},{x:-5,y:3},{x:-4,y:3},{x:-3,y:3},{x:-2,y:3},{x:-1,y:3},
        {x:0,y:3},{x:1,y:3},{x:2,y:3},{x:3,y:3},{x:4,y:3},{x:5,y:3},
        {x:6,y:3},
    
        // ROW 9 - front dense (y = 4)
        {x:-5.5,y:4},{x:-4.5,y:4},{x:-3.5,y:4},{x:-2.5,y:4},{x:-1.5,y:4},
        {x:-0.5,y:4},{x:0.5,y:4},{x:1.5,y:4},{x:2.5,y:4},
        {x:3.5,y:4},{x:4.5,y:4},{x:5.5,y:4},

        //row10  y=0
        {x:-5.5,y:0},{x:-4.5,y:0},{x:-3.5,y:0},{x:-2.5,y:0},{x:-1.5,y:0},{x:-0.5,y:0},
        {x:0.5,y:0},{x:1.5,y:0},{x:2.5,y:0},{x:3.5,y:0},{x:4.5,y:0},{x:5.5,y:0},
    ];
    for(var i = 0; i<positions.length;i++){

        var petalColor;
        if(positions[i].y < -2){
            petalColor = colors[3];       // yellow - front
        } else if(positions[i].y < 1.5){
            petalColor = colors[0];       // red - middle
        } else {
            petalColor = colors[2];       // purple - back
        }
    
        tulipPositions.push({

            x: positions[i].x,
            y: positions[i].y,
            color: petalColor
        
        });

    }

}

//========================This function draws a windmill using cylinders for the tower and blades, 
// and a cone for the roof, with some animation to make the blades rotate=========================
function drawWindMill(){
    //=========================draw tower
    gPush();
        gTranslate(-6,8.0,0);
        gRotate(35,0,0,1);
        gPush();
            setColor(vec4(0.624,0.506,0.439,1.0));
            gScale(0.6, 0.6, 2);    // wide base
            drawCylinder();
        gPop();

        
        gPush();
            gTranslate(0, 0, 2);    // top of bottom
            gScale(0.55, 0.55, 3);    // narrower
            drawCylinder();
        gPop();

        // top - narrowest
        gPush();
            gTranslate(0, 0, 3.6);    // top of middle
            gScale(0.55, 0.55, 1.2);    // narrowest
            drawCylinder();
        gPop();

        //================dome on top of tower
        gPush();
            gTranslate(0,0,4.5);
            //gRotate(90,1,0,0);
            gScale(0.33,0.33,0.6);
            drawCone();
        gPop();

        //=====================rotational pointer 
        gPush();
            gTranslate(0,-0.8,4.3);
            //gRotate(TIME*5,0,1,0);
            var bladeSpeed = 5 + stormProgress * 25; // storm mein 6x tez!
            gRotate(TIME * bladeSpeed, 0, 1, 0);
            gPush();
                //setColor(vec4(0.9,0.9,0.9,1.0));
                gScale(0.1,0.1,0.1);
                drawSphere();
            gPop();
        

            //============================draw blades===============
            //4 blades evenly spaced around pointer
            for(var i = 0; i<4;i++){
                gPush();
                    // gTranslate(0,0,3);
                    gRotate(i*90,0,1,0);
                    gTranslate(1.2,0,0);
                    setColor(vec4(0.85,0.8,0.7,1.0));
                    gPush();
                        gScale(1.2,0.02,0.1);
                        drawCube();
                    gPop();
                    
                gPop();
            }
            
        gPop();
    gPop();
}


//======================MUDSTRIP===============
//This function draws mud between flower color sections
//Creating a realistic tulips field vibe
function drawMudStrip(yPos){


    var segments = 24;  //total no of bumpy segments
    var totalWidth = 24.0;  //width of each segment
    var startX= -12; //starting psoition of X to cover whole field
    var width = totalWidth/segments;

    for(var i =0;i<segments;i++){
        gPush();
            
            // Calculate center x position of each mud cube segment
            // startX = field left edge, i*width = segment offset,
            // width/2 = shift to segment center so cubes align correctly
            var x = startX + i*width +width/2;
            var bumpHeight = 0.03 + Math.abs(Math.sin(i * 7.3)) * 0.06; 
            //uneven muddy texture 

            gTranslate(x, yPos, -0.08);  // psoitioned over field
            gScale(0.55, 0.4, bumpHeight);       // wide, thin strip
            setColor(vec4(0.25, 0.15, 0.1, 1.0));  // brown mud
            drawCube();
        gPop();
    }
    
}

//=======================BUTTERFLY===============
//This function handles butterfly structure
//Its wings have flappy motion
//Buzz over flowers creating a vibrant scene
// Level 1 - flying path (set in render)
// Level 2 - body + antennas
// Level 3 - wings (flap animation)

function drawButterfly(){


    gPush();
        gPush();
            setColor(vec4(0.1,0.1,0.1,1.0));
            gTranslate(0,0,1.8);
            //body
            gPush();

                gScale(0.1,0.01,0.5);
                drawSphere();
            gPop();

            //left antenna
            gPush();
                gTranslate(-0.05,0,0.55);
                gRotate(-20,0,1,0);
                gScale(0.03,0.03,0.45);
                drawCylinder();
            gPop();

            //right antenna
            gPush();
                gTranslate(0.05,0,0.55);
                gRotate(20,0,1,0);
                gScale(0.03,0.03,0.45);
                drawCylinder();
            gPop();
           
        gPop();

        //flap angle oscillates with sin wave for natural wing motion
        var flap = Math.sin(TIME*6)*15;

        //left top wing rotate at body edge then translate outwrad
        gPush();
            setColor(vec4(1.0, 0.6, 0.0, 1.0)); // orange color!
            gTranslate(0,0,2);
            //gRotate(20,0,1,0);
            gRotate(flap, 0, 0, 1);   // rotate first
            gTranslate(0.32, 0, 0);    // Then translate
            gScale(0.4,0.08,0.3);
            drawSphere();
        gPop();

           //right top wing mirror of left
        gPush();
            setColor(vec4(1.0, 0.6, 0.0, 1.0)); // orange color!
            gTranslate(0,0,2);
            //gRotate(-20,0,1,0);
            gRotate(-flap, 0, 0, 1);   // ← pehle rotate
            gTranslate(-0.32, 0, 0);    // ← phir bahar shift
            gScale(0.4,0.08,0.3);
            drawSphere();
        gPop();

        // left bottom wing
        gPush();
            setColor(vec4(1.0, 0.6, 0.0, 1.0)); // orange color!
            gTranslate(0.0,0,1.5);
            gRotate(flap, 0, 0, 1);   // rotation first
            gTranslate(0.25, 0, 0);    // shifting outwards
            gScale(0.25,0.08,0.2);
            drawSphere();
        gPop();

        // right bottom wing
        gPush();
            setColor(vec4(1.0, 0.6, 0.0, 1.0)); // orange color!
            gTranslate(0.0,0,1.5);
            gRotate(-flap, 0, 0, 1);   // rotation first
            gTranslate(-0.24, 0, 0);    // shifting outwards after rotation
            gScale(0.25,0.08,0.2);
            drawSphere();
        gPop();

        

    gPop();

}

// Draws a 2x2x2 cube center at the origin
// Sets the modelview matrix and the normal matrix of the global program
// Sets the attributes and calls draw arrays
function drawCube() {
    setMV();
    Cube.draw();
}

// Draws a sphere centered at the origin of radius 1.0.
// Sets the modelview matrix and the normal matrix of the global program
// Sets the attributes and calls draw arrays
function drawSphere() {
    setMV();
    Sphere.draw();
}

// Draws a cylinder along z of height 1 centered at the origin
// and radius 0.5.
// Sets the modelview matrix and the normal matrix of the global program
// Sets the attributes and calls draw arrays
function drawCylinder() {
    setMV();
    Cylinder.draw();
}

// Draws a cone along z of height 1 centered at the origin
// and base radius 1.0.
// Sets the modelview matrix and the normal matrix of the global program
// Sets the attributes and calls draw arrays
function drawCone() {
    setMV();
    Cone.draw();
}

// Post multiples the modelview matrix with a translation matrix
// and replaces the modeling matrix with the result
function gTranslate(x,y,z) {
    modelMatrix = mult(modelMatrix,translate([x,y,z]));
}

// Post multiples the modelview matrix with a rotation matrix
// and replaces the modeling matrix with the result
function gRotate(theta,x,y,z) {
    modelMatrix = mult(modelMatrix,rotate(theta,[x,y,z]));
}

// Post multiples the modelview matrix with a scaling matrix
// and replaces the modeling matrix with the result
function gScale(sx,sy,sz) {
    modelMatrix = mult(modelMatrix,scale(sx,sy,sz));
}

// Pops MS and stores the result as the current modelMatrix
function gPop() {
    modelMatrix = MS.pop();
}

// pushes the current modelViewMatrix in the stack MS
function gPush() {
    MS.push(modelMatrix);
}

//============================RENDER=======================
function render(timestamp) {

    //delta time for real-time animation
    dt = (timestamp - prevTime) / 1000.0;
    //cap dt to prevent slow-mo during heavy rendering
    dt = Math.min(dt,0.05);
	prevTime = timestamp;

    //new addition
    TIME+=dt;

    // Storm progress: 0=sunny, 1=full storm
    // Starts at 25s, fully developed by 35s
    stormProgress = Math.min(Math.max((TIME - 25) / 10, 0), 1); // Storm starts at 10s and fully develops by 30s
    
    // Interpolate sky color from blue to dark stormy grey
    var r = 0.53 + stormProgress * (0.18 - 0.53);
    var g = 0.77 + stormProgress * (0.17 - 0.77);
    var b = 0.98 + stormProgress * (0.53 - 0.98);

    gl.clearColor(r, g, b, 1.0);
    
    gl.clear( gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    
    
    //sattic camaera position
    eye = vec3(0,-10,5);
    //single line camera rotation for simplicity, can be expanded to more complex paths if desired
    var cameraAngle = Math.min(TIME * 0.2, 2.0 * Math.PI);
    eye = vec3(
        10 * Math.sin(cameraAngle),
    -10 * Math.cos(cameraAngle),
        5
    );


    at = vec3(0,0,1);
    MS = []; // Initialize modeling matrix stack
	
	// initialize the modeling matrix to identity
    modelMatrix = mat4();
    
    // set the camera matrix
    viewMatrix = lookAt(eye, at, up);
   
    // set the projection matrix
    //projectionMatrix = ortho(left, right, bottom, ytop, near, far);
    projectionMatrix = perspective(45, canvas.width/canvas.height, 0.1, 100.0);
    
    // set all the matrices
    setAllMatrices();
    
	
	
    //====Field Texturing handling====
    gl.activeTexture(gl.TEXTURE0); //turning on texture unit 0 for field
    gl.bindTexture(gl.TEXTURE_2D,textureArray[0].textureWebGL); //WRAPPING THE GRASS TEXTURE
    gl.uniform1i(gl.getUniformLocation(program,"texture1"),0); //setting the uniform to the right texture unit
    gl.uniform1i(gl.getUniformLocation(program,"useTextures"), 1); //texture ON
    drawField(); //drawing the field with texture
    gl.uniform1i(gl.getUniformLocation(program, "useTextures"), 0); //turning off texture for sun and bird

    //THIS PART CALLS MUDSTRIP FUNCTION TO DRAW MUDDT TEXTURE ONLY IN BETWEEN SECTIONS OF EACH FLOWERS COLOR
    drawMudStrip(-2.5);
    drawMudStrip(1.5);


    
    //====Sun Texturing handling====
    
        gl.uniform1f(gl.getUniformLocation(program, "sunFade"), 1.0 - stormProgress);
        gl.uniform1i(gl.getUniformLocation(program,"isSun"),1); //turning sun texture on
        drawSun();
        gl.uniform1i(gl.getUniformLocation(program,"isSun"),0)
    

    gl.uniform1f(gl.getUniformLocation(program, "cloudFade"), stormProgress); // fade in clouds as storm develops
    gl.uniform1i(gl.getUniformLocation(program,"isCloud"),1); //turning on cloud texture

    
    drawCloud(0);
    drawCloud(5);
    drawCloud(10);

    if (stormProgress > 0.2) {
        drawCloud(-5); // add an extra cloud as storm develops
        drawCloud(3); // add another cloud as storm develops
        
    }

    if (stormProgress > 0.5) {
        drawCloud(-8); // add another cloud as storm intensifies
        

        //lightning flashes
        if(stormProgress> 0.8 && Math.random() < 0.2){ // random lightning flashes

            gl.uniform1f(gl.getUniformLocation(program, "lightningFlash"), 1.0);
            drawLightning();
        } else {
            gl.uniform1f(gl.getUniformLocation(program, "lightningFlash"), 0.0);
        }
    }
    gl.uniform1i(gl.getUniformLocation(program,"isCloud"),0); //turning off cloud texture
    //setColor(materialDiffuse)
    //==============Rain Texturing handling===========
    if(stormProgress > 0.8){ // heavy rain in intense storm
        gl.uniform4fv(gl.getUniformLocation(program, "ambientProduct"),
            new Float32Array([0.76,0.8725,0.8745,0.7])); // light rain color

        gl.uniform4fv(gl.getUniformLocation(program, "diffuseProduct"),
            new Float32Array([0.76,0.8725,0.8745,0.7])); // light rain color
        
        drawRain();
        setColor(materialDiffuse);
    }
    //====Bird Texturing handling====
    
    if(stormProgress<0.3 && TIME<10){
        gl.uniform1i(gl.getUniformLocation(program,"useTextures"), 0); // ← add karo
        gPush();
            var bfX = -8 +TIME*1.5;
            var bfY = Math.sin(TIME*2)*2;
            var bfZ = Math.sin(TIME*2.5)*0.5;
            gTranslate(bfX,bfY,bfZ);
            drawButterfly();
        gPop();
    }
    drawWindMill();

    //====Tulip Texturing handling====
    gl.activeTexture(gl.TEXTURE0); //tURNING ON TULIP TEXTURE
    gl.bindTexture(gl.TEXTURE_2D,textureArray[1].textureWebGL); //wRAPPING THE PETAL TEXTURE
    gl.uniform1i(gl.getUniformLocation(program,"texture1"),0); //setting the uniform to the right texture unit
    gl.uniform1i(gl.getUniformLocation(program,"useTextures"),1); //turning on texture for tulips
    for (var i =0;i<tulipPositions.length;i++){
        var t = tulipPositions[i]
        setColor(t.color);
        gPush();
            gTranslate(t.x,t.y,0);
            drawTulip(t.color);
        gPop();

    }
    window.requestAnimationFrame(render);
}
