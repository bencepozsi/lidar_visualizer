import * as THREE from 'three';

export let quaternions = {
    "#0": new THREE.Quaternion(),
    "#1": new THREE.Quaternion(),
    "#2": new THREE.Quaternion(),
    "#3": new THREE.Quaternion(),
}

let quatOffset = {
    "#0": null,
    "#1": null,
    "#2": null,
    "#3": null,
}

let offsetAngle = -63 * (Math.PI / 180.0);
let shoulderOffset = new THREE.Quaternion(Math.sin(offsetAngle * 0.5), 0, 0, Math.cos(offsetAngle * 0.5));

export let points = [];
export let timeStamp = 0;

// Add a temporary object to hold the raw target to avoid "double-applying" math
const targetQuat = new THREE.Quaternion();

export const glassesTargetQuat = new THREE.Quaternion();
let glassesOffset = null;
let initialCameraQuat = null;

function process_imu(data) {
    const sensor = data.sensor;
    const split = data.value.split(' ');
    const w = parseFloat(split[0]);
    const x = parseFloat(split[1]);
    const y = parseFloat(split[2]);
    const z = parseFloat(split[3]);

    const tempQuat = new THREE.Quaternion(y, z, x, w).normalize();

    if (quatOffset[sensor] == null) {
        quatOffset[sensor] = new THREE.Quaternion().copy(tempQuat).invert();

        // Initialize the actual quaternion so it doesn't start at zero
        quaternions[sensor].copy(tempQuat);

        return;
    }

    targetQuat.copy(tempQuat).premultiply(quatOffset[sensor]).normalize();

    if (sensor === "#3") {
        targetQuat.premultiply(shoulderOffset);
        targetQuat.normalize();
    }

    if (quaternions[sensor].dot(targetQuat) < 0) {
        targetQuat.set(-targetQuat.x, -targetQuat.y, -targetQuat.z, -targetQuat.w);
    }

    const smoothingFactor = 0.5;
    quaternions[sensor].slerp(targetQuat, smoothingFactor);
}

function process_lidar(data) {
    points = data.points;
    timeStamp += 1;
}

function process_glasses(data) {
    const rotations = data.data;
    const rawQuat = new THREE.Quaternion(rotations.x, rotations.y, rotations.z, rotations.w).normalize();

    if (glassesOffset == null) {
        const rawInverse = rawQuat.clone().invert();
        glassesOffset = new THREE.Quaternion().copy(initialCameraQuat).multiply(rawInverse);
        return;
    }

    // Apply rotation
    glassesTargetQuat.copy(glassesOffset).multiply(rawQuat).normalize();
}

export function websocket_lidar() {
    const lidarAddress = "ws://127.0.0.1:8000/lidar";
    const lidarSocket = new WebSocket(lidarAddress);

    lidarSocket.onmessage = (event) => {
        const data = JSON.parse(event.data);
        process_lidar(data);
    }    
}

export function websocket_imus() {
    const imusAddress = "ws://127.0.0.1:8001/serial";
    const imusSocket = new WebSocket(imusAddress);

    imusSocket.onmessage = (event) => {
        const data = JSON.parse(event.data);
        process_imu(data);
    }    
}

export function websocket_glasses(camera) {
    const glassesAddress = "ws://127.0.0.1:8001/glasses";
    const glassesSocket = new WebSocket(glassesAddress);

    if (initialCameraQuat == null) {
        initialCameraQuat = new THREE.Quaternion();
        initialCameraQuat.copy(camera.quaternion);
        glassesTargetQuat.copy(initialCameraQuat);
    }

    glassesSocket.onmessage = (event) => {
        const data = JSON.parse(event.data);
        process_glasses(data);
    }    
}