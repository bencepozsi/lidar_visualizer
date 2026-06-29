import * as THREE from 'three';
import { fadeShaderMaterial } from './fade_shader.js';
import { timeStamp, points, quaternions } from './websocket.js';

const SENSORS = {
    WRIST: "#1",
    ELBOW: "#0",
    SHOULDER: "#3"
}

let currentPointIndex = 0;
let currentTime = 0;

let cachedCloud = null;
let cachedMaxPoints = 0;

window.addEventListener('keydown', (e) => {
    const key = e.key.toLowerCase();

    if (key === 'c') {
        if (cachedCloud && cachedMaxPoints > 0) {
            const posAttr = cachedCloud.geometry.attributes.position;
            const timeAttr = cachedCloud.geometry.attributes.aTimestamp;

            if (posAttr && timeAttr) {
                posAttr.array.fill(0);
                timeAttr.array.fill(-99999); 

                posAttr.updateRange = { offset: 0, count: -1 };
                timeAttr.updateRange = { offset: 0, count: -1 };
                posAttr.needsUpdate = true;
                timeAttr.needsUpdate = true;
            }

            currentPointIndex = 0;
            console.log("Point cloud cleared.");
        }
    }
});

let transformed = false;

export function process_frame(cloud, wrist, elbow, shoulder, sinLUT, cosLUT, MAX_POINTS) {
    if (currentTime == timeStamp) return; 

    cachedCloud = cloud;
    cachedMaxPoints = MAX_POINTS;

    currentTime = timeStamp;
    fadeShaderMaterial.uniforms.uTime.value = performance.now() / 1000;
    if (elbow && wrist && shoulder && quaternions[SENSORS.ELBOW] && quaternions[SENSORS.WRIST] && quaternions[SENSORS.SHOULDER]) {
        const shoulderQuat = quaternions[SENSORS.SHOULDER];
        shoulder.quaternion.copy(shoulderQuat);

        const elbowQuat = shoulderQuat.clone().invert().multiply(quaternions[SENSORS.ELBOW]);
        elbow.quaternion.copy(elbowQuat);

        const wristQuat = quaternions[SENSORS.ELBOW].clone().invert().multiply(quaternions[SENSORS.WRIST]);
        wrist.quaternion.copy(wristQuat);

        shoulder.updateMatrixWorld(true);
    }

    const posAttr = cloud.geometry.attributes.position
    const timeAttr = cloud.geometry.attributes.aTimestamp;
    const now = performance.now() / 1000;

    const tempVec = new THREE.Vector3();

    const startIndex = currentPointIndex;
    let pointsProcessedThisFrame = 0;
    for (let i = 0; i < points.length; i++) {
        const distance = (points[i] - 50) / 1000;
        if (distance <= 0) continue;

        tempVec.set(
            distance * cosLUT[i],
            0,
            distance * sinLUT[i]
        );

        if (wrist) {
            tempVec.applyMatrix4(wrist.matrixWorld);
        }

        // Double-check for NaN variants which trip up D3D11/D3D12
        if (isNaN(tempVec.x) || !isFinite(tempVec.x)) tempVec.set(0, 0, 0);

        posAttr.setXYZ(currentPointIndex, tempVec.x, tempVec.y, tempVec.z); 
        timeAttr.setX(currentPointIndex, now);

        pointsProcessedThisFrame++;
        currentPointIndex++;

        if (currentPointIndex >= MAX_POINTS) {
            // Handle buffer wrap around precisely
            applyUpdateRange(posAttr, startIndex, pointsProcessedThisFrame, 3);
            applyUpdateRange(timeAttr, startIndex, pointsProcessedThisFrame, 1);
            
            currentPointIndex = 0;
            
            posAttr.needsUpdate = true;
            timeAttr.needsUpdate = true;
            cloud.geometry.setDrawRange(0, MAX_POINTS);
            return;
        }
    }

    if (pointsProcessedThisFrame > 0) {
        applyUpdateRange(posAttr, startIndex, pointsProcessedThisFrame, 3);
        applyUpdateRange(timeAttr, startIndex, pointsProcessedThisFrame, 1);

        posAttr.needsUpdate = true;
        timeAttr.needsUpdate = true;
    }
    
    cloud.geometry.setDrawRange(0, MAX_POINTS);
}

function applyUpdateRange(attr, start, count, stride = 1) {
    if (!attr) return;

    // Check if updateRange is missing and initialize it
    if (!attr.updateRange) {
        attr.updateRange = { offset: 0, count: -1 };
    }

    // Set the specific range
    attr.updateRange.offset = start * stride;
    attr.updateRange.count = count * stride;
}