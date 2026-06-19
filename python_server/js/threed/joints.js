import * as THREE from 'three';
import { fadeShaderMaterial } from './fade_shader.js';
import { timeStamp, points, quaternions } from './websocket.js';

const SENSORS = {
    WRIST: "#1",
    ELBOW: "#0"
}

let currentPointIndex = 0;
let currentTime = 0;

export function process_frame(cloud, wrist, elbow, sinLUT, cosLUT, MAX_POINTS) {
    if (currentTime == timeStamp) return; 

    currentTime = timeStamp;
    fadeShaderMaterial.uniforms.uTime.value = performance.now() / 1000;
    if (elbow && wrist && quaternions[SENSORS.ELBOW] && quaternions[SENSORS.WRIST]) {
        elbow.quaternion.copy(quaternions[SENSORS.ELBOW]);
        const relWristQuat = quaternions[SENSORS.ELBOW].clone().invert().multiply(quaternions[SENSORS.WRIST]);
        wrist.quaternion.copy(relWristQuat);

        wrist.updateMatrixWorld(true);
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