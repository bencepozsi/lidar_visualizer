import * as THREE from 'three';
import { websocket_lidar, websocket_imus, websocket_glasses, glassesTargetQuat } from './websocket.js';
import { process_frame } from './joints.js'
import * as SCENE from './scene.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { LIDAR_POINT_COUNT, STEP_DEGREE } from '../utils/constants.js';

let scene, camera, renderer;
let cloud, wrist, elbow, shoulder;
let controls;
const cameraRig = new THREE.Group();
const cosLUT = [];
const sinLUT = []; 

// Constants
const FOREARM_LENGTH = 0.5; // Metres
const ARM_LENGTH = 0.5;
const MAX_SCANS = 5000;
const POINTS_PER_SCAN = 682;
const MAX_POINTS = MAX_SCANS * POINTS_PER_SCAN;
const CAMERA_SMOOTHING = 0.1;

const CAMERA_LOOK = {x: ARM_LENGTH/FOREARM_LENGTH*10, y: 0.1, z: -2};
const CAMERA_POSITION = {x: -0.15, y: 0.15, z: -0.15};

function calculateLookupTable() {
    for (let i = 0; i < LIDAR_POINT_COUNT; i++) {
        const curr_degree = (i - Math.round(LIDAR_POINT_COUNT / 2)) * STEP_DEGREE;
        const current_rad = curr_degree * (Math.PI / 180);
        cosLUT[i] = Math.cos(current_rad);
        sinLUT[i] = Math.sin(current_rad);
    }
}

async function init() {
    // Initialize everything
    [scene, camera, renderer, cloud, wrist, elbow, shoulder] = SCENE.create_environment(MAX_POINTS, FOREARM_LENGTH, ARM_LENGTH, CAMERA_POSITION, CAMERA_LOOK);

    controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.target.set(CAMERA_LOOK.x, CAMERA_LOOK.y, CAMERA_LOOK.z);
    controls.update();

    // Lookup table calculation for optimization
    calculateLookupTable();

    // Websocket connections
    websocket_lidar();
    websocket_imus();
    websocket_glasses(camera);
    
    // Start animation
    animate();
}

// Animation function declaration
function animate() {
    process_frame(cloud, wrist, elbow, shoulder, sinLUT, cosLUT, MAX_POINTS);
    camera.quaternion.slerp(glassesTargetQuat, CAMERA_SMOOTHING);
    renderer.render(scene, camera);
    requestAnimationFrame(() => animate(scene, camera, renderer, controls));
}

// Start 3D environment
init();

